import type { QualityConfig } from '@wefaber/quality'

/**
 * Reglas silenciadas a propósito, con motivo (ver DESIGN.md › Decisiones).
 * El resto de las reglas (a11y, contraste, tokens, configuración) sigue activo.
 */
const config: QualityConfig = {
  mute: {
    'tokens/ad-hoc-color':
      'El panel muestra colores hex elegidos por el usuario (color pickers de tickets, embeds y comandos) y una vista previa de Discord con su paleta fija; no son tokens del tema.',
    'kiss/long-function':
      'Cada sección del panel es un formulario cohesivo con validación y mutación; partirla más agrega indirección sin reducir la complejidad real.',
    'kiss/complexity':
      'Los componentes de sección orquestan formularios y acciones de una sola feature; la complejidad es la del flujo de administración, no lógica mezclada.',
    'kiss/deep-nesting':
      'El anidado viene de estados de carga/error/vacío en JSX; aplanarlo con early returns haría perder el orden visual del estado.',
    'cohesion/large-file':
      'Los archivos siguen las secciones del menú (una sección = un archivo) y las primitivas compartidas; el tamaño viene de los formularios, no de mezclar temas.',
    'cohesion/many-exports':
      'ui.tsx agrupa primitivas de presentación, lib/graphql.ts documentos GraphQL y lib/types.ts los tipos del contrato; son catálogos por diseño.',
    'dry/duplicate-block':
      'Los bloques repetidos son campos de formulario entre secciones independientes; extraerlos ahora acoplaría secciones que evolucionan por separado.',
    'dry/magic-number':
      'Los números señalados son límites de UI o de GraphQL (p. ej. 1000, 2000); convertirlos en constantes globales no aporta claridad.',
  },
}

export default config
