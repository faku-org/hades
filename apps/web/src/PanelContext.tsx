import { createContext, useContext } from 'react'
import type { GuildResources, GuildSettings } from './lib/types.ts'

export type NotifyTone = 'success' | 'error' | 'info'
export type Notify = (message: string, tone?: NotifyTone) => void

export interface PanelContextValue {
  guildId: string
  guildName: string
  resources: GuildResources
  settings: GuildSettings
  setSettings: (settings: GuildSettings) => void
  notify: Notify
  demo: boolean
}

export const PanelContext = createContext<PanelContextValue | null>(null)

export function usePanel(): PanelContextValue {
  const value = useContext(PanelContext)
  if (!value) throw new Error('usePanel se usó fuera del panel.')
  return value
}
