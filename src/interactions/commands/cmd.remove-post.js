import { MessageFlags, PermissionFlagsBits } from 'discord.js'
import { isStaff } from '../../utilities/discord-util.js'
import { log } from 'evlog'
import { prisma } from '../../utilities/prisma-client.js'

export default {
  interaction: 'slash',
  name: 'remove',
  description: 'Remove your job or portfolio post from the job board',
  permissions: PermissionFlagsBits.SendMessages,
  options: [
    {
      type: 'subcommand',
      name: 'job',
      description: 'Remove your job post from the job board',
      options: [
        {
          type: 'string',
          name: 'id',
          description: 'Enter the job ID found at the bottom of your post',
          required: true
        }
      ]
    },
    {
      type: 'subcommand',
      name: 'portfolio',
      description: 'Remove your portfolio post from the job board',
      options: [
        {
          type: 'string',
          name: 'id',
          description: 'Enter the portfolio ID found at the bottom of your post',
          required: true
        }
      ]
    }
  ],
  async execute (interaction) {
    const subcommand = interaction.options.getSubcommand()

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    switch (subcommand) {
      case 'job': {
        const id = interaction.options.getString('id')
        const post = await prisma.job.findFirst({
          where: { messageId: id }
        })

        if (!post) {
          return interaction.reply({
            content: 'Job post not found.',
            flags: MessageFlags.Ephemeral })
        }

        const channel = await interaction.guild.channels.fetch(post.channel)
        const message = await channel.messages.fetch(post.messageId)

        if (isStaff(interaction.member) || (message.content.includes(interaction.member.id) && post.authorId === interaction.member.id)) {
          await message.delete()
          await prisma.job.delete({
            where: { messageId: id }
          })

          log.info({ event: 'job-removed', channel: interaction.channel.name })

          return interaction.reply({
            content: 'Job post successfully removed.',
            flags: MessageFlags.Ephemeral
          })
        }

        interaction.reply({
          content: 'You must be the author of a job post to remove it.',
          flags: MessageFlags.Ephemeral
        })

        break
      }

      case 'portfolio': {
        const id = interaction.options.getString('id')
        const post = await prisma.portfolio.findFirst({
          where: { messageId: id }
        })

        if (!post) {
          return interaction.reply({
            content: 'Portfolio not found.',
            flags: MessageFlags.Ephemeral
          })
        }

        const channel = await interaction.guild.channels.fetch(post.channel)
        const message = await channel.messages.fetch(post.messageId)

        if (isStaff(interaction.member) || (message.content.includes(interaction.member.id) && post.authorId === interaction.member.id)) {
          await message.delete()
          await prisma.portfolio.delete({
            where: { messageId: id }
          })

          log.info({ event: 'portfolio-removed', channel: interaction.channel.name })

          return interaction.reply({
            content: 'Portfolio successfully removed.',
            flags: MessageFlags.Ephemeral
          })
        }

        interaction.reply({
          content: 'You must be the author of a portfolio to remove it.',
          flags: MessageFlags.Ephemeral
        })

        break
      }
    }
  }
}
