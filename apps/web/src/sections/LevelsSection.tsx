import { useState } from 'react'
import { Plus, TrendingUp } from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { errorText, gql, roleLabel } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import {
  ADD_LEVEL_ROLE,
  DELETE_LEVEL_ROLE,
  LEVEL_ROLES_QUERY,
  MEMBER_LEVELS_QUERY,
  UPDATE_GUILD_SETTINGS,
} from '../lib/graphql.ts'
import { useAutosave, useQuery } from '../lib/hooks.ts'
import type { GuildSettings, LevelRole, MemberLevel } from '../lib/types.ts'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  InlineConfirm,
  Pill,
  SaveIndicator,
  SectionHeader,
  SelectField,
  Tabs,
  TextField,
  Toggle,
} from '../components/ui.tsx'

const TABS = [
  { id: 'ajustes', label: 'Ajustes' },
  { id: 'roles', label: 'Roles por nivel' },
  { id: 'ranking', label: 'Ranking' },
]

interface LevelsDraft {
  levelsEnabled: boolean
  levelsXpMin: number
  levelsXpMax: number
  levelsCooldownSeconds: number
  levelsAnnounce: boolean
  levelsAnnounceChannelId: string
}

function clampInt(value: number, min: number): number {
  if (!Number.isFinite(value)) return min
  return Math.max(min, Math.round(value))
}

