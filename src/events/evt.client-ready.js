import { Cron } from 'croner'
import { EmbedBuilder } from 'discord.js'
import { log } from 'evlog'
import { prisma } from '../utilities/prisma-client.js'

export default {
  event: 'clientReady',
  emitter: 'client',
  once: true,
  async execute (client) {
    const guild = await client.guilds.fetch(process.env.GUILD)
    log.info('client', `${client.user.username} [${client.user.id}] connected to ${guild.name} [${guild.id}]`)

    // Remove expired strikes
    new Cron('*/5 * * * *', async () => {
      const now = new Date()
      const activeStrikes = await prisma.case.findMany({
        where: {
          action: 'Strike added',
          strike: {
            isActive: true
          }
        },
        include: { strike: true }
      })

      const expiredStrikes = activeStrikes.filter(record => record.strike.expiration <= now)

      if (expiredStrikes.length > 0) {
        for await (const strike of expiredStrikes) {
          await prisma.strike.update({
            where: { id: strike.id },
            data: {
              isActive: false
            }
          })

          const member = await guild.members.fetch(strike.memberId)

          if (member) {
            const strikesRemaining = await prisma.case.count({
              where: {
                action: 'Strike added',
                memberId: member.id,
                strike: {
                  isActive: true
                }
              }
            })

            const notification = new EmbedBuilder()
              .setAuthor({ name: guild.name, iconURL: guild.iconURL() })
              .setTitle('One of your strikes expired')
              .setDescription(strikesRemaining === 0 ? 'No strikes remaining. ' : `${strikesRemaining} strikes remaining`)
              .setTimestamp()

            try {
              await member.send({ embeds: [notification] })
            } catch (e) {
              console.error(e)
              log.error({ event: 'notification-failed', member: member.user.username }, `Failed to notify ${member.user.username} of an expired strike`)
            }
          }
        }
      }
    })
  }
}
