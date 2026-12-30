import { ActionRowBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits, TextInputBuilder, TextInputStyle } from 'discord.js'
import { channelMention } from '@discordjs/builders'
import { log } from 'evlog'
import { prisma } from '../../utilities/prisma-client.js'

export default {
  interaction: 'slash',
  name: 'portfolio',
  description: 'Post your portfolio on the job board',
  permissions: PermissionFlagsBits.SendMessages,
  options: [
    {
      type: 'subcommand',
      name: 'freelancer',
      description: 'Post your freelancer portfolio on the job board'
    },
    {
      type: 'subcommand',
      name: 'studio',
      description: 'Post your studio portfolio on the job board'
    }
  ],
  async execute (interaction) {
    const subcommand = interaction.options.getSubcommand()

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    switch (subcommand) {
      case 'freelancer': {
        const check = await prisma.portfolio.findFirst({
          where: { authorId: interaction.member.id }
        })

        if (check) {
          return interaction.reply({
            content: `You already posted your portfolio in ${channelMention(check.channel)}. Please remove it before posting a new one.`,
            flags: MessageFlags.Ephemeral
          })
        }

        const questions = new ModalBuilder()
          .setCustomId('freelance-portfolio-submission')
          .setTitle('Post a Freelancer Portfolio')

        const nameInput = new TextInputBuilder()
          .setCustomId('name')
          .setLabel('Your name or company name')
          .setPlaceholder('Joe McUnreal')
          .setStyle(TextInputStyle.Short)
          .setMaxLength(256)

        const servicesInput = new TextInputBuilder()
          .setCustomId('services')
          .setLabel('Your Services')
          .setStyle(TextInputStyle.Paragraph)
          .setMaxLength(1024)

        const websiteInput = new TextInputBuilder()
          .setCustomId('website')
          .setLabel('Website URL')
          .setStyle(TextInputStyle.Short)
          .setMaxLength(1024)

        const contactInput = new TextInputBuilder()
          .setCustomId('contact')
          .setLabel('Contact Info')
          .setStyle(TextInputStyle.Short)
          .setMaxLength(1024)

        const firstRow = new ActionRowBuilder().addComponents([nameInput])
        const secondRow = new ActionRowBuilder().addComponents([servicesInput])
        const thirdRow = new ActionRowBuilder().addComponents([websiteInput])
        const fourthRow = new ActionRowBuilder().addComponents([contactInput])

        questions.addComponents([firstRow, secondRow, thirdRow, fourthRow])

        await interaction.showModal(questions)

        break
      }

      case 'studio': {
        const check = await prisma.portfolio.findFirst({
          where: { authorId: interaction.member.id }
        })

        if (check) {
          return interaction.reply({
            content: `You already posted your portfolio in ${channelMention(check.channel)}. Please remove it before posting a new one.`,
            flags: MessageFlags.Ephemeral
          })
        }

        const questions = new ModalBuilder()
          .setCustomId('studio-portfolio-submission')
          .setTitle('Post a Studio Portfolio')

        const nameInput = new TextInputBuilder()
          .setCustomId('name')
          .setLabel('Your company name')
          .setPlaceholder('Lumen Lover Studios')
          .setStyle(TextInputStyle.Short)
          .setMaxLength(256)

        const servicesInput = new TextInputBuilder()
          .setCustomId('services')
          .setLabel('Your Services')
          .setStyle(TextInputStyle.Paragraph)
          .setMaxLength(1024)

        const websiteInput = new TextInputBuilder()
          .setCustomId('website')
          .setLabel('Website URL')
          .setStyle(TextInputStyle.Short)
          .setMaxLength(1024)

        const contactInput = new TextInputBuilder()
          .setCustomId('contact')
          .setLabel('Contact Info')
          .setStyle(TextInputStyle.Short)
          .setMaxLength(1024)

        const firstRow = new ActionRowBuilder().addComponents([nameInput])
        const secondRow = new ActionRowBuilder().addComponents([servicesInput])
        const thirdRow = new ActionRowBuilder().addComponents([websiteInput])
        const fourthRow = new ActionRowBuilder().addComponents([contactInput])

        questions.addComponents([firstRow, secondRow, thirdRow, fourthRow])

        await interaction.showModal(questions)

        break
      }
    }
  }
}
