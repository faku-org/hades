import { useEffect, useState } from 'react'
import {
  Activity,
  Clipboard,
  MessageSquareText,
  ShieldCheck,
  Users,
  Zap,
} from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { gql } from '../lib/api.ts'
import { formatShortDay, relativeTime } from '../lib/format.ts'
import { DASHBOARD_QUERY } from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type { Dashboard } from '../lib/types.ts'
import {
  Banner,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  Pill,
  SectionHeader,
} from '../components/ui.tsx'

const ACTIVITY_TONE: Record<
  string,
  'accent' | 'info' | 'warning' | 'danger' | 'neutral'
> = {
  ticket_created: 'accent',
  ticket_claimed: 'info',
  ticket_closed: 'info',
  ticket_user_added: 'neutral',
  ticket_user_removed: 'neutral',
  mod_action: 'warning',
  automod_caught: 'danger',
  automod_rule_created: 'warning',
  automod_rule_updated: 'warning',
  automod_rule_deleted: 'warning',
  embed_sent: 'accent',
  embed_deleted: 'neutral',
  reaction_roles_created: 'accent',
  reaction_roles_deleted: 'neutral',
  panel_sent: 'accent',
  panel_deleted: 'neutral',
  command_deleted: 'neutral',
}

function DashboardSkeleton() {
  return (
    <>
      <SectionHeader
        title="Resumen"
        description="Cargando la actividad del servidor…"
      />
      <div className="grid-stats">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="skeleton skeleton-stat" />
        ))}
      </div>
      <div className="grid-dashboard">
        <div className="skeleton skeleton-block" />
        <div className="skeleton skeleton-block" />
      </div>
    </>
  )
}

