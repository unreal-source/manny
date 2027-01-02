import { EmbedBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js'
import { log } from 'evlog'
import { prisma } from '../../utilities/prisma-client.js'

export default {
  interaction: 'slash',
  name: 'kick',
  description: 'Kick a user from the server',
  options: [
    {
      type: 'user',
      name: 'user',
      description: 'The user you want to kick',
      required: true
    },
    {
      type: 'string',
      name: 'reason',
      description: 'The reason for kicking this user',
      required: true
    }
  ],
  permissions: PermissionFlagsBits.BanMembers,
  async execute (interaction, client) {
    const member = interaction.options.getMember('user')
    const reason = interaction.options.getString('reason')

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    if (!member) {
      return interaction.reply({
        content: 'That user is not in the server. If they still appear as an option, try refreshing your client.',
        flags: MessageFlags.Ephemeral
      })
    }

    if (member.id === client.user.id) {
      return interaction.reply({
        content: 'Nice try, human.',
        flags: MessageFlags.Ephemeral
      })
    }

    if (member.id === interaction.member.id) {
      return interaction.reply({
        content: 'You can\'t kick yourself.',
        flags: MessageFlags.Ephemeral
      })
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral })

    if (member.kickable) {
      const incident = await prisma.case.create({
        data: {
          action: 'Kicked',
          member: member.user.username,
          memberId: member.id,
          moderator: interaction.member.user.username,
          moderatorId: interaction.member.id,
          reason
        }
      })

      // We can't notify members after they leave, so we have to do it before kicking
      const notification = new EmbedBuilder()
        .setAuthor({ name: interaction.guild.name, iconURL: interaction.guild.iconURL() })
        .setTitle('Kicked from the server')
        .setDescription(`**Reason:** ${reason}`)
        .setTimestamp()

      try {
        await member.send({ embeds: [notification] })
      } catch (error) {
        log.error('kick-notification-failed', error.stack)
        await interaction.followUp({
          content: ':warning: The user wasn\'t notified because they\'re not accepting direct messages.',
          flags: MessageFlags.Ephemeral
        })
      }

      await member.kick(reason)
      await interaction.followUp({
        content: `${member.user.username} was kicked from the server.`,
        flags: MessageFlags.Ephemeral
      })

      const moderationLogChannel = interaction.guild.channels.cache.get(process.env.MODERATION_LOG_CHANNEL)
      const moderationLogEmbed = new EmbedBuilder()
        .setAuthor({ name: '🥾 Kicked' })
        .setDescription(`**Member:** ${incident.member}\n**Member ID:** ${incident.memberId}\n**Reason:** ${incident.reason}`)
        .setFooter({ text: `Case ${incident.id} • ${incident.moderator}` })
        .setThumbnail(member.displayAvatarURL())
        .setTimestamp()

      const moderationLogEntry = await moderationLogChannel.send({ embeds: [moderationLogEmbed] })

      await prisma.case.update({
        where: { id: incident.id },
        data: { reference: moderationLogEntry.url }
      })
    } else {
      return interaction.followUp({
        content: 'I don\'t have permission to kick that member.',
        flags: MessageFlags.Ephemeral
      })
    }
  }
}
