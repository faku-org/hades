import { useRef, useState } from 'react'
import { Plus, Send, Trash } from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { channelLabel, errorText, gql } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import {
  DELETE_EMBED_MESSAGE,
  EMBED_MESSAGES_QUERY,
  SEND_EMBED_MESSAGE,
} from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type { EmbedMessage, EmbedInput } from '../lib/types.ts'
import { DiscordPreview } from '../components/DiscordPreview.tsx'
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

interface FieldDraft {
  key: number
  name: string
  value: string
  inline: boolean
}

interface EmbedForm {
  channelId: string
  content: string
  title: string
  description: string
  color: string
  authorName: string
  authorIconUrl: string
  footerText: string
  footerIconUrl: string
  imageUrl: string
  thumbnailUrl: string
  fields: FieldDraft[]
}

const EMPTY_FORM: EmbedForm = {
  channelId: '',
  content: '',
  title: '',
  description: '',
  color: '#b7f36b',
  authorName: '',
  authorIconUrl: '',
  footerText: '',
  footerIconUrl: '',
  imageUrl: '',
  thumbnailUrl: '',
  fields: [],
}

const STEPS = [
  { id: 'contenido', label: 'Contenido' },
  { id: 'estilo', label: 'Autor, pie e imágenes' },
  { id: 'campos', label: 'Campos' },
]

function payloadTitle(payload: string): string | null {
  try {
    const parsed = JSON.parse(payload) as { embeds?: { title?: string }[] }
    return parsed.embeds?.[0]?.title ?? null
  } catch {
    return null
  }
}

