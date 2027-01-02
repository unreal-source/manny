import { MessageFlags, PermissionFlagsBits, time } from 'discord.js'
import { log } from 'evlog'
import { prisma } from '../../utilities/prisma-client.js'

export default {
  interaction: 'slash',
  name: 'stream',
  description: 'Request perission to stream in a voice channel',
  permissions: PermissionFlagsBits.SendMessages,
  async execute (interaction) {
    const daysSinceJoin = Math.floor((Date.now() - interaction.member.joinedAt) / (86400 * 1000))
    const eligibleDate = new Date(interaction.member.joinedAt.setDate(interaction.member.joinedAt.getDate() + 7))
    const strikes = await prisma.case.findMany({
      where: {
        action: 'Strike added',
        memberId: interaction.member.id,
        strike: {
          isActive: true
        }
      },
      include: { strike: true },
      orderBy: {
        strike: { expiration: 'desc' }
      }
    })

    log.info({ event: 'command-used', command: this.name, channel: interaction.channel.name })

    if (daysSinceJoin < 7) {
      return interaction.reply({
        content: `You are not eligible for streaming yet. Please try again ${time(eligibleDate, 'R')}.`,
        flags: MessageFlags.Ephemeral
      })
    }

    if (strikes.length === 0) {
      if (interaction.member.roles.cache.some(role => role.id === process.env.STREAMING_ROLE)) {
        return interaction.reply({
          content: `You already have permission to stream in ${interaction.member.voice.channel.name}.`,
          flags: MessageFlags.Ephemeral
        })
      }

      if (interaction.member.voice.channel) {
        await interaction.member.roles.add(process.env.STREAMING_ROLE)
        return interaction.reply({
          content: `You may now stream in ${interaction.member.voice.channel.name}.`,
          flags: MessageFlags.Ephemeral
        })
      }

      return interaction.reply({
        content: 'Please join the voice channel you want to stream in, then try again.',
        flags: MessageFlags.Ephemeral
      })
    }

    return interaction.reply({
      content: `You are not eligible to stream because you have one or more strikes. Please try again ${time(strikes[0].strike.expiration, 'R')}.`,
      flags: MessageFlags.Ephemeral
    })
  }
}
