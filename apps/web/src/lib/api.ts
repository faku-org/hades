export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code = 'ERROR',
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export async function apiGet<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: 'same-origin' })
  if (!response.ok) {
    if (response.status === 401)
      throw new ApiError('No autenticado.', 'UNAUTHENTICATED')
    const data = (await response.json().catch(() => ({}))) as { error?: string }
    throw new ApiError(data.error ?? `Error ${response.status}`)
  }
  return (await response.json()) as T
}

export async function gql<T>(
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch('/graphql', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    })
  } catch {
    throw new ApiError(
      'Sin conexión con el servidor. Se reintenta cuando vuelva la conexión.',
      'NETWORK',
    )
  }
  if (response.status === 401)
    throw new ApiError(
      'Tu sesión venció. Volvé a iniciar sesión.',
      'UNAUTHENTICATED',
    )
  const data = (await response.json().catch(() => null)) as {
    data?: T
    errors?: { message: string; extensions?: { code?: string } }[]
  } | null
  if (!data) throw new ApiError('El servidor devolvió una respuesta inválida.')
  if (data.errors?.length) {
    const first = data.errors[0]
    throw new ApiError(
      first?.message ?? 'Error de GraphQL.',
      first?.extensions?.code ?? 'GRAPHQL',
    )
  }
  if (!data.data) throw new ApiError('Respuesta vacía del servidor.')
  return data.data
}

export function errorText(error: unknown): string {
  if (error instanceof Error) return error.message
  return 'Ocurrió un error inesperado.'
}

export function channelLabel(
  channels: { id: string; name: string; type: string }[],
  id: string | null | undefined,
): string {
  if (!id) return 'Sin asignar'
  const channel = channels.find((item) => item.id === id)
  if (!channel) return `Canal ${id}`
  return channel.type === 'category' ? channel.name : `#${channel.name}`
}

export function roleLabel(
  roles: { id: string; name: string }[],
  id: string | null | undefined,
): string {
  if (!id) return 'Sin asignar'
  const role = roles.find((item) => item.id === id)
  return role ? `@${role.name}` : `Rol ${id}`
}
