import { useEffect, useState } from 'react'
import {
  ArrowRight,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'runeicons-react'
import { apiGet, errorText } from './lib/api.ts'
import type { PublicConfig } from './lib/types.ts'

const FEATURES = [
  {
    icon: <MessageSquareText size={20} aria-hidden="true" />,
    title: 'Tickets que se ordenan solos',
    text: 'Panel con botón, modal de creación, canal privado, reclamo, usuarios agregados y transcripción HTML al cerrar.',
  },
  {
    icon: <ShieldCheck size={20} aria-hidden="true" />,
    title: 'Moderación sin fricción',
    text: 'Ban, kick, timeout, advertencias, purga, modo lento y bloqueo de canales, con registro de cada sanción.',
  },
  {
    icon: <Zap size={20} aria-hidden="true" />,
    title: 'AutoMod y roles por reacción',
    text: 'Reglas de AutoMod de Discord administradas desde el panel y roles que se asignan al reaccionar.',
  },
  {
    icon: <Sparkles size={20} aria-hidden="true" />,
    title: 'Embeds y comandos propios',
    text: 'Armá embeds con vista previa real y publicá comandos personalizados con el prefijo de tu servidor.',
  },
]

export function Landing() {
  const [config, setConfig] = useState<PublicConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const authError = new URLSearchParams(window.location.search).get(
    'auth_error',
  )

  useEffect(() => {
    apiGet<PublicConfig>('/api/config')
      .then(setConfig)
      .catch((err) => setError(errorText(err)))
  }, [])

  return (
    <div className="landing">
      <main className="landing-card">
        <header className="landing-brand">
          <span className="brand-mark" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <span className="brand-name">Hades</span>
        </header>

        <div className="landing-hero">
          <p className="eyebrow">Bot para Discord + panel web</p>
          <h1>Tu servidor, bajo control. Sin escribir comandos a ciegas.</h1>
          <p className="landing-lead">
            Configurá tickets, moderación, AutoMod, roles por reacción, embeds y
            comandos personalizados desde un solo lugar. Cada cambio se guarda
            solo y se aplica en Discord al instante.
          </p>
        </div>

        {authError ? (
          <div className="banner banner-danger" role="alert">
            <Users size={16} aria-hidden="true" />
            <div>{authError}</div>
          </div>
        ) : null}
        {error ? (
          <div className="banner banner-danger" role="alert">
            <Users size={16} aria-hidden="true" />
            <div>No se pudo leer la configuración del panel: {error}</div>
          </div>
        ) : null}

        <div className="landing-actions">
          {config?.oauthConfigured ? (
            <a className="btn btn-primary btn-lg" href="/auth/login">
              Entrar con Discord
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          ) : null}
          {config?.demoMode ? (
            <a className="btn btn-secondary btn-lg" href="/auth/demo">
              Probar en modo demo
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          ) : null}
          {config && !config.oauthConfigured && !config.demoMode ? (
            <div className="banner banner-warning" role="note">
              <ShieldCheck size={16} aria-hidden="true" />
              <div>
                Falta configurar Discord. Definí <code>DISCORD_CLIENT_ID</code>,{' '}
                <code>DISCORD_CLIENT_SECRET</code> y <code>PUBLIC_URL</code> en
                el <code>.env</code> del servidor y reiniciá el panel.
              </div>
            </div>
          ) : null}
          {config?.demoMode ? (
            <p className="landing-note">
              El modo demo usa un servidor de ejemplo: podés recorrer todo el
              panel sin credenciales de Discord.
            </p>
          ) : null}
        </div>

        <section className="landing-features" aria-label="Funciones">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="landing-feature">
              <span className="feature-icon" aria-hidden="true">
                {feature.icon}
              </span>
              <h2>{feature.title}</h2>
              <p>{feature.text}</p>
            </article>
          ))}
        </section>

        <footer className="landing-footer">
          <span>Hades · panel de administración</span>
          <span>TypeScript · Bun · Discord</span>
        </footer>
      </main>
    </div>
  )
}
