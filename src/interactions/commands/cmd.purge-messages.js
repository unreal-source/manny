import { EmbedBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js'
import { log } from 'evlog'

export default {
  interaction: 'slash',
  name: 'purge',
  description: 'Bulk delete messages in the current text channel',
  options: [
    {
      type: 'integer',
      name: 'quantity',
      description: 'The number of messages you want to delete',
      required: true
    },
    {
      type: 'string',
      name: 'reason',
      description: 'The reason for purging these messages',
      required: true
    },
    {
      type: 'user',
      name: 'author',
      description: 'Only delete messages from this user'
    }
  ],
  permissions: PermissionFlagsBits.BanMembers,
  async execute (interaction) {
    const quantity = interaction.options.getInteger('quantity')
    const author = interaction.options.getMember('author')
    const reason = interaction.options.getString('reason')

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    await interaction.deferReply({ flags: MessageFlags.Ephemeral })

    if (author) {
      const messages = await interaction.channel.messages.fetch()
      const messagesByAuthor = await messages.filter(m => m.author.id === author.id).first(quantity)

      await interaction.channel.bulkDelete(messagesByAuthor)
      await interaction.followUp({
        content: `Deleted ${quantity} messages by ${author.user.tag}`,
        flags: MessageFlags.Ephemeral
      })

      const moderationLog = interaction.guild.channels.cache.get(process.env.MODERATION_LOG_CHANNEL)
      const moderationLogEntry = new EmbedBuilder()
        .setAuthor({ name: `🧹 ${quantity} messages deleted` })
        .setDescription(`**Channel:** ${interaction.channel}\n**Author:** ${author.user.tag}\n**Author ID:** ${author.id}\n**Reason:** ${reason}`)
        .setFooter({ text: interaction.user.username })
        .setTimestamp()

      return moderationLog.send({ embeds: [moderationLogEntry] })
    }

    await interaction.channel.bulkDelete(quantity)
    await interaction.followUp({
      content: `Deleted ${quantity} messages`,
      flags: MessageFlags.Ephemeral
    })

    const moderationLog = interaction.guild.channels.cache.get(process.env.MODERATION_LOG_CHANNEL)
    const moderationLogEntry = new EmbedBuilder()
      .setAuthor({ name: `🧹 ${quantity} messages deleted` })
      .setDescription(`**Channel:** ${interaction.channel}\n**Reason:** ${reason}`)
      .setFooter({ text: interaction.user.username })
      .setTimestamp()

    return moderationLog.send({ embeds: [moderationLogEntry] })
  }
}
