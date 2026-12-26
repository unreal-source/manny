import { MessageFlags, PermissionFlagsBits, TextDisplayBuilder } from 'discord.js'
import ms from 'ms'

export default {
  interaction: 'slash',
  name: 'uptime',
  description: 'Check how long Manny has been online.',
  permissions: PermissionFlagsBits.BanMembers,
  execute (interaction, client) {
    const uptime = ms(client.uptime, { long: true })
    return interaction.reply({
      components: [
        new TextDisplayBuilder().setContent(`Up for **${uptime}**`)
      ],
      flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    })
  }
}
