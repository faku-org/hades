import { ChannelType } from 'discord.js'

export interface FakeUser {
  id: string
  username: string
  discriminator: string
  bot: boolean
  tag: string
  displayAvatarURL: (options?: unknown) => string
}

export function createUser(input: {
  id: string
  username?: string
  bot?: boolean
}): FakeUser {
  const username = input.username ?? input.id
  return {
    id: input.id,
    username,
    discriminator: '0',
    bot: input.bot ?? false,
    tag: username,
    displayAvatarURL: () => 'https://example.test/avatar.png',
  }
}

export interface FakeRole {
  id: string
  name: string
  position: number
  managed: boolean
}

export function createRole(input: {
  id: string
  name?: string
  position?: number
  managed?: boolean
}): FakeRole {
  return {
    id: input.id,
    name: input.name ?? input.id,
    position: input.position ?? 0,
    managed: input.managed ?? false,
  }
}

export interface FakeMember {
  id: string
  user: FakeUser
  guild: FakeGuild
  guildId: string
  displayName: string
  roles: {
    cache: Map<string, FakeRole>
    highest: { position: number }
    add: (role: FakeRole, reason?: string) => Promise<FakeMember>
    remove: (role: FakeRole, reason?: string) => Promise<FakeMember>
  }
  permissions: { has: (permission?: unknown) => boolean }
  addedRoles: string[]
  removedRoles: string[]
}

export interface FakeSentMessage {
  id: string
  content: string
  embeds: unknown[]
  components: unknown[]
  edits: Record<string, unknown>[]
  edit: (options: Record<string, unknown>) => Promise<FakeSentMessage>
  delete: () => Promise<void>
}

export interface FakeTranscriptMessage {
  id: string
  content: string
  author: FakeUser
  createdAt: Date
  createdTimestamp: number
  attachments: Map<string, { url: string; name: string }>
  embeds: { title?: string; description?: string; fields: unknown[] }[]
}

export function createTranscriptMessage(input: {
  id: string
  content: string
  authorId?: string
  username?: string
  bot?: boolean
  createdAt?: Date
}): FakeTranscriptMessage {
  const createdAt = input.createdAt ?? new Date()
  return {
    id: input.id,
    content: input.content,
    author: createUser({
      id: input.authorId ?? 'user-1',
      username: input.username ?? 'Usuario',
      bot: input.bot ?? false,
    }),
    createdAt,
    createdTimestamp: createdAt.getTime(),
    attachments: new Map(),
    embeds: [],
  }
}

export interface FakeTextChannel {
  id: string
  name: string
  type: ChannelType
  guild: FakeGuild | null
  parentId?: string | null
  topic?: string
  sent: (Record<string, unknown> & { message: FakeSentMessage })[]
  deleted: boolean
  deleteReason?: string
  transcriptMessages: FakeTranscriptMessage[]
  permissionOverwrites: {
    cache: Map<string, unknown>
    edit: (...args: unknown[]) => Promise<void>
    delete: (...args: unknown[]) => Promise<void>
  }
  isTextBased: () => boolean
  addTranscriptMessage: (message: FakeTranscriptMessage) => void
  send: (payload?: Record<string, unknown> | string) => Promise<FakeSentMessage>
  messages: {
    fetch: (arg?: unknown) => Promise<unknown>
  }
  delete: (reason?: string) => Promise<void>
}

export interface FakeGuild {
  id: string
  name: string
  memberCount: number
  roles: {
    cache: Map<string, FakeRole>
    everyone: { id: string }
    fetch: (id: string) => Promise<FakeRole | null>
  }
  channels: {
    cache: Map<string, FakeTextChannel>
    fetch: (id: string) => Promise<FakeTextChannel | null>
    create: (options: {
      name?: string
      type?: ChannelType
      parent?: string
      topic?: string
    }) => Promise<FakeTextChannel>
  }
  members: {
    cache: Map<string, FakeMember>
    readonly me: FakeMember | null
    fetch: (id: string) => Promise<FakeMember | null>
    fetchMe: () => Promise<FakeMember | null>
  }
  commands: { set: (commands: unknown) => Promise<void> }
  client: { users: { fetch: (id: string) => Promise<FakeUser | null> } }
}

