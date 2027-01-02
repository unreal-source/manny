import { EmbedBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js'
import { log } from 'evlog'
import { prisma } from '../../utilities/prisma-client.js'

export default {
  interaction: 'slash',
  name: 'ban',
  description: 'Ban a user from the server',
  options: [
    {
      type: 'user',
      name: 'user',
      description: 'The user you want to ban',
      required: true
    },
    {
      type: 'integer',
      name: 'messages',
      description: 'How many recent messages you want to delete',
      required: true,
      choices: [
        { name: 'Don\'t delete any', value: 0 },
        { name: 'Previous 24 hours', value: 60 * 60 * 24 },
        { name: 'Previous 7 days', value: 60 * 60 * 24 * 7 }
      ]
    },
    {
      type: 'string',
      name: 'reason',
      description: 'The reason for banning this user',
      required: true
    }
  ],
  permissions: PermissionFlagsBits.BanMembers,
  async execute (interaction, client) {
    const member = interaction.options.getMember('user')
    const messages = interaction.options.getInteger('messages')
    const reason = interaction.options.getString('reason')
    let canNotify = true

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    if (!member) {
      return interaction.reply({ content:
        'That user is not in the server. If they still appear as an option, try refreshing your client.',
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
        content: 'You can\'t ban yourself.',
        flags: MessageFlags.Ephemeral
      })
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral })

    if (member.bannable) {
      const incident = await prisma.case.create({
        data: {
          action: 'Banned',
          member: member.user.username,
          memberId: member.id,
          moderator: interaction.member.user.username,
          moderatorId: interaction.member.id,
          reason
        }
      })

      const strikes = await prisma.case.findMany({
        where: {
          memberId: member.id,
          strike: {
            is: { isActive: true }
          }
        }
      })

      await Promise.all(strikes.map(strike => {
        return prisma.strike.update({
          where: { id: strike.id },
          data: { isActive: false }
        })
      }))

      // We can't notify members after they leave, so we have to do it before banning
      const notification = new EmbedBuilder()
        .setAuthor({ name: interaction.guild.name, iconURL: interaction.guild.iconURL() })
        .setTitle('Banned from the server')
        .setDescription(`**Reason:** ${reason}\n—\nYou may appeal the ban by filling out [this form](${process.env.BAN_APPEAL_LINK}). Our staff will review your appeal and respond as soon as possible.`)
        .setTimestamp()

      try {
        await member.send({ embeds: [notification] })
      } catch (error) {
        log.error('ban-notification-failed', error.stack)
        canNotify = false
      }

      if (canNotify) {
        await member.ban({ deleteMessageSeconds: messages, reason })
        await interaction.followUp({
          content: `${member.user.username} was banned from the server.`,
          flags: MessageFlags.Ephemeral
        })
      } else {
        await member.ban({ deleteMessageSeconds: messages, reason })
        await interaction.followUp({
          content: `${member.user.username} was banned from the server.`,
          flags: MessageFlags.Ephemeral
        })
        await interaction.followUp({
          content: ':warning: The user was not notified because they are not accepting direct messages.',
          flags: MessageFlags.Ephemeral
        })
      }

      const moderationLogChannel = interaction.guild.channels.cache.get(process.env.MODERATION_LOG_CHANNEL)
      const moderationLogEmbed = new EmbedBuilder()
        .setAuthor({ name: '⛔ Banned' })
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
        content: 'I don\'t have permission to ban that member.',
        flags: MessageFlags.Ephemeral
      })
    }
  }
}
