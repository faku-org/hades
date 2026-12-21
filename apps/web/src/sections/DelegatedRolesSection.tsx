import { useState } from 'react'
import { Plus, UserPlus } from 'runeicons-react'
import { usePanel } from '../PanelContext.tsx'
import { errorText, gql, roleLabel } from '../lib/api.ts'
import { formatDateTime } from '../lib/format.ts'
import {
  CREATE_DELEGATED_ROLE,
  DELEGATED_ROLES_QUERY,
  DELETE_DELEGATED_ROLE,
} from '../lib/graphql.ts'
import { useQuery } from '../lib/hooks.ts'
import type { DelegatedRole } from '../lib/types.ts'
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
} from '../components/ui.tsx'

export function DelegatedRolesSection() {
  const { guildId, resources, notify } = usePanel()
  const query = useQuery<{ delegatedRoles: DelegatedRole[] }>(
    () =>
      gql<{ delegatedRoles: DelegatedRole[] }>(DELEGATED_ROLES_QUERY, {
        guildId,
      }),
    [guildId],
  )
  const [granterRoleId, setGranterRoleId] = useState('')
  const [grantedRoleId, setGrantedRoleId] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const rules = query.data?.delegatedRoles ?? []
  const roleOptions = resources.roles
    .filter((role) => !role.managed)
    .map((role) => ({ value: role.id, label: `@${role.name}` }))

  const submit = async () => {
    setFormError(null)
    if (!granterRoleId)
      return setFormError('Elegí el rol de rango que autoriza a dar el rol.')
    if (!grantedRoleId)
      return setFormError('Elegí el rol que ese rango puede otorgar.')
    if (granterRoleId === grantedRoleId)
      return setFormError('Elegí dos roles distintos.')
    if (
      rules.some(
        (rule) =>
          rule.granterRoleId === granterRoleId &&
          rule.grantedRoleId === grantedRoleId,
      )
    )
      return setFormError('Esa regla de roles ya existe.')
    setSaving(true)
    try {
      await gql(CREATE_DELEGATED_ROLE, {
        guildId,
        input: { granterRoleId, grantedRoleId },
      })
      notify(
        `${roleLabel(resources.roles, granterRoleId)} ahora puede dar ${roleLabel(resources.roles, grantedRoleId)}.`,
        'success',
      )
      await query.refetch()
      setGranterRoleId('')
      setGrantedRoleId('')
    } catch (error) {
      const message = errorText(error)
      setFormError(message)
      notify(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (rule: DelegatedRole) => {
    try {
      await gql(DELETE_DELEGATED_ROLE, { guildId, id: rule.id })
      notify('Regla de roles delegados eliminada.', 'success')
      await query.refetch()
    } catch (error) {
      notify(errorText(error), 'error')
    }
  }

  return (
    <>
      <SectionHeader
        title="Roles delegados"
        description="Los miembros con un rol de rango pueden dar y quitar un rol de amigo con /amigo, sin permisos de administración."
      />

      <div className="split">
        <Card>
          <CardHeader
            title="Nueva regla"
            description="Elegí el rol de rango que autoriza y el rol de amigo que puede otorgar."
          />
          <div className="form-grid">
            <SelectField
              label="Rol de rango (quien da)"
              placeholder="Elegí un rol"
              options={roleOptions}
              value={granterRoleId}
              onChange={(value) => setGranterRoleId(value)}
            />
            <SelectField
              label="Rol que puede otorgar"
              placeholder="Elegí un rol"
              options={roleOptions}
              value={grantedRoleId}
              onChange={(value) => setGrantedRoleId(value)}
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
              icon={<Plus size={15} />}
              busy={saving}
              onClick={submit}
            >
              Agregar regla
            </Button>
          </div>
        </Card>

        <div className="preview-column">
          <div className="hint-card">
            <strong>Cómo funciona</strong>
            <ul className="check-list">
              <li>
                Quien tenga el rol de rango puede usar{' '}
                <code>/amigo dar @usuario</code> en Discord.
              </li>
              <li>
                Con <code>/amigo quitar @usuario</code> retira el rol de amigo.
              </li>
              <li>
                Si una persona tiene varios rangos, el comando aplica todas sus
                reglas.
              </li>
              <li>
                El rol más alto de Hades tiene que estar por encima de los roles
                que otorga.
              </li>
            </ul>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Reglas activas"
          description={`${rules.length} regla(s) de roles delegados configuradas.`}
        />
        {query.loading && !query.data ? (
          <div className="skeleton skeleton-block" />
        ) : query.error && !query.data ? (
          <ErrorBlock message={query.error} onRetry={query.refetch} />
        ) : rules.length === 0 ? (
          <EmptyState
            icon={<UserPlus size={20} />}
            title="Todavía no hay roles delegados"
          >
            Agregá la primera regla arriba. Por ejemplo: @Jean puede otorgar
            @Amigo de Jean.
          </EmptyState>
        ) : (
          <ul className="item-list">
            {rules.map((rule) => (
              <li key={rule.id} className="item-row item-row-top">
                <span className="item-icon" aria-hidden="true">
                  <UserPlus size={17} />
                </span>
                <div className="item-body">
                  <div className="item-title-line">
                    <strong>
                      {roleLabel(resources.roles, rule.granterRoleId)}
                    </strong>
                    <Pill tone="accent">
                      {roleLabel(resources.roles, rule.grantedRoleId)}
                    </Pill>
                  </div>
                  <span className="item-meta">
                    Creada {formatDateTime(rule.createdAt)} ·{' '}
                    <code>/amigo dar</code> y <code>/amigo quitar</code>
                  </span>
                </div>
                <InlineConfirm
                  label="Eliminar"
                  confirmLabel="¿Eliminar regla?"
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
