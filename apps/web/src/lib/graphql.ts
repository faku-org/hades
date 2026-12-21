const SETTINGS_FIELDS = `
  guildId logChannelId ticketCategoryId ticketStaffRoleIds ticketTranscriptChannelId
  ticketPanelTitle ticketPanelDescription ticketButtonLabel ticketModalTitle ticketSubjectLabel ticketDescriptionLabel
  ticketWelcomeTitle ticketWelcomeDescription ticketAccentColor ticketMaxOpen ticketPrefix commandPrefix ticketDmTranscript
  automodEnabled automodAlertChannelId updatedAt
`

export const GUILD_BOOT_QUERY = `
  query GuildBoot($guildId: ID!) {
    guildSettings(guildId: $guildId) { ${SETTINGS_FIELDS} }
    guildResources(guildId: $guildId) {
      channels { id name type parentId position }
      roles { id name color position managed }
      emojis { id name animated url }
    }
  }
`

export const UPDATE_GUILD_SETTINGS = `
  mutation UpdateGuildSettings($guildId: ID!, $input: GuildSettingsInput!) {
    updateGuildSettings(guildId: $guildId, input: $input) { ${SETTINGS_FIELDS} }
  }
`

export const DASHBOARD_QUERY = `
  query Dashboard($guildId: ID!) {
    dashboard(guildId: $guildId) {
      openTickets totalTickets totalWarnings ticketsCreated ticketsClosed modActions automodCaught customCommands reactionRoleCount
      recentActivity { id type actorTag summary createdAt }
      ticketSeries { date created closed }
      bot { online username guildCount lastSeen }
    }
  }
`

export const TICKET_PANELS_QUERY = `
  query TicketPanels($guildId: ID!) {
    ticketPanels(guildId: $guildId) { id channelId messageId title description buttonLabel accentColor createdAt }
  }
`

export const SEND_TICKET_PANEL = `
  mutation SendTicketPanel($guildId: ID!, $input: TicketPanelInput!) {
    sendTicketPanel(guildId: $guildId, input: $input) { id channelId messageId title description buttonLabel accentColor createdAt }
  }
`

export const DELETE_TICKET_PANEL = `
  mutation DeleteTicketPanel($guildId: ID!, $id: ID!) {
    deleteTicketPanel(guildId: $guildId, id: $id)
  }
`

export const TICKETS_QUERY = `
  query Tickets($guildId: ID!, $filter: String) {
    tickets(guildId: $guildId, filter: $filter) {
      id number channelId userId userTag subject description status claimedBy claimedByTag createdAt closedAt closedByTag
    }
  }
`

export const TRANSCRIPTS_QUERY = `
  query Transcripts($guildId: ID!) {
    transcripts(guildId: $guildId) { id ticketNumber subject fileName createdAt url }
  }
`

export const MODERATION_QUERY = `
  query Moderation($guildId: ID!) {
    modCases(guildId: $guildId) { id action userId userTag moderatorTag reason durationSeconds createdAt }
    warnings(guildId: $guildId) { id userId userTag moderatorTag reason createdAt }
  }
`

export const REACTION_ROLES_QUERY = `
  query ReactionRoles($guildId: ID!) {
    reactionRoleGroups(guildId: $guildId) {
      messageId channelId title description createdAt
      entries { id emoji label roleIds }
    }
  }
`

export const CREATE_REACTION_ROLE_GROUP = `
  mutation CreateReactionRoleGroup($guildId: ID!, $input: CreateReactionRoleGroupInput!) {
    createReactionRoleGroup(guildId: $guildId, input: $input)
  }
`

export const DELETE_REACTION_ROLE_GROUP = `
  mutation DeleteReactionRoleGroup($guildId: ID!, $messageId: ID!) {
    deleteReactionRoleGroup(guildId: $guildId, messageId: $messageId)
  }
`

