import { Clipboard } from 'runeicons-react'
import { useState } from 'react'
import { usePanel } from '../PanelContext.tsx'
import { gql } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import { TICKETS_QUERY } from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type { Ticket } from '../lib/types.ts'
import {
  Button,
  Card,
  EmptyState,
  ErrorBlock,
  Pill,
  SectionHeader,
  Tabs,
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

export function TicketsSection() {
  const { guildId } = usePanel()
  const [filter, setFilter] = useState('active')
  const query = useQuery<{ tickets: Ticket[] }>(
    () => gql<{ tickets: Ticket[] }>(TICKETS_QUERY, { guildId, filter }),
    [guildId, filter],
  )
  const tickets = query.data?.tickets ?? []

  return (
    <>
      <SectionHeader
        title="Bandeja de tickets"
        description="Seguimiento de los tickets abiertos y cerrados. Se abren, reclaman y cierran desde Discord; acá ves el estado y el historial."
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
          tabs={FILTERS}
          value={filter}
          onChange={setFilter}
          label="Filtrar tickets"
        />
        {query.loading ? (
          <span className="save-state save-saving">Actualizando…</span>
        ) : null}
      </div>

      {query.loading && !query.data ? (
        <div className="skeleton skeleton-block" />
      ) : query.error && !query.data ? (
        <ErrorBlock message={query.error} onRetry={query.refetch} />
      ) : tickets.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Clipboard size={20} />}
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
              </tr>
            </thead>
            <tbody>
              {tickets.map((ticket) => {
                const status = STATUS_META[ticket.status]
                return (
                  <tr key={ticket.id}>
                    <td>
                      <span className="mono">
                        #{String(ticket.number).padStart(4, '0')}
                      </span>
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
