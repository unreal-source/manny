import { EmbedBuilder, MessageFlags, PermissionFlagsBits, time } from 'discord.js'
import { log } from 'evlog'
import { prisma } from '../../utilities/prisma-client.js'
import { sortByKey } from '../../utilities/array-util.js'

export default {
  interaction: 'slash',
  name: 'history',
  description: 'View a user\'s moderation history',
  permissions: PermissionFlagsBits.BanMembers,
  options: [
    {
      type: 'user',
      name: 'user',
      description: 'The user who\'s history you want to see',
      required: true
    }
  ],
  async execute (interaction) {
    const member = interaction.options.getMember('user')

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    if (!member) {
      return interaction.reply({
        content: 'That user is not in the server. If they still appear as an option, try refreshing your client.',
        flags: MessageFlags.Ephemeral
      })
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral })

    const records = await prisma.case.findMany({
      where: { memberId: member.id },
      include: { strike: true }
    })

    if (records.length !== 0) {
      const timeouts = records.filter(record => record.action === 'Timed out')
      const strikes = records.filter(record => record.action === 'Strike added')
      const activeStrikes = strikes.filter(record => record.strike?.isActive)
      const kicks = records.filter(record => record.action === 'Kicked')
      const bans = records.filter(record => record.action === 'Banned')

      const timeoutsSummary = timeouts.length !== 1 ? `${timeouts.length} timeouts` : '1 timeout'
      const kicksSummary = kicks.length !== 1 ? `${kicks.length} kicks` : '1 kick'
      const strikesSummary = strikes.length !== 1 ? `${strikes.length} strikes (${activeStrikes.length} active)` : `1 strike (${activeStrikes.length} active)`
      const bansSummary = bans.length !== 1 ? `${bans.length} bans` : '1 ban'

      const sortedRecords = sortByKey(records, 'createdAt')
      const history = sortedRecords.map((record, index) => {
        return `[${record.id}](${record.reference}) • ${record.action} by ${record.moderator} ${time(record.createdAt, 'R')}\nReason: ${record.reason}`
      }).join('\n\n')

      const historyEmbed = new EmbedBuilder()
        .setTitle(member.user.username)
        .setDescription(`${timeoutsSummary} • ${strikesSummary} • ${kicksSummary} • ${bansSummary}\n—\n${history}`)
        .setThumbnail(member.displayAvatarURL())

      return interaction.followUp({
        embeds: [historyEmbed],
        flags: MessageFlags.Ephemeral
      })
    }

    return interaction.followUp({
      content: `${member.user.username} has no history.`,
      flags: MessageFlags.Ephemeral
    })
  }
}
