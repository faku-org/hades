import { useCallback, useEffect, useRef, useState } from 'react'
import { errorText } from './api.ts'

/* --------------------------------- useQuery --------------------------------- */

export interface QueryState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

export function useQuery<T>(
  fetcher: () => Promise<T>,
  deps: unknown[],
  options: { pollMs?: number } = {},
) {
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const [state, setState] = useState<QueryState<T>>({
    data: null,
    loading: true,
    error: null,
  })
  const requestId = useRef(0)
  const pollMs = options.pollMs

  const run = useCallback(async (background = false) => {
    const id = ++requestId.current
    setState((prev) => ({
      ...prev,
      loading: prev.data === null && !background,
      error: null,
    }))
    try {
      const data = await fetcherRef.current()
      if (id === requestId.current)
        setState({ data, loading: false, error: null })
    } catch (error) {
      if (id === requestId.current) {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: errorText(error),
        }))
      }
    }
  }, [])

  useEffect(() => {
    void run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    if (!pollMs || pollMs <= 0) return
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') void run(true)
    }
    const timer = window.setInterval(refreshIfVisible, pollMs)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [pollMs, run])

  return {
    ...state,
    refetch: () => run(true),
    setData: (data: T) => setState({ data, loading: false, error: null }),
  }
}

/* -------------------------------- useAutosave -------------------------------- */

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export function useAutosave<T>(
  draft: T,
  onSave: (value: T) => Promise<unknown>,
  options: { resetKey?: string; delay?: number } = {},
) {
  const delay = options.delay ?? 600
  const draftRef = useRef(draft)
  draftRef.current = draft
  const saveRef = useRef(onSave)
  saveRef.current = onSave
  const baselineRef = useRef(JSON.stringify(draft))
  const savingRef = useRef(false)
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [status, setStatus] = useState<SaveStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const performRef = useRef<() => Promise<void>>(async () => {})

  const perform = useCallback(async () => {
    if (savingRef.current) return
    const snapshot = JSON.stringify(draftRef.current)
    if (snapshot === baselineRef.current) return
    savingRef.current = true
    setStatus('saving')
    setError(null)
    try {
      await saveRef.current(JSON.parse(snapshot) as T)
      baselineRef.current = snapshot
      savingRef.current = false
      if (JSON.stringify(draftRef.current) === snapshot) {
        setStatus('saved')
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current)
        savedTimerRef.current = setTimeout(() => setStatus('idle'), 2000)
      } else {
        setTimeout(() => void performRef.current(), 0)
      }
    } catch (err) {
      savingRef.current = false
      setStatus('error')
      setError(errorText(err))
    }
  }, [])

  performRef.current = perform

  const resetKey = options.resetKey
  useEffect(() => {
    baselineRef.current = JSON.stringify(draftRef.current)
    setStatus('idle')
    setError(null)
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current)
  }, [resetKey])

  const draftKey = JSON.stringify(draft)
  useEffect(() => {
    if (draftKey === baselineRef.current) return
    setStatus((prev) => (prev === 'error' ? prev : 'saving'))
    const timer = setTimeout(() => void performRef.current(), delay)
    return () => clearTimeout(timer)
  }, [draftKey, delay])

  useEffect(() => {
    const onOnline = () => {
      if (JSON.stringify(draftRef.current) !== baselineRef.current)
        void performRef.current()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [])

  useEffect(
    () => () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current)
    },
    [],
  )

  return { status, error, retry: () => void performRef.current() }
}

/* --------------------------------- useMounted -------------------------------- */

export function useMountedRef() {
  const mounted = useRef(true)
  useEffect(
    () => () => {
      mounted.current = false
    },
    [],
  )
  return mounted
}
