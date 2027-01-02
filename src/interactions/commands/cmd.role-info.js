import { EmbedBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js'
import { time } from '@discordjs/builders'
import { log } from 'evlog'

export default {
  interaction: 'slash',
  name: 'role',
  description: 'Learn more about a role',
  options: [
    {
      type: 'role',
      name: 'role',
      description: 'The role you want to learn about',
      required: true
    }
  ],
  permissions: PermissionFlagsBits.BanMembers,
  async execute (interaction) {
    const role = interaction.options.getRole('role')
    const members = role.members.size.toString()
    const mentionable = role.mentionable ? 'Yes' : 'No'
    const created = `${time(role.createdAt)} • ${time(role.createdAt, 'R')}`
    const info = new EmbedBuilder()
      .setColor(role.hexColor)
      .setTitle(role.name)
      .setDescription(`**ID:** ${role.id}\n**Color:** ${role.hexColor}\n**Members:** ${members}\n**Mentionable:** ${mentionable}\n**Created:** ${created}`)

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    return interaction.reply({
      embeds: [info],
      flags: MessageFlags.Ephemeral
    })
  }
}
