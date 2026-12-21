import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { useReducedMotion, useSpring } from 'motion/react'
import {
  Activity,
  ArrowRight,
  ChartPie,
  ChevronRight,
  CircleQuestionMark,
  Clipboard,
  ClipboardList,
  Clock,
  FileText,
  House,
  Menu,
  MessageCircle,
  MessageSquareText,
  Moon,
  Puzzle,
  Send,
  ShieldCheck,
  SlidersVertical,
  Sun,
  TrendingUp,
  UserPlus,
  Users,
  X,
  Zap,
} from 'runeicons-react'
import { gql, errorText } from './lib/api.ts'
import { GUILD_BOOT_QUERY } from './lib/graphql.ts'
import { useQuery } from './lib/hooks.ts'
import { discordAvatarUrl, initials } from './lib/format.ts'
import type {
  GuildResources,
  GuildSettings,
  MeResponse,
  SessionGuild,
} from './lib/types.ts'
import {
  type Notify,
  type NotifyTone,
  PanelContext,
  type PanelContextValue,
} from './PanelContext.tsx'
import { AutoModSection } from './sections/AutoModSection.tsx'
import { CustomCommandsSection } from './sections/CustomCommandsSection.tsx'
import { DashboardSection } from './sections/DashboardSection.tsx'
import { DelegatedRolesSection } from './sections/DelegatedRolesSection.tsx'
import { EmbedsSection } from './sections/EmbedsSection.tsx'
import { EventLogsSection } from './sections/EventLogsSection.tsx'
import { LevelsSection } from './sections/LevelsSection.tsx'
import { ModerationSection } from './sections/ModerationSection.tsx'
import { PollsSection } from './sections/PollsSection.tsx'
import { ReactionRolesSection } from './sections/ReactionRolesSection.tsx'
import { ScheduledSection } from './sections/ScheduledSection.tsx'
import { TicketPanelsSection } from './sections/TicketPanelsSection.tsx'
import { TicketsSection } from './sections/TicketsSection.tsx'
import { TicketSettingsSection } from './sections/TicketSettingsSection.tsx'
import { TranscriptsSection } from './sections/TranscriptsSection.tsx'
import { WelcomeSection } from './sections/WelcomeSection.tsx'
import { Button, Card, ErrorBlock } from './components/ui.tsx'
import { GuildSwitcher } from './components/GuildSwitcher.tsx'
import { PanelOnboarding } from './components/PanelOnboarding.tsx'

const RAIL_COLLAPSED = 72
const RAIL_EXPANDED = 252
const RAIL_OPEN_DELAY = 220
const RAIL_CLOSE_DELAY = 240

type SectionId =
  | 'resumen'
  | 'tickets-config'
  | 'tickets-paneles'
  | 'tickets-bandeja'
  | 'tickets-transcripciones'
  | 'sanciones'
  | 'automod'
  | 'logs'
  | 'bienvenida'
  | 'niveles'
  | 'programados'
  | 'encuestas'
  | 'roles'
  | 'delegados'
  | 'embeds'
  | 'comandos'

interface NavItem {
  id: SectionId
  label: string
  icon: ReactNode
}

const NAV: { label: string; items: NavItem[] }[] = [
  {
    label: 'General',
    items: [
      {
        id: 'resumen',
        label: 'Resumen',
        icon: <House size={17} aria-hidden="true" />,
      },
    ],
  },
  {
    label: 'Tickets',
    items: [
      {
        id: 'tickets-config',
        label: 'Configuración',
        icon: <SlidersVertical size={17} aria-hidden="true" />,
      },
      {
        id: 'tickets-paneles',
        label: 'Paneles',
        icon: <MessageSquareText size={17} aria-hidden="true" />,
      },
      {
        id: 'tickets-bandeja',
        label: 'Bandeja',
        icon: <Clipboard size={17} aria-hidden="true" />,
      },
      {
        id: 'tickets-transcripciones',
        label: 'Transcripciones',
        icon: <FileText size={17} aria-hidden="true" />,
      },
    ],
  },
  {
    label: 'Moderación',
    items: [
      {
        id: 'sanciones',
        label: 'Sanciones',
        icon: <ShieldCheck size={17} aria-hidden="true" />,
      },
      {
        id: 'automod',
        label: 'AutoMod',
        icon: <Zap size={17} aria-hidden="true" />,
      },
      {
        id: 'logs',
        label: 'Logs',
        icon: <ClipboardList size={17} aria-hidden="true" />,
      },
    ],
  },
  {
    label: 'Comunidad',
    items: [
      {
        id: 'bienvenida',
        label: 'Bienvenida',
        icon: <MessageCircle size={17} aria-hidden="true" />,
      },
      {
        id: 'niveles',
        label: 'Niveles',
        icon: <TrendingUp size={17} aria-hidden="true" />,
      },
      {
        id: 'programados',
        label: 'Programados',
        icon: <Clock size={17} aria-hidden="true" />,
      },
      {
        id: 'encuestas',
        label: 'Encuestas',
        icon: <ChartPie size={17} aria-hidden="true" />,
      },
      {
        id: 'roles',
        label: 'Roles por reacción',
        icon: <Users size={17} aria-hidden="true" />,
      },
      {
        id: 'delegados',
        label: 'Roles delegados',
        icon: <UserPlus size={17} aria-hidden="true" />,
      },
      {
        id: 'embeds',
        label: 'Embeds',
        icon: <Send size={17} aria-hidden="true" />,
      },
      {
        id: 'comandos',
        label: 'Comandos',
        icon: <Puzzle size={17} aria-hidden="true" />,
      },
    ],
  },
]

