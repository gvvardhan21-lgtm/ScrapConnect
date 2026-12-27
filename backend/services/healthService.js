import { getDatabaseStatus } from '../config/database.js'

export function getHealth() {
  const database = getDatabaseStatus()
  return {
    status: database === 'connected' ? 'ok' : 'degraded',
    service: 'ScrapConnect API',
    database,
    timestamp: new Date().toISOString(),
  }
}
