import type {
  ButtonHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  InputHTMLAttributes,
} from 'react'
import { useId, useState } from 'react'
import {
  Check,
  CircleX,
  Info,
  ShieldCheck,
  Trash,
  TriangleAlert,
} from 'runeicons-react'
import type { SaveStatus } from '../lib/hooks.ts'

/* ---------------------------------- Button ---------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'md' | 'sm'
  icon?: ReactNode
  busy?: boolean
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  busy = false,
  children,
  className = '',
  disabled,
  ...rest
}: ButtonProps) {
  const classes = [
    'btn',
    `btn-${variant}`,
    size === 'sm' ? 'btn-sm' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <button className={classes} disabled={disabled || busy} {...rest}>
      {busy ? <span className="spinner" aria-hidden="true" /> : icon}
      {children}
    </button>
  )
}

/* ----------------------------------- Card ----------------------------------- */

export function Card({
  children,
  className = '',
  as: Tag = 'section',
}: {
  children: ReactNode
  className?: string
  as?: 'section' | 'div' | 'article'
}) {
  return <Tag className={`card ${className}`}>{children}</Tag>
}

export function CardHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="card-header">
      <div>
        <h2 className="card-title">{title}</h2>
        {description ? <p className="card-description">{description}</p> : null}
      </div>
      {actions ? <div className="card-actions">{actions}</div> : null}
    </div>
  )
}

/* ---------------------------------- Fields ---------------------------------- */

interface FieldShellProps {
  label: string
  htmlFor?: string
  hint?: ReactNode
  error?: string | null
  children: ReactNode
  className?: string
}

export function FieldShell({
  label,
  htmlFor,
  hint,
  error,
  children,
  className = '',
}: FieldShellProps) {
  return (
    <div className={`field ${className}`}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <p className="field-error" role="alert">
          <TriangleAlert size={13} aria-hidden="true" /> {error}
        </p>
      ) : hint ? (
        <p className="field-hint">{hint}</p>
      ) : null}
    </div>
  )
}

export function TextField({
  label,
  hint,
  error,
  className,
  ...inputProps
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: ReactNode
  error?: string | null
  className?: string
}) {
  const id = useId()
  return (
    <FieldShell
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      className={className}
    >
      <input
        id={id}
        className="input"
        aria-invalid={Boolean(error)}
        {...inputProps}
      />
    </FieldShell>
  )
}

export function TextAreaField({
  label,
  hint,
  error,
  className,
  ...textareaProps
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string
  hint?: ReactNode
  error?: string | null
  className?: string
}) {
  const id = useId()
  return (
    <FieldShell
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      className={className}
    >
      <textarea
        id={id}
        className="textarea"
        aria-invalid={Boolean(error)}
        {...textareaProps}
      />
    </FieldShell>
  )
}

export interface SelectOption {
  value: string
  label: string
}

export function SelectField({
  label,
  hint,
  error,
  options,
  placeholder,
  className,
  ...selectProps
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string
  hint?: ReactNode
  error?: string | null
  options: SelectOption[]
  placeholder?: string
  className?: string
}) {
  const id = useId()
  return (
    <FieldShell
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      className={className}
    >
      <select
        id={id}
        className="select"
        aria-invalid={Boolean(error)}
        {...selectProps}
      >
        {placeholder !== undefined ? (
          <option value="">{placeholder}</option>
        ) : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  hint?: ReactNode
  disabled?: boolean
}) {
  return (
    <label className={`toggle ${disabled ? 'is-disabled' : ''}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        disabled={disabled}
      />
      <span className="toggle-track" aria-hidden="true">
        <span className="toggle-thumb" />
      </span>
      <span className="toggle-text">
        <span className="toggle-label">{label}</span>
        {hint ? <span className="toggle-hint">{hint}</span> : null}
      </span>
    </label>
  )
}

/* ---------------------------------- Status ---------------------------------- */

export function Pill({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'accent' | 'danger' | 'warning' | 'success' | 'info'
}) {
  return <span className={`pill pill-${tone}`}>{children}</span>
}

export function SaveIndicator({
  status,
  error,
  onRetry,
}: {
  status: SaveStatus
  error?: string | null
  onRetry?: () => void
}) {
  return (
    <span className={`save-state save-${status}`} aria-live="polite">
      {status === 'saving' ? (
        <>
          <span className="spinner spinner-sm" aria-hidden="true" /> Guardando…
        </>
      ) : null}
      {status === 'saved' ? (
        <>
          <Check size={14} aria-hidden="true" /> Guardado
        </>
      ) : null}
      {status === 'idle' ? (
        <span className="save-idle">Los cambios se guardan solos</span>
      ) : null}
      {status === 'error' ? (
        <>
          <CircleX size={14} aria-hidden="true" /> No se pudo guardar
          {error ? `: ${error}` : '.'}
          {onRetry ? (
            <button type="button" className="link-button" onClick={onRetry}>
              Reintentar
            </button>
          ) : null}
        </>
      ) : null}
    </span>
  )
}

export function Spinner({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="loading-block" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

export function ErrorBlock({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div className="error-block" role="alert">
      <CircleX size={18} aria-hidden="true" />
      <div>
        <strong>No se pudo cargar</strong>
        <p>{message}</p>
      </div>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Reintentar
        </Button>
      ) : null}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  children,
}: {
  icon?: ReactNode
  title: string
  children?: ReactNode
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">
        {icon ?? <Info size={20} />}
      </div>
      <strong>{title}</strong>
      {children ? <p>{children}</p> : null}
    </div>
  )
}

/* --------------------------------- Section ---------------------------------- */

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="section-header">
      <div>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="section-actions">{actions}</div> : null}
    </header>
  )
}

export function Tabs({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: string; label: string; count?: number }[]
  value: string
  onChange: (id: string) => void
  label: string
}) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          className={`tab ${value === tab.id ? 'active' : ''}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          {typeof tab.count === 'number' ? (
            <span className="tab-count">{tab.count}</span>
          ) : null}
        </button>
      ))}
    </div>
  )
}

export function InlineConfirm({
  label,
  confirmLabel = 'Confirmar',
  onConfirm,
  icon,
}: {
  label: string
  confirmLabel?: string
  onConfirm: () => Promise<void> | void
  icon?: ReactNode
}) {
  const [armed, setArmed] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!armed) {
    return (
      <Button
        variant="ghost"
        size="sm"
        icon={icon ?? <Trash size={14} />}
        onClick={() => setArmed(true)}
      >
        {label}
      </Button>
    )
  }
  return (
    <span className="inline-confirm">
      <Button
        variant="danger"
        size="sm"
        busy={busy}
        onClick={async () => {
          setBusy(true)
          try {
            await onConfirm()
            setArmed(false)
          } finally {
            setBusy(false)
          }
        }}
      >
        {confirmLabel}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={() => setArmed(false)}
      >
        Cancelar
      </Button>
    </span>
  )
}

export function Banner({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'accent'
  children: ReactNode
}) {
  return (
    <div className={`banner banner-${tone}`} role="note">
      <ShieldCheck size={16} aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}