export interface FakeGuildBundle {
  guild: FakeGuild
  roles: Map<string, FakeRole>
  channels: Map<string, FakeTextChannel>
  members: Map<string, FakeMember>
  addRole: (role: FakeRole) => FakeRole
  addMember: (input: {
    id: string
    username?: string
    bot?: boolean
    roles?: FakeRole[]
    highestPosition?: number
    admin?: boolean
  }) => FakeMember
  addBot: (input?: {
    id?: string
    username?: string
    highestPosition?: number
    roles?: FakeRole[]
  }) => FakeMember
  setMe: (member: FakeMember) => void
  addTextChannel: (input: {
    id: string
    name?: string
    type?: ChannelType
  }) => FakeTextChannel
  addCategory: (input: { id: string; name?: string }) => FakeTextChannel
}

let messageCounter = 0

export function createFakeGuild(input: {
  id: string
  name?: string
  memberCount?: number
}): FakeGuildBundle {
  const roleCache = new Map<string, FakeRole>()
  const channelCache = new Map<string, FakeTextChannel>()
  const memberCache = new Map<string, FakeMember>()
  const meState: { current: FakeMember | null } = { current: null }

  const guild = {
    id: input.id,
    name: input.name ?? input.id,
    memberCount: input.memberCount ?? 10,
    roles: {
      cache: roleCache,
      everyone: { id: input.id },
      fetch: async (roleId: string) => roleCache.get(roleId) ?? null,
    },
    channels: {
      cache: channelCache,
      fetch: async (channelId: string) => channelCache.get(channelId) ?? null,
      create: async (options: {
        name?: string
        type?: ChannelType
        parent?: string
        topic?: string
      }) => {
        const channel = createChannel({
          id: `channel-${channelCache.size + 1}`,
          name: options.name ?? 'canal',
          type: options.type ?? ChannelType.GuildText,
          guild: null as unknown as FakeGuild,
        })
        channel.guild = guild as unknown as FakeGuild
        channel.parentId = options.parent ?? null
        channel.topic = options.topic
        channelCache.set(channel.id, channel)
        return channel
      },
    },
    members: {
      cache: memberCache,
      get me() {
        return meState.current
      },
      fetch: async (userId: string) => memberCache.get(userId) ?? null,
      fetchMe: async () => meState.current,
    },
    commands: { set: async () => undefined },
    client: {
      users: { fetch: async () => null },
    },
  } as unknown as FakeGuild

  function createChannel(channelInput: {
    id: string
    name: string
    type: ChannelType
    guild: FakeGuild | null
  }): FakeTextChannel {
    const store = new Map<string, FakeSentMessage>()
    const channel = {
      id: channelInput.id,
      name: channelInput.name,
      type: channelInput.type,
      guild: channelInput.guild,
      parentId: null as string | null,
      topic: undefined as string | undefined,
      sent: [] as (Record<string, unknown> & { message: FakeSentMessage })[],
      deleted: false,
      deleteReason: undefined as string | undefined,
      transcriptMessages: [] as FakeTranscriptMessage[],
      permissionOverwrites: {
        cache: new Map<string, unknown>(),
        edit: async () => undefined,
        delete: async () => undefined,
      },
      isTextBased: () => channelInput.type === ChannelType.GuildText,
      addTranscriptMessage(message: FakeTranscriptMessage) {
        channel.transcriptMessages.push(message)
      },
      async send(payload?: Record<string, unknown> | string) {
        const options: Record<string, unknown> =
          typeof payload === 'string' ? { content: payload } : (payload ?? {})
        const id = String(100000 + ++messageCounter)
        const message: FakeSentMessage = {
          id,
          content: typeof options.content === 'string' ? options.content : '',
          embeds: Array.isArray(options.embeds) ? [...options.embeds] : [],
          components: Array.isArray(options.components)
            ? [...options.components]
            : [],
          edits: [],
          async edit(editOptions: Record<string, unknown>) {
            message.edits.push(editOptions)
            if (typeof editOptions.content === 'string') {
              message.content = editOptions.content
            }
            if (Array.isArray(editOptions.embeds)) {
              message.embeds = [...editOptions.embeds]
            }
            if (Array.isArray(editOptions.components)) {
              message.components = [...editOptions.components]
            }
            return message
          },
          async delete() {
            store.delete(id)
          },
        }
        store.set(id, message)
        channel.sent.push({ ...options, message })
        return message
      },
      messages: {
        async fetch(arg?: unknown): Promise<unknown> {
          if (typeof arg === 'string') {
            const found = store.get(arg)
            if (!found) throw new Error('Unknown Message')
            return found
          }
          const options = (arg ?? {}) as { limit?: number; before?: string }
          let list = [...channel.transcriptMessages]
          if (options.before) {
            list = list.filter(
              (message) =>
                BigInt(message.id) < BigInt(options.before as string),
            )
          }
          const limited = list.slice(0, options.limit ?? 100)
          return new Map(limited.map((message) => [message.id, message]))
        },
      },
      async delete(reason?: string) {
        channel.deleted = true
        channel.deleteReason = reason
      },
    }
    return channel as unknown as FakeTextChannel
  }

  function addRole(role: FakeRole): FakeRole {
    roleCache.set(role.id, role)
    return role
  }

  function addMember(memberInput: {
    id: string
    username?: string
    bot?: boolean
    roles?: FakeRole[]
    highestPosition?: number
    admin?: boolean
  }): FakeMember {
    const roleMap = new Map<string, FakeRole>()
    for (const role of memberInput.roles ?? []) {
      roleMap.set(role.id, role)
      if (!roleCache.has(role.id)) roleCache.set(role.id, role)
    }
    const user = createUser({
      id: memberInput.id,
      username: memberInput.username ?? memberInput.id,
      bot: memberInput.bot ?? false,
    })
    const addedRoles: string[] = []
    const removedRoles: string[] = []
    const member = {
      id: memberInput.id,
      user,
      guild: guild as unknown as FakeGuild,
      guildId: input.id,
      displayName: user.username,
      roles: {
        cache: roleMap,
        highest: { position: memberInput.highestPosition ?? 0 },
        async add(role: FakeRole) {
          roleMap.set(role.id, role)
          addedRoles.push(role.id)
          return member as unknown as FakeMember
        },
        async remove(role: FakeRole) {
          roleMap.delete(role.id)
          removedRoles.push(role.id)
          return member as unknown as FakeMember
        },
      },
      permissions: { has: () => memberInput.admin ?? false },
      addedRoles,
      removedRoles,
    } as unknown as FakeMember
    memberCache.set(member.id, member)
    return member
  }

  return {
    guild,
    roles: roleCache,
    channels: channelCache,
    members: memberCache,
    addRole,
    addMember,
    addBot(botInput = {}) {
      const member = addMember({
        id: botInput.id ?? 'bot-1',
        username: botInput.username ?? 'Hades',
        bot: true,
        roles: botInput.roles,
        highestPosition: botInput.highestPosition ?? 100,
      })
      meState.current = member
      return member
    },
    setMe(member: FakeMember) {
      meState.current = member
    },
    addTextChannel(channelInput: {
      id: string
      name?: string
      type?: ChannelType
    }) {
      const type = channelInput.type ?? ChannelType.GuildText
      const channel = createChannel({
        id: channelInput.id,
        name: channelInput.name ?? channelInput.id,
        type,
        guild: guild as unknown as FakeGuild,
      })
      channelCache.set(channel.id, channel)
      return channel
    },
    addCategory(categoryInput: { id: string; name?: string }) {
      const channel = createChannel({
        id: categoryInput.id,
        name: categoryInput.name ?? categoryInput.id,
        type: ChannelType.GuildCategory,
        guild: guild as unknown as FakeGuild,
      })
      channelCache.set(channel.id, channel)
      return channel
    },
  }
}

