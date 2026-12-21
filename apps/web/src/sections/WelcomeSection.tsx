import { useState } from 'react'
import { usePanel } from '../PanelContext.tsx'
import { gql } from '../lib/api.ts'
import { UPDATE_GUILD_SETTINGS } from '../lib/graphql.ts'
import { useAutosave } from '../lib/hooks.ts'
import type { GuildSettings } from '../lib/types.ts'
import { ColorPicker } from '../components/ColorPicker.tsx'
import { DiscordPreview } from '../components/DiscordPreview.tsx'
import { RoleCombobox } from '../components/RoleCombobox.tsx'
import {
  Card,
  CardHeader,
  FieldShell,
  SaveIndicator,
  SectionHeader,
  SelectField,
  Tabs,
  TextAreaField,
  TextField,
  Toggle,
} from '../components/ui.tsx'

const TABS = [
  { id: 'bienvenida', label: 'Bienvenida' },
  { id: 'despedida', label: 'Despedida' },
  { id: 'autoroles', label: 'Autoroles' },
]

interface WelcomeDraft {
  welcomeEnabled: boolean
  welcomeChannelId: string
  welcomeMessage: string
  welcomeImageUrl: string
  welcomeColor: string
  goodbyeEnabled: boolean
  goodbyeChannelId: string
  goodbyeMessage: string
  goodbyeImageUrl: string
  goodbyeColor: string
  autoRoleIds: string[]
}

function sampleMessage(message: string, guildName: string): string {
  return message
    .replaceAll('{user}', '@Usuario')
    .replaceAll('{username}', 'usuario')
    .replaceAll('{server}', guildName)
    .replaceAll('{count}', '1.234')
}

function draftFromSettings(settings: GuildSettings): WelcomeDraft {
  return {
    welcomeEnabled: settings.welcomeEnabled,
    welcomeChannelId: settings.welcomeChannelId ?? '',
    welcomeMessage: settings.welcomeMessage,
    welcomeImageUrl: settings.welcomeImageUrl ?? '',
    welcomeColor: settings.welcomeColor,
    goodbyeEnabled: settings.goodbyeEnabled,
    goodbyeChannelId: settings.goodbyeChannelId ?? '',
    goodbyeMessage: settings.goodbyeMessage,
    goodbyeImageUrl: settings.goodbyeImageUrl ?? '',
    goodbyeColor: settings.goodbyeColor,
    autoRoleIds: settings.autoRoleIds,
  }
}

const PLACEHOLDER_HINT =
  'Podés usar {user} (mención), {username}, {server} y {count} (cantidad de miembros).'

