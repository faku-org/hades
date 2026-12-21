import { useState } from 'react'
import { ChartPie, Check, Gift, Plus, Trash, X } from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { channelLabel, errorText, gql, roleLabel } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import {
  CLOSE_POLL,
  CREATE_GIVEAWAY,
  CREATE_POLL,
  END_GIVEAWAY,
  GIVEAWAYS_QUERY,
  POLLS_QUERY,
} from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type {
  CreateGiveawayInput,
  CreatePollInput,
  Giveaway,
  Poll,
  PollResult,
} from '../lib/types.ts'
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
  TextAreaField,
  TextField,
  Toggle,
} from '../components/ui.tsx'

type PillTone = 'neutral' | 'accent' | 'danger' | 'warning' | 'success' | 'info'

const POLL_STATUS: Record<string, { label: string; tone: PillTone }> = {
  open: { label: 'Abierta', tone: 'accent' },
  closed: { label: 'Cerrada', tone: 'neutral' },
}

const GIVEAWAY_STATUS: Record<string, { label: string; tone: PillTone }> = {
  open: { label: 'Abierto', tone: 'accent' },
  ended: { label: 'Terminado', tone: 'success' },
  cancelled: { label: 'Cancelado', tone: 'neutral' },
}

function pollResults(poll: Poll): PollResult[] {
  if (poll.results.length > 0) return poll.results
  return poll.options.map((label, index) => ({ index, label, votes: 0 }))
}

