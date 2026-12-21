import { useState } from 'react'
import { Clock, Send } from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { channelLabel, errorText, gql } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import {
  CANCEL_SCHEDULED_MESSAGE,
  CREATE_SCHEDULED_MESSAGE,
  SCHEDULED_MESSAGES_QUERY,
} from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type {
  CreateScheduledMessageInput,
  ScheduledMessage,
} from '../lib/types.ts'
import { ColorPicker } from '../components/ColorPicker.tsx'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  FieldShell,
  InlineConfirm,
  Pill,
  SectionHeader,
  SelectField,
  Tabs,
  TextAreaField,
  TextField,
} from '../components/ui.tsx'

type PillTone = 'neutral' | 'accent' | 'danger' | 'warning' | 'success' | 'info'

const STATUS_META: Record<string, { label: string; tone: PillTone }> = {
  pending: { label: 'Programado', tone: 'info' },
  sent: { label: 'Enviado', tone: 'success' },
  cancelled: { label: 'Cancelado', tone: 'neutral' },
  failed: { label: 'Fallido', tone: 'danger' },
}

function statusMeta(status: string): { label: string; tone: PillTone } {
  return STATUS_META[status] ?? { label: status, tone: 'neutral' }
}

export function ScheduledSection() {
  const { guildId, resources, notify } = usePanel()
  const [tab, setTab] = useState('lista')
  const query = useQuery<{ scheduledMessages: ScheduledMessage[] }>(
    () =>
      gql<{ scheduledMessages: ScheduledMessage[] }>(SCHEDULED_MESSAGES_QUERY, {
        guildId,
      }),
    [guildId],
    { pollMs: 10000 },
  )
  const messages = query.data?.scheduledMessages ?? []

  const [channelId, setChannelId] = useState('')
  const [content, setContent] = useState('')
  const [embedTitle, setEmbedTitle] = useState('')
  const [embedDescription, setEmbedDescription] = useState('')
  const [embedColor, setEmbedColor] = useState('')
  const [sendAt, setSendAt] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const textChannels = resources.channels.filter(
    (channel) => channel.type === 'text' || channel.type === 'announcement',
  )
  const channelOptions = textChannels.map((channel) => ({
    value: channel.id,
    label: `#${channel.name}`,
  }))

  const resetForm = () => {
    setChannelId('')
    setContent('')
    setEmbedTitle('')
    setEmbedDescription('')
    setEmbedColor('')
    setSendAt('')
    setFormError(null)
  }

  const submit = async () => {
    setFormError(null)
    if (!channelId)
      return setFormError('Elegí el canal donde se publica el mensaje.')
    if (!content.trim())
      return setFormError('Escribí el contenido del mensaje.')
    if (!sendAt) return setFormError('Elegí la fecha y hora de envío.')
    const date = new Date(sendAt)
    if (Number.isNaN(date.getTime())) {
      return setFormError('La fecha y hora no son válidas.')
    }
    if (date.getTime() <= Date.now()) {
      return setFormError('La fecha y hora de envío tiene que ser futura.')
    }
    const input: CreateScheduledMessageInput = {
      channelId,
      content: content.trim(),
      embedTitle: embedTitle.trim() || null,
      embedDescription: embedDescription.trim() || null,
      embedColor: embedColor.trim() || null,
      sendAt: date.toISOString(),
    }
    setSaving(true)
    try {
      await gql<{ createScheduledMessage: ScheduledMessage }>(
        CREATE_SCHEDULED_MESSAGE,
        { guildId, input },
      )
      notify(
        `Mensaje programado para ${formatDateTime(input.sendAt)}.`,
        'success',
      )
      resetForm()
      setTab('lista')
      await query.refetch()
    } catch (error) {
      const message = errorText(error)
      setFormError(message)
      notify(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const cancelMessage = async (message: ScheduledMessage) => {
    try {
      await gql<{ cancelScheduledMessage: ScheduledMessage }>(
        CANCEL_SCHEDULED_MESSAGE,
        { guildId, id: message.id },
      )
      notify('Envío cancelado.', 'success')
      await query.refetch()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  return (
    <>
      <SectionHeader
        title="Mensajes programados"
        description="Mensajes y embeds que Hades publica automáticamente en un canal a la fecha y hora que elijas."
        actions={
          <Button
            variant="secondary"
            size="sm"
            busy={query.loading}
            onClick={query.refetch}
          >
            Actualizar
          </Button>
        }
      />

      <div className="toolbar">
        <Tabs
          tabs={[
            { id: 'lista', label: 'Programados', count: messages.length },
            { id: 'nuevo', label: 'Nuevo mensaje' },
          ]}
          value={tab}
          onChange={setTab}
          label="Secciones de mensajes programados"
        />
      </div>

      {tab === 'lista' ? (
        <Card>
          <CardHeader
            title="Próximos envíos"
            description="Se actualiza solo cada 10 segundos. Podés cancelar los que todavía no se enviaron."
          />
          {query.loading && !query.data ? (
            <div className="skeleton skeleton-block" />
          ) : query.error && !query.data ? (
            <ErrorBlock message={query.error} onRetry={query.refetch} />
          ) : messages.length === 0 ? (
            <EmptyState
              icon={<Clock size={20} />}
              title="Todavía no hay mensajes programados"
            >
              Creá el primero en «Nuevo mensaje». El bot lo publica en el canal
              elegido cuando llega la fecha y hora indicadas.
            </EmptyState>
          ) : (
            <ul className="item-list">
              {messages.map((message) => {
                const meta = statusMeta(message.status)
                const hasEmbed = Boolean(
                  message.embedTitle || message.embedDescription,
                )
                return (
                  <li key={message.id} className="item-row item-row-top">
                    <span className="item-icon" aria-hidden="true">
                      <Clock size={17} aria-hidden="true" />
                    </span>
                    <div className="item-body">
                      <div className="item-title-line">
                        <Pill tone={meta.tone}>{meta.label}</Pill>
                        <strong>
                          {channelLabel(resources.channels, message.channelId)}
                        </strong>
                      </div>
                      <p>{message.content}</p>
                      {hasEmbed ? (
                        <p className="item-meta">
                          Embed
                          {message.embedTitle ? `: ${message.embedTitle}` : ''}
                          {message.embedDescription
                            ? ` — ${message.embedDescription}`
                            : ''}
                        </p>
                      ) : null}
                      <span className="item-meta">
                        Se envía {formatDateTime(message.sendAt)} · Creado por{' '}
                        {message.createdByTag}
                        {message.sentAt
                          ? ` · Enviado ${formatDateTime(message.sentAt)}`
                          : ''}
                      </span>
                    </div>
                    {message.status === 'pending' ? (
                      <div className="item-actions">
                        <InlineConfirm
                          label="Cancelar envío"
                          confirmLabel="¿Cancelar mensaje?"
                          onConfirm={() => cancelMessage(message)}
                        />
                      </div>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      ) : null}

      {tab === 'nuevo' ? (
        <Card>
          <CardHeader
            title="Programar un mensaje"
            description="El bot lo publica en el canal elegido a la hora indicada. Podés incluir un embed opcional con título, descripción y color."
          />
          <div className="form-grid">
            <div className="form-grid two">
              <SelectField
                label="Canal"
                placeholder="Elegí un canal"
                options={channelOptions}
                value={channelId}
                onChange={setChannelId}
              />
              <TextField
                label="Fecha y hora de envío"
                type="datetime-local"
                step={60}
                hint="Se envía en tu zona horaria local."
                value={sendAt}
                onChange={(event) => setSendAt(event.target.value)}
              />
            </div>
            <TextAreaField
              label="Contenido del mensaje"
              rows={4}
              maxLength={2000}
              placeholder="Escribí el mensaje que se va a publicar."
              hint="Obligatorio. Se publica tal cual, con las menciones que escribas."
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
            <div className="form-grid two">
              <TextField
                label="Título del embed (opcional)"
                maxLength={256}
                placeholder="Aviso importante"
                value={embedTitle}
                onChange={(event) => setEmbedTitle(event.target.value)}
              />
              <FieldShell
                label="Color del embed (opcional)"
                hint="Se usa si el mensaje lleva embed."
              >
                <div className="color-field">
                  <ColorPicker
                    label="Elegir color del embed"
                    value={embedColor || '#b7f36b'}
                    onChange={setEmbedColor}
                  />
                  <input
                    className="input mono"
                    aria-label="Color del embed (hex)"
                    value={embedColor}
                    maxLength={7}
                    placeholder="Sin color"
                    onChange={(event) => setEmbedColor(event.target.value)}
                  />
                </div>
              </FieldShell>
            </div>
            <TextAreaField
              label="Descripción del embed (opcional)"
              rows={3}
              maxLength={2000}
              placeholder="Detalle que acompaña al título dentro del embed."
              value={embedDescription}
              onChange={(event) => setEmbedDescription(event.target.value)}
            />
          </div>
          {formError ? (
            <p className="form-error" role="alert">
              {formError}
            </p>
          ) : null}
          <div className="form-actions">
            <Button
              variant="primary"
              icon={<Send size={15} aria-hidden="true" />}
              busy={saving}
              onClick={() => void submit()}
            >
              Programar mensaje
            </Button>
            <Button variant="ghost" disabled={saving} onClick={resetForm}>
              Limpiar
            </Button>
          </div>
        </Card>
      ) : null}
    </>
  )
}
