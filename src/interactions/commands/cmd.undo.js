import { EmbedBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js'
import { log } from 'evlog'
import { prisma } from '../../utilities/prisma-client.js'

export default {
  interaction: 'slash',
  name: 'undo',
  description: 'Undo a moderator action',
  permissions: PermissionFlagsBits.BanMembers,
  options: [
    {
      type: 'subcommand',
      name: 'timeout',
      description: 'Cancel a timeout',
      options: [
        {
          type: 'user',
          name: 'user',
          description: 'The timed out user',
          required: true
        },
        {
          type: 'string',
          name: 'reason',
          description: 'The reason for cancelling this timeout',
          required: true
        }
      ]
    },
    {
      type: 'subcommand',
      name: 'strike',
      description: 'Remove a strike',
      options: [
        {
          type: 'integer',
          name: 'case',
          description: 'The case number for the strike',
          required: true
        },
        {
          type: 'string',
          name: 'reason',
          description: 'The reason for removing this strike',
          required: true
        }
      ]
    },
    {
      type: 'subcommand',
      name: 'ban',
      description: 'Revoke a ban',
      options: [
        {
          type: 'string',
          name: 'user',
          description: 'The ID of the banned user',
          required: true
        },
        {
          type: 'string',
          name: 'reason',
          description: 'The reason for revoking this ban',
          required: true
        }
      ]
    }
  ],
  async execute (interaction, client) {
    const subcommand = interaction.options.getSubcommand()

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    await interaction.deferReply({ flags: MessageFlags.Ephemeral })

    switch (subcommand) {
      case 'timeout': {
        const member = interaction.options.getMember('user')
        const reason = interaction.options.getString('reason')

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
            content: 'You can\'t cancel your own timeout.',
            flags: MessageFlags.Ephemeral
          })
        }

        if (member.isCommunicationDisabled()) {
          await member.timeout(null, reason)
          await interaction.followUp({
            content: `${member.user.username} is no longer timed out.`,
            flags: MessageFlags.Ephemeral
          })

          const incident = await prisma.case.create({
            data: {
              action: 'Timeout cancelled',
              member: member.user.username,
              memberId: member.id,
              moderator: interaction.member.user.username,
              moderatorId: interaction.member.id,
              reason
            }
          })

          const moderationLogChannel = interaction.guild.channels.cache.get(process.env.MODERATION_LOG_CHANNEL)
          const moderationLogEmbed = new EmbedBuilder()
            .setAuthor({ name: '↩️ Timeout cancelled' })
            .setDescription(`**Member:** ${incident.member}\n**Member ID:** ${incident.memberId}\n**Reason:** ${incident.reason}`)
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
            .setTitle('Timeout cancelled')
            .setDescription(`**Reason:** ${reason}`)
            .setTimestamp()

          try {
            await member.send({ embeds: [notification] })
          } catch (error) {
            log.error('undo-timeout-notification-failed', error.stack)
            await interaction.followUp({
              content: ':warning: The user wasn\'t notified because they\'re not accepting direct messages.',
              flags: MessageFlags.Ephemeral
            })
          }
        } else {
          return interaction.followUp({
            content: `${member.user.username} isn not timed out.`,
            flags: MessageFlags.Ephemeral
          })
        }
        break
      }

      case 'strike': {
        const caseNumber = interaction.options.getInteger('case')
        const reason = interaction.options.getString('reason')
        const record = await prisma.case.findUnique({
          where: { id: caseNumber },
          include: { strike: true }
        })

        if (!record) {
          return interaction.followUp({
            content: 'Case not found.',
            flags: MessageFlags.Ephemeral
          })
        }

        if (!record.strike) {
          return interaction.followUp({
            content: `Case ${record.id} is not a strike.`,
            flags: MessageFlags.Ephemeral
          })
        }

        if (!record.strike.isActive) {
          return interaction.followUp({
            content: 'Strike already removed.',
            flags: MessageFlags.Ephemeral
          })
        }

        if (record.memberId === interaction.member.id) {
          return interaction.followUp({
            content: 'You can\'t remove your own strike.',
            flags: MessageFlags.Ephemeral
          })
        }

        await prisma.strike.update({
          where: { id: caseNumber },
          data: {
            isActive: false
          }
        })

        const strikesRemaining = await prisma.case.count({
          where: {
            memberId: record.memberId,
            strike: { isActive: true }
          }
        })

        await interaction.followUp({
          content: `${record.member} lost a strike. They have ${strikesRemaining} strikes remaining.`,
          flags: MessageFlags.Ephemeral
        })

        const incident = await prisma.case.create({
          data: {
            action: 'Strike removed',
            member: record.member,
            memberId: record.memberId,
            moderator: interaction.member.user.username,
            moderatorId: interaction.member.id,
            reason
          }
        })

        const member = await interaction.guild.members.fetch(incident.memberId)
        const moderationLogChannel = interaction.guild.channels.cache.get(process.env.MODERATION_LOG_CHANNEL)
        const moderationLogEmbed = new EmbedBuilder()
          .setAuthor({ name: '↩️ Strike removed' })
          .setDescription(`**Member:** ${incident.member}\n**Member ID:** ${incident.memberId}\n**Reason:** ${incident.reason}`)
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
          .setTitle('One of your strikes was removed')
          .setDescription(`${strikesRemaining === 0 ? 'No strikes remaining. ' : `${strikesRemaining} strikes remaining`}\n\n**Reason:** ${reason}`)
          .setTimestamp()

        try {
          await member.send({ embeds: [notification] })
        } catch (error) {
          log.error('undo-strike-notification-failed', error.stack)
          await interaction.followUp({
            content: ':warning: The user wasn\'t notified because they\'re not accepting direct messages.',
            flags: MessageFlags.Ephemeral
          })
        }
        break
      }

      case 'ban': {
        const id = interaction.options.getString('user')
        const reason = interaction.options.getString('reason')

        if (id === client.user.id) {
          return interaction.followUp({
            content: 'Nice try, human.',
            flags: MessageFlags.Ephemeral
          })
        }

        if (id === interaction.member.id) {
          return interaction.followUp({
            content: 'You can\'t revoke your own ban.',
            flags: MessageFlags.Ephemeral
          })
        }

        try {
          const ban = await interaction.guild.bans.fetch(id)

          await interaction.guild.members.unban(id)
          await interaction.followUp({
            content: `${ban.user.tag} is no longer banned. Please remember to notify them.`,
            flags: MessageFlags.Ephemeral
          })

          const incident = await prisma.case.create({
            data: {
              action: 'Ban revoked',
              member: ban.user.tag,
              memberId: ban.user.id,
              moderator: interaction.member.user.username,
              moderatorId: interaction.member.id,
              reason
            }
          })

          const moderationLogChannel = interaction.guild.channels.cache.get(process.env.MODERATION_LOG_CHANNEL)
          const moderationLogEmbed = new EmbedBuilder()
            .setAuthor({ name: '↩️ Ban revoked' })
            .setDescription(`**Member:** ${incident.member}\n**Member ID:** ${incident.memberId}\n**Reason:** ${incident.reason}`)
            .setFooter({ text: `Case ${incident.id} • ${incident.moderator}` })
            .setThumbnail(ban.user.displayAvatarURL())
            .setTimestamp()

          const moderationLogEntry = await moderationLogChannel.send({ embeds: [moderationLogEmbed] })

          await prisma.case.update({
            where: { id: incident.id },
            data: { reference: moderationLogEntry.url }
          })

        } catch {
          try {
            const member = await interaction.guild.members.fetch(id)
            return interaction.followUp({
              content: `${member.user.username} is not banned.`,
              flags: MessageFlags.Ephemeral
            })
          } catch {
            return interaction.followUp({
              content: `${id} is not a valid user ID.`,
              flags: MessageFlags.Ephemeral
            })
          }
        }
        break
      }
    }
  }
}