const SECTION_META: Record<SectionId, { label: string; group: string }> =
  Object.fromEntries(
    NAV.flatMap((group) =>
      group.items.map((item) => [
        item.id,
        { label: item.label, group: group.label },
      ]),
    ),
  ) as Record<SectionId, { label: string; group: string }>

interface Toast {
  id: number
  message: string
  tone: NotifyTone
}

function sectionComponent(section: SectionId): ReactNode {
  switch (section) {
    case 'resumen':
      return <DashboardSection />
    case 'tickets-config':
      return <TicketSettingsSection />
    case 'tickets-paneles':
      return <TicketPanelsSection />
    case 'tickets-bandeja':
      return <TicketsSection />
    case 'tickets-transcripciones':
      return <TranscriptsSection />
    case 'sanciones':
      return <ModerationSection />
    case 'automod':
      return <AutoModSection />
    case 'logs':
      return <EventLogsSection />
    case 'bienvenida':
      return <WelcomeSection />
    case 'niveles':
      return <LevelsSection />
    case 'programados':
      return <ScheduledSection />
    case 'encuestas':
      return <PollsSection />
    case 'roles':
      return <ReactionRolesSection />
    case 'delegados':
      return <DelegatedRolesSection />
    case 'embeds':
      return <EmbedsSection />
    case 'comandos':
      return <CustomCommandsSection />
  }
}

function WorkspaceSkeleton() {
  return (
    <div
      className="workspace-skeleton"
      aria-busy="true"
      aria-label="Cargando servidor"
    >
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-subtitle" />
      <div className="grid-stats">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="skeleton skeleton-card" />
        ))}
      </div>
      <div className="skeleton skeleton-block" />
    </div>
  )
}

function GuildWorkspace({
  guild,
  section,
  notify,
  demo,
}: {
  guild: SessionGuild
  section: SectionId
  notify: Notify
  demo: boolean
}) {
  const boot = useQuery(
    () =>
      gql<{ guildSettings: GuildSettings; guildResources: GuildResources }>(
        GUILD_BOOT_QUERY,
        {
          guildId: guild.id,
        },
      ),
    [guild.id],
  )
  const [settings, setSettings] = useState<GuildSettings | null>(
    boot.data?.guildSettings ?? null,
  )

  useEffect(() => {
    if (boot.data?.guildSettings) setSettings(boot.data.guildSettings)
  }, [boot.data?.guildSettings])

  if (boot.loading && !boot.data) return <WorkspaceSkeleton />
  if (boot.error && !boot.data) {
    return (
      <div className="content">
        <ErrorBlock message={boot.error} onRetry={boot.refetch} />
      </div>
    )
  }
  if (!boot.data || !settings) return <WorkspaceSkeleton />

  const value: PanelContextValue = {
    guildId: guild.id,
    guildName: guild.name,
    resources: boot.data.guildResources,
    settings,
    setSettings,
    notify,
    demo,
  }

  return (
    <PanelContext.Provider value={value}>
      <div className="content" key={`${guild.id}:${section}`}>
        {sectionComponent(section)}
      </div>
    </PanelContext.Provider>
  )
}

function BotBadge({ me }: { me: MeResponse }) {
  const online = me.user.demo ? true : me.bot.online
  return (
    <span
      className={`bot-badge ${online ? 'online' : 'offline'}`}
      title={online ? 'El bot está conectado' : 'El bot no está conectado'}
    >
      <span className="status-dot" aria-hidden="true" />
      {online ? 'Bot en línea' : 'Bot desconectado'}
    </span>
  )
}

