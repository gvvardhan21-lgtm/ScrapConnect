function sanitizeMessage(value) {
  return String(value || 'Unknown error').replace(/mongodb(?:\+srv)?:\/\/[^\s/]+/gi, 'mongodb://[redacted]')
}

export default function errorHandler(error, req, res, next) {
  const statusCode = Number.isInteger(error.statusCode)
    ? error.statusCode
    : Number.isInteger(error.status) ? error.status
      : error.code === 11000 ? 409
        : error.name === 'ValidationError' || error.name === 'CastError' ? 400
          : 500
  const isDevelopment = process.env.NODE_ENV === 'development'
  const duplicateMessage = error.code === 11000
    ? (error.keyPattern?.email ? 'An account with this email already exists.' : 'A record with a conflicting unique value already exists.')
    : null
  const isSafe5xx = Boolean(error.isOperational)
  const message = statusCode >= 500 && !isDevelopment && !isSafe5xx
    ? 'An unexpected server error occurred.'
    : error.type === 'entity.parse.failed' ? 'Malformed JSON request body.'
      : duplicateMessage || error.message || 'An unexpected server error occurred.'

  if (statusCode >= 500) {
    console.error(`[${statusCode}] ${error.name || 'Error'}: ${sanitizeMessage(error.message)}`)
    if (isDevelopment && error.stack) console.error(error.stack)
  }

  res.status(statusCode).json({
    success: false,
    error: { message, ...(isDevelopment && { stack: error.stack }) },
  })
}
