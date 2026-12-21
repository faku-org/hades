import { useEffect, useState } from 'react'
import {
  Clipboard,
  Clock,
  FileText,
  MessageCircle,
  Search,
  Users,
} from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { errorText, gql } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import {
  CLAIM_TICKET,
  CLOSE_TICKET,
  SEARCH_TICKETS_QUERY,
  TICKET_MESSAGES_QUERY,
  TICKET_SUMMARY_QUERY,
  TICKETS_QUERY,
  TRANSFER_TICKET,
} from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type {
  Ticket,
  TicketSearchResult,
  TicketSummary,
  TranscriptMessage,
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
  Tabs,
  TextField,
} from '../components/ui.tsx'

const FILTERS = [
  { id: 'active', label: 'Activos' },
  { id: 'open', label: 'Sin reclamar' },
  { id: 'claimed', label: 'Reclamados' },
  { id: 'closed', label: 'Cerrados' },
  { id: 'all', label: 'Todos' },
]

const STATUS_META: Record<
  Ticket['status'],
  { label: string; tone: 'info' | 'accent' | 'neutral' }
> = {
  open: { label: 'Abierto', tone: 'info' },
  claimed: { label: 'Reclamado', tone: 'accent' },
  closed: { label: 'Cerrado', tone: 'neutral' },
}

const EMPTY_TITLE: Record<string, string> = {
  active: 'No hay tickets activos',
  open: 'No hay tickets sin reclamar',
  claimed: 'No hay tickets reclamados',
  closed: 'Todavía no se cerró ningún ticket',
  all: 'Todavía no hay tickets',
}

function ticketNumber(ticket: Ticket): string {
  return `#${String(ticket.number).padStart(4, '0')}`
}

