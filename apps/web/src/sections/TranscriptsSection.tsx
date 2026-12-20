import { FileText } from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { gql } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import { TRANSCRIPTS_QUERY } from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type { Transcript } from '../lib/types.ts'
import {
  Banner,
  Button,
  Card,
  EmptyState,
  ErrorBlock,
  SectionHeader,
} from '../components/ui.tsx'

export function TranscriptsSection() {
  const { guildId } = usePanel()
  const query = useQuery<{ transcripts: Transcript[] }>(
    () => gql<{ transcripts: Transcript[] }>(TRANSCRIPTS_QUERY, { guildId }),
    [guildId],
  )

  return (
    <>
      <SectionHeader
        title="Transcripciones"
        description="Cada ticket cerrado deja una transcripción HTML con todos sus mensajes, metadatos y adjuntos."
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

      <Banner tone="info">
        Las transcripciones se guardan aunque el canal se elimine. Se abren con
        tu sesión del panel y también se envían al canal de transcripciones
        configurado.
      </Banner>

      {query.loading && !query.data ? (
        <div className="skeleton skeleton-block" />
      ) : query.error && !query.data ? (
        <ErrorBlock message={query.error} onRetry={query.refetch} />
      ) : query.data && query.data.transcripts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileText size={20} />}
            title="Todavía no hay transcripciones"
          >
            Se crean automáticamente cuando alguien cierra un ticket desde
            Discord con el botón «Cerrar».
          </EmptyState>
        </Card>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Asunto</th>
                <th>Archivo</th>
                <th>Generada</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {query.data?.transcripts.map((transcript) => (
                <tr key={transcript.id}>
                  <td>
                    <span className="mono">
                      #{String(transcript.ticketNumber).padStart(4, '0')}
                    </span>
                  </td>
                  <td>
                    <strong>{transcript.subject}</strong>
                  </td>
                  <td>
                    <span className="mono muted">{transcript.fileName}</span>
                  </td>
                  <td className="nowrap">
                    {formatDateTime(transcript.createdAt)}
                  </td>
                  <td className="cell-actions">
                    <a
                      className="btn btn-secondary btn-sm"
                      href={transcript.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <FileText size={14} aria-hidden="true" />
                      Abrir
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
