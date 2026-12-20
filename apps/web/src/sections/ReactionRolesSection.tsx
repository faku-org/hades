import { useRef, useState } from 'react'
import { Plus, Trash, Users } from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { channelLabel, errorText, gql, roleLabel } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import {
  CREATE_REACTION_ROLE_GROUP,
  DELETE_REACTION_ROLE_GROUP,
  REACTION_ROLES_QUERY,
} from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type { ReactionRoleGroup } from '../lib/types.ts'
import { DiscordPreview } from '../components/DiscordPreview.tsx'
import { EmojiField } from '../components/EmojiPicker.tsx'
import { RoleCombobox } from '../components/RoleCombobox.tsx'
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
  SelectField,
  TextAreaField,
  TextField,
} from '../components/ui.tsx'
import { ColorPicker } from '../components/ColorPicker.tsx'

interface EntryDraft {
  key: number
  emoji: string
  roleIds: string[]
  label: string
}

function emojiKeyParts(key: string): { name: string; id: string } | null {
  const parts = key.split(':')
  if (parts.length < 2) return null
  const id = parts[parts.length - 1] ?? ''
  const name = parts[parts.length - 2] ?? ''
  if (!/^\d{5,25}$/.test(id) || !name) return null
  return { name, id }
}

function emojiLabel(key: string): string {
  const parts = emojiKeyParts(key)
  return parts ? `:${parts.name}:` : key
}

function ReactionEmoji({
  emojiKey,
  emojis,
}: {
  emojiKey: string
  emojis: { id: string; name: string; url: string | null }[]
}) {
  const parts = emojiKeyParts(emojiKey)
  if (parts === null) return <span className="reaction-emoji">{emojiKey}</span>
  const resource = emojis.find((emoji) => emoji.id === parts.id)
  if (resource?.url)
    return (
      <span className="reaction-emoji">
        <img src={resource.url} alt={resource.name} />
      </span>
    )
  return (
    <span className="reaction-emoji custom" title={emojiKey}>
      :{parts.name}:
    </span>
  )
}

const DEFAULT_DESCRIPTION =
  'Reaccioná con el emoji que quieras para recibir el rol. Podés quitarlo sacando la reacción.'

