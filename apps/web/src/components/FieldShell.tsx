import type { ReactNode } from 'react'
import { TriangleAlert } from 'runeicons-react'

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
        <p className="field-error" aria-live="assertive" aria-atomic="true">
          <TriangleAlert size={13} aria-hidden="true" /> {error}
        </p>
      ) : hint ? (
        <p className="field-hint">{hint}</p>
      ) : null}
    </div>
  )
}
