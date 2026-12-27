import { env } from '../config/env.js'
import AppError from '../utils/AppError.js'

export async function classifyScrapImage(file) {
  const data = new FormData()
  data.append('file', new Blob([file.buffer], { type: file.mimetype }), file.originalname)
  let response
  try {
    response = await fetch(`${env.aiServiceUrl.replace(/\/$/, '')}/predict`, { method: 'POST', body: data, signal: AbortSignal.timeout(15000) })
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') throw new AppError('AI classification timed out. You can still choose a category manually.', 504)
    throw new AppError('AI classifier is unavailable. You can still choose a category manually.', 503)
  }
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 400 || response.status === 413 || response.status === 415) throw new AppError(body?.detail || 'The image could not be classified.', response.status)
    throw new AppError('AI classification failed. You can still choose a category manually.', 502)
  }
  if (!body || typeof body.category !== 'string' || typeof body.confidence !== 'number' || !body.probabilities) throw new AppError('AI classifier returned an invalid response.', 502)
  return body
}
