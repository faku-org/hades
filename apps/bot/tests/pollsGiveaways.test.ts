import { describe, expect, test } from 'bun:test'
import {
  addMemberXp,
  closePoll,
  createGiveaway,
  createPoll,
  getGiveaway,
  getPoll,
} from '@hades/core'
import { db } from './setup.ts'
import {
  createButtonInteraction,
  createFakeClient,
  createFakeGuild,
  createRole,
  createUser,
} from './fakeDiscord.ts'

const { handleGiveawayButton, handlePollButton, processPollsAndGiveaways } =
  await import('../src/polls.ts')

describe('encuestas', () => {
  test('publica, registra votos con botones y cierra', async () => {
    const bundle = createFakeGuild({ id: 'guild-poll', name: 'Encuestas' })
    const channel = bundle.addTextChannel({ id: 'chan-poll' })
    const guild = bundle.guild
    const client = createFakeClient([guild])
    const poll = createPoll(db, {
      guildId: guild.id,
      channelId: channel.id,
      question: '¿Color favorito?',
      options: ['Verde', 'Rojo'],
      allowMultiple: false,
      anonymous: false,
    })

    await processPollsAndGiveaways(client as never)
    const published = getPoll(db, poll.id)!
    expect(published.messageId).toBeTruthy()
    const sent = channel.sent.find(
      (item) => item.message.id === published.messageId,
    )
    expect(sent).toBeDefined()
    expect(sent!.embeds.length).toBe(1)
    expect(sent!.components.length).toBe(1)

    const voter = createUser({ id: 'voter-1', username: 'votante' })
    const vote = createButtonInteraction({
      customId: `poll:vote:${poll.id}:0`,
      guild,
      user: voter,
      channel,
      message: sent!.message,
    })
    await handlePollButton(vote as never)
    expect(String(vote.replies[0]?.content)).toBe('Voto registrado')
    expect(vote.replies[0]?.flags).toBeTruthy()
    let current = getPoll(db, poll.id)!
    expect(current.results[0]!.votes).toBe(1)
    expect(sent!.message.edits.length).toBeGreaterThan(0)

    const unvote = createButtonInteraction({
      customId: `poll:vote:${poll.id}:0`,
      guild,
      user: voter,
      channel,
      message: sent!.message,
    })
    await handlePollButton(unvote as never)
    expect(String(unvote.replies[0]?.content)).toBe('Voto quitado')
    current = getPoll(db, poll.id)!
    expect(current.results[0]!.votes).toBe(0)

    closePoll(db, poll.id)
    const closedVote = createButtonInteraction({
      customId: `poll:vote:${poll.id}:0`,
      guild,
      user: voter,
      channel,
      message: sent!.message,
    })
    await handlePollButton(closedVote as never)
    expect(String(closedVote.replies[0]?.content)).toBe(
      'La encuesta ya está cerrada.',
    )
  })
})

describe('sorteos', () => {
  test('publica, valida requisitos, registra participación y sortea', async () => {
    const bundle = createFakeGuild({ id: 'guild-give', name: 'Sorteos' })
    const channel = bundle.addTextChannel({ id: 'chan-give' })
    const requiredRole = createRole({
      id: 'role-vip',
      name: 'VIP',
      position: 5,
    })
    bundle.addRole(requiredRole)
    const guild = bundle.guild
    const client = createFakeClient([guild])

    const noRoleUser = createUser({ id: 'give-no-role', username: 'sinrol' })
    bundle.addMember({ id: noRoleUser.id, username: noRoleUser.username })
    const lowUser = createUser({ id: 'give-low', username: 'bajonivel' })
    bundle.addMember({
      id: lowUser.id,
      username: lowUser.username,
      roles: [requiredRole],
    })
    const okUser = createUser({ id: 'give-ok', username: 'ganador' })
    bundle.addMember({
      id: okUser.id,
      username: okUser.username,
      roles: [requiredRole],
    })
    addMemberXp(db, {
      guildId: guild.id,
      userId: okUser.id,
      userTag: okUser.username,
      xp: 400,
    })

    const giveaway = createGiveaway(db, {
      guildId: guild.id,
      channelId: channel.id,
      prize: 'Nitro',
      description: 'Un mes de Nitro',
      winnersCount: 1,
      endsAt: new Date(Date.now() + 3_600_000).toISOString(),
      requiredRoleId: requiredRole.id,
      minLevel: 2,
    })

    await processPollsAndGiveaways(client as never)
    const published = getGiveaway(db, giveaway.id)!
    expect(published.messageId).toBeTruthy()
    const sent = channel.sent.find(
      (item) => item.message.id === published.messageId,
    )
    expect(sent).toBeDefined()
    expect(sent!.embeds.length).toBe(1)
    expect(sent!.components.length).toBe(1)

    const rejectedRole = createButtonInteraction({
      customId: `giveaway:join:${giveaway.id}`,
      guild,
      user: noRoleUser,
      channel,
    })
    await handleGiveawayButton(rejectedRole as never)
    expect(String(rejectedRole.replies[0]?.content)).toContain(
      `Necesitás el rol <@&${requiredRole.id}>`,
    )
    expect(getGiveaway(db, giveaway.id)!.entries).toBe(0)

    const rejectedLevel = createButtonInteraction({
      customId: `giveaway:join:${giveaway.id}`,
      guild,
      user: lowUser,
      channel,
    })
    await handleGiveawayButton(rejectedLevel as never)
    expect(String(rejectedLevel.replies[0]?.content)).toContain('nivel 2')
    expect(getGiveaway(db, giveaway.id)!.entries).toBe(0)

    const joined = createButtonInteraction({
      customId: `giveaway:join:${giveaway.id}`,
      guild,
      user: okUser,
      channel,
    })
    await handleGiveawayButton(joined as never)
    expect(String(joined.replies[0]?.content)).toBe('¡Participás!')
    expect(getGiveaway(db, giveaway.id)!.entries).toBe(1)

    const repeated = createButtonInteraction({
      customId: `giveaway:join:${giveaway.id}`,
      guild,
      user: okUser,
      channel,
    })
    await handleGiveawayButton(repeated as never)
    expect(String(repeated.replies[0]?.content)).toBe('Ya estás participando.')
    expect(getGiveaway(db, giveaway.id)!.entries).toBe(1)

    db.query('UPDATE giveaways SET ends_at = ? WHERE id = ?').run(
      new Date(Date.now() - 1000).toISOString(),
      giveaway.id,
    )
    await processPollsAndGiveaways(client as never)
    const closed = getGiveaway(db, giveaway.id)!
    expect(closed.status).toBe('ended')
    expect(closed.winnerIds).toEqual([okUser.id])
    expect(sent!.message.edits.length).toBeGreaterThan(0)
    const announcement = channel.sent.at(-1)
    expect(String(announcement?.content)).toContain('Sorteo finalizado')
    expect(String(announcement?.content)).toContain(`<@${okUser.id}>`)
  })
})
