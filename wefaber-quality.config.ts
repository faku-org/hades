import type { QualityConfig } from '@wefaber/quality'

/**
 * Reglas silenciadas a propósito para el repo completo (el panel además tiene
 * su propio config en apps/web con los mismos motivos). El resto de las
 * reglas (a11y, contraste, configuración) sigue activo.
 */
const config: QualityConfig = {
  mute: {
    'tokens/ad-hoc-color':
      'El panel y los embeds de Discord usan colores hex elegidos por el usuario (color pickers de tickets, embeds y comandos) y paletas fijas de Discord; no son tokens del tema.',
    'kiss/long-function':
      'Las secciones del panel y los resolvers de GraphQL son flujos cohesivos de una sola feature; partirlos más agrega indirección sin reducir la complejidad real.',
    'kiss/complexity':
      'Los módulos de sección, bot y API orquestan un flujo de administración completo; la complejidad es la del dominio, no lógica mezclada.',
    'kiss/deep-nesting':
      'El anidado viene de estados de carga/error/vacío en JSX y de validaciones de entrada; aplanarlo haría perder el orden de los estados.',
    'cohesion/large-file':
      'Los archivos siguen las secciones del menú (una sección = un archivo), el esquema GraphQL y el módulo de base de datos; el tamaño viene de catálogos y formularios, no de mezclar temas.',
    'cohesion/many-exports':
      'Los módulos de utilidades, primitivas de UI, documentos GraphQL y tipos exportan catálogos por diseño.',
    'dry/duplicate-block':
      'Los bloques repetidos son campos de formulario entre secciones independientes o validaciones por tipo de recurso; extraerlos acoplaría piezas que evolucionan por separado.',
    'dry/magic-number':
      'Los números señalados son límites de UI, de Discord o de GraphQL (p. ej. 1000, 2000); convertirlos en constantes globales no aporta claridad.',
  },
}

export default config
