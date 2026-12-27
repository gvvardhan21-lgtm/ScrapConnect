import cors from 'cors'
import express from 'express'
import { env } from './config/env.js'
import errorHandler from './middleware/errorHandler.js'
import notFound from './middleware/notFound.js'
import healthRoutes from './routes/healthRoutes.js'
import authRoutes from './routes/authRoutes.js'
import scrapRoutes from './routes/scrapRoutes.js'
import quotationRoutes from './routes/quotationRoutes.js'
import pickupRoutes from './routes/pickupRoutes.js'
import smartRecyclingRoutes from './routes/smartRecyclingRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import complaintRoutes from './routes/complaintRoutes.js'

const app = express()

app.disable('x-powered-by')
app.use(cors({ origin: env.clientOrigin, credentials: true }))
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: false, limit: '1mb' }))

app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/scraps', scrapRoutes)
app.use('/api/quotations', quotationRoutes)
app.use('/api/pickups', pickupRoutes)
app.use('/api/smart', smartRecyclingRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/complaints', complaintRoutes)

app.use(notFound)
app.use(errorHandler)

export default app
