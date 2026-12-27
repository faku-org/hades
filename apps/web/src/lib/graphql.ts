const SETTINGS_FIELDS = `
  guildId logChannelId ticketCategoryId ticketStaffRoleIds ticketTranscriptChannelId
  ticketPanelTitle ticketPanelDescription ticketButtonLabel ticketModalTitle ticketSubjectLabel ticketDescriptionLabel
  ticketWelcomeTitle ticketWelcomeDescription ticketAccentColor ticketMaxOpen ticketPrefix commandPrefix ticketDmTranscript
  automodEnabled automodAlertChannelId
  eventLogsEnabled
  welcomeEnabled welcomeChannelId welcomeMessage welcomeImageUrl welcomeColor
  goodbyeEnabled goodbyeChannelId goodbyeMessage goodbyeImageUrl goodbyeColor
  autoRoleIds
  levelsEnabled levelsXpMin levelsXpMax levelsCooldownSeconds levelsAnnounceChannelId levelsAnnounce
  updatedAt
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

export const DELETE_WARNING = `
  mutation DeleteWarning($guildId: ID!, $id: ID!) {
    deleteWarning(guildId: $guildId, id: $id)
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

/* --------------------------- tickets & transcripciones --------------------------- */

const TICKET_FIELDS = `
  id number channelId userId userTag subject description status claimedBy claimedByTag createdAt closedAt closedByTag
`

const TICKET_FIELDS_SELECTION = `{ ${TICKET_FIELDS} }`

const TRANSCRIPT_MESSAGE_FIELDS = `
  authorId authorTag authorAvatarUrl bot content timestamp
  attachments { url name }
  embeds { title description }
`

const TRANSCRIPT_MESSAGE_SELECTION = `{ ${TRANSCRIPT_MESSAGE_FIELDS} }`

const TRANSCRIPT_MARKER_SELECTION = `{ id messageIndex label note createdByTag createdAt }`
const TRANSCRIPT_REFERENCE_SELECTION = `{ id targetTicketNumber note createdByTag createdAt }`
const TRANSCRIPT_SHARE_SELECTION = `{ token createdAt expiresAt url }`

export const TICKET_SUMMARY_QUERY = `
  query TicketSummary($guildId: ID!) {
    ticketSummary(guildId: $guildId) { total open claimed closed active last7Days avgClaimMinutes }
  }
`

export const SEARCH_TICKETS_QUERY = `
  query SearchTickets($guildId: ID!, $query: String!) {
    searchTickets(guildId: $guildId, query: $query) {
      score snippet ticket ${TICKET_FIELDS_SELECTION}
    }
  }
`

export const TICKET_MESSAGES_QUERY = `
  query TicketMessages($guildId: ID!, $ticketId: ID!) {
    ticketMessages(guildId: $guildId, ticketId: $ticketId) ${TRANSCRIPT_MESSAGE_SELECTION}
  }
`

export const TRANSCRIPT_DETAIL_QUERY = `
  query TranscriptDetail($guildId: ID!, $transcriptId: ID!) {
    transcriptDetail(guildId: $guildId, transcriptId: $transcriptId) {
      transcript { id ticketNumber subject fileName createdAt url }
      messages ${TRANSCRIPT_MESSAGE_SELECTION}
      markers ${TRANSCRIPT_MARKER_SELECTION}
      references ${TRANSCRIPT_REFERENCE_SELECTION}
      shares ${TRANSCRIPT_SHARE_SELECTION}
    }
  }
`

export const CLAIM_TICKET = `
  mutation ClaimTicket($guildId: ID!, $ticketId: ID!) {
    claimTicket(guildId: $guildId, ticketId: $ticketId) ${TICKET_FIELDS_SELECTION}
  }
`

export const CLOSE_TICKET = `
  mutation CloseTicket($guildId: ID!, $ticketId: ID!) {
    closeTicket(guildId: $guildId, ticketId: $ticketId) ${TICKET_FIELDS_SELECTION}
  }
`

export const TRANSFER_TICKET = `
  mutation TransferTicket($guildId: ID!, $ticketId: ID!, $toUserId: ID!) {
    transferTicket(guildId: $guildId, ticketId: $ticketId, toUserId: $toUserId) ${TICKET_FIELDS_SELECTION}
  }
`

export const ADD_TRANSCRIPT_MARKER = `
  mutation AddTranscriptMarker($guildId: ID!, $transcriptId: ID!, $messageIndex: Int!, $label: String!, $note: String) {
    addTranscriptMarker(guildId: $guildId, transcriptId: $transcriptId, messageIndex: $messageIndex, label: $label, note: $note) ${TRANSCRIPT_MARKER_SELECTION}
  }
`

export const DELETE_TRANSCRIPT_MARKER = `
  mutation DeleteTranscriptMarker($guildId: ID!, $id: ID!) {
    deleteTranscriptMarker(guildId: $guildId, id: $id)
  }
`

export const ADD_TRANSCRIPT_REFERENCE = `
  mutation AddTranscriptReference($guildId: ID!, $transcriptId: ID!, $targetTicketNumber: Int!, $note: String) {
    addTranscriptReference(guildId: $guildId, transcriptId: $transcriptId, targetTicketNumber: $targetTicketNumber, note: $note) ${TRANSCRIPT_REFERENCE_SELECTION}
  }
`

export const DELETE_TRANSCRIPT_REFERENCE = `
  mutation DeleteTranscriptReference($guildId: ID!, $id: ID!) {
    deleteTranscriptReference(guildId: $guildId, id: $id)
  }
`

export const CREATE_TRANSCRIPT_SHARE = `
  mutation CreateTranscriptShare($guildId: ID!, $transcriptId: ID!, $days: Int) {
    createTranscriptShare(guildId: $guildId, transcriptId: $transcriptId, days: $days) ${TRANSCRIPT_SHARE_SELECTION}
  }
`

/* ----------------------------------- logs ------------------------------------ */

export const EVENT_LOGS_QUERY = `
  query EventLogs($guildId: ID!, $type: String, $query: String, $from: String, $to: String, $limit: Int) {
    eventLogs(guildId: $guildId, type: $type, query: $query, from: $from, to: $to, limit: $limit) {
      id type actorId actorTag targetId targetTag channelId summary details createdAt
    }
  }
`

/* ---------------------------------- niveles ---------------------------------- */

const LEVEL_ROLE_SELECTION = `{ id level roleId createdAt }`

export const MEMBER_LEVELS_QUERY = `
  query MemberLevels($guildId: ID!, $limit: Int) {
    memberLevels(guildId: $guildId, limit: $limit) {
      guildId userId userTag xp level messageCount lastXpAt updatedAt
    }
  }
`

export const LEVEL_ROLES_QUERY = `
  query LevelRoles($guildId: ID!) {
    levelRoles(guildId: $guildId) ${LEVEL_ROLE_SELECTION}
  }
`

export const ADD_LEVEL_ROLE = `
  mutation AddLevelRole($guildId: ID!, $level: Int!, $roleId: ID!) {
    addLevelRole(guildId: $guildId, level: $level, roleId: $roleId) ${LEVEL_ROLE_SELECTION}
  }
`

export const DELETE_LEVEL_ROLE = `
  mutation DeleteLevelRole($guildId: ID!, $id: ID!) {
    deleteLevelRole(guildId: $guildId, id: $id)
  }
`

/* ------------------------------ mensajes programados ------------------------------ */

const SCHEDULED_MESSAGE_FIELDS = `
  id channelId content embedTitle embedDescription embedColor sendAt createdByTag status sentAt createdAt
`

const SCHEDULED_MESSAGE_SELECTION = `{ ${SCHEDULED_MESSAGE_FIELDS} }`

export const SCHEDULED_MESSAGES_QUERY = `
  query ScheduledMessages($guildId: ID!) {
    scheduledMessages(guildId: $guildId) ${SCHEDULED_MESSAGE_SELECTION}
  }
`

export const CREATE_SCHEDULED_MESSAGE = `
  mutation CreateScheduledMessage($guildId: ID!, $input: CreateScheduledMessageInput!) {
    createScheduledMessage(guildId: $guildId, input: $input) ${SCHEDULED_MESSAGE_SELECTION}
  }
`

export const CANCEL_SCHEDULED_MESSAGE = `
  mutation CancelScheduledMessage($guildId: ID!, $id: ID!) {
    cancelScheduledMessage(guildId: $guildId, id: $id) ${SCHEDULED_MESSAGE_SELECTION}
  }
`

/* --------------------------- encuestas y sorteos --------------------------- */

const POLL_FIELDS = `
  id channelId messageId question options allowMultiple anonymous status createdByTag createdAt endsAt
  results { index label votes } totalVotes
`

const POLL_SELECTION = `{ ${POLL_FIELDS} }`

const GIVEAWAY_FIELDS = `
  id channelId messageId prize description winnersCount endsAt requiredRoleId minLevel status
  createdByTag createdAt endedAt winnerIds entries
`

const GIVEAWAY_SELECTION = `{ ${GIVEAWAY_FIELDS} }`

export const POLLS_QUERY = `
  query Polls($guildId: ID!) {
    polls(guildId: $guildId) ${POLL_SELECTION}
  }
`

export const CREATE_POLL = `
  mutation CreatePoll($guildId: ID!, $input: CreatePollInput!) {
    createPoll(guildId: $guildId, input: $input) ${POLL_SELECTION}
  }
`

export const CLOSE_POLL = `
  mutation ClosePoll($guildId: ID!, $id: ID!) {
    closePoll(guildId: $guildId, id: $id) ${POLL_SELECTION}
  }
`

export const GIVEAWAYS_QUERY = `
  query Giveaways($guildId: ID!) {
    giveaways(guildId: $guildId) ${GIVEAWAY_SELECTION}
  }
`

export const CREATE_GIVEAWAY = `
  mutation CreateGiveaway($guildId: ID!, $input: CreateGiveawayInput!) {
    createGiveaway(guildId: $guildId, input: $input) ${GIVEAWAY_SELECTION}
  }
`

export const END_GIVEAWAY = `
  mutation EndGiveaway($guildId: ID!, $id: ID!, $action: String!) {
    endGiveaway(guildId: $guildId, id: $id, action: $action) ${GIVEAWAY_SELECTION}
  }
`

export const PREVIEW_AUTOMOD = `
  mutation PreviewAutoMod($guildId: ID!, $input: AutoModRuleInput!, $text: String!) {
    previewAutoMod(guildId: $guildId, input: $input, text: $text) { matched matches reason }
  }
`