export function ReactionRolesSection() {
  const { guildId, resources, notify } = usePanel()
  const query = useQuery<{ reactionRoleGroups: ReactionRoleGroup[] }>(
    () =>
      gql<{ reactionRoleGroups: ReactionRoleGroup[] }>(REACTION_ROLES_QUERY, {
        guildId,
      }),
    [guildId],
  )
  const nextKey = useRef(2)
  const textChannels = resources.channels.filter(
    (channel) => channel.type === 'text' || channel.type === 'announcement',
  )
  const roleOptions = resources.roles
    .filter((role) => !role.managed)
    .map((role) => ({ value: role.id, label: `@${role.name}` }))

  const [channelId, setChannelId] = useState('')
  const [title, setTitle] = useState('Elegí tus roles')
  const [description, setDescription] = useState(DEFAULT_DESCRIPTION)
  const [color, setColor] = useState('#b7f36b')
  const [entries, setEntries] = useState<EntryDraft[]>([
    { key: 1, emoji: '', roleIds: [], label: '' },
  ])
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const groups = query.data?.reactionRoleGroups ?? []

  const addEntry = () => {
    const key = nextKey.current++
    setEntries((current) => [
      ...current,
      { key, emoji: '', roleIds: [], label: '' },
    ])
  }

  const updateEntry = (
    key: number,
    patch: Partial<Omit<EntryDraft, 'key'>>,
  ) => {
    setEntries((current) =>
      current.map((entry) =>
        entry.key === key ? { ...entry, ...patch } : entry,
      ),
    )
  }

  const removeEntry = (key: number) => {
    setEntries((current) =>
      current.length <= 1
        ? current
        : current.filter((entry) => entry.key !== key),
    )
  }

  const reset = () => {
    setChannelId('')
    setTitle('Elegí tus roles')
    setDescription(DEFAULT_DESCRIPTION)
    setColor('#b7f36b')
    setEntries([{ key: nextKey.current++, emoji: '', roleIds: [], label: '' }])
    setFormError(null)
  }

  const submit = async () => {
    setFormError(null)
    if (!channelId)
      return setFormError('Elegí el canal donde publicar el mensaje de roles.')
    if (!title.trim()) return setFormError('El título no puede quedar vacío.')
    if (!description.trim())
      return setFormError('La descripción no puede quedar vacía.')
    if (!/^#[0-9a-fA-F]{6}$/.test(color.trim()))
      return setFormError('El color debe ser hexadecimal, por ejemplo #b7f36b.')
    if (entries.length === 0)
      return setFormError('Agregá al menos un rol por reacción.')
    const seen = new Set<string>()
    for (const [index, entry] of entries.entries()) {
      if (!entry.emoji.trim())
        return setFormError(`Falta el emoji de la fila ${index + 1}.`)
      if (entry.roleIds.length === 0)
        return setFormError(`Elegí al menos un rol en la fila ${index + 1}.`)
      if (entry.roleIds.length > 15)
        return setFormError(
          `La fila ${index + 1} tiene más de 15 roles. Dejá hasta 15.`,
        )
      const normalized = entry.emoji.trim()
      if (seen.has(normalized))
        return setFormError(`El emoji ${normalized} está repetido.`)
      seen.add(normalized)
    }
    setSending(true)
    try {
      await gql(CREATE_REACTION_ROLE_GROUP, {
        guildId,
        input: {
          channelId,
          title: title.trim(),
          description: description.trim(),
          color: color.trim(),
          entries: entries.map((entry) => ({
            emoji: entry.emoji.trim(),
            roleIds: entry.roleIds,
            label: entry.label.trim() || null,
          })),
        },
      })
      notify('Mensaje de roles por reacción publicado en Discord.', 'success')
      await query.refetch()
      reset()
    } catch (error) {
      const message = errorText(error)
      setFormError(message)
      notify(message, 'error')
    } finally {
      setSending(false)
    }
  }

  const removeGroup = async (group: ReactionRoleGroup) => {
    try {
      await gql(DELETE_REACTION_ROLE_GROUP, {
        guildId,
        messageId: group.messageId,
      })
      notify('Grupo de roles por reacción eliminado.', 'success')
      await query.refetch()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  const previewEntries = entries.filter(
    (entry) => entry.emoji.trim() && entry.roleIds.length > 0,
  )

  return (
    <>
      <SectionHeader
        title="Roles por reacción"
        description="Publicá un mensaje con reacciones: quien reacciona recibe el rol y al sacar la reacción lo pierde. Ideal para avisos, eventos o gaming."
      />

      <div className="split">
        <Card>
          <CardHeader
            title="Nuevo mensaje de roles"
            description="El bot envía el embed, reacciona con cada emoji y queda escuchando para asignar los roles."
          />
          <div className="form-grid">
            <SelectField
              label="Canal"
              placeholder="Elegí un canal"
              options={textChannels.map((channel) => ({
                value: channel.id,
                label: `#${channel.name}`,
              }))}
              value={channelId}
              onChange={(event) => setChannelId(event.target.value)}
            />
            <TextField
              label="Título"
              value={title}
              maxLength={256}
              onChange={(event) => setTitle(event.target.value)}
            />
            <TextAreaField
              label="Descripción"
              value={description}
              maxLength={2000}
              rows={2}
              onChange={(event) => setDescription(event.target.value)}
            />
            <FieldShell label="Color del embed">
              <div className="color-field">
                <ColorPicker
                  label="Elegir color del embed"
                  value={color}
                  onChange={setColor}
                />
                <input
                  className="input mono"
                  aria-label="Color del embed (hex)"
                  value={color}
                  maxLength={7}
                  onChange={(event) => setColor(event.target.value)}
                />
              </div>
            </FieldShell>

            <FieldShell
              label="Reacciones y roles"
              hint="Elegí un emoji (unicode o del servidor) y uno o varios roles por reacción. Cada emoji asigna todos sus roles."
            >
              <div className="entry-list">
                {entries.map((entry, index) => (
                  <div className="entry-row" key={entry.key}>
                    <EmojiField
                      emojis={resources.emojis}
                      ariaLabel={`Emoji de la fila ${index + 1}`}
                      value={entry.emoji}
                      onChange={(emoji) => updateEntry(entry.key, { emoji })}
                    />
                    <RoleCombobox
                      options={roleOptions}
                      value={entry.roleIds}
                      max={15}
                      ariaLabel={`Roles de la fila ${index + 1}`}
                      placeholder="Elegí uno o más roles"
                      onChange={(roleIds) =>
                        updateEntry(entry.key, { roleIds })
                      }
                    />
                    <input
                      className="input"
                      aria-label={`Etiqueta de la fila ${index + 1}`}
                      placeholder="Etiqueta (opcional)"
                      value={entry.label}
                      maxLength={100}
                      onChange={(event) =>
                        updateEntry(entry.key, { label: event.target.value })
                      }
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Quitar fila ${index + 1}`}
                      title="Quitar fila"
                      disabled={entries.length <= 1}
                      onClick={() => removeEntry(entry.key)}
                    >
                      <Trash size={15} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </FieldShell>
            <div>
              <Button
                variant="secondary"
                size="sm"
                icon={<Plus size={14} />}
                onClick={addEntry}
                disabled={entries.length >= 20}
              >
                Agregar reacción
              </Button>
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
              icon={<Users size={15} />}
              busy={sending}
              onClick={submit}
            >
              Publicar roles por reacción
            </Button>
          </div>
        </Card>

        <div className="preview-column">
          <div className="sticky-preview">
            <span className="preview-label">Vista previa</span>
            <DiscordPreview
              embed={{ title, description, color }}
              footerNote={
                previewEntries.length === 0 ? (
                  'Completá emoji y rol en al menos una fila para ver las reacciones.'
                ) : (
                  <span className="preview-reactions">
                    {previewEntries.map((entry) => (
                      <span key={entry.key} className="reaction-chip">
                        {emojiLabel(entry.emoji)}{' '}
                        {entry.label.trim() ||
                          entry.roleIds
                            .map((roleId) => roleLabel(resources.roles, roleId))
                            .join(', ')}
                      </span>
                    ))}
                  </span>
                )
              }
            />
            <div className="hint-card">
              <strong>Requisitos en Discord</strong>
              <ul className="check-list">
                <li>El bot necesita el permiso «Gestionar roles».</li>
                <li>
                  El rol más alto de Hades tiene que estar por encima de los
                  roles que asigna.
                </li>
                <li>Los emojis personalizados deben ser de este servidor.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Mensajes publicados"
          description={`${groups.length} mensaje(s) de roles por reacción activos.`}
        />
        {query.loading && !query.data ? (
          <div className="skeleton skeleton-block" />
        ) : query.error && !query.data ? (
          <ErrorBlock message={query.error} onRetry={query.refetch} />
        ) : groups.length === 0 ? (
          <EmptyState
            icon={<Users size={20} />}
            title="Todavía no hay roles por reacción"
          >
            Publicá el primer mensaje con el formulario de arriba. Por ejemplo:
            Avisos 📣, Eventos 🎉 y Gaming 🎮.
          </EmptyState>
        ) : (
          <ul className="item-list">
            {groups.map((group) => (
              <li key={group.messageId} className="item-row item-row-top">
                <span className="item-icon" aria-hidden="true">
                  <Users size={17} />
                </span>
                <div className="item-body">
                  <div className="item-title-line">
                    <strong>{group.title ?? 'Mensaje de roles'}</strong>
                    <Pill tone="info">
                      {channelLabel(resources.channels, group.channelId)}
                    </Pill>
                  </div>
                  {group.description ? <p>{group.description}</p> : null}
                  <ul className="reaction-list">
                    {group.entries.map((entry) => (
                      <li key={entry.id}>
                        <ReactionEmoji
                          emojiKey={entry.emoji}
                          emojis={resources.emojis}
                        />
                        <span>
                          {entry.label ??
                            entry.roleIds
                              .map((roleId) =>
                                roleLabel(resources.roles, roleId),
                              )
                              .join(', ')}
                        </span>
                        {entry.roleIds.map((roleId) => (
                          <Pill key={roleId} tone="accent">
                            {roleLabel(resources.roles, roleId)}
                          </Pill>
                        ))}
                      </li>
                    ))}
                  </ul>
                  <span className="item-meta">
                    Publicado {formatDateTime(group.createdAt)} · mensaje{' '}
                    <code>{group.messageId}</code>
                  </span>
                </div>
                <InlineConfirm
                  label="Eliminar"
                  confirmLabel="¿Eliminar mensaje y roles?"
                  onConfirm={() => removeGroup(group)}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}