export function createFakeClient(guilds: FakeGuild[]) {
  const cache = new Map(guilds.map((guild) => [guild.id, guild]))
  return {
    guilds: {
      cache,
      fetch: async (guildId: string) => cache.get(guildId) ?? null,
    },
  }
}

export function createButtonInteraction(input: {
  customId: string
  guild?: FakeGuild | null
  user: FakeUser
  channel?: FakeTextChannel | null
  channelId?: string | null
  member?: FakeMember | null
  message?: FakeSentMessage | null
}) {
  const replies: Record<string, unknown>[] = []
  const updates: Record<string, unknown>[] = []
  const editReplies: Record<string, unknown>[] = []
  const interaction = {
    customId: input.customId,
    guild: input.guild ?? null,
    guildId: input.guild?.id ?? null,
    user: input.user,
    member: input.member ?? null,
    channel: input.channel ?? null,
    channelId: input.channelId ?? input.channel?.id ?? null,
    message: input.message ?? null,
    replied: false,
    deferred: false,
    replies,
    updates,
    editReplies,
    modal: null as unknown,
    isRepliable: () => true,
    isButton: () => true,
    isChatInputCommand: () => false,
    isModalSubmit: () => false,
    isUserSelectMenu: () => false,
    async reply(options: Record<string, unknown>) {
      interaction.replied = true
      replies.push(options)
    },
    async deferReply(options?: Record<string, unknown>) {
      interaction.deferred = true
      interaction.deferOptions = options
    },
    deferOptions: undefined as Record<string, unknown> | undefined,
    async editReply(options: Record<string, unknown>) {
      editReplies.push(options)
    },
    async update(options: Record<string, unknown>) {
      updates.push(options)
    },
    async showModal(modal: unknown) {
      interaction.modal = modal
    },
    async followUp(options: Record<string, unknown>) {
      replies.push(options)
    },
  }
  return interaction
}

