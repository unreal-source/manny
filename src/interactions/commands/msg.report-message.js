import { ActionRowBuilder, EmbedBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits, TextDisplayBuilder, TextInputBuilder, TextInputStyle, channelMention, roleMention, userMention, time } from 'discord.js'
import { createModalCollector } from '../../utilities/discord-util.js'
import { log } from 'evlog'

export default {
  interaction: 'message',
  name: 'Report Message',
  permissions: PermissionFlagsBits.SendMessages,
  async execute (interaction, message) {
    const reportModal = new ModalBuilder()
      .setCustomId('message-report')
      .setTitle('Report Message')

    const reasonInput = new TextInputBuilder()
      .setCustomId('reason')
      .setLabel('Reason for reporting this message')
      .setStyle(TextInputStyle.Paragraph)

    const firstRow = new ActionRowBuilder().addComponents(reasonInput)
    reportModal.addComponents(firstRow)

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    await interaction.showModal(reportModal)

    const collector = createModalCollector(interaction)

    collector.on('collect', async i => {
      if (i.customId === 'message-report') {
        const reason = i.fields.getTextInputValue('reason')
        const reportChannel = interaction.guild.channels.cache.get(process.env.USER_REPORTS_CHANNEL)
        const reportEntry = new EmbedBuilder()
          .setAuthor({ name: '⚠️ Reported Message' })
          .setDescription(`**Author:** ${message.member || message.author}\n**Author ID:** ${message.author.id}\n**Content:** ${message.content}\n**Timestamp:** ${time(message.createdAt)} • ${time(message.createdAt, 'R')}\n[Jump to Message](${message.url})`)

        await reportChannel.send({ content: `${roleMention(process.env.MODERATOR_ROLE)} → **${userMention(i.member.id)} reported a message in ${channelMention(message.channel.id)}.**\nReason: ${reason}\n`, embeds: [reportEntry] })

        log.info({ event: 'message-reported', channel: interaction.channel.name })

        return i.reply({
          components: [
            new TextDisplayBuilder().setContent('Thank you for submitting your report. A moderator will review it as soon as possible. ')
          ],
          flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        })
      }
    })
  }
}
