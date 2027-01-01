import { ActionRowBuilder, EmbedBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits, TextDisplayBuilder, TextInputBuilder, TextInputStyle, channelMention, roleMention, userMention } from 'discord.js'
import { createModalCollector } from '../../utilities/discord-util.js'
import { log } from 'evlog'

export default {
  interaction: 'user',
  name: 'Report User',
  permissions: PermissionFlagsBits.SendMessages,
  async execute (interaction, user) {
    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    const reportModal = new ModalBuilder()
      .setCustomId('user-report')
      .setTitle('Report User')

    const reasonInput = new TextInputBuilder()
      .setCustomId('reason')
      .setLabel(`Reason for reporting ${user.displayName}`)
      .setStyle(TextInputStyle.Paragraph)

    const firstRow = new ActionRowBuilder().addComponents(reasonInput)
    reportModal.addComponents(firstRow)


    await interaction.showModal(reportModal)

    const collector = createModalCollector(interaction)

    collector.on('collect', async i => {
      if (i.customId === 'user-report') {
        const member = interaction.options.getMember('user')
        const reason = i.fields.getTextInputValue('reason')
        const reportChannel = interaction.guild.channels.cache.get(process.env.USER_REPORTS_CHANNEL)
        const reportEntry = new EmbedBuilder()
          .setAuthor({ name: '⚠️ Reported User' })
          .setDescription(`**Username:** ${member}\n**Display Name:** ${member.displayName}\n**User ID:** ${member.id}`)

        await reportChannel.send({ content: `${roleMention(process.env.MODERATOR_ROLE)} → **${userMention(i.member.id)} reported a user in ${channelMention(interaction.channel.id)}.**\nReason: ${reason}\n`, embeds: [reportEntry] })

        log.info({ event: 'user-reported', channel: interaction.channel.name })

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
