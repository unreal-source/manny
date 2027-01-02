import { PermissionFlagsBits } from 'discord.js'
import { log } from 'evlog'

export default {
  interaction: 'slash',
  name: 'invite',
  description: 'Display an invite link to this server',
  permissions: PermissionFlagsBits.SendMessages,
  async execute (interaction) {
    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })
    return interaction.reply({ content: `https://discord.gg/${interaction.guild.vanityURLCode}` })
  }
}
