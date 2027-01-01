import { EmbedBuilder, MessageFlags, PermissionFlagsBits, time } from 'discord.js'
import { log } from 'evlog'
import ms from 'ms'
import { prisma } from '../../utilities/prisma-client.js'

export default {
  interaction: 'slash',
  name: 'strike',
  description: 'Give someone a strike',
  options: [
    {
      type: 'user',
      name: 'user',
      description: 'The user you want to give a strike to',
      required: true
    },
    {
      type: 'string',
      name: 'reason',
      description: 'The reason for this strike',
      required: true
    }
  ],
  permissions: PermissionFlagsBits.BanMembers,
  async execute (interaction, client) {
    const member = interaction.options.getMember('user')
    const reason = interaction.options.getString('reason')
    const recentStrikeThreshold = new Date(Date.now() - ms(process.env.STRIKE_GUARD_THRESHOLD))
    const expiration = new Date(Date.now() + ms(process.env.STRIKE_DURATION))

    await interaction.deferReply({ flags: MessageFlags.Ephemeral })

    const recentStrike = await prisma.case.findFirst({
      where: {
        memberId: member.id,
        strike: {
          is: { isActive: true }
        },
        createdAt: {
          gte: recentStrikeThreshold
        }
      },
      include: { strike: true }
    })

    if (recentStrike) {
      const timestamp = new Date(recentStrike.createdAt.getTime())
      const cooldown = new Date(timestamp.setTime(timestamp.getTime() + ms(process.env.STRIKE_GUARD_THRESHOLD)))

      // Uncomment the line below when you are debugging double strike protection
      log.info({ strike: recentStrike.createdAt, now: new Date(), expiration, retry: cooldown, threshold: recentStrikeThreshold })

      const recentStrikeEmbed = new EmbedBuilder()
        .setAuthor({ name: `🚩 Strike 1 • Timed out for ${process.env.STRIKE_ONE_TIMEOUT_DURATION}` })
        .setDescription(`**Member:** ${recentStrike.member}\n**Member ID:** ${recentStrike.memberId}\n**Reason:** ${recentStrike.reason}\n**Expiration:** ${time(recentStrike.strike.expiration, 'R')}`)
        .setFooter({ text: `Case ${recentStrike.id} • ${recentStrike.moderator}` })
        .setThumbnail(member.displayAvatarURL())
        .setTimestamp()
      return interaction.followUp({
        content: `${member.user.username} just received a strike ${time(recentStrike.createdAt, 'R')}. Try again ${time(cooldown, 'R')}`,
        embeds: [recentStrikeEmbed],
        flags: MessageFlags.Ephemeral
      })
    }

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    if (!member) {
      return interaction.followUp({
        content: 'That user is not in the server. If they still appear as an option, try refreshing your client.',
        flags: MessageFlags.Ephemeral
      })
    }

    if (member.id === client.user.id) {
      return interaction.followUp({
        content: 'Nice try, human.',
        flags: MessageFlags.Ephemeral
      })
    }

    if (member.id === interaction.member.id) {
      return interaction.followUp({
        content: 'You can\'t give yourself a strike.',
        flags: MessageFlags.Ephemeral
      })
    }

    const incident = await prisma.case.create({
      data: {
        action: 'Strike added',
        member: member.user.username,
        memberId: member.id,
        moderator: interaction.member.user.username,
        moderatorId: interaction.member.id,
        reason,
        strike: {
          create: {
            expiration,
            isActive: true
          }
        }
      },
      include: { strike: true }
    })

    const activeStrikes = await prisma.case.count({
      where: {
        action: 'Strike added',
        memberId: member.id,
        strike: {
          isActive: true
        }
      }
    })

    const moderationLogChannel = interaction.guild.channels.cache.get(process.env.MODERATION_LOG_CHANNEL)

    // Strike 1 - Timeout for 10 mins
    if (activeStrikes === 1) {
      await member.timeout(ms(process.env.STRIKE_ONE_TIMEOUT_DURATION), reason)
      await interaction.followUp({
        content: `${member.user.username} received strike ${activeStrikes} and was timed out for ${process.env.STRIKE_ONE_TIMEOUT_DURATION}.`,
        flags: MessageFlags.Ephemeral
      })

      const moderationLogEmbed = new EmbedBuilder()
        .setAuthor({ name: `🚩 Strike 1 • Timed out for ${process.env.STRIKE_ONE_TIMEOUT_DURATION}` })
        .setDescription(`**Member:** ${incident.member}\n**Member ID:** ${incident.memberId}\n**Reason:** ${incident.reason}\n**Expiration:** ${time(incident.strike.expiration, 'R')}`)
        .setFooter({ text: `Case ${incident.id} • ${incident.moderator}` })
        .setThumbnail(member.displayAvatarURL())
        .setTimestamp()

      const moderationLogEntry = await moderationLogChannel.send({ embeds: [moderationLogEmbed] })

      await prisma.case.update({
        where: { id: incident.id },
        data: { reference: moderationLogEntry.url }
      })

      const notification = new EmbedBuilder()
        .setAuthor({ name: interaction.guild.name, iconURL: interaction.guild.iconURL() })
        .setTitle(`Strike 1 • Timed out for ${process.env.STRIKE_ONE_TIMEOUT_DURATION}`)
        .setDescription(`**Reason:** ${reason}\n**Expiration:** ${time(incident.strike.expiration, 'f')}`)
        .setTimestamp()

      try {
        await member.send({ embeds: [notification] })
      } catch (error) {
        log.error('strike-notification-failed', error.stack)
        await interaction.followUp({
          content: ':warning: The user wasn\'t notified because they\'re not accepting direct messages.',
          flags: MessageFlags.Ephemeral
        })
      }
    }

    // Strike 2 - Timeout for 1 hour
    if (activeStrikes === 2) {
      await member.timeout(ms(process.env.STRIKE_TWO_TIMEOUT_DURATION), reason)
      await interaction.followUp({
        content: `${member.user.username} received strike ${activeStrikes} and was timed out for ${process.env.STRIKE_TWO_TIMEOUT_DURATION}.`,
        flags: MessageFlags.Ephemeral
      })

      const moderationLogEmbed = new EmbedBuilder()
        .setAuthor({ name: `🚩 Strike 2 • Timed out for ${process.env.STRIKE_TWO_TIMEOUT_DURATION}` })
        .setDescription(`**Member:** ${incident.member}\n**Member ID:** ${incident.memberId}\n**Reason:** ${incident.reason}\n**Expiration:** ${time(incident.strike.expiration, 'R')}`)
        .setFooter({ text: `Case ${incident.id} • ${incident.moderator}` })
        .setThumbnail(member.displayAvatarURL())
        .setTimestamp()

      const moderationLogEntry = await moderationLogChannel.send({ embeds: [moderationLogEmbed] })

      await prisma.case.update({
        where: { id: incident.id },
        data: { reference: moderationLogEntry.url }
      })

      const notification = new EmbedBuilder()
        .setAuthor({ name: interaction.guild.name, iconURL: interaction.guild.iconURL() })
        .setTitle(`Strike 2 • Timed out for ${process.env.STRIKE_TWO_TIMEOUT_DURATION}`)
        .setDescription(`**Reason:** ${reason}\n**Expiration:** ${time(incident.strike.expiration, 'f')}`)
        .setTimestamp()

      try {
        await member.send({ embeds: [notification] })
      } catch (error) {
        log.error('strike-notification-failed', error.stack)
        await interaction.followUp({
          content: ':warning: The user wasn\'t notified because they\'re not accepting direct messages.',
          flags: MessageFlags.Ephemeral
        })
      }
    }

    // Strike 3 - Banned
    if (activeStrikes === 3) {
      if (member.bannable) {
        const notification = new EmbedBuilder()
          .setAuthor({ name: interaction.guild.name, iconURL: interaction.guild.iconURL() })
          .setTitle('Strike 3 • Banned from the server')
          .setDescription(`**Reason:** ${reason}\n—\nYou may appeal the ban by filling out [this form](${process.env.BAN_APPEAL_LINK}). Our staff will review your appeal and respond as soon as possible.`)
          .setTimestamp()

        try {
          await member.send({ embeds: [notification] })
        } catch (error) {
          log.error('strike-notification-failed', error.stack)
          await interaction.followUp({
            content: ':warning: The user wasn\'t notified because they\'re not accepting direct messages.',
            flags: MessageFlags.Ephemeral
          })
        }

        await member.ban({ deleteMessageSeconds: 60 * 60 * 24, reason })
        await interaction.followUp({
          content: `${member.user.username} received strike ${activeStrikes} and was banned from the server.`,
          flags: MessageFlags.Ephemeral
        })

        const moderationLogEmbed = new EmbedBuilder()
          .setAuthor({ name: '🚩 Strike 3 • Banned from the server' })
          .setDescription(`**Member:** ${incident.member}\n**Member ID:** ${incident.memberId}\n**Reason:** ${incident.reason}\n**Expiration:** ${time(incident.strike.expiration, 'R')}`)
          .setFooter({ text: `Case ${incident.id} • ${incident.moderator}` })
          .setThumbnail(member.displayAvatarURL())
          .setTimestamp()

        const moderationLogEntry = await moderationLogChannel.send({ embeds: [moderationLogEmbed] })

        await prisma.case.update({
          where: { id: incident.id },
          data: { reference: moderationLogEntry.url }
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

      } else {
        return interaction.followUp({
          content: 'I don\'t have permission to ban that member.',
          flags: MessageFlags.Ephemeral
        })
      }
    }
  }
}
