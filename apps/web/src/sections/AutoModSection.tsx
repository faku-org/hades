import { useState } from 'react'
import { Play, Plus, Trash, Zap } from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { channelLabel, errorText, gql } from '../lib/api.ts'
import { formatDurationSeconds } from '../lib/format.ts'
import {
  AUTOMOD_RULES_QUERY,
  CREATE_AUTOMOD_RULE,
  DELETE_AUTOMOD_RULE,
  PREVIEW_AUTOMOD,
  UPDATE_AUTOMOD_RULE,
  UPDATE_GUILD_SETTINGS,
} from '../lib/graphql.ts'
import { useAutosave, useQuery } from '../lib/hooks.ts'
import type {
  AutoModPreview,
  AutoModRule,
  GuildSettings,
} from '../lib/types.ts'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  FieldShell,
  InlineConfirm,
  Pill,
  SaveIndicator,
  SectionHeader,
  SelectField,
  TextAreaField,
  TextField,
  Toggle,
} from '../components/ui.tsx'

const TRIGGERS: Record<number, string> = {
  1: 'Palabras clave',
  3: 'Spam',
  4: 'Contenido predefinido',
  5: 'Menciones masivas',
  6: 'Enlaces',
}

const TRIGGER_OPTIONS = [
  {
    value: '1',
    label: 'Palabras clave · bloquea mensajes que contengan ciertas palabras',
  },
  { value: '3', label: 'Spam · mensajes repetidos o demasiado rápidos' },
  {
    value: '4',
    label:
      'Contenido predefinido · lenguaje ofensivo, contenido sexual o discriminación',
  },
  { value: '5', label: 'Menciones masivas · límite de menciones por mensaje' },
  {
    value: '6',
    label: 'Enlaces · bloquea mensajes con enlaces e invitaciones',
  },
]

const PRESET_OPTIONS = [
  { id: 1, label: 'Lenguaje ofensivo' },
  { id: 2, label: 'Contenido sexual' },
  { id: 3, label: 'Insultos discriminatorios' },
]

const TIMEOUT_OPTIONS = [
  { value: 0, label: 'Sin aislamiento' },
  { value: 300, label: '5 minutos' },
  { value: 600, label: '10 minutos' },
  { value: 3600, label: '1 hora' },
  { value: 86400, label: '1 día' },
  { value: 604800, label: '7 días' },
  { value: 2419200, label: '28 días' },
]

interface RuleForm {
  name: string
  triggerType: number
  keywords: string
  presets: number[]
  mentionLimit: number
  blockMessage: boolean
  alertChannelId: string
  timeoutSeconds: number
  enabled: boolean
}

const EMPTY_RULE: RuleForm = {
  name: '',
  triggerType: 1,
  keywords: '',
  presets: [],
  mentionLimit: 5,
  blockMessage: true,
  alertChannelId: '',
  timeoutSeconds: 0,
  enabled: true,
}

function errorMessage(error: unknown): string {
  return errorText(error)
}

