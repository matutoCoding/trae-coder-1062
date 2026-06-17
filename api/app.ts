import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import authRoutes from './routes/auth.js'
import stationRoutes from './routes/stations.js'
import packageRoutes from './routes/packages.js'
import appointmentRoutes from './routes/appointments.js'
import callingRoutes from './routes/calling.js'
import dashboardRoutes from './routes/dashboard.js'
import db from './db.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config()

const app: express.Application = express()

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

app.use((req: Request, res: Response, next: NextFunction) => {
  const originalJson = res.json.bind(res)
  res.json = function (body: unknown) {
    if (req.method !== 'GET') {
      db.save()
    }
    return originalJson(body)
  }
  next()
})

app.use('/api/auth', authRoutes)
app.use('/api/stations', stationRoutes)
app.use('/api/packages', packageRoutes)
app.use('/api/appointments', appointmentRoutes)
app.use('/api/calling', callingRoutes)
app.use('/api/dashboard', dashboardRoutes)

app.use(
  '/api/health',
  (req: Request, res: Response, next: NextFunction): void => {
    res.status(200).json({
      success: true,
      message: 'ok',
    })
  },
)

app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  res.status(500).json({
    success: false,
    error: 'Server internal error',
  })
})

app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'API not found',
  })
})

export default app
