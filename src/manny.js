import * as Sentry from '@sentry/node'
import { Client, GatewayIntentBits } from 'discord.js'
import { createInteractionHandler, createEventHandler } from 'hiei.js'
// import api from './api/server.js'
import { initLogger } from 'evlog'
import { createSentryDrain } from 'evlog/sentry'

initLogger({
  env: { service: 'manny' },
  drain: createSentryDrain()
})

Sentry.init({
  environment: process.env.SENTRY_ENVIRONMENT,
  dsn: process.env.SENTRY_DSN
})

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.MessageContent
  ]
})

client.suspects = new Map()

createInteractionHandler(client, {
  commandsDirectory: 'src/interactions/commands',
  modalsDirectory: 'src/interactions/modals'
})

createEventHandler(client, {
  eventsDirectory: 'src/events'
})

await client.login(process.env.TOKEN)

// api.configure(client)
// api.start()
