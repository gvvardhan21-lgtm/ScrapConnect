import { getHealth } from '../services/healthService.js'

export function healthCheck(req, res) {
  const health = getHealth()
  res.status(health.database === 'connected' ? 200 : 503).json({ success: health.database === 'connected', data: health })
}
