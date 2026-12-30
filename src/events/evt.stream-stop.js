import { isStaff } from '../utilities/discord-util.js'

export default {
  event: 'voiceStateUpdate',
  emitter: 'client',
  async execute (oldState, newState, client) {
    if (oldState.streaming === newState.streaming) {
      return
    }

    const voiceLog = await this.client.channels.fetch(process.env.VOICE_LOG_CHANNEL)
    const username = isStaff(newState.member) ? `:shield: **${newState.member.displayName}**` : `<@${newState.member.id}>`

    if (oldState.streaming && !newState.streaming) {
      voiceLog.send({ content: `${username} stopped streaming in ${newState.channel}` })
    }
  }
}