function TicketDetail({
  ticket,
  onTicketUpdated,
  onRefresh,
  onHide,
}: {
  ticket: Ticket
  onTicketUpdated: (ticket: Ticket) => void
  onRefresh: () => Promise<void> | void
  onHide: () => void
}) {
  const { guildId, notify } = usePanel()
  const messagesQuery = useQuery<{ ticketMessages: TranscriptMessage[] }>(
    () =>
      gql<{ ticketMessages: TranscriptMessage[] }>(TICKET_MESSAGES_QUERY, {
        guildId,
        ticketId: ticket.id,
      }),
    [guildId, ticket.id],
    { pollMs: 5000 },
  )
  const [claiming, setClaiming] = useState(false)
  const [toUserId, setToUserId] = useState('')
  const [transferring, setTransferring] = useState(false)
  const [transferError, setTransferError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const messages = messagesQuery.data?.ticketMessages ?? []
  const status = STATUS_META[ticket.status]

  const claim = async () => {
    setActionError(null)
    setClaiming(true)
    try {
      const data = await gql<{ claimTicket: Ticket }>(CLAIM_TICKET, {
        guildId,
        ticketId: ticket.id,
      })
      notify(`Ticket ${ticketNumber(ticket)} reclamado.`, 'success')
      onTicketUpdated(data.claimTicket)
      await onRefresh()
    } catch (error) {
      const message = errorText(error)
      setActionError(message)
      notify(message, 'error')
    } finally {
      setClaiming(false)
    }
  }

  const close = async () => {
    setActionError(null)
    try {
      const data = await gql<{ closeTicket: Ticket }>(CLOSE_TICKET, {
        guildId,
        ticketId: ticket.id,
      })
      notify(
        `Ticket ${ticketNumber(ticket)} cerrado. Se guardó la transcripción y se eliminó el canal de Discord.`,
        'success',
      )
      onTicketUpdated(data.closeTicket)
      await onRefresh()
    } catch (error) {
      const message = errorText(error)
      setActionError(message)
      notify(message, 'error')
    }
  }

  const transfer = async () => {
    setTransferError(null)
    setActionError(null)
    const target = toUserId.trim()
    if (!/^\d+$/.test(target)) {
      return setTransferError(
        'Ingresá el ID numérico de Discord de la persona.',
      )
    }
    setTransferring(true)
    try {
      const data = await gql<{ transferTicket: Ticket }>(TRANSFER_TICKET, {
        guildId,
        ticketId: ticket.id,
        toUserId: target,
      })
      notify(`Ticket ${ticketNumber(ticket)} derivado.`, 'success')
      setToUserId('')
      onTicketUpdated(data.transferTicket)
      await onRefresh()
    } catch (error) {
      const message = errorText(error)
      setTransferError(message)
      notify(message, 'error')
    } finally {
      setTransferring(false)
    }
  }

  return (
    <Card className="ticket-detail">
      <CardHeader
        title={`Ticket ${ticketNumber(ticket)} · ${ticket.subject}`}
        description={`${ticket.userTag} · ${status.label}${
          ticket.claimedByTag ? ` por ${ticket.claimedByTag}` : ''
        }. Cerrar el ticket guarda la transcripción y elimina el canal de Discord.`}
        actions={
          <>
            {ticket.status === 'open' ? (
              <Button
                variant="primary"
                size="sm"
                busy={claiming}
                onClick={() => void claim()}
              >
                Reclamar
              </Button>
            ) : null}
            {ticket.status !== 'closed' ? (
              <InlineConfirm
                label="Cerrar ticket"
                confirmLabel="¿Cerrar y borrar canal?"
                onConfirm={close}
              />
            ) : null}
            <Button variant="ghost" size="sm" onClick={onHide}>
              Ocultar
            </Button>
          </>
        }
      />

      <div className="item-title-line">
        <Pill tone={status.tone}>{status.label}</Pill>
        <span className="item-meta">
          Abierto {formatDateTime(ticket.createdAt)}
          {ticket.closedAt
            ? ` · Cerrado ${formatDateTime(ticket.closedAt)}${
                ticket.closedByTag ? ` por ${ticket.closedByTag}` : ''
              }`
            : ''}
        </span>
      </div>

      {actionError ? (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      ) : null}

      <div className="ticket-detail-grid">
        <div className="detail-block">
          <span className="preview-label">Últimos mensajes</span>
          {messagesQuery.loading && !messagesQuery.data ? (
            <div className="skeleton skeleton-block" />
          ) : messagesQuery.error && !messagesQuery.data ? (
            <ErrorBlock
              message={messagesQuery.error}
              onRetry={messagesQuery.refetch}
            />
          ) : messages.length === 0 ? (
            <EmptyState
              icon={<MessageCircle size={20} aria-hidden="true" />}
              title="Todavía no hay mensajes"
            >
              Los mensajes que se escriban en el canal del ticket aparecen acá.
            </EmptyState>
          ) : (
            <div className="message-list">
              {messages.map((message, index) => (
                <MessageCard
                  key={`${message.timestamp}-${index}`}
                  message={message}
                />
              ))}
            </div>
          )}
        </div>

        <div className="detail-block">
          <span className="preview-label">Derivar ticket</span>
          <div className="hint-card">
            <strong>Pasar el ticket a otra persona</strong>
            <p className="card-description">
              El ticket se deriva a quien tenga ese ID de Discord y queda
              reclamado a su nombre.
            </p>
            <div className="form-grid">
              <TextField
                label="ID de usuario de Discord"
                placeholder="123456789012345678"
                hint="Podés copiarlo desde Discord con clic derecho en la persona → Copiar ID."
                value={toUserId}
                onChange={(event) => setToUserId(event.target.value)}
              />
              {transferError ? (
                <p className="form-error" role="alert">
                  {transferError}
                </p>
              ) : null}
              <div className="form-actions">
                <Button
                  variant="secondary"
                  busy={transferring}
                  onClick={() => void transfer()}
                >
                  Derivar
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}

export function TicketsSection() {
  const { guildId } = usePanel()
  const [filter, setFilter] = useState('active')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 350)
    return () => window.clearTimeout(timer)
  }, [search])

  const activeSearch = debouncedSearch.trim()
  const summaryQuery = useQuery<{ ticketSummary: TicketSummary | null }>(
    () =>
      gql<{ ticketSummary: TicketSummary | null }>(TICKET_SUMMARY_QUERY, {
        guildId,
      }),
    [guildId],
    { pollMs: 5000 },
  )
  const ticketsQuery = useQuery<{ tickets: Ticket[] }>(
    () => gql<{ tickets: Ticket[] }>(TICKETS_QUERY, { guildId, filter }),
    [guildId, filter],
    { pollMs: 5000 },
  )
  const searchQuery = useQuery<{ searchTickets: TicketSearchResult[] }>(
    () =>
      activeSearch
        ? gql<{ searchTickets: TicketSearchResult[] }>(SEARCH_TICKETS_QUERY, {
            guildId,
            query: activeSearch,
          })
        : Promise.resolve({ searchTickets: [] }),
    [guildId, activeSearch],
  )

  const tickets = ticketsQuery.data?.tickets ?? []
  const results = searchQuery.data?.searchTickets ?? []
  const summary = summaryQuery.data?.ticketSummary ?? null

  const refreshAll = async () => {
    const tasks: Promise<unknown>[] = [
      ticketsQuery.refetch(),
      summaryQuery.refetch(),
    ]
    if (activeSearch) tasks.push(searchQuery.refetch())
    await Promise.all(tasks)
  }

  return (
    <>
      <SectionHeader
        title="Bandeja de tickets"
        description="Seguimiento en vivo de los tickets del servidor. Reclamá, derivá o cerrá tickets desde el panel; los cambios se aplican en Discord."
        actions={
          <Button
            variant="secondary"
            size="sm"
            busy={ticketsQuery.loading || summaryQuery.loading}
            onClick={() => void refreshAll()}
          >
            Actualizar
          </Button>
        }
      />

      {summaryQuery.loading && !summaryQuery.data ? (
        <div className="grid-stats stats-five">
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="skeleton skeleton-stat" />
          ))}
        </div>
      ) : summaryQuery.error && !summaryQuery.data ? (
        <ErrorBlock
          message={summaryQuery.error}
          onRetry={summaryQuery.refetch}
        />
      ) : summary ? (
        <div className="grid-stats stats-five">
          <Card className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Total</span>
              <span className="stat-icon stat-accent" aria-hidden="true">
                <Clipboard size={17} aria-hidden="true" />
              </span>
            </div>
            <strong className="stat-value">{summary.total}</strong>
            <span className="stat-foot">{summary.active} activo(s)</span>
          </Card>
          <Card className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Abiertos sin reclamar</span>
              <span className="stat-icon stat-info" aria-hidden="true">
                <MessageCircle size={17} aria-hidden="true" />
              </span>
            </div>
            <strong className="stat-value">{summary.open}</strong>
            <span className="stat-foot">Esperando que alguien los tome</span>
          </Card>
          <Card className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Reclamados</span>
              <span className="stat-icon stat-warning" aria-hidden="true">
                <Users size={17} aria-hidden="true" />
              </span>
            </div>
            <strong className="stat-value">{summary.claimed}</strong>
            <span className="stat-foot">Con responsable asignado</span>
          </Card>
          <Card className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Cerrados</span>
              <span className="stat-icon" aria-hidden="true">
                <FileText size={17} aria-hidden="true" />
              </span>
            </div>
            <strong className="stat-value">{summary.closed}</strong>
            <span className="stat-foot">Historial total</span>
          </Card>
          <Card className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Últimos 7 días</span>
              <span className="stat-icon stat-info" aria-hidden="true">
                <Clock size={17} aria-hidden="true" />
              </span>
            </div>
            <strong className="stat-value">{summary.last7Days}</strong>
            <span className="stat-foot">
              {summary.avgClaimMinutes !== null
                ? `Reclamo promedio: ${summary.avgClaimMinutes} min`
                : 'Sin datos de tiempo de reclamo'}
            </span>
          </Card>
        </div>
      ) : null}

      <div className="toolbar">
        <Tabs
          tabs={FILTERS}
          value={filter}
          onChange={setFilter}
          label="Filtrar tickets"
        />
        <div className="toolbar-search">
          <TextField
            label="Buscar tickets"
            type="search"
            placeholder="Asunto, usuario o descripción"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        {ticketsQuery.loading || searchQuery.loading ? (
          <span className="save-state save-saving">Actualizando…</span>
        ) : null}
      </div>

      {selectedTicket ? (
        <TicketDetail
          key={selectedTicket.id}
          ticket={selectedTicket}
          onTicketUpdated={setSelectedTicket}
          onRefresh={refreshAll}
          onHide={() => setSelectedTicket(null)}
        />
      ) : null}

      {activeSearch ? (
        searchQuery.loading && !searchQuery.data ? (
          <div className="skeleton skeleton-block" />
        ) : searchQuery.error && !searchQuery.data ? (
          <ErrorBlock
            message={searchQuery.error}
            onRetry={searchQuery.refetch}
          />
        ) : results.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Search size={20} aria-hidden="true" />}
              title="Sin resultados"
            >
              No hay tickets que coincidan con «{activeSearch}». Probá con otro
              término o revisá los filtros.
            </EmptyState>
          </Card>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Resultado</th>
                  <th>Usuario</th>
                  <th>Estado</th>
                  <th>Puntaje</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {results.map((result) => {
                  const ticket = result.ticket
                  const status = STATUS_META[ticket.status]
                  return (
                    <tr key={ticket.id}>
                      <td>
                        <span className="mono">{ticketNumber(ticket)}</span>
                      </td>
                      <td className="cell-grow">
                        <strong>{ticket.subject}</strong>
                        <p className="cell-sub">{result.snippet}</p>
                      </td>
                      <td className="nowrap">{ticket.userTag}</td>
                      <td>
                        <Pill tone={status.tone}>{status.label}</Pill>
                      </td>
                      <td className="mono">{result.score.toFixed(2)}</td>
                      <td className="cell-actions">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedTicket(ticket)}
                        >
                          Ver mensajes
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )
      ) : ticketsQuery.loading && !ticketsQuery.data ? (
        <div className="skeleton skeleton-block" />
      ) : ticketsQuery.error && !ticketsQuery.data ? (
        <ErrorBlock
          message={ticketsQuery.error}
          onRetry={ticketsQuery.refetch}
        />
      ) : tickets.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Clipboard size={20} aria-hidden="true" />}
            title={EMPTY_TITLE[filter] ?? 'Sin tickets'}
          >
            Cuando alguien use el panel de tickets en Discord, el ticket aparece
            acá con su estado y quién lo atiende.
          </EmptyState>
        </Card>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Asunto</th>
                <th>Usuario</th>
                <th>Estado</th>
                <th>Atendido por</th>
                <th>Abierto</th>
                <th>Cerrado</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {tickets.map((ticket) => {
                const status = STATUS_META[ticket.status]
                return (
                  <tr key={ticket.id}>
                    <td>
                      <span className="mono">{ticketNumber(ticket)}</span>
                    </td>
                    <td className="cell-grow">
                      <strong>{ticket.subject}</strong>
                      <p className="cell-sub">{ticket.description}</p>
                    </td>
                    <td className="nowrap">{ticket.userTag}</td>
                    <td>
                      <Pill tone={status.tone}>{status.label}</Pill>
                    </td>
                    <td className="nowrap">{ticket.claimedByTag ?? '—'}</td>
                    <td className="nowrap">
                      {formatDateTime(ticket.createdAt)}
                    </td>
                    <td className="nowrap">
                      {ticket.closedAt ? (
                        <>
                          {formatDateTime(ticket.closedAt)}
                          {ticket.closedByTag ? (
                            <span className="cell-sub">
                              por {ticket.closedByTag}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="cell-actions">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedTicket(ticket)}
                      >
                        Ver mensajes
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
