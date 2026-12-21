# Deploy

El deploy lo hace GitHub Actions en el runner self-hosted de `faku-org` (label
`self-hosted`), que corre en el VPS. Cada push a `main` ejecuta
`.github/workflows/deploy.yml`:

1. Checkout, Bun 1.5.0 e `bun install --frozen-lockfile`.
2. `bun run check` (typecheck, lint, formato, tests, quality y slop).
3. `bun run build` (compila el panel en `apps/web/dist`).
4. `~/deploy/hades-bot.sh "$GITHUB_SHA"`: construye la imagen del bot con tag
   del commit y reinicia `hades-bot.service` (quadlet
   `~/.config/containers/systemd/hades-bot.container`). Verifica que el bot
   loguee `[bot] Conectado como …`; si no, vuelve al tag anterior.
5. `~/deploy/hades-api.sh "$GITHUB_SHA"`: construye la imagen de la API
   (`Containerfile.api`, API + panel compilado) y la levanta en el slot
   ocioso. La API usa slots Blue/Green en `127.0.0.1:3091` (blue) y
   `127.0.0.1:3092` (green); el script verifica `/health` en el slot nuevo,
   cambia el upstream de Nginx y recarga Nginx. Si el slot nuevo no pasa el
   health check, lo detiene y se queda el slot anterior (rollback = seguir
   apuntando al slot vivo, sin rebuild).

Los scripts viven en el VPS:

- `/home/hermes/deploy/hades-bot.sh [sha40|rama]` (default `main`)
- `/home/hermes/deploy/hades-api.sh [sha40|rama] | rollback | status`

Reciben un SHA de 40 hex o una rama, construyen imágenes etiquetadas con el
SHA corto de 12 (`localhost/hades-bot:<sha>`, `localhost/hades-api:<sha>`) y
verifican salud/conexión antes de dar el deploy por bueno. No usan SSH ni
secretos de GitHub: las credenciales se leen del entorno del VPS.

## Exposición: solo tailnet (sin dominio público)

El panel de administración de Hades **no** es público: no tiene vhost Nginx
público, ni DNS en Cloudflare, ni certificado de Let's Encrypt.

- **API/panel Blue/Green**: unidades de sistema `hades-api@blue` y
  `hades-api@green` (`/etc/systemd/system/hades-api@.service`), contenedores
  `hades-api-blue` (`127.0.0.1:3091->3000`) y `hades-api-green`
  (`127.0.0.1:3092->3000`). Solo el slot activo queda `enabled`; el ocioso se
  arranca con `systemctl start` en cada deploy.
- **Nginx loopback**: escucha solo en `127.0.0.1:3090` y hace proxy al slot
  activo mediante `/etc/nginx/snippets/hades-api-upstream.conf` (lo reescribe
  `hades-api.sh`). Config en `/home/hermes/deploy/nginx/hades-tailnet.conf`
  (symlinks en `sites-available`/`sites-enabled`, sin `listen` público).
- **Tailscale Serve**: `https://vps-wefaber.tail7f613b.ts.net:8446/` →
  `http://127.0.0.1:3090` (`sudo tailscale serve --bg --https=8446
  http://127.0.0.1:3090`). Es tailnet-only: escucha solo en la IP de
  Tailscale. `PUBLIC_URL=https://vps-wefaber.tail7f613b.ts.net:8446` se pasa
  como override `-e` en la unidad de la API.
  - El `HostName` de la máquina es `vps-660e4a8c`, pero su MagicDNS canónico
    (`Self.DNSName`, el único que resuelve) es
    `vps-wefaber.tail7f613b.ts.net`.
- **OAuth de Discord**: el callback `<PUBLIC_URL>/auth/callback`
  (`https://vps-wefaber.tail7f613b.ts.net:8446/auth/callback`) tiene que
  estar registrado en el Discord Developer Portal. Si falta, el login OAuth
  falla (la API arranca igual).
- **Health check real**:
  `curl -sk https://vps-wefaber.tail7f613b.ts.net:8446/health` → 200 con
  `"ok":true` y `curl -sk https://vps-wefaber.tail7f613b.ts.net:8446/` → 200.
  El script valida `/health` local del slot, el proxy `127.0.0.1:3090` y la
  URL Tailscale antes de dar `API_DEPLOY_OK`.

## Variables de entorno, imágenes y datos

- Variables: `/home/hermes/deploy/env/hades.env` (modo 600; secretos y
  configuración). Para la API la unidad pisa con `-e`:
  `NODE_ENV=production`, `PORT=3000`, `DATABASE_PATH=/data/hades.db` y
  `PUBLIC_URL=https://vps-wefaber.tail7f613b.ts.net:8446`.
- Imagen por slot: `/home/hermes/deploy/env/hades-api-<slot>.env`
  (`IMAGE=localhost/hades-api:<sha>`).
- Datos SQLite compartidos por bot y API: volumen `hades-data:/data`
  (`DATABASE_PATH=/data/hades.db`).
- Estado: `/home/hermes/deploy/state/hades/` (`bot-current`, `bot-prev`,
  `api-active-slot`, `api-prev-slot`, `api-blue-sha`, `api-green-sha`). Las
  imágenes viejas de `localhost/hades-*` se limpian dejando solo la actual y
  la previa.

## Operación manual

Disparar el workflow sin push:

```bash
gh workflow run deploy.yml -R faku-org/hades --ref main
```

Estado y logs:

```bash
~/deploy/hades-api.sh status
sudo tailscale serve status
podman ps
podman logs --tail 100 <nombre-o-id-del-contenedor>
journalctl -u actions.runner.* -n 100 --no-pager
```

## Rollback

- **Bot**: `~/deploy/hades-bot.sh` guarda el tag anterior y lo vuelve a
  levantar si el nuevo no arranca o no se conecta a Discord.
- **API/panel**: `~/deploy/hades-api.sh rollback` apunta el upstream de
  Nginx y el estado al slot anterior (sigue corriendo en el otro puerto,
  `:3091`/`:3092`) y verifica el health por tailnet. Si un deploy nuevo falla
  `/health`, el script detiene el slot nuevo y Nginx sigue apuntando al slot
  activo.
