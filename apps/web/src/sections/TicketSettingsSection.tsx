import { useState } from 'react'
import { usePanel } from '../PanelContext.tsx'
import { gql } from '../lib/api.ts'
import { UPDATE_GUILD_SETTINGS } from '../lib/graphql.ts'
import { useAutosave } from '../lib/hooks.ts'
import type { GuildSettings } from '../lib/types.ts'
import { DiscordPreview } from '../components/DiscordPreview.tsx'
import {
  Banner,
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
import { ColorPicker } from '../components/ColorPicker.tsx'
import { RoleCombobox } from '../components/RoleCombobox.tsx'

type SettingsDraft = Omit<
  GuildSettings,
  'guildId' | 'updatedAt' | 'ticketCounter'
>

const TABS = [
  { id: 'canales', label: 'Canales y permisos' },
  { id: 'textos', label: 'Textos y apariencia' },
  { id: 'comportamiento', label: 'Comportamiento' },
]

export function TicketSettingsSection() {
  const { guildId, resources, settings, setSettings } = usePanel()
  const [tab, setTab] = useState('canales')
  const [draft, setDraft] = useState<SettingsDraft>(() => {
    const { guildId: _guildId, updatedAt: _updatedAt, ...rest } = settings
    return rest
  })

  const autosave = useAutosave(
    draft,
    async (value) => {
      const data = await gql<{ updateGuildSettings: GuildSettings }>(
        UPDATE_GUILD_SETTINGS,
        {
          guildId,
          input: value,
        },
      )
      setSettings(data.updateGuildSettings)
    },
    { resetKey: guildId },
  )

  const set = <K extends keyof SettingsDraft>(
    key: K,
    value: SettingsDraft[K],
  ) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const categories = resources.channels.filter(
    (channel) => channel.type === 'category',
  )
  const textChannels = resources.channels.filter(
    (channel) => channel.type === 'text' || channel.type === 'announcement',
  )
  const categoryOptions = categories.map((channel) => ({
    value: channel.id,
    label: channel.name,
  }))
  const textOptions = textChannels.map((channel) => ({
    value: channel.id,
    label: `#${channel.name}`,
  }))
  const roleOptions = resources.roles
    .filter((role) => !role.managed)
    .map((role) => ({ value: role.id, label: `@${role.name}` }))

  const missing: string[] = []
  if (!draft.ticketCategoryId) missing.push('una categoría para los tickets')
  if (draft.ticketStaffRoleIds.length === 0) missing.push('un rol de staff')
  const staffNames =
    resources.roles
      .filter((role) => draft.ticketStaffRoleIds.includes(role.id))
      .map((role) => `@${role.name}`)
      .join(' ') || 'Staff'

  return (
    <>
      <SectionHeader
        title="Configuración de tickets"
        description="Elegí dónde se crean los tickets, quién los atiende y qué textos ve la comunidad. Cada cambio se guarda solo."
        actions={
          <SaveIndicator
            status={autosave.status}
            error={autosave.error}
            onRetry={autosave.retry}
          />
        }
      />

      {missing.length > 0 ? (
        <Banner tone="warning">
          Para que los tickets funcionen falta {missing.join(' y ')}. Completalo
          en «Canales y permisos».
        </Banner>
      ) : null}

      <div className="toolbar">
        <Tabs
          tabs={TABS}
          value={tab}
          onChange={setTab}
          label="Secciones de configuración de tickets"
        />
      </div>

      {tab === 'canales' ? (
        <div className="stack">
          <Card>
            <CardHeader
              title="Dónde viven los tickets"
              description="El bot crea un canal privado dentro de esta categoría por cada ticket abierto."
            />
            <div className="form-grid">
              <SelectField
                label="Categoría de tickets"
                hint="Los canales nuevos se crean acá adentro. Lo ideal es una categoría privada solo para tickets y staff."
                placeholder="Sin asignar"
                options={categoryOptions}
                value={draft.ticketCategoryId ?? ''}
                onChange={(event) =>
                  set('ticketCategoryId', event.target.value || null)
                }
              />
              <FieldShell
                label="Roles de staff"
                htmlFor="ticket-staff-roles"
                hint="Pueden ver, escribir y reclamar todos los tickets, y agregar o quitar usuarios. Escribí para buscar y elegí uno o varios roles."
              >
                <RoleCombobox
                  id="ticket-staff-roles"
                  ariaLabel="Roles de staff"
                  options={roleOptions}
                  value={draft.ticketStaffRoleIds}
                  onChange={(ids) => set('ticketStaffRoleIds', ids)}
                  placeholder="Sin asignar"
                />
              </FieldShell>
              <SelectField
                label="Canal de transcripciones"
                hint="Al cerrar un ticket, el HTML con todos los mensajes se envía a este canal. Las transcripciones también quedan en el panel."
                placeholder="Sin asignar"
                options={textOptions}
                value={draft.ticketTranscriptChannelId ?? ''}
                onChange={(event) =>
                  set('ticketTranscriptChannelId', event.target.value || null)
                }
              />
              <SelectField
                label="Canal de registros"
                hint="Recibe un embed por cada ticket abierto o cerrado y por cada sanción de moderación."
                placeholder="Sin asignar"
                options={textOptions}
                value={draft.logChannelId ?? ''}
                onChange={(event) =>
                  set('logChannelId', event.target.value || null)
                }
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Permisos que aplica el bot" />
            <ul className="check-list">
              <li>
                <strong>@everyone:</strong> no ve el canal del ticket.
              </li>
              <li>
                <strong>Quien abre el ticket:</strong> ve, escribe, adjunta
                archivos y lee el historial.
              </li>
              <li>
                <strong>Roles de staff:</strong> ven, escriben, adjuntan, leen
                el historial y gestionan mensajes.
              </li>
              <li>
                <strong>Hades:</strong> gestiona el canal para poder agregar
                gente, transcribir y cerrarlo.
              </li>
            </ul>
          </Card>
        </div>
      ) : null}

      {tab === 'textos' ? (
        <div className="split">
          <div className="stack">
            <Card>
              <CardHeader
                title="Panel de tickets"
                description="Es el mensaje público con el botón que abre el modal de creación."
              />
              <div className="form-grid">
                <TextField
                  label="Título del panel"
                  value={draft.ticketPanelTitle}
                  maxLength={256}
                  onChange={(event) =>
                    set('ticketPanelTitle', event.target.value)
                  }
                />
                <TextField
                  label="Texto del botón"
                  value={draft.ticketButtonLabel}
                  maxLength={80}
                  onChange={(event) =>
                    set('ticketButtonLabel', event.target.value)
                  }
                />
                <TextAreaField
                  className="span-2"
                  label="Descripción del panel"
                  value={draft.ticketPanelDescription}
                  maxLength={2000}
                  rows={3}
                  onChange={(event) =>
                    set('ticketPanelDescription', event.target.value)
                  }
                />
                <FieldShell
                  label="Color de acento"
                  hint="Se usa en el panel, la bienvenida y el borde de los embeds. Formato hexadecimal, por ejemplo #b7f36b."
                >
                  <div className="color-field">
                    <ColorPicker
                      label="Elegir color de acento"
                      value={draft.ticketAccentColor}
                      onChange={(hex) => set('ticketAccentColor', hex)}
                    />
                    <input
                      className="input mono"
                      aria-label="Color de acento (hex)"
                      value={draft.ticketAccentColor}
                      maxLength={7}
                      onChange={(event) =>
                        set('ticketAccentColor', event.target.value)
                      }
                    />
                  </div>
                </FieldShell>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Modal de creación"
                description="Lo que la persona completa cuando hace clic en el botón del panel."
              />
              <div className="form-grid">
                <TextField
                  label="Título del modal"
                  hint="Máximo 45 caracteres (límite de Discord)."
                  value={draft.ticketModalTitle}
                  maxLength={45}
                  onChange={(event) =>
                    set('ticketModalTitle', event.target.value)
                  }
                />
                <div className="form-grid two">
                  <TextField
                    label="Etiqueta del asunto"
                    value={draft.ticketSubjectLabel}
                    maxLength={45}
                    onChange={(event) =>
                      set('ticketSubjectLabel', event.target.value)
                    }
                  />
                  <TextField
                    label="Etiqueta de la descripción"
                    value={draft.ticketDescriptionLabel}
                    maxLength={45}
                    onChange={(event) =>
                      set('ticketDescriptionLabel', event.target.value)
                    }
                  />
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Mensaje de entrada al ticket"
                description="Es el primer mensaje dentro del canal privado, junto a los botones de gestión."
              />
              <div className="form-grid">
                <TextField
                  label="Título de bienvenida"
                  value={draft.ticketWelcomeTitle}
                  maxLength={256}
                  onChange={(event) =>
                    set('ticketWelcomeTitle', event.target.value)
                  }
                />
                <TextAreaField
                  label="Descripción de bienvenida"
                  value={draft.ticketWelcomeDescription}
                  maxLength={2000}
                  rows={3}
                  onChange={(event) =>
                    set('ticketWelcomeDescription', event.target.value)
                  }
                />
              </div>
            </Card>
          </div>

          <div className="preview-column">
            <div className="sticky-preview">
              <span className="preview-label">Vista previa del panel</span>
              <DiscordPreview
                embed={{
                  title: draft.ticketPanelTitle,
                  description: draft.ticketPanelDescription,
                  color: draft.ticketAccentColor,
                }}
                buttonLabel={draft.ticketButtonLabel}
              />
              <span className="preview-label">
                Vista previa del mensaje de entrada
              </span>
              <DiscordPreview
                content={`@usuario · ${staffNames}`}
                embed={{
                  title: draft.ticketWelcomeTitle,
                  description: draft.ticketWelcomeDescription,
                  color: draft.ticketAccentColor,
                  fields: [
                    {
                      name: 'Abierto por',
                      value: '@usuario (usuario)',
                      inline: true,
                    },
                    {
                      name: 'Asunto',
                      value: 'Necesito ayuda con mi cuenta',
                      inline: true,
                    },
                    { name: 'Estado', value: 'Sin reclamar', inline: true },
                  ],
                  footerText: 'Ticket #0001',
                }}
              />
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'comportamiento' ? (
        <div className="stack">
          <Card>
            <CardHeader
              title="Reglas de los tickets"
              description="Cuántos puede abrir una misma persona y cómo se nombran los canales."
            />
            <div className="form-grid">
              <TextField
                label="Máximo de tickets abiertos por persona"
                type="number"
                min={1}
                max={10}
                hint="Entre 1 y 10. Si llega al límite, el bot le pide que cierre uno antes de abrir otro."
                value={draft.ticketMaxOpen}
                onChange={(event) => {
                  const value = Number(event.target.value)
                  set(
                    'ticketMaxOpen',
                    Number.isFinite(value)
                      ? Math.min(10, Math.max(1, Math.round(value)))
                      : 1,
                  )
                }}
              />
              <TextField
                label="Prefijo del canal"
                hint="Ejemplo: con «ticket-» el canal se llama ticket-0001-usuario."
                value={draft.ticketPrefix}
                maxLength={20}
                onChange={(event) =>
                  set('ticketPrefix', event.target.value.toLowerCase())
                }
              />
            </div>
            <div className="toggle-stack">
              <Toggle
                checked={draft.ticketDmTranscript}
                onChange={(value) => set('ticketDmTranscript', value)}
                label="Enviar la transcripción por mensaje directo"
                hint="Cuando se cierra el ticket, quien lo abrió recibe una copia del HTML por DM. Si tiene los mensajes cerrados, no pasa nada."
              />
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Comandos personalizados"
              description="El prefijo que antecede a los comandos creados en la sección «Comandos»."
            />
            <div className="form-grid">
              <TextField
                label="Prefijo de comandos"
                hint="De 1 a 3 símbolos, por ejemplo !, ? o . — con «!» el comando «reglas» se usa como !reglas."
                value={draft.commandPrefix}
                maxLength={3}
                onChange={(event) => set('commandPrefix', event.target.value)}
              />
            </div>
          </Card>
        </div>
      ) : null}
    </>
  )
}
