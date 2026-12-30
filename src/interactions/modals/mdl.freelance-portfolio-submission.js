import { EmbedBuilder, MessageFlags } from 'discord.js'
import { channelMention } from '@discordjs/builders'
import { log } from 'evlog'
import { prisma } from '../../utilities/prisma-client.js'

export default {
  interaction: 'modal',
  id: 'freelance-portfolio-submission',
  async execute (interaction) {
    const submitter = interaction.user
    const name = interaction.fields.getTextInputValue('name')
    const services = interaction.fields.getTextInputValue('services')
    const website = interaction.fields.getTextInputValue('website')
    const contact = interaction.fields.getTextInputValue('contact')
    const channel = interaction.guild.channels.cache.get(process.env.FREELANCE_PORTFOLIO_CHANNEL)
    const portfolioPost = new EmbedBuilder()
      .setTitle(name)
      .setDescription(website)
      .addFields([
        { name: 'Services', value: services },
        { name: 'Contact', value: contact }
      ])

    const post = await channel.send({
      content: `Posted by <@${submitter.id}>`,
      embeds: [portfolioPost]
    })

    const edited = portfolioPost.setFooter({ text: `Portfolio ID: ${post.id}` })
    await post.edit({ embeds: [edited] })

    if (post) {
      await post.crosspost()
    }

    await prisma.portfolio.create({
      data: {
        channel: process.env.FREELANCE_PORTFOLIO_CHANNEL,
        author: submitter.tag,
        authorId: submitter.id,
        messageId: post.id
      }
    })

    log.info({ event: 'portfolio-posted', channel: interaction.channel.name })

    return interaction.reply({
      content: `Your post was successfully submitted to ${channelMention(process.env.FREELANCE_PORTFOLIO_CHANNEL)}`,
      flags: MessageFlags.Ephemeral
    })
  }
}
