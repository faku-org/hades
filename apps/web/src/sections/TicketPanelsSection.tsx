import { useState } from 'react'
import { MessageSquareText, Plus, Send, Trash } from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { channelLabel, errorText, gql } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import {
  DELETE_TICKET_PANEL,
  SEND_TICKET_PANEL,
  TICKET_PANELS_QUERY,
} from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type { TicketPanel } from '../lib/types.ts'
import { DiscordPreview } from '../components/DiscordPreview.tsx'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  FieldShell,
  InlineConfirm,
  SectionHeader,
  SelectField,
  TextAreaField,
  TextField,
} from '../components/ui.tsx'

export function TicketPanelsSection() {
  const { guildId, resources, settings, notify } = usePanel()
  const query = useQuery<{ ticketPanels: TicketPanel[] }>(
    () =>
      gql<{ ticketPanels: TicketPanel[] }>(TICKET_PANELS_QUERY, { guildId }),
    [guildId],
  )
  const textChannels = resources.channels.filter(
    (channel) => channel.type === 'text' || channel.type === 'announcement',
  )
  const [channelId, setChannelId] = useState('')
  const [title, setTitle] = useState(settings.ticketPanelTitle)
  const [description, setDescription] = useState(
    settings.ticketPanelDescription,
  )
  const [buttonLabel, setButtonLabel] = useState(settings.ticketButtonLabel)
  const [accentColor, setAccentColor] = useState(settings.ticketAccentColor)
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const useSavedTexts = () => {
    setTitle(settings.ticketPanelTitle)
    setDescription(settings.ticketPanelDescription)
    setButtonLabel(settings.ticketButtonLabel)
    setAccentColor(settings.ticketAccentColor)
    setFormError(null)
  }

  const submit = async () => {
    setFormError(null)
    if (!channelId)
      return setFormError('Elegí el canal donde publicar el panel.')
    if (!title.trim()) return setFormError('El título no puede quedar vacío.')
    if (!description.trim())
      return setFormError('La descripción no puede quedar vacía.')
    if (!buttonLabel.trim()) return setFormError('El botón necesita un texto.')
    if (!/^#[0-9a-fA-F]{6}$/.test(accentColor.trim()))
      return setFormError('El color debe ser hexadecimal, por ejemplo #b7f36b.')
    setSending(true)
    try {
      await gql(SEND_TICKET_PANEL, {
        guildId,
        input: {
          channelId,
          title: title.trim(),
          description: description.trim(),
          buttonLabel: buttonLabel.trim(),
          accentColor: accentColor.trim(),
        },
      })
      notify('Panel de tickets enviado a Discord.', 'success')
      await query.refetch()
    } catch (error) {
      const message = errorText(error)
      setFormError(message)
      notify(message, 'error')
    } finally {
      setSending(false)
    }
  }

  const remove = async (panel: TicketPanel) => {
    try {
      await gql(DELETE_TICKET_PANEL, { guildId, id: panel.id })
      notify('Panel eliminado de Discord y del panel.', 'success')
      await query.refetch()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  const panels = query.data?.ticketPanels ?? []

  return (
    <>
      <SectionHeader
        title="Paneles de tickets"
        description="Publicá el mensaje con el botón que abre el modal de tickets. Podés tener varios paneles en distintos canales."
      />

      <div className="split">
        <Card>
          <CardHeader
            title="Nuevo panel"
            description="Se envía un mensaje nuevo con un embed y un botón. Los tickets abiertos desde cualquier panel usan la misma configuración."
            actions={
              <Button variant="ghost" size="sm" onClick={useSavedTexts}>
                Usar textos guardados
              </Button>
            }
          />
          <div className="form-grid">
            <SelectField
              label="Canal"
              placeholder="Elegí un canal"
              options={textChannels.map((channel) => ({
                value: channel.id,
                label: `#${channel.name}`,
              }))}
              value={channelId}
              onChange={(event) => setChannelId(event.target.value)}
            />
            <TextField
              label="Título"
              value={title}
              maxLength={256}
              onChange={(event) => setTitle(event.target.value)}
            />
            <TextAreaField
              label="Descripción"
              value={description}
              maxLength={2000}
              rows={3}
              onChange={(event) => setDescription(event.target.value)}
            />
            <div className="form-grid two">
              <TextField
                label="Texto del botón"
                value={buttonLabel}
                maxLength={80}
                onChange={(event) => setButtonLabel(event.target.value)}
              />
              <FieldShell label="Color de acento">
                <div className="color-field">
                  <input
                    type="color"
                    className="color-picker"
                    aria-label="Elegir color de acento"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(accentColor)
                        ? accentColor
                        : '#b7f36b'
                    }
                    onChange={(event) => setAccentColor(event.target.value)}
                  />
                  <input
                    className="input mono"
                    aria-label="Color de acento (hex)"
                    value={accentColor}
                    maxLength={7}
                    onChange={(event) => setAccentColor(event.target.value)}
                  />
                </div>
              </FieldShell>
            </div>
          </div>
          {formError ? (
            <p className="form-error" role="alert">
              {formError}
            </p>
          ) : null}
          <div className="form-actions">
            <Button
              variant="primary"
              icon={<Send size={15} />}
              busy={sending}
              onClick={submit}
            >
              Enviar panel
            </Button>
          </div>
        </Card>

        <div className="preview-column">
          <div className="sticky-preview">
            <span className="preview-label">Vista previa</span>
            <DiscordPreview
              embed={{ title, description, color: accentColor }}
              buttonLabel={buttonLabel}
            />
          </div>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Paneles publicados"
          description={`${panels.length} panel(es) enviados desde el panel.`}
        />
        {query.loading && !query.data ? (
          <div className="skeleton skeleton-block" />
        ) : query.error && !query.data ? (
          <ErrorBlock message={query.error} onRetry={query.refetch} />
        ) : panels.length === 0 ? (
          <EmptyState
            icon={<MessageSquareText size={20} />}
            title="Todavía no publicaste ningún panel"
          >
            Completá el formulario de arriba y enviá el primero al canal donde
            la comunidad pide ayuda.
          </EmptyState>
        ) : (
          <ul className="item-list">
            {panels.map((panel) => (
              <li key={panel.id} className="item-row">
                <span className="item-icon" aria-hidden="true">
                  <MessageSquareText size={17} />
                </span>
                <div className="item-body">
                  <strong>{panel.title}</strong>
                  <p>{panel.description}</p>
                  <span className="item-meta">
                    {channelLabel(resources.channels, panel.channelId)} ·{' '}
                    {formatDateTime(panel.createdAt)} · mensaje{' '}
                    <code>{panel.messageId}</code>
                  </span>
                </div>
                <span
                  className="color-chip"
                  style={{ background: panel.accentColor }}
                  title={panel.accentColor}
                />
                <InlineConfirm
                  label="Eliminar"
                  confirmLabel="¿Eliminar panel?"
                  icon={<Trash size={14} />}
                  onConfirm={() => remove(panel)}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="hint-row">
        <Plus size={14} aria-hidden="true" />
        <span>
          Después de enviar un panel, abrilo en Discord y probá el botón «
          {settings.ticketButtonLabel}» con una cuenta que no sea staff para
          verificar permisos y textos.
        </span>
      </div>
    </>
  )
}