export function EmbedsSection() {
  const { guildId, resources, notify } = usePanel()
  const query = useQuery<{ embedMessages: EmbedMessage[] }>(
    () =>
      gql<{ embedMessages: EmbedMessage[] }>(EMBED_MESSAGES_QUERY, { guildId }),
    [guildId],
  )
  const textChannels = resources.channels.filter(
    (channel) => channel.type === 'text' || channel.type === 'announcement',
  )
  const nextKey = useRef(1)
  const [form, setForm] = useState<EmbedForm>(EMPTY_FORM)
  const [step, setStep] = useState('contenido')
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const set = <K extends keyof EmbedForm>(key: K, value: EmbedForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const addField = () => {
    if (form.fields.length >= 25) return
    set('fields', [
      ...form.fields,
      { key: nextKey.current++, name: '', value: '', inline: false },
    ])
  }

  const updateField = (
    key: number,
    patch: Partial<Omit<FieldDraft, 'key'>>,
  ) => {
    set(
      'fields',
      form.fields.map((field) =>
        field.key === key ? { ...field, ...patch } : field,
      ),
    )
  }

  const removeField = (key: number) => {
    set(
      'fields',
      form.fields.filter((field) => field.key !== key),
    )
  }

  const buildEmbed = (): EmbedInput => ({
    title: form.title.trim() || null,
    description: form.description.trim() || null,
    color: form.color.trim() || null,
    authorName: form.authorName.trim() || null,
    authorIconUrl: form.authorIconUrl.trim() || null,
    footerText: form.footerText.trim() || null,
    footerIconUrl: form.footerIconUrl.trim() || null,
    imageUrl: form.imageUrl.trim() || null,
    thumbnailUrl: form.thumbnailUrl.trim() || null,
    fields: form.fields
      .filter((field) => field.name.trim() || field.value.trim())
      .map((field) => ({
        name: field.name.trim(),
        value: field.value.trim(),
        inline: field.inline,
      })),
  })

  const previewEmbed: EmbedInput = buildEmbed()

  const submit = async () => {
    setFormError(null)
    if (!form.channelId)
      return setFormError('Elegí el canal donde enviar el embed.')
    if (form.color.trim() && !/^#[0-9a-fA-F]{6}$/.test(form.color.trim())) {
      return setFormError('El color debe ser hexadecimal, por ejemplo #b7f36b.')
    }
    const fields = form.fields.filter(
      (field) => field.name.trim() || field.value.trim(),
    )
    if (fields.some((field) => !field.name.trim() || !field.value.trim())) {
      return setFormError(
        'Cada campo necesita nombre y valor (o borralo si no lo vas a usar).',
      )
    }
    const hasEmbed = Boolean(
      form.title.trim() ||
      form.description.trim() ||
      form.authorName.trim() ||
      form.imageUrl.trim() ||
      fields.length > 0,
    )
    if (!hasEmbed) {
      return setFormError(
        'El embed necesita al menos un título, una descripción, un autor, una imagen o un campo.',
      )
    }
    setSending(true)
    try {
      await gql(SEND_EMBED_MESSAGE, {
        guildId,
        input: {
          channelId: form.channelId,
          content: form.content.trim() || null,
          embed: buildEmbed(),
        },
      })
      notify('Embed enviado a Discord.', 'success')
      await query.refetch()
      setForm((current) => ({ ...EMPTY_FORM, channelId: current.channelId }))
      setStep('contenido')
    } catch (error) {
      const message = errorText(error)
      setFormError(message)
      notify(message, 'error')
    } finally {
      setSending(false)
    }
  }

  const remove = async (record: EmbedMessage) => {
    try {
      await gql(DELETE_EMBED_MESSAGE, { guildId, id: record.id })
      notify('Embed eliminado de Discord y del historial.', 'success')
      await query.refetch()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  const history = query.data?.embedMessages ?? []

  return (
    <>
      <SectionHeader
        title="Embeds"
        description="Armá mensajes con embeds y publicalos en cualquier canal. La vista previa imita cómo se ven en Discord."
      />

      <div className="split">
        <Card>
          <CardHeader
            title="Nuevo embed"
            description="Completá los pasos y revisá la vista previa antes de enviar."
          />
          <div className="toolbar">
            <Tabs
              tabs={STEPS}
              value={step}
              onChange={setStep}
              label="Pasos del editor de embed"
            />
          </div>

          {step === 'contenido' ? (
            <div className="form-grid">
              <SelectField
                label="Canal"
                placeholder="Elegí un canal"
                options={textChannels.map((channel) => ({
                  value: channel.id,
                  label: `#${channel.name}`,
                }))}
                value={form.channelId}
                onChange={(event) => set('channelId', event.target.value)}
              />
              <TextAreaField
                label="Texto del mensaje (opcional)"
                hint="Va arriba del embed, como un mensaje normal. Podés mencionar usuarios o roles escribiéndolos."
                rows={2}
                maxLength={2000}
                value={form.content}
                onChange={(event) => set('content', event.target.value)}
              />
              <TextField
                label="Título del embed"
                maxLength={256}
                value={form.title}
                onChange={(event) => set('title', event.target.value)}
              />
              <TextAreaField
                label="Descripción del embed"
                maxLength={4096}
                rows={5}
                value={form.description}
                onChange={(event) => set('description', event.target.value)}
              />
              <FieldShell
                label="Color"
                hint="Hex de 6 dígitos. Pinta la barra lateral del embed."
              >
                <div className="color-field">
                  <input
                    type="color"
                    className="color-picker"
                    aria-label="Elegir color del embed"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(form.color)
                        ? form.color
                        : '#b7f36b'
                    }
                    onChange={(event) => set('color', event.target.value)}
                  />
                  <input
                    className="input mono"
                    aria-label="Color del embed (hex)"
                    value={form.color}
                    maxLength={7}
                    onChange={(event) => set('color', event.target.value)}
                  />
                </div>
              </FieldShell>
            </div>
          ) : null}

          {step === 'estilo' ? (
            <div className="form-grid">
              <div className="form-grid two">
                <TextField
                  label="Autor (opcional)"
                  maxLength={256}
                  value={form.authorName}
                  onChange={(event) => set('authorName', event.target.value)}
                />
                <TextField
                  label="URL del icono del autor"
                  placeholder="https://..."
                  value={form.authorIconUrl}
                  onChange={(event) => set('authorIconUrl', event.target.value)}
                />
              </div>
              <div className="form-grid two">
                <TextField
                  label="Pie del embed (opcional)"
                  maxLength={2048}
                  value={form.footerText}
                  onChange={(event) => set('footerText', event.target.value)}
                />
                <TextField
                  label="URL del icono del pie"
                  placeholder="https://..."
                  value={form.footerIconUrl}
                  onChange={(event) => set('footerIconUrl', event.target.value)}
                />
              </div>
              <div className="form-grid two">
                <TextField
                  label="Imagen principal"
                  placeholder="https://..."
                  hint="Se muestra abajo del contenido, a lo ancho."
                  value={form.imageUrl}
                  onChange={(event) => set('imageUrl', event.target.value)}
                />
                <TextField
                  label="Miniatura"
                  placeholder="https://..."
                  hint="Se muestra arriba a la derecha, como un logo."
                  value={form.thumbnailUrl}
                  onChange={(event) => set('thumbnailUrl', event.target.value)}
                />
              </div>
            </div>
          ) : null}

          {step === 'campos' ? (
            <div className="form-grid">
              <FieldShell
                label="Campos del embed"
                hint="Hasta 25 campos. Los campos «en línea» se acomodan en columnas; los demás van uno debajo del otro."
              >
                {form.fields.length === 0 ? (
                  <div className="mini-empty">
                    Todavía no agregaste campos. Por ejemplo: «Horario» →
                    «Sábados 21:00».
                  </div>
                ) : (
                  <div className="field-rows">
                    {form.fields.map((field, index) => (
                      <div className="field-row" key={field.key}>
                        <div className="field-row-grid">
                          <input
                            className="input"
                            aria-label={`Nombre del campo ${index + 1}`}
                            placeholder="Nombre"
                            maxLength={256}
                            value={field.name}
                            onChange={(event) =>
                              updateField(field.key, {
                                name: event.target.value,
                              })
                            }
                          />
                          <input
                            className="input"
                            aria-label={`Valor del campo ${index + 1}`}
                            placeholder="Valor"
                            maxLength={1024}
                            value={field.value}
                            onChange={(event) =>
                              updateField(field.key, {
                                value: event.target.value,
                              })
                            }
                          />
                        </div>
                        <div className="field-row-foot">
                          <label className="checkbox-inline">
                            <input
                              type="checkbox"
                              checked={field.inline}
                              onChange={(event) =>
                                updateField(field.key, {
                                  inline: event.target.checked,
                                })
                              }
                            />
                            <span>En línea</span>
                          </label>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Quitar campo ${index + 1}`}
                            title="Quitar campo"
                            onClick={() => removeField(field.key)}
                          >
                            <Trash size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </FieldShell>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Plus size={14} />}
                  onClick={addField}
                  disabled={form.fields.length >= 25}
                >
                  Agregar campo
                </Button>
              </div>
            </div>
          ) : null}

          {formError ? (
            <p className="form-error" role="alert">
              {formError}
            </p>
          ) : null}
          <div className="form-actions form-actions-split">
            <Button
              variant="primary"
              icon={<Send size={15} />}
              busy={sending}
              onClick={submit}
            >
              Enviar embed
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setForm((current) => ({
                  ...EMPTY_FORM,
                  channelId: current.channelId,
                }))
                setFormError(null)
              }}
            >
              Limpiar
            </Button>
          </div>
        </Card>

        <div className="preview-column">
          <div className="sticky-preview">
            <span className="preview-label">Vista previa en Discord</span>
            <DiscordPreview content={form.content} embed={previewEmbed} />
          </div>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Embeds enviados"
          description={`${history.length} mensaje(s) enviados desde el panel.`}
        />
        {query.loading && !query.data ? (
          <div className="skeleton skeleton-block" />
        ) : query.error && !query.data ? (
          <ErrorBlock message={query.error} onRetry={query.refetch} />
        ) : history.length === 0 ? (
          <EmptyState
            icon={<Send size={20} />}
            title="Todavía no enviaste embeds"
          >
            Cuando envíes uno, queda listado acá con su canal y fecha para que
            puedas rastrearlo o eliminarlo.
          </EmptyState>
        ) : (
          <ul className="item-list">
            {history.map((record) => (
              <li key={record.id} className="item-row">
                <span className="item-icon" aria-hidden="true">
                  <Send size={16} />
                </span>
                <div className="item-body">
                  <div className="item-title-line">
                    <strong>
                      {record.title ??
                        payloadTitle(record.payload) ??
                        'Embed sin título'}
                    </strong>
                    <Pill tone="info">
                      {channelLabel(resources.channels, record.channelId)}
                    </Pill>
                  </div>
                  {record.content ? <p>{record.content}</p> : null}
                  <span className="item-meta">
                    Enviado {formatDateTime(record.createdAt)} · mensaje{' '}
                    <code>{record.messageId}</code>
                  </span>
                </div>
                <InlineConfirm
                  label="Eliminar"
                  confirmLabel="¿Eliminar de Discord?"
                  onConfirm={() => remove(record)}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}
