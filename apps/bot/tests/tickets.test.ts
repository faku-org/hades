import { describe, expect, test } from 'bun:test'
import {
  getTicketByChannel,
  listTicketMessages,
  listTickets,
  listTranscripts,
  updateSettings,
} from '@hades/core'
import { db } from './setup.ts'
import {
  createButtonInteraction,
  createFakeGuild,
  createModalInteraction,
  createRole,
  createTranscriptMessage,
  createUser,
} from './fakeDiscord.ts'

const { handleTicketButton, handleTicketModal } =
  await import('../src/tickets.ts')

describe('tickets', () => {
  test('abrir -> modal -> crear -> reclamar -> cerrar', async () => {
    const bundle = createFakeGuild({ id: 'guild-ticket', name: 'Hades' })
    const botRole = createRole({ id: 'bot-role', position: 50 })
    bundle.addBot({ highestPosition: 50, roles: [botRole] })
    const staffRole = createRole({
      id: 'staff-role',
      name: 'Staff',
      position: 10,
    })
    bundle.addRole(staffRole)
    const category = bundle.addCategory({ id: 'cat-1', name: 'Tickets' })
    const user = createUser({ id: 'user-1', username: 'faku' })
    bundle.addMember({ id: user.id, username: user.username })
    const staffUser = createUser({ id: 'staff-1', username: 'mod' })
    const staffMember = bundle.addMember({
      id: staffUser.id,
      username: staffUser.username,
      roles: [staffRole],
    })

    const guild = bundle.guild
    updateSettings(db, guild.id, {
      ticketCategoryId: category.id,
      ticketStaffRoleIds: [staffRole.id],
      ticketTranscriptChannelId: null,
      logChannelId: null,
      ticketDmTranscript: false,
    })

    const openInteraction = createButtonInteraction({
      customId: `ticket:open:${guild.id}`,
      guild,
      user,
    })
    await handleTicketButton(openInteraction as never)
    expect(openInteraction.modal).toBeTruthy()

    const modal = createModalInteraction({
      customId: `ticket:create:${guild.id}`,
      guild,
      user,
      fields: { subject: 'Ayuda', description: 'Necesito una mano' },
    })
    await handleTicketModal(modal as never)

    const tickets = listTickets(db, guild.id)
    expect(tickets.length).toBe(1)
    const ticket = tickets[0]!
    expect(ticket.subject).toBe('Ayuda')
    expect(ticket.status).toBe('open')
    const channel = bundle.channels.get(ticket.channelId)
    expect(channel).toBeDefined()
    expect(channel!.sent.length).toBeGreaterThan(0)
    expect(String(modal.edits.at(-1)?.content)).toContain(channel!.id)

    const claimInteraction = createButtonInteraction({
      customId: 'ticket:claim',
      guild,
      user: staffUser,
      channel,
      channelId: channel!.id,
      member: staffMember,
    })
    await handleTicketButton(claimInteraction as never)
    const claimed = getTicketByChannel(db, channel!.id)
    expect(claimed?.claimedBy).toBe(staffUser.id)
    expect(claimed?.status).toBe('claimed')
    expect(String(claimInteraction.replies[0]?.content)).toContain('Reclamaste')

    channel!.addTranscriptMessage(
      createTranscriptMessage({
        id: '1001',
        content: 'Hola, necesito ayuda',
        authorId: user.id,
        username: user.username,
      }),
    )
    channel!.addTranscriptMessage(
      createTranscriptMessage({
        id: '1002',
        content: 'Ya te atiendo',
        authorId: staffUser.id,
        username: staffUser.username,
        createdAt: new Date(Date.now() + 1000),
      }),
    )

    const closeInteraction = createButtonInteraction({
      customId: 'ticket:close:confirm',
      guild,
      user: staffUser,
      channel,
      channelId: channel!.id,
      member: staffMember,
    })
    await handleTicketButton(closeInteraction as never)

    const closed = getTicketByChannel(db, channel!.id)
    expect(closed?.status).toBe('closed')
    expect(closed?.closedBy).toBe(staffUser.id)
    const transcripts = listTranscripts(db, guild.id)
    expect(transcripts.length).toBe(1)
    expect(transcripts[0]!.ticketId).toBe(ticket.id)
    const saved = listTicketMessages(db, ticket.id)
    expect(saved.length).toBe(2)
    expect(saved[0]!.content).toBe('Hola, necesito ayuda')
    expect(saved[1]!.authorTag).toBe(staffUser.username)
    expect(channel!.deleted).toBe(true)
  })
})
