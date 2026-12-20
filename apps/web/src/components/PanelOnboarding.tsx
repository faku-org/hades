import {
  Onboarding,
  type OnboardingLabels,
  type OnboardingStep,
} from '@wefaber/ui'
import { Check, MessageSquareText, ShieldCheck, Users } from 'runeicons-react'

const LABELS: OnboardingLabels = {
  title: 'Guía de inicio',
  close: 'Cerrar',
  stepOf: 'Paso {current} de {total}',
  progress: 'Progreso de la guía',
  flow: 'Cómo funciona',
  next: 'Siguiente',
  previous: 'Anterior',
  finish: 'Empezar',
  skip: 'Omitir',
  finishing: 'Guardando…',
}

const STEPS: OnboardingStep[] = [
  {
    id: 'bienvenida',
    icon: <ShieldCheck size={20} aria-hidden="true" />,
    title: 'Bienvenido a Hades',
    description:
      'Tu consola para administrar el servidor de Discord sin salir del navegador. Todo se guarda solo mientras cambiás cada opción.',
    flow: [
      'Elegí el servidor',
      'Configurá cada área',
      'Trabajá desde el panel',
    ],
    points: [
      'El selector de arriba a la izquierda cambia entre tus servidores.',
      'El bot tiene que estar en el servidor y conectado para aplicar los cambios.',
    ],
  },
  {
    id: 'tickets',
    icon: <MessageSquareText size={20} aria-hidden="true" />,
    title: 'Tickets y atención',
    description:
      'Definí dónde se abren los tickets, quién los atiende y dónde queda el historial de cada conversación.',
    points: [
      'Configuración: categoría, roles de staff y canales de transcripciones y registros.',
      'Paneles: enviá el mensaje con botón para que los usuarios abran un ticket.',
      'Bandeja y Transcripciones: seguimiento de tickets abiertos y cerrados, y el HTML de cada uno.',
    ],
  },
  {
    id: 'moderacion',
    icon: <ShieldCheck size={20} aria-hidden="true" />,
    title: 'Moderación y AutoMod',
    description:
      'Las sanciones y las reglas de AutoMod se administran desde el panel y se registran en los canales que elijas.',
    points: [
      'Sanciones: historial de advertencias, expulsiones y bloqueos.',
      'AutoMod: reglas por palabras clave, spam, menciones masivas y contenido predefinido.',
      'El canal de alertas recibe un resumen de cada bloqueo con el contenido detectado.',
    ],
  },
  {
    id: 'comunidad',
    icon: <Users size={20} aria-hidden="true" />,
    title: 'Roles, embeds y comandos',
    description:
      'Automatizá la comunidad con mensajes propios y respuestas rápidas.',
    points: [
      'Roles por reacción: un emoji puede asignar uno o varios roles.',
      'Embeds: armá el mensaje con vista previa de Discord antes de enviarlo.',
      'Comandos: respuestas propias para lo que tu comunidad pregunta seguido.',
    ],
  },
  {
    id: 'listo',
    icon: <Check size={20} aria-hidden="true" />,
    title: 'Todo listo',
    description:
      'Podés cambiar cualquier opción más tarde: los ajustes se guardan solos y cada sección explica lo que hace.',
    points: [
      'Usá el icono de ayuda en la barra lateral para volver a abrir esta guía.',
      'En modo demo los datos son de ejemplo y las acciones sobre Discord se simulan.',
    ],
    finishLabel: 'Empezar',
  },
]

export function PanelOnboarding({
  open,
  onClose,
  onFinish,
}: {
  open: boolean
  onClose: () => void
  onFinish: () => void
}) {
  return (
    <Onboarding
      open={open}
      steps={STEPS}
      labels={LABELS}
      onClose={onClose}
      onFinish={onFinish}
      onSkip={onFinish}
    />
  )
}