function PollsPanel() {
  const { guildId, resources, notify } = usePanel()
  const query = useQuery<{ polls: Poll[] }>(
    () => gql<{ polls: Poll[] }>(POLLS_QUERY, { guildId }),
    [guildId],
    { pollMs: 5000 },
  )
  const polls = query.data?.polls ?? []

  const [channelId, setChannelId] = useState('')
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState<string[]>(['', ''])
  const [allowMultiple, setAllowMultiple] = useState(false)
  const [anonymous, setAnonymous] = useState(false)
  const [endsAt, setEndsAt] = useState('')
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
    setQuestion('')
    setOptions(['', ''])
    setAllowMultiple(false)
    setAnonymous(false)
    setEndsAt('')
    setFormError(null)
  }

  const setOption = (index: number, value: string) => {
    setOptions((current) =>
      current.map((option, position) => (position === index ? value : option)),
    )
  }

  const removeOption = (index: number) => {
    setOptions((current) =>
      current.length <= 2
        ? current
        : current.filter((_, position) => position !== index),
    )
  }

  const submit = async () => {
    setFormError(null)
    if (!channelId) return setFormError('Elegí el canal de la encuesta.')
    if (!question.trim()) return setFormError('Escribí la pregunta.')
    const cleaned = options.map((option) => option.trim()).filter(Boolean)
    if (cleaned.length < 2) {
      return setFormError('Completá al menos dos opciones.')
    }
    if (new Set(cleaned).size !== cleaned.length) {
      return setFormError('Las opciones no se pueden repetir.')
    }
    let endIso: string | null = null
    if (endsAt) {
      const endDate = new Date(endsAt)
      if (Number.isNaN(endDate.getTime())) {
        return setFormError('La fecha de cierre no es válida.')
      }
      if (endDate.getTime() <= Date.now()) {
        return setFormError('La fecha de cierre tiene que ser futura.')
      }
      endIso = endDate.toISOString()
    }
    const input: CreatePollInput = {
      channelId,
      question: question.trim(),
      options: cleaned,
      allowMultiple,
      anonymous,
      endsAt: endIso,
    }
    setSaving(true)
    try {
      await gql<{ createPoll: Poll }>(CREATE_POLL, { guildId, input })
      notify('Encuesta publicada en Discord.', 'success')
      resetForm()
      await query.refetch()
    } catch (error) {
      const message = errorText(error)
      setFormError(message)
      notify(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const closePoll = async (poll: Poll) => {
    try {
      await gql<{ closePoll: Poll }>(CLOSE_POLL, { guildId, id: poll.id })
      notify('Encuesta cerrada.', 'success')
      await query.refetch()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  return (
    <div className="split">
      <Card>
        <CardHeader
          title="Nueva encuesta"
          description="El bot la publica en Discord y cuenta los votos con botones."
        />
        <div className="form-grid">
          <SelectField
            label="Canal"
            placeholder="Elegí un canal"
            options={channelOptions}
            value={channelId}
            onChange={setChannelId}
          />
          <TextField
            label="Pregunta"
            maxLength={256}
            placeholder="¿Qué querés consultar?"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <div className="option-list">
            {options.map((option, index) => (
              <div className="option-row" key={index}>
                <div className="option-row-field">
                  <TextField
                    label={`Opción ${index + 1}`}
                    maxLength={80}
                    placeholder={`Opción ${index + 1}`}
                    value={option}
                    onChange={(event) => setOption(index, event.target.value)}
                  />
                </div>
                {options.length > 2 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    icon={<Trash size={14} aria-hidden="true" />}
                    onClick={() => removeOption(index)}
                  >
                    Quitar
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
          <div>
            <Button
              variant="secondary"
              size="sm"
              type="button"
              icon={<Plus size={14} aria-hidden="true" />}
              disabled={options.length >= 5}
              onClick={() => setOptions((current) => [...current, ''])}
            >
              Agregar opción
            </Button>
          </div>
          <div className="toggle-stack tight">
            <Toggle
              checked={allowMultiple}
              onChange={setAllowMultiple}
              label="Permitir varios votos"
              hint="Cada persona puede marcar más de una opción."
            />
            <Toggle
              checked={anonymous}
              onChange={setAnonymous}
              label="Voto anónimo"
              hint="No se muestra quién votó cada opción."
            />
          </div>
          <TextField
            label="Cierre automático (opcional)"
            type="datetime-local"
            step={60}
            hint="Si lo dejás vacío, la encuesta queda abierta hasta que alguien la cierre."
            value={endsAt}
            onChange={(event) => setEndsAt(event.target.value)}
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
            icon={<ChartPie size={15} aria-hidden="true" />}
            busy={saving}
            onClick={() => void submit()}
          >
            Publicar encuesta
          </Button>
          <Button variant="ghost" disabled={saving} onClick={resetForm}>
            Limpiar
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Encuestas"
          description={`${polls.length} encuesta(s) en el servidor. Se actualiza solo cada 5 segundos.`}
        />
        {query.loading && !query.data ? (
          <div className="skeleton skeleton-block" />
        ) : query.error && !query.data ? (
          <ErrorBlock message={query.error} onRetry={query.refetch} />
        ) : polls.length === 0 ? (
          <EmptyState
            icon={<ChartPie size={20} aria-hidden="true" />}
            title="Todavía no hay encuestas"
          >
            Creá la primera con el formulario de la izquierda. El bot publica la
            pregunta con un botón por opción en el canal elegido.
          </EmptyState>
        ) : (
          <ul className="poll-list">
            {polls.map((poll) => {
              const meta = POLL_STATUS[poll.status] ?? {
                label: poll.status,
                tone: 'neutral' as PillTone,
              }
              const results = pollResults(poll)
              return (
                <li key={poll.id} className="poll-card">
                  <div className="rule-head">
                    <div>
                      <div className="item-title-line">
                        <Pill tone={meta.tone}>{meta.label}</Pill>
                        <strong>{poll.question}</strong>
                      </div>
                      <span className="item-meta">
                        {channelLabel(resources.channels, poll.channelId)} ·
                        Creado por {poll.createdByTag}
                        {poll.endsAt
                          ? ` · Cierra ${formatDateTime(poll.endsAt)}`
                          : ' · Sin cierre automático'}
                      </span>
                      <span className="item-meta">
                        {poll.allowMultiple
                          ? 'Varios votos por persona'
                          : 'Un voto por persona'}{' '}
                        · {poll.anonymous ? 'Voto anónimo' : 'Voto público'}
                      </span>
                    </div>
                    {poll.status === 'open' ? (
                      <div className="item-actions">
                        <InlineConfirm
                          label="Cerrar encuesta"
                          confirmLabel="¿Cerrar encuesta?"
                          onConfirm={() => closePoll(poll)}
                        />
                      </div>
                    ) : null}
                  </div>
                  <ul className="poll-options">
                    {results.map((result) => {
                      const percent =
                        poll.totalVotes > 0
                          ? Math.round((result.votes / poll.totalVotes) * 100)
                          : 0
                      return (
                        <li key={result.index} className="poll-option">
                          <div className="poll-option-head">
                            <span>{result.label}</span>
                            <span className="mono muted">
                              {result.votes} · {percent}%
                            </span>
                          </div>
                          <div className="poll-bar-track" aria-hidden="true">
                            <span
                              className="poll-bar-fill"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                  <span className="item-meta">
                    {poll.totalVotes} voto(s) en total
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}

function GiveawaysPanel() {
  const { guildId, resources, notify } = usePanel()
  const query = useQuery<{ giveaways: Giveaway[] }>(
    () => gql<{ giveaways: Giveaway[] }>(GIVEAWAYS_QUERY, { guildId }),
    [guildId],
    { pollMs: 5000 },
  )
  const giveaways = query.data?.giveaways ?? []

  const [channelId, setChannelId] = useState('')
  const [prize, setPrize] = useState('')
  const [description, setDescription] = useState('')
  const [winnersCount, setWinnersCount] = useState(1)
  const [endsAt, setEndsAt] = useState('')
  const [requiredRoleId, setRequiredRoleId] = useState('')
  const [minLevel, setMinLevel] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const textChannels = resources.channels.filter(
    (channel) => channel.type === 'text' || channel.type === 'announcement',
  )
  const channelOptions = textChannels.map((channel) => ({
    value: channel.id,
    label: `#${channel.name}`,
  }))
  const roleOptions = resources.roles
    .filter((role) => !role.managed)
    .map((role) => ({ value: role.id, label: `@${role.name}` }))

  const resetForm = () => {
    setChannelId('')
    setPrize('')
    setDescription('')
    setWinnersCount(1)
    setEndsAt('')
    setRequiredRoleId('')
    setMinLevel('')
    setFormError(null)
  }

  const submit = async () => {
    setFormError(null)
    if (!channelId) return setFormError('Elegí el canal del sorteo.')
    if (!prize.trim()) return setFormError('Escribí el premio del sorteo.')
    if (
      !Number.isInteger(winnersCount) ||
      winnersCount < 1 ||
      winnersCount > 20
    ) {
      return setFormError('La cantidad de ganadores debe estar entre 1 y 20.')
    }
    if (!endsAt) return setFormError('Elegí la fecha y hora de cierre.')
    const endDate = new Date(endsAt)
    if (Number.isNaN(endDate.getTime())) {
      return setFormError('La fecha de cierre no es válida.')
    }
    if (endDate.getTime() <= Date.now()) {
      return setFormError('La fecha de cierre tiene que ser futura.')
    }
    let minLevelValue: number | null = null
    if (minLevel.trim() !== '') {
      const parsed = Number(minLevel)
      if (!Number.isInteger(parsed) || parsed < 0) {
        return setFormError(
          'El nivel mínimo tiene que ser un número entero mayor o igual a 0.',
        )
      }
      minLevelValue = parsed
    }
    const input: CreateGiveawayInput = {
      channelId,
      prize: prize.trim(),
      description: description.trim() || null,
      winnersCount,
      endsAt: endDate.toISOString(),
      requiredRoleId: requiredRoleId || null,
      minLevel: minLevelValue,
    }
    setSaving(true)
    try {
      await gql<{ createGiveaway: Giveaway }>(CREATE_GIVEAWAY, {
        guildId,
        input,
      })
      notify('Sorteo publicado en Discord.', 'success')
      resetForm()
      await query.refetch()
    } catch (error) {
      const message = errorText(error)
      setFormError(message)
      notify(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const endGiveaway = async (giveaway: Giveaway, action: 'end' | 'cancel') => {
    try {
      await gql<{ endGiveaway: Giveaway }>(END_GIVEAWAY, {
        guildId,
        id: giveaway.id,
        action,
      })
      notify(
        action === 'end' ? 'Sorteo finalizado.' : 'Sorteo cancelado.',
        'success',
      )
      await query.refetch()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  return (
    <div className="split">
      <Card>
        <CardHeader
          title="Nuevo sorteo"
          description="El bot publica el sorteo en Discord con un botón para participar y lo resuelve en la fecha de cierre."
        />
        <div className="form-grid">
          <SelectField
            label="Canal"
            placeholder="Elegí un canal"
            options={channelOptions}
            value={channelId}
            onChange={setChannelId}
          />
          <TextField
            label="Premio"
            maxLength={120}
            placeholder="Una suscripción de un mes"
            value={prize}
            onChange={(event) => setPrize(event.target.value)}
          />
          <TextAreaField
            label="Descripción (opcional)"
            rows={3}
            maxLength={1000}
            placeholder="Detalles del premio o cómo se entrega."
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <div className="form-grid two">
            <TextField
              label="Cantidad de ganadores"
              type="number"
              min={1}
              max={20}
              step={1}
              value={winnersCount}
              onChange={(event) => {
                const value = Number(event.target.value)
                setWinnersCount(
                  Number.isFinite(value)
                    ? Math.min(20, Math.max(1, Math.round(value)))
                    : 1,
                )
              }}
            />
            <TextField
              label="Cierre del sorteo"
              type="datetime-local"
              step={60}
              hint="Se envía en tu zona horaria local."
              value={endsAt}
              onChange={(event) => setEndsAt(event.target.value)}
            />
          </div>
          <div className="form-grid two">
            <SelectField
              label="Rol requerido (opcional)"
              placeholder="Sin requisito"
              options={roleOptions}
              value={requiredRoleId}
              onChange={setRequiredRoleId}
            />
            <TextField
              label="Nivel mínimo (opcional)"
              type="number"
              min={0}
              step={1}
              placeholder="Sin requisito"
              value={minLevel}
              onChange={(event) => setMinLevel(event.target.value)}
            />
          </div>
        </div>
        {formError ? (
          <p className="form-error" role="alert">
            {formError}
          </p>
        ) : null}
        <div className="form-actions">
          <Button
            variant="primary"
            icon={<Gift size={15} aria-hidden="true" />}
            busy={saving}
            onClick={() => void submit()}
          >
            Publicar sorteo
          </Button>
          <Button variant="ghost" disabled={saving} onClick={resetForm}>
            Limpiar
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Sorteos"
          description={`${giveaways.length} sorteo(s) en el servidor. Se actualiza solo cada 5 segundos.`}
        />
        {query.loading && !query.data ? (
          <div className="skeleton skeleton-block" />
        ) : query.error && !query.data ? (
          <ErrorBlock message={query.error} onRetry={query.refetch} />
        ) : giveaways.length === 0 ? (
          <EmptyState
            icon={<Gift size={20} aria-hidden="true" />}
            title="Todavía no hay sorteos"
          >
            Creá el primero con el formulario de la izquierda. Las personas
            participan con el botón que publica el bot en el canal.
          </EmptyState>
        ) : (
          <ul className="poll-list">
            {giveaways.map((giveaway) => {
              const meta = GIVEAWAY_STATUS[giveaway.status] ?? {
                label: giveaway.status,
                tone: 'neutral' as PillTone,
              }
              return (
                <li key={giveaway.id} className="poll-card">
                  <div className="rule-head">
                    <div>
                      <div className="item-title-line">
                        <Pill tone={meta.tone}>{meta.label}</Pill>
                        <strong>{giveaway.prize}</strong>
                      </div>
                      {giveaway.description ? (
                        <p className="item-body-text">{giveaway.description}</p>
                      ) : null}
                      <span className="item-meta">
                        {channelLabel(resources.channels, giveaway.channelId)} ·
                        Creado por {giveaway.createdByTag} · Termina{' '}
                        {formatDateTime(giveaway.endsAt)}
                        {giveaway.endedAt
                          ? ` · Terminó ${formatDateTime(giveaway.endedAt)}`
                          : ''}
                      </span>
                    </div>
                    {giveaway.status === 'open' ? (
                      <div className="item-actions">
                        <InlineConfirm
                          label="Terminar"
                          confirmLabel="¿Elegir ganadores?"
                          icon={<Check size={14} aria-hidden="true" />}
                          onConfirm={() => endGiveaway(giveaway, 'end')}
                        />
                        <InlineConfirm
                          label="Cancelar"
                          confirmLabel="¿Cancelar sorteo?"
                          icon={<X size={14} aria-hidden="true" />}
                          onConfirm={() => endGiveaway(giveaway, 'cancel')}
                        />
                      </div>
                    ) : null}
                  </div>
                  <div className="rule-actions-line">
                    <Pill tone="info">{giveaway.winnersCount} ganador(es)</Pill>
                    <Pill tone="neutral">
                      {giveaway.entries} participante(s)
                    </Pill>
                    {giveaway.requiredRoleId ? (
                      <Pill tone="warning">
                        Rol requerido:{' '}
                        {roleLabel(resources.roles, giveaway.requiredRoleId)}
                      </Pill>
                    ) : null}
                    {giveaway.minLevel !== null ? (
                      <Pill tone="warning">
                        Nivel mínimo {giveaway.minLevel}
                      </Pill>
                    ) : null}
                  </div>
                  {giveaway.winnerIds.length > 0 ? (
                    <span className="item-meta">
                      Ganadores:{' '}
                      {giveaway.winnerIds.map((id) => `<@${id}>`).join(' ')}
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}

export function PollsSection() {
  const [tab, setTab] = useState('encuestas')
  return (
    <>
      <SectionHeader
        title="Encuestas y sorteos"
        description="Encuestas con votos por botones y sorteos con requisitos que el bot publica, cuenta y resuelve en Discord."
      />
      <div className="toolbar">
        <Tabs
          tabs={[
            { id: 'encuestas', label: 'Encuestas' },
            { id: 'sorteos', label: 'Sorteos' },
          ]}
          value={tab}
          onChange={setTab}
          label="Encuestas o sorteos"
        />
      </div>
      {tab === 'encuestas' ? <PollsPanel /> : <GiveawaysPanel />}
    </>
  )
}