function LevelRolesPanel() {
  const { guildId, resources, notify } = usePanel()
  const query = useQuery<{ levelRoles: LevelRole[] }>(
    () => gql<{ levelRoles: LevelRole[] }>(LEVEL_ROLES_QUERY, { guildId }),
    [guildId],
  )
  const [level, setLevel] = useState('')
  const [roleId, setRoleId] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const roleOptions = resources.roles
    .filter((role) => !role.managed)
    .map((role) => ({ value: role.id, label: `@${role.name}` }))
  const roles = [...(query.data?.levelRoles ?? [])].sort(
    (a, b) => a.level - b.level,
  )

  const submit = async () => {
    setFormError(null)
    const levelNumber = Number(level)
    if (!Number.isInteger(levelNumber) || levelNumber < 1) {
      return setFormError(
        'El nivel tiene que ser un número entero mayor o igual a 1.',
      )
    }
    if (!roleId) return setFormError('Elegí el rol que se asigna en ese nivel.')
    setSaving(true)
    try {
      await gql<{ addLevelRole: LevelRole }>(ADD_LEVEL_ROLE, {
        guildId,
        level: levelNumber,
        roleId,
      })
      notify(`Rol asignado al nivel ${levelNumber}.`, 'success')
      setLevel('')
      setRoleId('')
      await query.refetch()
    } catch (error) {
      const message = errorText(error)
      setFormError(message)
      notify(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (rule: LevelRole) => {
    try {
      await gql<{ deleteLevelRole: boolean }>(DELETE_LEVEL_ROLE, {
        guildId,
        id: rule.id,
      })
      notify(`Rol del nivel ${rule.level} eliminado.`, 'success')
      await query.refetch()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  return (
    <>
      <div className="split">
        <Card>
          <CardHeader
            title="Asignar rol por nivel"
            description="Cuando alguien alcanza el nivel indicado, el bot le otorga el rol elegido. Podés combinar varios niveles con distintos roles."
          />
          <div className="form-grid">
            <TextField
              label="Nivel"
              type="number"
              min={1}
              step={1}
              placeholder="5"
              value={level}
              onChange={(event) => setLevel(event.target.value)}
            />
            <SelectField
              label="Rol"
              placeholder="Elegí un rol"
              options={roleOptions}
              value={roleId}
              onChange={setRoleId}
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
              icon={<Plus size={15} aria-hidden="true" />}
              busy={saving}
              onClick={() => void submit()}
            >
              Agregar rol por nivel
            </Button>
          </div>
        </Card>
        <div className="preview-column">
          <div className="hint-card">
            <strong>Cómo funcionan los niveles</strong>
            <ul className="check-list">
              <li>
                Cada mensaje suma XP entre el mínimo y el máximo configurados en
                «Ajustes».
              </li>
              <li>
                El bot respeta la espera entre mensajes para evitar que se gane
                XP escribiendo rápido.
              </li>
              <li>
                Al subir de nivel se puede anunciar en un canal y otorgar el rol
                configurado para ese nivel.
              </li>
              <li>
                El ranking de la pestaña «Ranking» muestra las últimas 50
                personas ordenadas por XP.
              </li>
            </ul>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Roles por nivel"
          description={`${roles.length} rol(es) configurados por nivel.`}
        />
        {query.loading && !query.data ? (
          <div className="skeleton skeleton-block" />
        ) : query.error && !query.data ? (
          <ErrorBlock message={query.error} onRetry={query.refetch} />
        ) : roles.length === 0 ? (
          <EmptyState
            icon={<TrendingUp size={20} />}
            title="Todavía no hay roles por nivel"
          >
            Agregá el primero arriba. Por ejemplo: nivel 5 asigna el rol
            @Activo.
          </EmptyState>
        ) : (
          <ul className="item-list">
            {roles.map((rule) => (
              <li key={rule.id} className="item-row item-row-top">
                <span className="item-icon" aria-hidden="true">
                  <TrendingUp size={17} aria-hidden="true" />
                </span>
                <div className="item-body">
                  <div className="item-title-line">
                    <Pill tone="accent">Nivel {rule.level}</Pill>
                    <strong>{roleLabel(resources.roles, rule.roleId)}</strong>
                  </div>
                  <span className="item-meta">
                    Creado {formatDateTime(rule.createdAt)}
                  </span>
                </div>
                <InlineConfirm
                  label="Eliminar"
                  confirmLabel="¿Quitar rol?"
                  onConfirm={() => remove(rule)}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}

function RankingPanel() {
  const { guildId } = usePanel()
  const query = useQuery<{ memberLevels: MemberLevel[] }>(
    () =>
      gql<{ memberLevels: MemberLevel[] }>(MEMBER_LEVELS_QUERY, {
        guildId,
        limit: 50,
      }),
    [guildId],
    { pollMs: 10000 },
  )
  const members = query.data?.memberLevels ?? []

  return (
    <Card>
      <CardHeader
        title="Ranking del servidor"
        description="Las 50 personas con más experiencia. Se actualiza solo cada 10 segundos."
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
      {query.loading && !query.data ? (
        <div className="skeleton skeleton-block" />
      ) : query.error && !query.data ? (
        <ErrorBlock message={query.error} onRetry={query.refetch} />
      ) : members.length === 0 ? (
        <EmptyState
          icon={<TrendingUp size={20} />}
          title="Todavía no hay personas en el ranking"
        >
          Cuando el sistema de niveles esté activo y las personas escriban
          mensajes, van a aparecer acá con su XP y su nivel.
        </EmptyState>
      ) : (
        <div className="table-wrap ranking-table">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Usuario</th>
                <th>Nivel</th>
                <th>XP</th>
                <th>Mensajes</th>
                <th>Último XP</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member, index) => (
                <tr key={`${member.guildId}:${member.userId}`}>
                  <td className="mono">{index + 1}</td>
                  <td>
                    <strong>{member.userTag}</strong>
                    <span className="cell-sub mono">{`<@${member.userId}>`}</span>
                  </td>
                  <td>
                    <Pill tone="accent">Nivel {member.level}</Pill>
                  </td>
                  <td className="mono">{member.xp.toLocaleString('es-UY')}</td>
                  <td className="mono">
                    {member.messageCount.toLocaleString('es-UY')}
                  </td>
                  <td className="nowrap">{formatDateTime(member.lastXpAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

export function LevelsSection() {
  const { guildId, resources, settings, setSettings } = usePanel()
  const [tab, setTab] = useState('ajustes')
  const [draft, setDraft] = useState<LevelsDraft>(() => ({
    levelsEnabled: settings.levelsEnabled,
    levelsXpMin: settings.levelsXpMin,
    levelsXpMax: settings.levelsXpMax,
    levelsCooldownSeconds: settings.levelsCooldownSeconds,
    levelsAnnounce: settings.levelsAnnounce,
    levelsAnnounceChannelId: settings.levelsAnnounceChannelId ?? '',
  }))

  const autosave = useAutosave(
    draft,
    async (value) => {
      const xpMin = clampInt(value.levelsXpMin, 0)
      const xpMax = clampInt(value.levelsXpMax, xpMin)
      const data = await gql<{ updateGuildSettings: GuildSettings }>(
        UPDATE_GUILD_SETTINGS,
        {
          guildId,
          input: {
            levelsEnabled: value.levelsEnabled,
            levelsXpMin: xpMin,
            levelsXpMax: xpMax,
            levelsCooldownSeconds: clampInt(value.levelsCooldownSeconds, 0),
            levelsAnnounce: value.levelsAnnounce,
            levelsAnnounceChannelId: value.levelsAnnounceChannelId || null,
          },
        },
      )
      setSettings(data.updateGuildSettings)
    },
    { resetKey: guildId },
  )

  const set = <K extends keyof LevelsDraft>(key: K, value: LevelsDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const textChannels = resources.channels.filter(
    (channel) => channel.type === 'text' || channel.type === 'announcement',
  )
  const channelOptions = textChannels.map((channel) => ({
    value: channel.id,
    label: `#${channel.name}`,
  }))

  return (
    <>
      <SectionHeader
        title="Niveles"
        description="Experiencia por mensaje, anuncios de subida de nivel, roles que se otorgan por nivel y ranking del servidor."
        actions={
          <SaveIndicator
            status={autosave.status}
            error={autosave.error}
            onRetry={autosave.retry}
          />
        }
      />

      <div className="toolbar">
        <Tabs
          tabs={TABS}
          value={tab}
          onChange={setTab}
          label="Secciones de niveles"
        />
      </div>

      {tab === 'ajustes' ? (
        <div className="stack">
          <Card>
            <CardHeader
              title="Sistema de niveles"
              description="Cada mensaje de una persona suma experiencia. Los cambios se guardan solos."
            />
            <div className="toggle-stack">
              <Toggle
                checked={draft.levelsEnabled}
                onChange={(value) => set('levelsEnabled', value)}
                label="Niveles activados en este servidor"
                hint="Si lo desactivás, el bot deja de sumar XP y de anunciar subidas de nivel."
              />
              <Toggle
                checked={draft.levelsAnnounce}
                onChange={(value) => set('levelsAnnounce', value)}
                label="Anunciar cuando alguien sube de nivel"
                hint="El aviso se publica en el canal que elijas abajo."
              />
            </div>
          </Card>
          <Card>
            <CardHeader
              title="Experiencia y espera"
              description="Definí cuánta XP suma cada mensaje y cada cuánto tiempo se puede volver a sumar."
            />
            <div className="form-grid two">
              <TextField
                label="XP mínimo por mensaje"
                type="number"
                min={0}
                step={1}
                hint="Número entero mayor o igual a 0."
                value={draft.levelsXpMin}
                onChange={(event) =>
                  set('levelsXpMin', Number(event.target.value) || 0)
                }
                onBlur={(event) => {
                  const next = clampInt(Number(event.target.value), 0)
                  set('levelsXpMin', next)
                  if (draft.levelsXpMax < next) set('levelsXpMax', next)
                }}
              />
              <TextField
                label="XP máximo por mensaje"
                type="number"
                min={0}
                step={1}
                hint="Tiene que ser mayor o igual al mínimo."
                value={draft.levelsXpMax}
                onChange={(event) =>
                  set('levelsXpMax', Number(event.target.value) || 0)
                }
                onBlur={(event) =>
                  set(
                    'levelsXpMax',
                    clampInt(Number(event.target.value), draft.levelsXpMin),
                  )
                }
              />
              <TextField
                label="Espera entre mensajes (segundos)"
                type="number"
                min={0}
                step={1}
                hint="Tiempo mínimo entre mensajes que suman XP. 0 significa sin espera."
                value={draft.levelsCooldownSeconds}
                onChange={(event) =>
                  set('levelsCooldownSeconds', Number(event.target.value) || 0)
                }
                onBlur={(event) =>
                  set(
                    'levelsCooldownSeconds',
                    clampInt(Number(event.target.value), 0),
                  )
                }
              />
              <SelectField
                label="Canal de anuncios de nivel"
                placeholder="Sin canal"
                options={channelOptions}
                value={draft.levelsAnnounceChannelId}
                onChange={(value) => set('levelsAnnounceChannelId', value)}
              />
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'roles' ? <LevelRolesPanel /> : null}
      {tab === 'ranking' ? <RankingPanel /> : null}
    </>
  )
}