export function Panel({ me }: { me: MeResponse }) {
  const [guildId, setGuildId] = useState<string>(() => {
    const saved = localStorage.getItem('hades:guild')
    return me.guilds.some((guild) => guild.id === saved)
      ? (saved as string)
      : (me.guilds[0]?.id ?? '')
  })
  const [section, setSection] = useState<SectionId>('resumen')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const guideKey = `hades:onboarding:v1:${me.user.id}`
  const [railOpen, setRailOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(
    () => localStorage.getItem(guideKey) !== 'done',
  )
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
  )
  const [toasts, setToasts] = useState<Toast[]>([])
  const toastId = useRef(0)
  const sidebarRef = useRef<HTMLElement>(null)
  const railOpenTimer = useRef<number | null>(null)
  const railCloseTimer = useRef<number | null>(null)
  const railHover = useRef(false)
  const reduceMotion = useReducedMotion()
  const railWidth = useSpring(RAIL_COLLAPSED, {
    stiffness: 420,
    damping: 34,
    mass: 0.85,
  })

  useEffect(() => {
    const el = sidebarRef.current
    if (!el) return
    const apply = (width: number) => {
      el.style.setProperty('--rail-width', `${width.toFixed(2)}px`)
    }
    apply(railWidth.get())
    return railWidth.on('change', apply)
  }, [railWidth])

  useEffect(() => {
    const target = railOpen ? RAIL_EXPANDED : RAIL_COLLAPSED
    if (reduceMotion) {
      sidebarRef.current?.style.setProperty('--rail-width', `${target}px`)
      return
    }
    railWidth.set(target)
  }, [railOpen, reduceMotion, railWidth])

  useEffect(
    () => () => {
      if (railOpenTimer.current != null) {
        window.clearTimeout(railOpenTimer.current)
      }
      if (railCloseTimer.current != null) {
        window.clearTimeout(railCloseTimer.current)
      }
    },
    [],
  )

  const clearRailOpenTimer = () => {
    if (railOpenTimer.current != null) {
      window.clearTimeout(railOpenTimer.current)
      railOpenTimer.current = null
    }
  }

  const clearRailCloseTimer = () => {
    if (railCloseTimer.current != null) {
      window.clearTimeout(railCloseTimer.current)
      railCloseTimer.current = null
    }
  }

  const scheduleRailClose = () => {
    clearRailCloseTimer()
    railCloseTimer.current = window.setTimeout(() => {
      railCloseTimer.current = null
      setRailOpen(false)
    }, RAIL_CLOSE_DELAY)
  }

  const onSidebarPointerEnter = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse') return
    railHover.current = true
    clearRailCloseTimer()
    clearRailOpenTimer()
    if (railOpen) return
    railOpenTimer.current = window.setTimeout(() => {
      railOpenTimer.current = null
      setRailOpen(true)
    }, RAIL_OPEN_DELAY)
  }

  const onSidebarPointerLeave = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse') return
    railHover.current = false
    clearRailOpenTimer()
    if (sidebarRef.current?.contains(document.activeElement)) return
    scheduleRailClose()
  }

  const onSidebarFocus = () => {
    clearRailOpenTimer()
    clearRailCloseTimer()
    setRailOpen(true)
  }

  const onSidebarBlur = (event: ReactFocusEvent<HTMLElement>) => {
    const next = event.relatedTarget as Node | null
    if (next && event.currentTarget.contains(next)) return
    if (railHover.current) return
    scheduleRailClose()
  }

  const finishGuide = () => {
    localStorage.setItem(guideKey, 'done')
    setGuideOpen(false)
  }

  const notify = useCallback<Notify>((message, tone = 'info') => {
    const id = ++toastId.current
    setToasts((current) => [...current.slice(-3), { id, message, tone }])
    window.setTimeout(
      () => {
        setToasts((current) => current.filter((toast) => toast.id !== id))
      },
      tone === 'error' ? 6500 : 4200,
    )
  }, [])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
    localStorage.setItem('hades:theme', next)
  }

  const selectGuild = (id: string) => {
    setGuildId(id)
    localStorage.setItem('hades:guild', id)
  }

  const selectSection = (id: SectionId) => {
    setSection(id)
    setDrawerOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  if (me.guilds.length === 0) {
    return (
      <div className="boot">
        <Card className="no-guilds">
          <span className="brand-mark" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <h1>No hay servidores para administrar</h1>
          <p>
            {me.inviteUrl
              ? 'Invitá a Hades a tu servidor de Discord y volvé a entrar con una cuenta que tenga el permiso Gestionar servidor.'
              : 'Necesitás un servidor donde tengas el permiso Gestionar servidor y en el que esté invitado el bot. Avisale al administrador del panel.'}
          </p>
          <div className="no-guilds-actions">
            {me.inviteUrl ? (
              <a
                className="btn btn-primary"
                href={me.inviteUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Invitar a Hades
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            ) : null}
            <a className="btn btn-secondary" href="/auth/logout">
              Volver a iniciar sesión
            </a>
          </div>
        </Card>
      </div>
    )
  }

  const guild = me.guilds.find((item) => item.id === guildId) ?? me.guilds[0]!
  const meta = SECTION_META[section]
  const avatar = discordAvatarUrl(me.user.id, me.user.avatar)
  const displayName = me.user.globalName ?? me.user.username

  return (
    <div className="app-shell">
      <aside
        ref={sidebarRef}
        className={`sidebar ${railOpen ? 'rail-open' : ''} ${drawerOpen ? 'open' : ''}`}
        aria-label="Navegación principal"
        onPointerEnter={onSidebarPointerEnter}
        onPointerLeave={onSidebarPointerLeave}
        onFocusCapture={onSidebarFocus}
        onBlurCapture={onSidebarBlur}
      >
        <div className="sidebar-brand">
          <span className="brand-mark" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <div>
            <strong>Hades</strong>
            <span>Consola de moderación</span>
          </div>
        </div>

        <GuildSwitcher
          guilds={me.guilds}
          value={guild.id}
          onChange={selectGuild}
        />

        <nav className="nav">
          {NAV.map((group) => (
            <div className="nav-group" key={group.label}>
              <span className="nav-group-label">{group.label}</span>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${section === item.id ? 'active' : ''}`}
                  aria-current={section === item.id ? 'page' : undefined}
                  onClick={() => selectSection(item.id)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-card">
            {avatar ? (
              <img className="avatar" src={avatar} alt="" />
            ) : (
              <span className="avatar avatar-fallback" aria-hidden="true">
                {initials(displayName)}
              </span>
            )}
            <div className="user-meta">
              <strong>{displayName}</strong>
              <span>
                @{me.user.username}
                {me.user.demo ? ' · demo' : ''}
              </span>
            </div>
          </div>
          <div className="sidebar-tools">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setGuideOpen(true)}
              aria-label="Abrir guía de inicio"
              title="Guía de inicio"
            >
              <CircleQuestionMark size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Cambiar a tema claro'
                  : 'Cambiar a tema oscuro'
              }
              title={theme === 'dark' ? 'Tema claro' : 'Tema oscuro'}
            >
              {theme === 'dark' ? (
                <Sun size={17} aria-hidden="true" />
              ) : (
                <Moon size={17} aria-hidden="true" />
              )}
            </button>
            <form action="/auth/logout" method="post" className="logout-form">
              <button
                type="submit"
                className="icon-btn"
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
              >
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {drawerOpen ? (
        <button
          type="button"
          className="sidebar-scrim"
          aria-label="Cerrar menú"
          onClick={() => setDrawerOpen(false)}
        />
      ) : null}

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu"
              aria-label={drawerOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((open) => !open)}
            >
              {drawerOpen ? (
                <X size={18} aria-hidden="true" />
              ) : (
                <Menu size={18} aria-hidden="true" />
              )}
            </button>
            <nav className="breadcrumb" aria-label="Ubicación">
              <span>{meta.group}</span>
              <ChevronRight size={13} aria-hidden="true" />
              <strong>{meta.label}</strong>
            </nav>
          </div>
          <div className="topbar-right">
            {me.user.demo ? (
              <span className="pill pill-accent">Modo demo</span>
            ) : null}
            <BotBadge me={me} />
          </div>
        </header>

        {me.user.demo ? (
          <div className="demo-strip" role="note">
            <Activity size={14} aria-hidden="true" />
            Estás en modo demo: los datos son de ejemplo y las acciones sobre
            Discord se simulan.
          </div>
        ) : null}

        <GuildWorkspace
          key={guild.id}
          guild={guild}
          section={section}
          notify={notify}
          demo={me.user.demo}
        />
      </div>

      <PanelOnboarding
        open={guideOpen}
        onClose={finishGuide}
        onFinish={finishGuide}
      />

      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast-${toast.tone}`}
            role="status"
          >
            <span className="toast-dot" aria-hidden="true" />
            <span>{toast.message}</span>
            <button
              type="button"
              className="toast-close"
              aria-label="Cerrar aviso"
              onClick={() =>
                setToasts((current) =>
                  current.filter((item) => item.id !== toast.id),
                )
              }
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export function copyToClipboard(text: string, notify: Notify): void {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(() => notify('Copiado al portapapeles.', 'success'))
      .catch(() =>
        notify(
          `No se pudo copiar: ${errorText(new Error('permiso denegado'))}`,
          'error',
        ),
      )
  } else {
    notify('El portapapeles no está disponible en este navegador.', 'error')
  }
}
