import { ShieldCheck } from 'runeicons-react'
import { useState } from 'react'
import { usePanel } from '../PanelContext.tsx'
import { errorText, gql } from '../lib/api.ts'
import { formatDateTime, formatDurationSeconds } from '../lib/format.ts'
import { DELETE_WARNING, MODERATION_QUERY } from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type { ModCase, Warning } from '../lib/types.ts'
import {
  Button,
  Card,
  EmptyState,
  ErrorBlock,
  InlineConfirm,
  Pill,
  SectionHeader,
  Tabs,
} from '../components/ui.tsx'

const ACTION_META: Record<
  string,
  { label: string; tone: 'danger' | 'warning' | 'info' | 'accent' | 'neutral' }
> = {
  ban: { label: 'Ban', tone: 'danger' },
  kick: { label: 'Expulsión', tone: 'danger' },
  timeout: { label: 'Aislamiento', tone: 'warning' },
  untimeout: { label: 'Fin de aislamiento', tone: 'accent' },
  warn: { label: 'Advertencia', tone: 'warning' },
  purge: { label: 'Purga', tone: 'info' },
  slowmode: { label: 'Modo lento', tone: 'info' },
  lock: { label: 'Cierre de canal', tone: 'warning' },
  unlock: { label: 'Apertura de canal', tone: 'accent' },
}

export function ModerationSection() {
  const { guildId, notify } = usePanel()
  const [tab, setTab] = useState('cases')
  const query = useQuery<{ modCases: ModCase[]; warnings: Warning[] }>(
    () =>
      gql<{ modCases: ModCase[]; warnings: Warning[] }>(MODERATION_QUERY, {
        guildId,
      }),
    [guildId],
  )
  const cases = query.data?.modCases ?? []
  const warnings = query.data?.warnings ?? []

  const removeWarning = async (warning: Warning) => {
    try {
      await gql(DELETE_WARNING, { guildId, id: warning.id })
      notify(`Advertencia #${warning.id} eliminada.`, 'success')
      await query.refetch()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  return (
    <>
      <SectionHeader
        title="Sanciones"
        description="Historial de acciones de moderación y advertencias registradas por los comandos del bot."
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
            { id: 'cases', label: 'Casos', count: cases.length },
            { id: 'warnings', label: 'Advertencias', count: warnings.length },
          ]}
          value={tab}
          onChange={setTab}
          label="Ver casos o advertencias"
        />
      </div>

      {query.loading && !query.data ? (
        <div className="skeleton skeleton-block" />
      ) : query.error && !query.data ? (
        <ErrorBlock message={query.error} onRetry={query.refetch} />
      ) : tab === 'cases' ? (
        cases.length === 0 ? (
          <Card>
            <EmptyState
              icon={<ShieldCheck size={20} />}
              title="Todavía no hay sanciones"
            >
              Las acciones con /ban, /kick, /timeout, /warn, /purge, /slowmode,
              /lock y /unlock quedan registradas acá.
            </EmptyState>
          </Card>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Acción</th>
                  <th>Usuario</th>
                  <th>Moderador</th>
                  <th>Motivo</th>
                  <th>Duración</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {cases.map((item) => {
                  const meta = ACTION_META[item.action] ?? {
                    label: item.action,
                    tone: 'neutral' as const,
                  }
                  return (
                    <tr key={item.id}>
                      <td>
                        <Pill tone={meta.tone}>{meta.label}</Pill>
                      </td>
                      <td className="nowrap">{item.userTag ?? '—'}</td>
                      <td className="nowrap">{item.moderatorTag}</td>
                      <td className="cell-grow">
                        {item.reason ?? 'Sin motivo'}
                      </td>
                      <td className="nowrap">
                        {formatDurationSeconds(item.durationSeconds)}
                      </td>
                      <td className="nowrap">
                        {formatDateTime(item.createdAt)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )
      ) : warnings.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ShieldCheck size={20} />}
            title="Todavía no hay advertencias"
          >
            Cada vez que un moderador use /warn, la advertencia queda listada
            acá con su motivo y autor.
          </EmptyState>
        </Card>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Moderador</th>
                <th>Motivo</th>
                <th>Fecha</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {warnings.map((item) => (
                <tr key={item.id}>
                  <td className="nowrap">{item.userTag}</td>
                  <td className="nowrap">{item.moderatorTag}</td>
                  <td className="cell-grow">{item.reason}</td>
                  <td className="nowrap">{formatDateTime(item.createdAt)}</td>
                  <td className="nowrap">
                    <InlineConfirm
                      label="Quitar"
                      confirmLabel="¿Quitar advertencia?"
                      onConfirm={() => removeWarning(item)}
                    />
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
