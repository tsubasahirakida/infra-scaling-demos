import { serve } from '@hono/node-server'
import { createApp } from './app.js'

const app = createApp({ privateHeaders: process.env.PRIVATE_HEADERS === 'on' })

serve({ fetch: app.fetch, port: 8080 }, ({ port }) => {
  console.log(`listening on ${port}`)
})

process.on('SIGTERM', () => process.exit(0))
