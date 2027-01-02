import { EmbedBuilder, MessageFlags, PermissionFlagsBits, time } from 'discord.js'
import { log } from 'evlog'
import ms from 'ms'
import { prisma } from '../../utilities/prisma-client.js'

export default {
  interaction: 'slash',
  name: 'timeout',
  description: 'Timeout a user',
  options: [
    {
      type: 'user',
      name: 'user',
      description: 'The user you want to time out',
      required: true
    },
    {
      type: 'string',
      name: 'duration',
      description: 'How long they should be timed out for',
      required: true,
      choices: [
        { name: '60 secs', value: '60 secs' },
        { name: '5 mins', value: '5 mins' },
        { name: '10 mins', value: '10 mins' },
        { name: '1 hour', value: '1 hour' },
        { name: '1 day', value: '1 day' },
        { name: '1 week', value: '1 week' }
      ]
    },
    {
      type: 'string',
      name: 'reason',
      description: 'The reason for timing out this user',
      required: true
    }
  ],
  permissions: PermissionFlagsBits.BanMembers,
  async execute (interaction, client) {
    const member = interaction.options.getMember('user')
    const duration = interaction.options.getString('duration')
    const reason = interaction.options.getString('reason')

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    await interaction.deferReply({
      flags: MessageFlags.Ephemeral
    })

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
        content: 'You can\'t time yourself out.',
        flags: MessageFlags.Ephemeral
      })
    }

    if (member.isCommunicationDisabled()) {
      return interaction.reply({
        content: `${member.user.username} is already timed out until ${time(member.communicationDisabledUntil)}.`,
        flags: MessageFlags.Ephemeral
      })
    }

    await member.timeout(ms(duration), reason)
    await interaction.followUp({
      content: `${member.user.username} was timed out for ${duration}.`,
      flags: MessageFlags.Ephemeral
    })

    const incident = await prisma.case.create({
      data: {
        action: 'Timed out',
        member: member.user.username,
        memberId: member.id,
        moderator: interaction.member.user.username,
        moderatorId: interaction.member.id,
        reason,
        timeout: {
          create: { duration }
        }
      }
    })

    const moderationLogChannel = interaction.guild.channels.cache.get(process.env.MODERATION_LOG_CHANNEL)
    const moderationLogEmbed = new EmbedBuilder()
      .setAuthor({ name: `⏳ Timed out for ${duration}` })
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
      .setTitle(`Timed out for ${duration}`)
      .setDescription(`**Reason:** ${reason}`)
      .setTimestamp()

    try {
      await member.send({ embeds: [notification] })
    } catch (error) {
      log.error('timeout-notification-failed', error.stack)
      await interaction.followUp({
        content: ':warning: The user wasn\'t notified because they\'re not accepting direct messages.',
        flags: MessageFlags.Ephemeral
      })
    }
  }
}
