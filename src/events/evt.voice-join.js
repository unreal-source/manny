import { isStaff } from '../utilities/discord-util.js'

export default {
  event: 'voiceStateUpdate',
  emitter: 'client',
  async execute (oldState, newState, client) {
    if (oldState.channel === newState.channel) {
      return
    }

    const voiceLog = await client.channels.fetch(process.env.VOICE_LOG_CHANNEL)
    const username = isStaff(newState.member) ? `:shield: **${newState.member.displayName}**` : `<@${newState.member.id}>`

    if (oldState.channel === null && newState.channel !== null) {
      voiceLog.send({ content: `${username} joined ${newState.channel}` })
    }
  }
}
