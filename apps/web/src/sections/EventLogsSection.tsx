import { useEffect, useState } from 'react'
import { ClipboardList } from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { gql } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import { EVENT_LOGS_QUERY, UPDATE_GUILD_SETTINGS } from '../lib/graphql.ts'
import { useAutosave, useQuery } from '../lib/hooks.ts'
import type { EventLog, GuildSettings } from '../lib/types.ts'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  Pill,
  SaveIndicator,
  SectionHeader,
  SelectField,
  TextField,
  Toggle,
} from '../components/ui.tsx'

type PillTone = 'neutral' | 'accent' | 'danger' | 'warning' | 'success' | 'info'

const TYPE_META: Record<string, { label: string; tone: PillTone }> = {
  message_edit: { label: 'Mensaje editado', tone: 'info' },
  message_delete: { label: 'Mensaje eliminado', tone: 'danger' },
  member_join: { label: 'Miembro se unió', tone: 'success' },
  member_leave: { label: 'Miembro salió', tone: 'neutral' },
  roles_update: { label: 'Roles actualizados', tone: 'warning' },
  automod: { label: 'AutoMod', tone: 'danger' },
}

const TYPE_OPTIONS = [
  { value: 'all', label: 'Todos los tipos' },
  { value: 'message_edit', label: 'Mensaje editado' },
  { value: 'message_delete', label: 'Mensaje eliminado' },
  { value: 'member_join', label: 'Miembro se unió' },
  { value: 'member_leave', label: 'Miembro salió' },
  { value: 'roles_update', label: 'Roles actualizados' },
  { value: 'automod', label: 'AutoMod' },
]

function dayStartIso(value: string): string | null {
  if (!value) return null
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function dayEndIso(value: string): string | null {
  if (!value) return null
  const date = new Date(`${value}T23:59:59.999`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function typeMeta(type: string): { label: string; tone: PillTone } {
  return TYPE_META[type] ?? { label: type, tone: 'neutral' }
}

export function EventLogsSection() {
  const { guildId, resources, settings, setSettings } = usePanel()
  const [draft, setDraft] = useState({
    eventLogsEnabled: settings.eventLogsEnabled,
    logChannelId: settings.logChannelId ?? '',
  })
  const autosave = useAutosave(
    draft,
    async (value) => {
      const data = await gql<{ updateGuildSettings: GuildSettings }>(
        UPDATE_GUILD_SETTINGS,
        {
          guildId,
          input: {
            eventLogsEnabled: value.eventLogsEnabled,
            logChannelId: value.logChannelId || null,
          },
        },
      )
      setSettings(data.updateGuildSettings)
    },
    { resetKey: guildId },
  )

  const [typeFilter, setTypeFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 350)
    return () => window.clearTimeout(timer)
  }, [search])

  const query = useQuery<{ eventLogs: EventLog[] }>(
    () =>
      gql<{ eventLogs: EventLog[] }>(EVENT_LOGS_QUERY, {
        guildId,
        type: typeFilter === 'all' ? null : typeFilter,
        query: debouncedSearch.trim() || null,
        from: dayStartIso(fromDate),
        to: dayEndIso(toDate),
        limit: 100,
      }),
    [guildId, typeFilter, debouncedSearch, fromDate, toDate],
    { pollMs: 5000 },
  )

  const textChannels = resources.channels.filter(
    (channel) => channel.type === 'text' || channel.type === 'announcement',
  )
  const channelOptions = textChannels.map((channel) => ({
    value: channel.id,
    label: `#${channel.name}`,
  }))
  const events = query.data?.eventLogs ?? []
  const hasFilters =
    typeFilter !== 'all' ||
    Boolean(fromDate || toDate || debouncedSearch.trim())

  return (
    <>
      <SectionHeader
        title="Logs de eventos"
        description="Registro de lo que pasa en el servidor: mensajes editados o borrados, entradas y salidas, cambios de roles y ejecuciones de AutoMod."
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

      <Card>
        <CardHeader
          title="Registro en Discord"
          description="Además del historial del panel, Hades puede enviar un resumen al canal de registros configurado."
          actions={
            <SaveIndicator
              status={autosave.status}
              error={autosave.error}
              onRetry={autosave.retry}
            />
          }
        />
        <div className="form-grid two">
          <Toggle
            checked={draft.eventLogsEnabled}
            onChange={(value) =>
              setDraft((current) => ({
                ...current,
                eventLogsEnabled: value,
              }))
            }
            label="Registrar eventos en el canal de logs"
            hint="Cuando está activo, el bot guarda cada evento y lo publica en el canal elegido."
          />
          <SelectField
            label="Canal de logs"
            placeholder="Sin asignar"
            options={channelOptions}
            value={draft.logChannelId}
            onChange={(value) =>
              setDraft((current) => ({ ...current, logChannelId: value }))
            }
          />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Historial de eventos"
          description="Se actualiza solo cada pocos segundos. Usá los filtros para acotar por tipo, fecha o texto."
        />
        <div className="form-grid two">
          <SelectField
            label="Tipo de evento"
            options={TYPE_OPTIONS}
            value={typeFilter}
            onChange={setTypeFilter}
          />
          <TextField
            label="Buscar"
            type="search"
            placeholder="Texto en el resumen, actor o detalle"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <TextField
            label="Desde"
            type="date"
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
          />
          <TextField
            label="Hasta"
            type="date"
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
          />
        </div>
      </Card>

      {query.loading && !query.data ? (
        <div className="skeleton skeleton-block" />
      ) : query.error && !query.data ? (
        <ErrorBlock message={query.error} onRetry={query.refetch} />
      ) : events.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardList size={20} />}
            title={
              hasFilters
                ? 'No hay eventos con esos filtros'
                : 'Todavía no hay eventos registrados'
            }
          >
            {hasFilters
              ? 'Probá ampliar el rango de fechas o cambiar el tipo de evento.'
              : 'Cuando el bot registre mensajes, miembros, roles o acciones de AutoMod, van a aparecer acá.'}
          </EmptyState>
        </Card>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Tipo</th>
                <th>Actor</th>
                <th>Resumen</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => {
                const meta = typeMeta(event.type)
                return (
                  <tr key={event.id}>
                    <td className="nowrap">
                      {formatDateTime(event.createdAt)}
                    </td>
                    <td>
                      <Pill tone={meta.tone}>{meta.label}</Pill>
                    </td>
                    <td className="nowrap">{event.actorTag ?? '—'}</td>
                    <td className="cell-grow">
                      <strong>{event.summary}</strong>
                      {event.details ? (
                        <p className="cell-sub">{event.details}</p>
                      ) : null}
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
