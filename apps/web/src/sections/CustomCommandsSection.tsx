import { useState } from 'react'
import { Plus, Puzzle, Trash } from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { errorText, gql } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import {
  CREATE_CUSTOM_COMMAND,
  CUSTOM_COMMANDS_QUERY,
  DELETE_CUSTOM_COMMAND,
  UPDATE_CUSTOM_COMMAND,
} from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type { CustomCommand } from '../lib/types.ts'
import { DiscordPreview } from '../components/DiscordPreview.tsx'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  FieldShell,
  InlineConfirm,
  Pill,
  SectionHeader,
  Tabs,
  TextAreaField,
  TextField,
  Toggle,
} from '../components/ui.tsx'

const EMPTY_FORM = {
  name: '',
  response: '',
  embedTitle: '',
  embedDescription: '',
  embedColor: '',
  deleteTrigger: false,
  enabled: true,
}

const NAME_RE = /^[a-z0-9_-]{1,32}$/

export function CustomCommandsSection() {
  const { guildId, settings, notify } = usePanel()
  const query = useQuery<{ customCommands: CustomCommand[] }>(
    () =>
      gql<{ customCommands: CustomCommand[] }>(CUSTOM_COMMANDS_QUERY, {
        guildId,
      }),
    [guildId],
  )
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [tab, setTab] = useState('editor')

  const commands = query.data?.customCommands ?? []
  const set = <K extends keyof typeof EMPTY_FORM>(
    key: K,
    value: (typeof EMPTY_FORM)[K],
  ) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const startEdit = (command: CustomCommand) => {
    setEditingId(command.id)
    setForm({
      name: command.name,
      response: command.response,
      embedTitle: command.embedTitle ?? '',
      embedDescription: command.embedDescription ?? '',
      embedColor: command.embedColor ?? '',
      deleteTrigger: command.deleteTrigger,
      enabled: command.enabled,
    })
    setFormError(null)
    setTab('editor')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const reset = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setFormError(null)
  }

  const submit = async () => {
    setFormError(null)
    const name = form.name.trim().toLowerCase()
    if (!NAME_RE.test(name)) {
      return setFormError(
        'El nombre solo puede tener minúsculas, números, guiones y guiones bajos (hasta 32).',
      )
    }
    if (!form.response.trim())
      return setFormError('La respuesta no puede quedar vacía.')
    if (
      form.embedColor.trim() &&
      !/^#[0-9a-fA-F]{6}$/.test(form.embedColor.trim())
    ) {
      return setFormError(
        'El color del embed debe ser hexadecimal, por ejemplo #8ecbff, o quedar vacío.',
      )
    }
    setSaving(true)
    const input = {
      name,
      response: form.response.trim(),
      embedTitle: form.embedTitle.trim() || null,
      embedDescription: form.embedDescription.trim() || null,
      embedColor: form.embedColor.trim() || null,
      deleteTrigger: form.deleteTrigger,
      enabled: form.enabled,
    }
    try {
      if (editingId) {
        await gql(UPDATE_CUSTOM_COMMAND, { guildId, id: editingId, input })
        notify(
          `Comando «${settings.commandPrefix}${name}» actualizado.`,
          'success',
        )
      } else {
        await gql(CREATE_CUSTOM_COMMAND, { guildId, input })
        notify(`Comando «${settings.commandPrefix}${name}» creado.`, 'success')
      }
      await query.refetch()
      reset()
    } catch (error) {
      const message = errorText(error)
      setFormError(message)
      notify(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (command: CustomCommand) => {
    try {
      await gql(DELETE_CUSTOM_COMMAND, { guildId, id: command.id })
      notify(`Comando «${command.name}» eliminado.`, 'success')
      if (editingId === command.id) reset()
      await query.refetch()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  const toggleEnabled = async (command: CustomCommand) => {
    try {
      await gql(UPDATE_CUSTOM_COMMAND, {
        guildId,
        id: command.id,
        input: { enabled: !command.enabled },
      })
      await query.refetch()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  const previewText = form.response
    .replaceAll('{user}', '@faku')
    .replaceAll('{username}', 'faku')
    .replaceAll('{server}', 'Servidor Demo')
    .replaceAll('{count}', '1.248')
    .replaceAll('{channel}', '#reglas')

  const previewDescription = form.embedDescription
    .replaceAll('{user}', '@faku')
    .replaceAll('{username}', 'faku')
    .replaceAll('{server}', 'Servidor Demo')
    .replaceAll('{count}', '1.248')
    .replaceAll('{channel}', '#reglas')

  return (
    <>
      <SectionHeader
        title="Comandos personalizados"
        description={`Respuestas automáticas que se disparan con el prefijo «${settings.commandPrefix}». Podés combinar texto, embed y variables.`}
      />

      <div className="toolbar">
        <Tabs
          tabs={[
            {
              id: 'editor',
              label: editingId ? 'Editar comando' : 'Nuevo comando',
            },
            { id: 'list', label: 'Comandos', count: commands.length },
          ]}
          value={tab}
          onChange={setTab}
          label="Editor o lista de comandos"
        />
      </div>

      {tab === 'editor' ? (
        <div className="split">
          <Card>
            <CardHeader
              title={editingId ? 'Editar comando' : 'Nuevo comando'}
              description="La respuesta se envía cuando alguien escribe el prefijo seguido del nombre. Las variables se reemplazan al momento de responder."
            />
            <div className="form-grid">
              <FieldShell
                label="Nombre del comando"
                htmlFor="custom-command-name"
                hint={`Se usa como ${settings.commandPrefix}${form.name.trim().toLowerCase() || 'nombre'}. Solo minúsculas, números, guiones y guiones bajos.`}
              >
                <div className="input-prefix">
                  <span aria-hidden="true">{settings.commandPrefix}</span>
                  <input
                    id="custom-command-name"
                    className="input mono"
                    value={form.name}
                    maxLength={32}
                    placeholder="reglas"
                    onChange={(event) =>
                      set(
                        'name',
                        event.target.value.toLowerCase().replace(/\s+/g, '-'),
                      )
                    }
                  />
                </div>
              </FieldShell>
              <TextAreaField
                label="Respuesta de texto"
                hint="Obligatoria. Variables disponibles: {user}, {username}, {server}, {count}, {channel}."
                value={form.response}
                maxLength={2000}
                rows={3}
                onChange={(event) => set('response', event.target.value)}
              />
              <div className="form-grid two">
                <TextField
                  label="Título del embed (opcional)"
                  value={form.embedTitle}
                  maxLength={256}
                  onChange={(event) => set('embedTitle', event.target.value)}
                />
                <TextField
                  label="Color del embed (opcional)"
                  placeholder="#8ecbff"
                  value={form.embedColor}
                  maxLength={7}
                  onChange={(event) => set('embedColor', event.target.value)}
                />
              </div>
              <TextAreaField
                label="Descripción del embed (opcional)"
                hint="Si completás título o descripción, la respuesta se envía como embed además del texto."
                value={form.embedDescription}
                maxLength={4096}
                rows={3}
                onChange={(event) =>
                  set('embedDescription', event.target.value)
                }
              />
              <div className="toggle-stack">
                <Toggle
                  checked={form.deleteTrigger}
                  onChange={(value) => set('deleteTrigger', value)}
                  label="Borrar el mensaje del comando"
                  hint="Útil para comandos como !redes: el mensaje de quien lo escribió desaparece y queda solo la respuesta."
                />
                <Toggle
                  checked={form.enabled}
                  onChange={(value) => set('enabled', value)}
                  label="Comando activo"
                  hint="Si lo desactivás, el bot ignora el comando sin borrar nada."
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
                {editingId ? 'Guardar cambios' : 'Crear comando'}
              </Button>
              {editingId ? (
                <Button variant="ghost" onClick={reset}>
                  Cancelar edición
                </Button>
              ) : null}
            </div>
          </Card>

          <div className="preview-column">
            <div className="sticky-preview">
              <span className="preview-label">
                Vista previa de la respuesta
              </span>
              <DiscordPreview
                content={`${settings.commandPrefix}${form.name.trim().toLowerCase() || 'comando'}`}
                embed={
                  form.embedTitle.trim() || form.embedDescription.trim()
                    ? {
                        title: form.embedTitle,
                        description: previewDescription,
                        color: form.embedColor || '#b7f36b',
                      }
                    : null
                }
                footerNote={
                  form.response.trim() ? (
                    <>
                      Respuesta de texto: <strong>{previewText}</strong>
                    </>
                  ) : (
                    'Escribí una respuesta para verla acá.'
                  )
                }
              />
            </div>
          </div>
        </div>
      ) : (
        <Card>
          <CardHeader
            title="Comandos del servidor"
            description={`${commands.length} comando(s) configurados. Se disparan con «${settings.commandPrefix}».`}
          />
          {query.loading && !query.data ? (
            <div className="skeleton skeleton-block" />
          ) : query.error && !query.data ? (
            <ErrorBlock message={query.error} onRetry={query.refetch} />
          ) : commands.length === 0 ? (
            <EmptyState
              icon={<Puzzle size={20} />}
              title="Todavía no hay comandos personalizados"
            >
              Creá el primero desde la pestaña «Nuevo comando», por ejemplo{' '}
              <code>{settings.commandPrefix}reglas</code>.
            </EmptyState>
          ) : (
            <ul className="item-list">
              {commands.map((command) => (
                <li key={command.id} className="item-row">
                  <span className="item-icon" aria-hidden="true">
                    <Puzzle size={17} />
                  </span>
                  <div className="item-body">
                    <div className="item-title-line">
                      <code className="command-code">
                        {settings.commandPrefix}
                        {command.name}
                      </code>
                      <Pill tone={command.enabled ? 'success' : 'neutral'}>
                        {command.enabled ? 'Activo' : 'Inactivo'}
                      </Pill>
                      {command.deleteTrigger ? (
                        <Pill tone="info">Borra el disparador</Pill>
                      ) : null}
                      {command.embedTitle || command.embedDescription ? (
                        <Pill tone="accent">Con embed</Pill>
                      ) : null}
                    </div>
                    <p>{command.response}</p>
                    <span className="item-meta">
                      Actualizado {formatDateTime(command.updatedAt)}
                    </span>
                  </div>
                  <div className="item-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => startEdit(command)}
                    >
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void toggleEnabled(command)}
                    >
                      {command.enabled ? 'Desactivar' : 'Activar'}
                    </Button>
                    <InlineConfirm
                      label="Eliminar"
                      confirmLabel="¿Eliminar comando?"
                      onConfirm={() => remove(command)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  )
}