export function AutoModSection() {
  const { guildId, resources, settings, setSettings, notify } = usePanel()
  const query = useQuery<{ automodRules: AutoModRule[] }>(
    () =>
      gql<{ automodRules: AutoModRule[] }>(AUTOMOD_RULES_QUERY, { guildId }),
    [guildId],
  )
  const [draft, setDraft] = useState({
    automodEnabled: settings.automodEnabled,
    automodAlertChannelId: settings.automodAlertChannelId,
  })
  const autosave = useAutosave(
    draft,
    async (value) => {
      const data = await gql<{ updateGuildSettings: GuildSettings }>(
        UPDATE_GUILD_SETTINGS,
        {
          guildId,
          input: value,
        },
      )
      setSettings(data.updateGuildSettings)
    },
    { resetKey: guildId },
  )

  const [form, setForm] = useState<RuleForm>(EMPTY_RULE)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [previewText, setPreviewText] = useState('')
  const [preview, setPreview] = useState<AutoModPreview | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [previewBusy, setPreviewBusy] = useState(false)

  const textChannels = resources.channels.filter(
    (channel) => channel.type === 'text' || channel.type === 'announcement',
  )
  const channelOptions = textChannels.map((channel) => ({
    value: channel.id,
    label: `#${channel.name}`,
  }))
  const rules = query.data?.automodRules ?? []
  const editingRule = editingId
    ? (rules.find((rule) => rule.id === editingId) ?? null)
    : null
  const set = <K extends keyof RuleForm>(key: K, value: RuleForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const reset = () => {
    setEditingId(null)
    setForm(EMPTY_RULE)
    setFormError(null)
  }

  const startEdit = (rule: AutoModRule) => {
    setEditingId(rule.id)
    setForm({
      name: rule.name,
      triggerType: rule.triggerType,
      keywords: rule.keywordFilter.join('\n'),
      presets: rule.presets,
      mentionLimit: rule.mentionLimit ?? 5,
      blockMessage: rule.blockMessage,
      alertChannelId: rule.alertChannelId ?? '',
      timeoutSeconds: rule.timeoutSeconds ?? 0,
      enabled: rule.enabled,
    })
    setFormError(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const submit = async () => {
    setFormError(null)
    if (!form.name.trim()) return setFormError('La regla necesita un nombre.')
    const keywords = form.keywords
      .split(/[\n,]/)
      .map((word) => word.trim())
      .filter(Boolean)
    if (form.triggerType === 1 && keywords.length === 0) {
      return setFormError(
        'Agregá al menos una palabra clave (una por línea o separadas por coma).',
      )
    }
    if (form.triggerType === 4 && form.presets.length === 0) {
      return setFormError('Elegí al menos una categoría de contenido.')
    }
    if (
      form.triggerType === 5 &&
      (!Number.isInteger(form.mentionLimit) ||
        form.mentionLimit < 1 ||
        form.mentionLimit > 50)
    ) {
      return setFormError('El límite de menciones debe estar entre 1 y 50.')
    }
    if (
      !form.blockMessage &&
      !form.alertChannelId &&
      form.timeoutSeconds === 0
    ) {
      return setFormError(
        'Elegí al menos una acción: bloquear el mensaje, avisar en un canal o aislar al usuario.',
      )
    }
    setSaving(true)
    const input = {
      name: form.name.trim(),
      triggerType: form.triggerType,
      keywordFilter: form.triggerType === 1 ? keywords : [],
      presets: form.triggerType === 4 ? form.presets : [],
      mentionLimit: form.triggerType === 5 ? form.mentionLimit : null,
      allowList: editingRule?.allowList ?? [],
      blockMessage: form.blockMessage,
      alertChannelId: form.alertChannelId || null,
      timeoutSeconds: form.timeoutSeconds === 0 ? null : form.timeoutSeconds,
      enabled: form.enabled,
      exemptRoles: editingRule?.exemptRoles ?? [],
      exemptChannels: editingRule?.exemptChannels ?? [],
    }
    try {
      if (editingId) {
        await gql(UPDATE_AUTOMOD_RULE, { guildId, id: editingId, input })
        notify(`Regla «${input.name}» actualizada en Discord.`, 'success')
      } else {
        await gql(CREATE_AUTOMOD_RULE, { guildId, input })
        notify(`Regla «${input.name}» creada en Discord AutoMod.`, 'success')
      }
      await query.refetch()
      reset()
    } catch (error) {
      const message = errorMessage(error)
      setFormError(message)
      notify(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const runPreview = async () => {
    setPreviewError(null)
    if (!previewText.trim()) {
      return setPreviewError('Escribí un texto de prueba para evaluar.')
    }
    const keywords = form.keywords
      .split(/[\n,]/)
      .map((word) => word.trim())
      .filter(Boolean)
    const input = {
      name: form.name.trim() || 'Vista previa',
      triggerType: form.triggerType,
      keywordFilter: form.triggerType === 1 ? keywords : [],
      presets: form.triggerType === 4 ? form.presets : [],
      mentionLimit: form.triggerType === 5 ? form.mentionLimit : null,
      allowList: editingRule?.allowList ?? [],
      blockMessage: form.blockMessage,
      alertChannelId: null,
      timeoutSeconds: null,
      enabled: true,
      exemptRoles: [],
      exemptChannels: [],
    }
    setPreviewBusy(true)
    try {
      const data = await gql<{ previewAutoMod: AutoModPreview }>(
        PREVIEW_AUTOMOD,
        { guildId, input, text: previewText },
      )
      setPreview(data.previewAutoMod)
    } catch (error) {
      const message = errorMessage(error)
      setPreviewError(message)
    } finally {
      setPreviewBusy(false)
    }
  }

  const remove = async (rule: AutoModRule) => {
    try {
      await gql(DELETE_AUTOMOD_RULE, { guildId, id: rule.id })
      notify(`Regla «${rule.name}» eliminada de Discord.`, 'success')
      if (editingId === rule.id) reset()
      await query.refetch()
    } catch (error) {
      notify(errorMessage(error), 'error')
    }
  }

  const timeoutOptions = [...TIMEOUT_OPTIONS]
  if (
    form.timeoutSeconds !== 0 &&
    !timeoutOptions.some((option) => option.value === form.timeoutSeconds)
  ) {
    timeoutOptions.push({
      value: form.timeoutSeconds,
      label: formatDurationSeconds(form.timeoutSeconds),
    })
  }

  return (
    <>
      <SectionHeader
        title="AutoMod de Discord"
        description="Creá y editá las reglas de AutoModeration directamente en Discord. El bot registra cada bloqueo en la actividad y en el canal de alertas."
      />

      <Card>
        <CardHeader
          title="Estado de AutoMod"
          description="Estas dos opciones son la configuración general de Hades para AutoMod."
          actions={
            <SaveIndicator
              status={autosave.status}
              error={autosave.error}
              onRetry={autosave.retry}
            />
          }
        />
        <div className="automod-global">
          <Toggle
            checked={draft.automodEnabled}
            onChange={(value) =>
              setDraft((current) => ({ ...current, automodEnabled: value }))
            }
            label="AutoMod activado en este servidor"
            hint="Se guarda solo. Las reglas activas o inactivas se controlan una por una en la lista de abajo."
          />
          <SelectField
            label="Canal de alertas de AutoMod"
            hint="Además de las alertas que configure Discord, Hades manda acá un resumen de cada bloqueo con la palabra detectada y el contenido."
            placeholder="Usar el canal de registros"
            options={channelOptions}
            value={draft.automodAlertChannelId ?? ''}
            onChange={(value) =>
              setDraft((current) => ({
                ...current,
                automodAlertChannelId: value || null,
              }))
            }
          />
        </div>
      </Card>

      <div className="split split-wide-left">
        <Card>
          <CardHeader
            title={editingId ? 'Editar regla' : 'Nueva regla'}
            description="Los cambios se aplican a Discord AutoMod al guardar. Las reglas requieren que el bot tenga el permiso Gestionar servidor."
          />
          <div className="form-grid">
            <TextField
              label="Nombre de la regla"
              value={form.name}
              maxLength={100}
              placeholder="Bloquear invitaciones a otros servidores"
              onChange={(event) => set('name', event.target.value)}
            />
            <SelectField
              label="Disparador"
              options={TRIGGER_OPTIONS}
              value={String(form.triggerType)}
              onChange={(value) => set('triggerType', Number(value))}
            />

            {form.triggerType === 1 ? (
              <TextAreaField
                label="Palabras clave"
                hint="Una por línea o separadas por coma. Discord bloquea el mensaje si contiene alguna."
                rows={4}
                value={form.keywords}
                placeholder={'discord.gg/\ndiscord.com/invite/'}
                onChange={(event) => set('keywords', event.target.value)}
              />
            ) : null}

            {form.triggerType === 4 ? (
              <FieldShell
                label="Categorías de contenido"
                hint="Las categorías las evalúa el modelo de lenguaje de Discord."
              >
                <div className="checkbox-stack">
                  {PRESET_OPTIONS.map((preset) => {
                    const checked = form.presets.includes(preset.id)
                    return (
                      <label key={preset.id} className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) =>
                            set(
                              'presets',
                              event.target.checked
                                ? [...form.presets, preset.id]
                                : form.presets.filter((id) => id !== preset.id),
                            )
                          }
                        />
                        <span>{preset.label}</span>
                      </label>
                    )
                  })}
                </div>
              </FieldShell>
            ) : null}

            {form.triggerType === 5 ? (
              <TextField
                label="Límite de menciones por mensaje"
                type="number"
                min={1}
                max={50}
                hint="Entre 1 y 50. Si un mensaje supera este número de menciones, AutoMod actúa."
                value={form.mentionLimit}
                onChange={(event) =>
                  set('mentionLimit', Number(event.target.value) || 1)
                }
              />
            ) : null}

            <FieldShell
              label="Acciones"
              hint="Podés combinar varias. Si el bot no tiene permisos para una, Discord rechaza la regla."
            >
              <div className="toggle-stack tight">
                <Toggle
                  checked={form.blockMessage}
                  onChange={(value) => set('blockMessage', value)}
                  label="Bloquear el mensaje"
                  hint="El mensaje no se publica y quien lo escribió recibe un aviso privado."
                />
              </div>
            </FieldShell>

            <div className="form-grid two">
              <SelectField
                label="Avisar en un canal"
                placeholder="No enviar alerta de Discord"
                options={channelOptions}
                hint="Discord publica ahí el mensaje bloqueado y el usuario."
                value={form.alertChannelId}
                onChange={(value) => set('alertChannelId', value)}
              />
              <SelectField
                label="Aislar al usuario"
                options={timeoutOptions.map((option) => ({
                  value: String(option.value),
                  label: option.label,
                }))}
                hint="Tiempo de aislamiento (timeout) además de las otras acciones."
                value={String(form.timeoutSeconds)}
                onChange={(value) => set('timeoutSeconds', Number(value))}
              />
            </div>

            <div className="toggle-stack tight">
              <Toggle
                checked={form.enabled}
                onChange={(value) => set('enabled', value)}
                label="Regla activa"
                hint="Si la desactivás, queda creada en Discord pero no actúa."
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
              icon={<Plus size={15} />}
              busy={saving}
              onClick={submit}
            >
              {editingId ? 'Guardar regla' : 'Crear regla en Discord'}
            </Button>
            {editingId ? (
              <Button variant="ghost" onClick={reset}>
                Cancelar edición
              </Button>
            ) : null}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Reglas de AutoMod"
            description={`${rules.length} regla(s) en Discord. Las excepciones de roles y canales se administran desde Discord. Las ejecuciones de AutoMod quedan registradas en Logs de eventos.`}
          />
          {query.loading && !query.data ? (
            <div className="skeleton skeleton-block" />
          ) : query.error && !query.data ? (
            <ErrorBlock message={query.error} onRetry={query.refetch} />
          ) : rules.length === 0 ? (
            <EmptyState
              icon={<Zap size={20} />}
              title="No hay reglas de AutoMod"
            >
              Creá la primera con el formulario de la izquierda. Por ejemplo:
              bloquear invitaciones a otros servidores.
            </EmptyState>
          ) : (
            <ul className="rule-list">
              {rules.map((rule) => (
                <li
                  key={rule.id}
                  className={`rule-card ${editingId === rule.id ? 'editing' : ''}`}
                >
                  <div className="rule-head">
                    <div>
                      <strong>{rule.name}</strong>
                      <div className="item-title-line">
                        <Pill tone={rule.enabled ? 'success' : 'neutral'}>
                          {rule.enabled ? 'Activa' : 'Inactiva'}
                        </Pill>
                        <Pill tone="info">
                          {TRIGGERS[rule.triggerType] ??
                            `Tipo ${rule.triggerType}`}
                        </Pill>
                      </div>
                    </div>
                    <div className="item-actions">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => startEdit(rule)}
                      >
                        Editar
                      </Button>
                      <InlineConfirm
                        label="Eliminar"
                        confirmLabel="¿Eliminar regla?"
                        onConfirm={() => remove(rule)}
                      />
                    </div>
                  </div>
                  <p className="rule-summary">
                    {rule.triggerType === 1
                      ? `Palabras: ${rule.keywordFilter.join(', ')}`
                      : rule.triggerType === 4
                        ? `Categorías: ${rule.presets
                            .map(
                              (id) =>
                                PRESET_OPTIONS.find(
                                  (preset) => preset.id === id,
                                )?.label ?? `#${id}`,
                            )
                            .join(', ')}`
                        : rule.triggerType === 5
                          ? `Máximo ${rule.mentionLimit ?? 5} menciones por mensaje`
                          : rule.triggerType === 6
                            ? 'Bloquea mensajes con enlaces e invitaciones.'
                            : 'Detecta mensajes repetidos o enviados demasiado rápido.'}
                  </p>
                  <div className="rule-actions-line">
                    {rule.blockMessage ? (
                      <Pill tone="danger">Bloquea el mensaje</Pill>
                    ) : null}
                    {rule.alertChannelId ? (
                      <Pill tone="warning">
                        Avisa en{' '}
                        {channelLabel(resources.channels, rule.alertChannelId)}
                      </Pill>
                    ) : null}
                    {rule.timeoutSeconds ? (
                      <Pill tone="warning">
                        Aísla {formatDurationSeconds(rule.timeoutSeconds)}
                      </Pill>
                    ) : null}
                    {rule.exemptRoles.length > 0 ? (
                      <Pill tone="neutral">
                        {rule.exemptRoles.length} rol(es) exento(s)
                      </Pill>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Vista previa de coincidencias"
          description="Probá cómo evaluaría AutoMod un mensaje con el disparador y las acciones del formulario actual. No crea ni modifica reglas."
        />
        <div className="form-grid">
          <TextAreaField
            label="Texto de prueba"
            rows={3}
            placeholder="Escribí un mensaje para ver si AutoMod lo bloquearía."
            value={previewText}
            onChange={(event) => setPreviewText(event.target.value)}
          />
          {previewError ? (
            <p className="form-error" role="alert">
              {previewError}
            </p>
          ) : null}
          <div className="form-actions">
            <Button
              variant="secondary"
              icon={<Play size={15} aria-hidden="true" />}
              busy={previewBusy}
              onClick={() => void runPreview()}
            >
              Probar vista previa
            </Button>
          </div>
        </div>
        {preview ? (
          <div className="preview-result">
            <div className="item-title-line">
              <Pill tone={preview.matched ? 'danger' : 'success'}>
                {preview.matched ? 'El mensaje coincide' : 'Sin coincidencia'}
              </Pill>
              {preview.reason ? (
                <span className="item-meta">{preview.reason}</span>
              ) : null}
            </div>
            {preview.matches.length > 0 ? (
              <ul className="check-list">
                {preview.matches.map((match, index) => (
                  <li key={`${match}-${index}`}>
                    <code className="mono">{match}</code>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </Card>

      <div className="hint-row">
        <Trash size={14} aria-hidden="true" />
        <span>
          Las reglas que elimines acá también se borran de Discord. Si necesitás
          excepciones por rol o canal, creálas o editalas desde la configuración
          de AutoMod en Discord.
        </span>
      </div>
    </>
  )
}
