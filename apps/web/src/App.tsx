import { useEffect, useState } from 'react'
import { ApiError, apiGet, errorText } from './lib/api.ts'
import type { MeResponse } from './lib/types.ts'
import { ErrorBlock, Spinner } from './components/ui.tsx'
import { Landing } from './Landing.tsx'
import { Panel } from './Panel.tsx'

export function App() {
  const [me, setMe] = useState<MeResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    apiGet<MeResponse>('/api/me')
      .then((data) => {
        if (active) setMe(data)
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof ApiError && err.code === 'UNAUTHENTICATED')
          setMe(null)
        else setError(errorText(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [attempt])

  if (loading) {
    return (
      <div className="boot">
        <Spinner label="Cargando panel…" />
      </div>
    )
  }
  if (error) {
    return (
      <div className="boot">
        <ErrorBlock
          message={error}
          onRetry={() => setAttempt((value) => value + 1)}
        />
      </div>
    )
  }
  if (!me) return <Landing />
  return <Panel me={me} />
}
