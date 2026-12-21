import { useEffect, useState } from 'react'
import {
  ArrowDownToLine,
  Copy,
  FileText,
  Link,
  MessageCircle,
  Plus,
  Tag,
} from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { errorText, gql } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import {
  ADD_TRANSCRIPT_MARKER,
  ADD_TRANSCRIPT_REFERENCE,
  CREATE_TRANSCRIPT_SHARE,
  DELETE_TRANSCRIPT_MARKER,
  DELETE_TRANSCRIPT_REFERENCE,
  TRANSCRIPT_DETAIL_QUERY,
  TRANSCRIPTS_QUERY,
} from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type {
  Transcript,
  TranscriptDetail,
  TranscriptMarker,
  TranscriptReference,
  TranscriptShare,
} from '../lib/types.ts'
import { MessageCard } from '../components/MessageCard.tsx'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  InlineConfirm,
  Pill,
  SectionHeader,
  SelectField,
  Tabs,
  TextField,
} from '../components/ui.tsx'

const SHARE_DAYS = [
  { value: '1', label: '1 día' },
  { value: '7', label: '7 días' },
  { value: '30', label: '30 días' },
]

function ticketLabel(number: number): string {
  return `#${String(number).padStart(4, '0')}`
}

function TranscriptViewer({ transcriptId }: { transcriptId: string }) {
  const { guildId, notify } = usePanel()
  const detailQuery = useQuery<{ transcriptDetail: TranscriptDetail | null }>(
    () =>
      gql<{ transcriptDetail: TranscriptDetail | null }>(
        TRANSCRIPT_DETAIL_QUERY,
        { guildId, transcriptId },
      ),
    [guildId, transcriptId],
  )
  const [tab, setTab] = useState('messages')

  const [markerForm, setMarkerForm] = useState<{
    messageIndex: number
    label: string
    note: string
  } | null>(null)
  const [markerError, setMarkerError] = useState<string | null>(null)
  const [markerSaving, setMarkerSaving] = useState(false)

  const [referenceNumber, setReferenceNumber] = useState('')
  const [referenceNote, setReferenceNote] = useState('')
  const [referenceError, setReferenceError] = useState<string | null>(null)
  const [referenceSaving, setReferenceSaving] = useState(false)

  const [shareDays, setShareDays] = useState('7')
  const [shareError, setShareError] = useState<string | null>(null)
  const [shareBusy, setShareBusy] = useState(false)

  const detail = detailQuery.data?.transcriptDetail ?? null
  const transcript = detail?.transcript ?? null
  const messages = detail?.messages ?? []
  const markers = detail?.markers ?? []
  const references = detail?.references ?? []
  const shares = detail?.shares ?? []

  const refetchDetail = async () => {
    await detailQuery.refetch()
  }

  const jumpToMessage = (messageIndex: number) => {
    setTab('messages')
    window.setTimeout(() => {
      document
        .getElementById(`transcript-message-${messageIndex}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 60)
  }

  const openMarkerForm = (messageIndex: number) => {
    setMarkerForm({ messageIndex, label: '', note: '' })
    setMarkerError(null)
  }

  const addMarker = async () => {
    if (!markerForm) return
    setMarkerError(null)
    if (!markerForm.label.trim()) {
      return setMarkerError('Escribí una etiqueta para la marca.')
    }
    setMarkerSaving(true)
    try {
      await gql<{ addTranscriptMarker: TranscriptMarker }>(
        ADD_TRANSCRIPT_MARKER,
        {
          guildId,
          transcriptId,
          messageIndex: markerForm.messageIndex,
          label: markerForm.label.trim(),
          note: markerForm.note.trim() || null,
        },
      )
      notify('Marca agregada a la transcripción.', 'success')
      setMarkerForm(null)
      await refetchDetail()
    } catch (error) {
      const message = errorText(error)
      setMarkerError(message)
      notify(message, 'error')
    } finally {
      setMarkerSaving(false)
    }
  }

  const deleteMarker = async (marker: TranscriptMarker) => {
    try {
      await gql<{ deleteTranscriptMarker: boolean }>(DELETE_TRANSCRIPT_MARKER, {
        guildId,
        id: marker.id,
      })
      notify('Marca eliminada.', 'success')
      await refetchDetail()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  const addReference = async () => {
    setReferenceError(null)
    const target = Number(referenceNumber)
    if (!Number.isInteger(target) || target < 1) {
      return setReferenceError('Escribí el número de ticket, por ejemplo 123.')
    }
    setReferenceSaving(true)
    try {
      await gql<{ addTranscriptReference: TranscriptReference }>(
        ADD_TRANSCRIPT_REFERENCE,
        {
          guildId,
          transcriptId,
          targetTicketNumber: target,
          note: referenceNote.trim() || null,
        },
      )
      notify(`Referencia al ticket ${ticketLabel(target)} agregada.`, 'success')
      setReferenceNumber('')
      setReferenceNote('')
      await refetchDetail()
    } catch (error) {
      const message = errorText(error)
      setReferenceError(message)
      notify(message, 'error')
    } finally {
      setReferenceSaving(false)
    }
  }

  const deleteReference = async (reference: TranscriptReference) => {
    try {
      await gql<{ deleteTranscriptReference: boolean }>(
        DELETE_TRANSCRIPT_REFERENCE,
        { guildId, id: reference.id },
      )
      notify('Referencia eliminada.', 'success')
      await refetchDetail()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  const createShare = async () => {
    setShareError(null)
    setShareBusy(true)
    try {
      await gql<{ createTranscriptShare: TranscriptShare }>(
        CREATE_TRANSCRIPT_SHARE,
        { guildId, transcriptId, days: Number(shareDays) },
      )
      notify('Enlace para compartir creado.', 'success')
      await refetchDetail()
    } catch (error) {
      const message = errorText(error)
      setShareError(message)
      notify(message, 'error')
    } finally {
      setShareBusy(false)
    }
  }

  const copyShare = async (url: string) => {
    if (!navigator.clipboard?.writeText) {
      notify('El portapapeles no está disponible en este navegador.', 'error')
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      notify('Enlace copiado al portapapeles.', 'success')
    } catch (error) {
      notify(`No se pudo copiar: ${errorText(error)}`, 'error')
    }
  }

  if (detailQuery.loading && !detailQuery.data) {
    return (
      <Card className="transcript-viewer">
        <div className="skeleton skeleton-block" />
      </Card>
    )
  }
  if (detailQuery.error && !detailQuery.data) {
    return (
      <Card className="transcript-viewer">
        <ErrorBlock message={detailQuery.error} onRetry={detailQuery.refetch} />
      </Card>
    )
  }
  if (!detail || !transcript) {
    return (
      <Card className="transcript-viewer">
        <EmptyState
          icon={<FileText size={20} aria-hidden="true" />}
          title="No se encontró la transcripción"
        >
          Elegí otra transcripción de la lista o actualizá la página.
        </EmptyState>
      </Card>
    )
  }

  return (
    <Card className="transcript-viewer">
      <CardHeader
        title={`Ticket ${ticketLabel(transcript.ticketNumber)} · ${transcript.subject}`}
        description={`Generada ${formatDateTime(transcript.createdAt)} · ${messages.length} mensaje(s) · ${transcript.fileName}`}
        actions={
          <>
            <a
              className="btn btn-secondary btn-sm"
              href={transcript.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FileText size={14} aria-hidden="true" />
              Abrir original
            </a>
            <a
              className="btn btn-secondary btn-sm"
              href={`${transcript.url}?download=1`}
              download
            >
              <ArrowDownToLine size={14} aria-hidden="true" />
              Descargar
            </a>
          </>
        }
      />

      <div className="toolbar">
        <Tabs
          tabs={[
            { id: 'messages', label: 'Mensajes', count: messages.length },
            { id: 'markers', label: 'Marcas', count: markers.length },
            {
              id: 'references',
              label: 'Referencias',
              count: references.length,
            },
            { id: 'share', label: 'Compartir', count: shares.length },
          ]}
          value={tab}
          onChange={setTab}
          label="Contenido de la transcripción"
        />
      </div>

      {tab === 'messages' ? (
        <div className="stack">
          {markers.length > 0 ? (
            <div className="marker-bar">
              {markers.map((marker) => (
                <button
                  key={marker.id}
                  type="button"
                  className="marker-chip"
                  onClick={() => jumpToMessage(marker.messageIndex)}
                >
                  <Tag size={13} aria-hidden="true" />
                  {marker.label} · Mensaje {marker.messageIndex + 1}
                </button>
              ))}
            </div>
          ) : null}
          {messages.length === 0 ? (
            <EmptyState
              icon={<MessageCircle size={20} aria-hidden="true" />}
              title="La transcripción no tiene mensajes"
            >
              El archivo original puede tener el detalle completo.
            </EmptyState>
          ) : (
            <div className="message-list">
              {messages.map((message, index) => {
                const messageMarkers = markers.filter(
                  (marker) => marker.messageIndex === index,
                )
                const editing = markerForm?.messageIndex === index
                return (
                  <MessageCard
                    key={`${message.timestamp}-${index}`}
                    id={`transcript-message-${index}`}
                    message={message}
                    highlighted={messageMarkers.length > 0}
                    action={
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openMarkerForm(index)}
                      >
                        Marcar
                      </Button>
                    }
                  >
                    {messageMarkers.length > 0 ? (
                      <div className="marker-tags">
                        {messageMarkers.map((marker) => (
                          <Pill key={marker.id} tone="warning">
                            {marker.label}
                          </Pill>
                        ))}
                      </div>
                    ) : null}
                    {editing && markerForm ? (
                      <div className="marker-form">
                        <div className="form-grid two">
                          <TextField
                            label="Etiqueta"
                            maxLength={80}
                            placeholder="Ej: respuesta útil"
                            value={markerForm.label}
                            onChange={(event) =>
                              setMarkerForm({
                                ...markerForm,
                                label: event.target.value,
                              })
                            }
                          />
                          <TextField
                            label="Nota (opcional)"
                            maxLength={280}
                            placeholder="Detalle para revisar después"
                            value={markerForm.note}
                            onChange={(event) =>
                              setMarkerForm({
                                ...markerForm,
                                note: event.target.value,
                              })
                            }
                          />
                        </div>
                        {markerError ? (
                          <p className="form-error" role="alert">
                            {markerError}
                          </p>
                        ) : null}
                        <div className="form-actions">
                          <Button
                            variant="primary"
                            size="sm"
                            busy={markerSaving}
                            onClick={() => void addMarker()}
                          >
                            Guardar marca
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={markerSaving}
                            onClick={() => {
                              setMarkerForm(null)
                              setMarkerError(null)
                            }}
                          >
                            Cancelar
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </MessageCard>
                )
              })}
            </div>
          )}
        </div>
      ) : null}

      {tab === 'markers' ? (
        <div className="stack">
          <p className="card-description">
            Las marcas señalan mensajes importantes. Desde la pestaña «Mensajes»
            podés marcar cualquier mensaje con una etiqueta y una nota opcional.
          </p>
          {markers.length === 0 ? (
            <EmptyState
              icon={<Tag size={20} aria-hidden="true" />}
              title="Todavía no hay marcas"
            >
              Abrí «Mensajes» y usá el botón «Marcar» en el mensaje que quieras
              destacar.
            </EmptyState>
          ) : (
            <ul className="item-list">
              {markers.map((marker) => (
                <li key={marker.id} className="item-row item-row-top">
                  <span className="item-icon" aria-hidden="true">
                    <Tag size={17} aria-hidden="true" />
                  </span>
                  <div className="item-body">
                    <div className="item-title-line">
                      <strong>{marker.label}</strong>
                      <Pill tone="neutral">
                        Mensaje {marker.messageIndex + 1}
                      </Pill>
                    </div>
                    {marker.note ? <p>{marker.note}</p> : null}
                    <span className="item-meta">
                      Creada por {marker.createdByTag} ·{' '}
                      {formatDateTime(marker.createdAt)}
                    </span>
                  </div>
                  <div className="item-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => jumpToMessage(marker.messageIndex)}
                    >
                      Ver mensaje
                    </Button>
                    <InlineConfirm
                      label="Eliminar"
                      confirmLabel="¿Eliminar marca?"
                      onConfirm={() => deleteMarker(marker)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {tab === 'references' ? (
        <div className="stack">
          <div className="hint-card">
            <strong>Referenciar otro ticket</strong>
            <p className="card-description">
              Vinculá esta transcripción con otro ticket para encontrar el
              historial relacionado.
            </p>
            <div className="form-grid two">
              <TextField
                label="Número de ticket"
                type="number"
                min={1}
                step={1}
                placeholder="123"
                value={referenceNumber}
                onChange={(event) => setReferenceNumber(event.target.value)}
              />
              <TextField
                label="Nota (opcional)"
                maxLength={280}
                placeholder="Ej: mismo problema de acceso"
                value={referenceNote}
                onChange={(event) => setReferenceNote(event.target.value)}
              />
            </div>
            {referenceError ? (
              <p className="form-error" role="alert">
                {referenceError}
              </p>
            ) : null}
            <div className="form-actions">
              <Button
                variant="secondary"
                icon={<Plus size={14} aria-hidden="true" />}
                busy={referenceSaving}
                onClick={() => void addReference()}
              >
                Agregar referencia
              </Button>
            </div>
          </div>
          {references.length === 0 ? (
            <EmptyState
              icon={<Link size={20} aria-hidden="true" />}
              title="Todavía no hay referencias"
            >
              Agregá el número de otro ticket para relacionarlo con esta
              transcripción.
            </EmptyState>
          ) : (
            <ul className="item-list">
              {references.map((reference) => (
                <li key={reference.id} className="item-row item-row-top">
                  <span className="item-icon" aria-hidden="true">
                    <Link size={17} aria-hidden="true" />
                  </span>
                  <div className="item-body">
                    <div className="item-title-line">
                      <Pill tone="accent">
                        Ticket {ticketLabel(reference.targetTicketNumber)}
                      </Pill>
                    </div>
                    {reference.note ? <p>{reference.note}</p> : null}
                    <span className="item-meta">
                      Creada por {reference.createdByTag} ·{' '}
                      {formatDateTime(reference.createdAt)}
                    </span>
                  </div>
                  <InlineConfirm
                    label="Eliminar"
                    confirmLabel="¿Quitar referencia?"
                    onConfirm={() => deleteReference(reference)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {tab === 'share' ? (
        <div className="stack">
          <div className="hint-card">
            <strong>Compartir transcripción</strong>
            <p className="card-description">
              Cualquiera con el enlace puede ver la transcripción hasta que
              venza. No hace falta que tenga sesión en el panel.
            </p>
            <div className="share-form">
              <SelectField
                label="Duración del enlace"
                options={SHARE_DAYS}
                value={shareDays}
                onChange={setShareDays}
              />
              <Button
                variant="primary"
                icon={<Link size={15} aria-hidden="true" />}
                busy={shareBusy}
                onClick={() => void createShare()}
              >
                Crear enlace
              </Button>
            </div>
            {shareError ? (
              <p className="form-error" role="alert">
                {shareError}
              </p>
            ) : null}
          </div>
          {shares.length === 0 ? (
            <EmptyState
              icon={<Link size={20} aria-hidden="true" />}
              title="Todavía no hay enlaces compartidos"
            >
              Creá un enlace para compartir la transcripción con alguien que no
              tiene acceso al panel.
            </EmptyState>
          ) : (
            <ul className="item-list">
              {shares.map((share) => {
                const fullUrl = `${window.location.origin}${share.url}`
                return (
                  <li key={share.token} className="item-row item-row-top">
                    <span className="item-icon" aria-hidden="true">
                      <Link size={17} aria-hidden="true" />
                    </span>
                    <div className="item-body">
                      <code className="share-url">{fullUrl}</code>
                      <span className="item-meta">
                        Creado {formatDateTime(share.createdAt)} · Vence{' '}
                        {formatDateTime(share.expiresAt)}
                      </span>
                    </div>
                    <div className="item-actions">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Copy size={14} aria-hidden="true" />}
                        onClick={() => void copyShare(fullUrl)}
                      >
                        Copiar
                      </Button>
                      <a
                        className="btn btn-ghost btn-sm"
                        href={share.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Abrir
                      </a>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      ) : null}
    </Card>
  )
}

export function TranscriptsSection() {
  const { guildId } = usePanel()
  const listQuery = useQuery<{ transcripts: Transcript[] }>(
    () => gql<{ transcripts: Transcript[] }>(TRANSCRIPTS_QUERY, { guildId }),
    [guildId],
  )
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const transcripts = listQuery.data?.transcripts ?? []

  useEffect(() => {
    if (!selectedId && transcripts.length > 0) {
      setSelectedId(transcripts[0]?.id ?? null)
    }
  }, [selectedId, transcripts])

  return (
    <>
      <SectionHeader
        title="Transcripciones"
        description="Cada ticket cerrado deja una transcripción HTML con todos sus mensajes, metadatos y adjuntos. Elegí una para verla, marcarla, referenciarla o compartirla."
        actions={
          <Button
            variant="secondary"
            size="sm"
            busy={listQuery.loading}
            onClick={listQuery.refetch}
          >
            Actualizar
          </Button>
        }
      />

      <div className="transcripts-layout">
        <Card className="transcript-list-pane">
          <CardHeader
            title="Lista de transcripciones"
            description={`${transcripts.length} transcripción(es).`}
          />
          {listQuery.loading && !listQuery.data ? (
            <div className="skeleton skeleton-block" />
          ) : listQuery.error && !listQuery.data ? (
            <ErrorBlock message={listQuery.error} onRetry={listQuery.refetch} />
          ) : transcripts.length === 0 ? (
            <EmptyState
              icon={<FileText size={20} aria-hidden="true" />}
              title="Todavía no hay transcripciones"
            >
              Se crean automáticamente cuando alguien cierra un ticket desde
              Discord con el botón «Cerrar».
            </EmptyState>
          ) : (
            <div className="transcript-list">
              {transcripts.map((transcript) => (
                <button
                  key={transcript.id}
                  type="button"
                  className={`transcript-item ${
                    selectedId === transcript.id ? 'active' : ''
                  }`}
                  aria-current={
                    selectedId === transcript.id ? 'true' : undefined
                  }
                  onClick={() => setSelectedId(transcript.id)}
                >
                  <span className="transcript-item-top">
                    <span className="mono">
                      {ticketLabel(transcript.ticketNumber)}
                    </span>
                    <span className="transcript-item-date">
                      {formatDateTime(transcript.createdAt)}
                    </span>
                  </span>
                  <strong>{transcript.subject}</strong>
                  <span className="transcript-item-file mono muted">
                    {transcript.fileName}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Card>

        {selectedId ? (
          <TranscriptViewer key={selectedId} transcriptId={selectedId} />
        ) : (
          <Card className="transcript-viewer">
            <EmptyState
              icon={<FileText size={20} aria-hidden="true" />}
              title="Elegí una transcripción"
            >
              Seleccioná una transcripción de la lista para ver los mensajes y
              las herramientas de marcas, referencias y enlaces compartidos.
            </EmptyState>
          </Card>
        )}
      </div>
    </>
  )
}
