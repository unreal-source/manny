import { MessageFlags, PermissionFlagsBits, time } from 'discord.js'
import { log } from 'evlog'

export default {
  interaction: 'message',
  name: 'Mark As Resolved',
  permissions: PermissionFlagsBits.BanMembers,
  async execute (interaction, message) {
    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    const content = message.content

    if (content.includes('Resolved by')) {
      return interaction.reply({ content: 'This report is already resolved.', ephemeral: true })
    }

    const now = new Date()

    await message.edit(`~~${content}~~\n:white_check_mark: _Resolved by ${interaction.user} ${time(now)}_`)

    log.info({ event: 'report-resolved', moderator: interaction.user })

    return interaction.reply({
      content: 'Successfully marked as resolved.',
      flags: MessageFlags.Ephemeral
    })
  }
}