export function WelcomeSection() {
  const { guildId, guildName, resources, settings, setSettings } = usePanel()
  const [tab, setTab] = useState('bienvenida')
  const [draft, setDraft] = useState<WelcomeDraft>(() =>
    draftFromSettings(settings),
  )

  const autosave = useAutosave(
    draft,
    async (value) => {
      const data = await gql<{ updateGuildSettings: GuildSettings }>(
        UPDATE_GUILD_SETTINGS,
        {
          guildId,
          input: {
            welcomeEnabled: value.welcomeEnabled,
            welcomeChannelId: value.welcomeChannelId || null,
            welcomeMessage: value.welcomeMessage,
            welcomeImageUrl: value.welcomeImageUrl.trim() || null,
            welcomeColor: value.welcomeColor,
            goodbyeEnabled: value.goodbyeEnabled,
            goodbyeChannelId: value.goodbyeChannelId || null,
            goodbyeMessage: value.goodbyeMessage,
            goodbyeImageUrl: value.goodbyeImageUrl.trim() || null,
            goodbyeColor: value.goodbyeColor,
            autoRoleIds: value.autoRoleIds,
          },
        },
      )
      setSettings(data.updateGuildSettings)
    },
    { resetKey: guildId },
  )

  const set = <K extends keyof WelcomeDraft>(
    key: K,
    value: WelcomeDraft[K],
  ) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const textChannels = resources.channels.filter(
    (channel) => channel.type === 'text' || channel.type === 'announcement',
  )
  const channelOptions = textChannels.map((channel) => ({
    value: channel.id,
    label: `#${channel.name}`,
  }))
  const roleOptions = resources.roles
    .filter((role) => !role.managed)
    .map((role) => ({ value: role.id, label: `@${role.name}` }))

  return (
    <>
      <SectionHeader
        title="Bienvenida y despedida"
        description="Mensajes que Hades publica cuando alguien entra o sale del servidor, y los roles que se asignan automáticamente al entrar."
        actions={
          <SaveIndicator
            status={autosave.status}
            error={autosave.error}
            onRetry={autosave.retry}
          />
        }
      />

      <div className="toolbar">
        <Tabs
          tabs={TABS}
          value={tab}
          onChange={setTab}
          label="Secciones de bienvenida"
        />
      </div>

      {tab === 'bienvenida' ? (
        <div className="split">
          <div className="stack">
            <Card>
              <CardHeader
                title="Mensaje de bienvenida"
                description="Se envía al canal elegido cada vez que una persona se une al servidor."
              />
              <div className="form-grid">
                <Toggle
                  checked={draft.welcomeEnabled}
                  onChange={(value) => set('welcomeEnabled', value)}
                  label="Activar bienvenida"
                  hint="Si lo desactivás, el bot no publica nada al entrar alguien nuevo."
                />
                <SelectField
                  label="Canal de bienvenida"
                  placeholder="Elegí un canal"
                  options={channelOptions}
                  value={draft.welcomeChannelId}
                  onChange={(value) => set('welcomeChannelId', value)}
                />
                <TextAreaField
                  label="Mensaje"
                  hint={PLACEHOLDER_HINT}
                  rows={4}
                  maxLength={2000}
                  value={draft.welcomeMessage}
                  placeholder="Hola {user}, bienvenido/a a {server}. Ya somos {count} personas."
                  onChange={(event) =>
                    set('welcomeMessage', event.target.value)
                  }
                />
                <TextField
                  label="Imagen (URL opcional)"
                  type="url"
                  placeholder="https://ejemplo.com/bienvenida.png"
                  hint="Se muestra como imagen del embed. Debe empezar con http:// o https://."
                  value={draft.welcomeImageUrl}
                  onChange={(event) =>
                    set('welcomeImageUrl', event.target.value)
                  }
                />
                <FieldShell
                  label="Color del embed"
                  hint="Formato hexadecimal, por ejemplo #b7f36b."
                >
                  <div className="color-field">
                    <ColorPicker
                      label="Elegir color de bienvenida"
                      value={draft.welcomeColor}
                      onChange={(hex) => set('welcomeColor', hex)}
                    />
                    <input
                      className="input mono"
                      aria-label="Color de bienvenida (hex)"
                      value={draft.welcomeColor}
                      maxLength={7}
                      onChange={(event) =>
                        set('welcomeColor', event.target.value)
                      }
                    />
                  </div>
                </FieldShell>
              </div>
            </Card>
          </div>
          <div className="preview-column">
            <div className="sticky-preview">
              <span className="preview-label">Vista previa en Discord</span>
              <DiscordPreview
                embed={{
                  title: 'Bienvenida',
                  description: draft.welcomeMessage.trim()
                    ? sampleMessage(draft.welcomeMessage, guildName)
                    : '',
                  imageUrl: draft.welcomeImageUrl.trim() || null,
                  color: draft.welcomeColor,
                }}
                footerNote="El bot reemplaza las variables con los datos reales de la persona."
              />
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'despedida' ? (
        <div className="split">
          <div className="stack">
            <Card>
              <CardHeader
                title="Mensaje de despedida"
                description="Se envía al canal elegido cuando una persona abandona el servidor."
              />
              <div className="form-grid">
                <Toggle
                  checked={draft.goodbyeEnabled}
                  onChange={(value) => set('goodbyeEnabled', value)}
                  label="Activar despedida"
                  hint="Si lo desactivás, el bot no publica nada cuando alguien se va."
                />
                <SelectField
                  label="Canal de despedida"
                  placeholder="Elegí un canal"
                  options={channelOptions}
                  value={draft.goodbyeChannelId}
                  onChange={(value) => set('goodbyeChannelId', value)}
                />
                <TextAreaField
                  label="Mensaje"
                  hint={PLACEHOLDER_HINT}
                  rows={4}
                  maxLength={2000}
                  value={draft.goodbyeMessage}
                  placeholder="Hasta pronto, {username}. Gracias por pasar por {server}."
                  onChange={(event) =>
                    set('goodbyeMessage', event.target.value)
                  }
                />
                <TextField
                  label="Imagen (URL opcional)"
                  type="url"
                  placeholder="https://ejemplo.com/despedida.png"
                  hint="Se muestra como imagen del embed. Debe empezar con http:// o https://."
                  value={draft.goodbyeImageUrl}
                  onChange={(event) =>
                    set('goodbyeImageUrl', event.target.value)
                  }
                />
                <FieldShell
                  label="Color del embed"
                  hint="Formato hexadecimal, por ejemplo #b7f36b."
                >
                  <div className="color-field">
                    <ColorPicker
                      label="Elegir color de despedida"
                      value={draft.goodbyeColor}
                      onChange={(hex) => set('goodbyeColor', hex)}
                    />
                    <input
                      className="input mono"
                      aria-label="Color de despedida (hex)"
                      value={draft.goodbyeColor}
                      maxLength={7}
                      onChange={(event) =>
                        set('goodbyeColor', event.target.value)
                      }
                    />
                  </div>
                </FieldShell>
              </div>
            </Card>
          </div>
          <div className="preview-column">
            <div className="sticky-preview">
              <span className="preview-label">Vista previa en Discord</span>
              <DiscordPreview
                embed={{
                  title: 'Despedida',
                  description: draft.goodbyeMessage.trim()
                    ? sampleMessage(draft.goodbyeMessage, guildName)
                    : '',
                  imageUrl: draft.goodbyeImageUrl.trim() || null,
                  color: draft.goodbyeColor,
                }}
                footerNote="El bot reemplaza las variables con los datos reales de la persona."
              />
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'autoroles' ? (
        <Card>
          <CardHeader
            title="Roles automáticos"
            description="Se asignan a cada persona que entra al servidor, además de los roles por reacción o delegados."
          />
          <div className="form-grid">
            <FieldShell
              label="Roles que se asignan al entrar"
              htmlFor="welcome-auto-roles"
              hint="Escribí para buscar y elegí uno o varios roles. Se guarda solo."
            >
              <RoleCombobox
                id="welcome-auto-roles"
                ariaLabel="Roles automáticos"
                options={roleOptions}
                value={draft.autoRoleIds}
                onChange={(ids) => set('autoRoleIds', ids)}
                placeholder="Buscar rol…"
              />
            </FieldShell>
            {draft.autoRoleIds.length > 0 ? (
              <div className="rule-actions-line">
                {draft.autoRoleIds.map((roleId) => {
                  const role = resources.roles.find(
                    (item) => item.id === roleId,
                  )
                  return (
                    <span key={roleId} className="pill pill-neutral">
                      {role ? `@${role.name}` : `Rol ${roleId}`}
                    </span>
                  )
                })}
              </div>
            ) : (
              <p className="card-description">
                No hay roles automáticos seleccionados. Las personas nuevas no
                reciben ningún rol extra al entrar.
              </p>
            )}
          </div>
        </Card>
      ) : null}
    </>
  )
}
