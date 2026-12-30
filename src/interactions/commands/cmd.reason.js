import { EmbedBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js'
import { log } from 'evlog'
import { prisma } from '../../utilities/prisma-client.js'

export default {
  interaction: 'slash',
  name: 'reason',
  description: 'Update the reason for a moderation case',
  permissions: PermissionFlagsBits.BanMembers,
  options: [
    {
      type: 'integer',
      name: 'case',
      description: 'The case number',
      required: true
    },
    {
      type: 'string',
      name: 'reason',
      description: 'The new reason',
      required: true
    }
  ],
  async execute (interaction) {
    const caseNumber = interaction.options.getInteger('case')
    const newReason = interaction.options.getString('reason')

    await interaction.deferReply({ flags: MessageFlags.Ephemeral })

    const originalCase = await prisma.case.findUnique({
      where: { id: caseNumber }
    })

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    if (!originalCase) {
      return interaction.followUp({
        content: 'Case not found.',
        flags: MessageFlags.Ephemeral
      })
    }

    const updatedCase = await prisma.case.update({
      where: { id: caseNumber },
      data: {
        reason: newReason
      }
    })

    const moderationLog = interaction.guild.channels.cache.get(process.env.MODERATION_LOG_CHANNEL)
    const moderationLogEntry = new EmbedBuilder()
      .setAuthor({ name: '📝 Reason updated' })
      .setDescription(`**Case:** ${updatedCase.id}\n**Old Reason:** ${originalCase.reason}\n**New Reason:** ${updatedCase.reason}`)
      .setFooter({ text: interaction.member.user.username })
      .setTimestamp()

    moderationLog.send({ embeds: [moderationLogEntry] })

    return interaction.followUp({
      content: `Updated reason for case ${caseNumber}`,
      flags: MessageFlags.Ephemeral
    })
  }
}