export const DELEGATED_ROLES_QUERY = `
  query DelegatedRoles($guildId: ID!) {
    delegatedRoles(guildId: $guildId) { id granterRoleId grantedRoleId createdAt }
  }
`

export const CREATE_DELEGATED_ROLE = `
  mutation CreateDelegatedRole($guildId: ID!, $input: CreateDelegatedRoleInput!) {
    createDelegatedRole(guildId: $guildId, input: $input) { id granterRoleId grantedRoleId createdAt }
  }
`

export const DELETE_DELEGATED_ROLE = `
  mutation DeleteDelegatedRole($guildId: ID!, $id: ID!) {
    deleteDelegatedRole(guildId: $guildId, id: $id)
  }
`

export const CUSTOM_COMMANDS_QUERY = `
  query CustomCommands($guildId: ID!) {
    customCommands(guildId: $guildId) {
      id name response embedTitle embedDescription embedColor deleteTrigger enabled createdAt updatedAt
    }
  }
`

export const CREATE_CUSTOM_COMMAND = `
  mutation CreateCustomCommand($guildId: ID!, $input: CustomCommandInput!) {
    createCustomCommand(guildId: $guildId, input: $input) {
      id name response embedTitle embedDescription embedColor deleteTrigger enabled createdAt updatedAt
    }
  }
`

export const UPDATE_CUSTOM_COMMAND = `
  mutation UpdateCustomCommand($guildId: ID!, $id: ID!, $input: CustomCommandPatchInput!) {
    updateCustomCommand(guildId: $guildId, id: $id, input: $input) {
      id name response embedTitle embedDescription embedColor deleteTrigger enabled createdAt updatedAt
    }
  }
`

export const DELETE_CUSTOM_COMMAND = `
  mutation DeleteCustomCommand($guildId: ID!, $id: ID!) {
    deleteCustomCommand(guildId: $guildId, id: $id)
  }
`

export const EMBED_MESSAGES_QUERY = `
  query EmbedMessages($guildId: ID!) {
    embedMessages(guildId: $guildId) { id channelId messageId title content payload createdAt }
  }
`

export const SEND_EMBED_MESSAGE = `
  mutation SendEmbedMessage($guildId: ID!, $input: SendEmbedInput!) {
    sendEmbedMessage(guildId: $guildId, input: $input) { id channelId messageId title content payload createdAt }
  }
`

export const DELETE_EMBED_MESSAGE = `
  mutation DeleteEmbedMessage($guildId: ID!, $id: ID!) {
    deleteEmbedMessage(guildId: $guildId, id: $id)
  }
`

export const AUTOMOD_RULES_QUERY = `
  query AutoModRules($guildId: ID!) {
    automodRules(guildId: $guildId) {
      id name triggerType keywordFilter presets mentionLimit allowList blockMessage alertChannelId timeoutSeconds enabled exemptRoles exemptChannels
    }
  }
`

export const CREATE_AUTOMOD_RULE = `
  mutation CreateAutoModRule($guildId: ID!, $input: AutoModRuleInput!) {
    createAutoModRule(guildId: $guildId, input: $input) {
      id name triggerType keywordFilter presets mentionLimit allowList blockMessage alertChannelId timeoutSeconds enabled exemptRoles exemptChannels
    }
  }
`

export const UPDATE_AUTOMOD_RULE = `
  mutation UpdateAutoModRule($guildId: ID!, $id: ID!, $input: AutoModRuleInput!) {
    updateAutoModRule(guildId: $guildId, id: $id, input: $input) {
      id name triggerType keywordFilter presets mentionLimit allowList blockMessage alertChannelId timeoutSeconds enabled exemptRoles exemptChannels
    }
  }
`

export const DELETE_AUTOMOD_RULE = `
  mutation DeleteAutoModRule($guildId: ID!, $id: ID!) {
    deleteAutoModRule(guildId: $guildId, id: $id)
  }
`