export function DashboardSection() {
  const { guildId, guildName, demo } = usePanel()
  const query = useQuery<{ dashboard: Dashboard }>(
    () => gql<{ dashboard: Dashboard }>(DASHBOARD_QUERY, { guildId }),
    [guildId],
  )
  const [refreshedAt, setRefreshedAt] = useState(Date.now())

  useEffect(() => {
    setRefreshedAt(Date.now())
  }, [query.data])

  if (query.loading && !query.data) return <DashboardSkeleton />
  if (query.error && !query.data) {
    return (
      <>
        <SectionHeader title="Resumen" />
        <ErrorBlock message={query.error} onRetry={query.refetch} />
      </>
    )
  }
  if (!query.data) return <DashboardSkeleton />
  const data = query.data.dashboard
  const maxValue = Math.max(
    1,
    ...data.ticketSeries.map((day) => Math.max(day.created, day.closed)),
  )
  const totalWeek = data.ticketSeries.reduce((sum, day) => sum + day.created, 0)

  return (
    <>
      <SectionHeader
        title="Resumen"
        description={`Lo que pasó en ${guildName} durante los últimos 7 días.`}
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

      {!data.bot.online && !demo ? (
        <Banner tone="warning">
          El bot está desconectado. El panel sigue funcionando, pero los
          tickets, comandos y roles por reacción no van a responder hasta que lo
          inicies.
        </Banner>
      ) : null}

      <div className="grid-stats">
        <Card className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Tickets abiertos</span>
            <span className="stat-icon stat-accent">
              <MessageSquareText size={17} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">{data.openTickets}</strong>
          <span className="stat-foot">
            {data.totalTickets} tickets históricos
          </span>
        </Card>

        <Card className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Tickets creados</span>
            <span className="stat-icon stat-info">
              <Clipboard size={17} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">{data.ticketsCreated}</strong>
          <span className="stat-foot">
            {data.ticketsClosed} cerrados en 7 días
          </span>
        </Card>

        <Card className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Sanciones</span>
            <span className="stat-icon stat-warning">
              <ShieldCheck size={17} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">{data.modActions}</strong>
          <span className="stat-foot">
            {data.totalWarnings} advertencias acumuladas
          </span>
        </Card>

        <Card className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Bloqueos de AutoMod</span>
            <span className="stat-icon stat-danger">
              <Zap size={17} aria-hidden="true" />
            </span>
          </div>
          <strong className="stat-value">{data.automodCaught}</strong>
          <span className="stat-foot">
            {data.customCommands} comandos · {data.reactionRoleCount} roles por
            reacción
          </span>
        </Card>
      </div>

      <div className="grid-dashboard">
        <Card>
          <CardHeader
            title="Tickets · últimos 7 días"
            description={
              totalWeek === 0
                ? 'Todavía no se abrieron tickets esta semana.'
                : `${totalWeek} ticket(s) abiertos en la semana.`
            }
            actions={
              <div className="chart-legend" aria-hidden="true">
                <span>
                  <i className="legend-dot legend-created" /> Abiertos
                </span>
                <span>
                  <i className="legend-dot legend-closed" /> Cerrados
                </span>
              </div>
            }
          />
          <div
            className="chart"
            role="img"
            aria-label={`Tickets por día: ${data.ticketSeries.map((day) => `${day.date}: ${day.created} abiertos, ${day.closed} cerrados`).join('; ')}`}
          >
            {data.ticketSeries.map((day) => (
              <div className="chart-col" key={day.date}>
                <div className="chart-bars">
                  <span
                    className="bar bar-created"
                    style={{
                      height: `${Math.max(3, (day.created / maxValue) * 100)}%`,
                    }}
                    title={`${day.created} abierto(s)`}
                  />
                  <span
                    className="bar bar-closed"
                    style={{
                      height: `${Math.max(3, (day.closed / maxValue) * 100)}%`,
                    }}
                    title={`${day.closed} cerrado(s)`}
                  />
                </div>
                <span className="chart-label">{formatShortDay(day.date)}</span>
              </div>
            ))}
          </div>
          <p className="chart-foot">
            Actualizado {relativeTime(new Date(refreshedAt).toISOString())}. El
            gráfico cuenta tickets abiertos y cerrados por día.
          </p>
        </Card>

        <Card>
          <CardHeader
            title="Actividad reciente"
            description="Últimos movimientos registrados por el bot y el panel."
            actions={<Activity size={17} aria-hidden="true" />}
          />
          {data.recentActivity.length === 0 ? (
            <EmptyState
              icon={<Activity size={20} />}
              title="Sin actividad todavía"
            >
              Cuando alguien abra un ticket, un moderador actúe o AutoMod
              bloquee algo, va a aparecer acá.
            </EmptyState>
          ) : (
            <ul className="activity-list">
              {data.recentActivity.map((item) => (
                <li key={item.id} className="activity-row">
                  <span
                    className={`activity-dot dot-${ACTIVITY_TONE[item.type] ?? 'neutral'}`}
                    aria-hidden="true"
                  />
                  <div className="activity-body">
                    <p>{item.summary}</p>
                    <span>
                      {item.actorTag ? `${item.actorTag} · ` : ''}
                      {relativeTime(item.createdAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid-two">
        <Card className="mini-card">
          <div className="mini-card-row">
            <span className="stat-icon stat-accent">
              <Users size={17} aria-hidden="true" />
            </span>
            <div>
              <strong>Comunidad</strong>
              <p>
                {data.reactionRoleCount} rol(es) por reacción configurados y{' '}
                {data.customCommands} comando(s) personalizado(s) listos para
                usar.
              </p>
            </div>
            <Pill tone="accent">Activo</Pill>
          </div>
        </Card>
        <Card className="mini-card">
          <div className="mini-card-row">
            <span
              className={`stat-icon ${data.bot.online || demo ? 'stat-accent' : 'stat-danger'}`}
            >
              <ShieldCheck size={17} aria-hidden="true" />
            </span>
            <div>
              <strong>{data.bot.username ?? 'Hades'}</strong>
              <p>
                {data.bot.online || demo
                  ? `Conectado en ${demo ? 1 : data.bot.guildCount} servidor(es).`
                  : 'Sin conexión con el gateway de Discord.'}
              </p>
            </div>
            <Pill tone={data.bot.online || demo ? 'success' : 'danger'}>
              {data.bot.online || demo ? 'En línea' : 'Desconectado'}
            </Pill>
          </div>
        </Card>
      </div>
    </>
  )
}
