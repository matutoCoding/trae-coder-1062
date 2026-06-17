import { Router, type Request, type Response } from 'express'
import db from '../db.js'
import { getLoadBalanceInfo } from '../calling-store.js'

const router = Router()

router.get('/overview', (_req: Request, res: Response): void => {
  try {
    const today = new Date().toISOString().slice(0, 10)

    const totalResult = db
      .prepare("SELECT COUNT(*) as count FROM appointments WHERE date = ? AND status != 'cancelled'")
      .get(today) as { count: number }

    const inServiceResult = db
      .prepare("SELECT COUNT(*) as count FROM appointments WHERE date = ? AND status = 'in_service'")
      .get(today) as { count: number }

    const waitingResult = db
      .prepare("SELECT COUNT(*) as count FROM appointments WHERE date = ? AND status IN ('pending', 'checked_in')")
      .get(today) as { count: number }

    const availableStationsResult = db
      .prepare("SELECT COUNT(*) as count FROM stations WHERE status = 'available'")
      .get() as { count: number }

    const completedResult = db
      .prepare("SELECT COUNT(*) as count FROM appointments WHERE date = ? AND status = 'completed'")
      .get(today) as { count: number }

    res.json({
      success: true,
      data: {
        totalAppointments: totalResult.count,
        inServiceCount: inServiceResult.count,
        waitingCount: waitingResult.count,
        availableStations: availableStationsResult.count,
        completedCount: completedResult.count,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.get('/station-timeline', (req: Request, res: Response): void => {
  try {
    const date = (req.query.date as string) || new Date().toISOString().slice(0, 10)

    const stations = db.prepare('SELECT * FROM stations ORDER BY id').all()

    const result = stations.map((station: { id: string; name: string; type: string; status: string }) => {
      const appointments = db
        .prepare(
          `SELECT a.*, sp.name as package_name, sp.duration, sp.price
           FROM appointments a
           JOIN service_packages sp ON a.package_id = sp.id
           WHERE a.station_id = ? AND a.date = ? AND a.status NOT IN ('cancelled')
           ORDER BY a.start_time`,
        )
        .all(station.id, date)

      return {
        ...station,
        appointments,
      }
    })

    res.json({ success: true, data: result })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.get('/window-load', (_req: Request, res: Response): void => {
  try {
    const windows = db.prepare('SELECT * FROM service_windows ORDER BY window_order').all()
    const loadInfo = getLoadBalanceInfo()

    const result = windows.map((w: { id: string; name: string; window_order: number }) => {
      const load = loadInfo.find((l) => l.windowId === w.id)
      return {
        ...w,
        queueLength: load?.queueLength || 0,
        servingCount: load?.servingCount || 0,
        loadScore: load?.loadScore || 0,
      }
    })

    res.json({ success: true, data: result })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

export default router