export function createModalInteraction(input: {
  customId: string
  guild?: FakeGuild | null
  user: FakeUser
  channel?: FakeTextChannel | null
  channelId?: string | null
  fields?: Record<string, string>
}) {
  const replies: Record<string, unknown>[] = []
  const edits: Record<string, unknown>[] = []
  const interaction = {
    customId: input.customId,
    guild: input.guild ?? null,
    guildId: input.guild?.id ?? null,
    user: input.user,
    member: null,
    channel: input.channel ?? null,
    channelId: input.channelId ?? input.channel?.id ?? null,
    replied: false,
    deferred: false,
    replies,
    edits,
    fields: {
      getTextInputValue: (name: string) => input.fields?.[name] ?? '',
    },
    isRepliable: () => true,
    isButton: () => false,
    isChatInputCommand: () => false,
    isModalSubmit: () => true,
    isUserSelectMenu: () => false,
    async reply(options: Record<string, unknown>) {
      interaction.replied = true
      replies.push(options)
    },
    async deferReply(options?: Record<string, unknown>) {
      interaction.deferred = true
      interaction.deferOptions = options
    },
    deferOptions: undefined as Record<string, unknown> | undefined,
    async editReply(options: Record<string, unknown>) {
      edits.push(options)
    },
    async followUp(options: Record<string, unknown>) {
      replies.push(options)
    },
  }
  return interaction
}

export function createChatInputInteraction(input: {
  commandName: string
  guild?: FakeGuild | null
  user: FakeUser
  subcommand?: string
  users?: Record<string, FakeUser>
  integers?: Record<string, number>
}) {
  const replies: Record<string, unknown>[] = []
  const interaction = {
    commandName: input.commandName,
    guild: input.guild ?? null,
    guildId: input.guild?.id ?? null,
    user: input.user,
    replied: false,
    deferred: false,
    replies,
    options: {
      getSubcommand: () => input.subcommand ?? '',
      getUser: (name: string) => input.users?.[name] ?? null,
      getString: () => null,
      getInteger: (name: string) => input.integers?.[name] ?? null,
      getBoolean: () => null,
    },
    isRepliable: () => true,
    isButton: () => false,
    isChatInputCommand: () => true,
    isModalSubmit: () => false,
    isUserSelectMenu: () => false,
    async reply(options: Record<string, unknown>) {
      interaction.replied = true
      replies.push(options)
    },
    async editReply(options: Record<string, unknown>) {
      replies.push(options)
    },
    async followUp(options: Record<string, unknown>) {
      replies.push(options)
    },
  }
  return interaction
}
