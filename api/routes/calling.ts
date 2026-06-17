import { Router, type Request, type Response } from 'express'
import db from '../db.js'
import {
  checkIn,
  callNext,
  transfer,
  getWindowsStatus,
  getLoadBalanceInfo,
} from '../calling-store.js'

const router = Router()

router.get('/windows', (_req: Request, res: Response): void => {
  try {
    const windows = db.prepare('SELECT * FROM service_windows ORDER BY window_order').all()
    const status = getWindowsStatus()
    const result = windows.map((w: { id: string; name: string; window_order: number }) => ({
      ...w,
      queue: status[w.id]?.queue || [],
      current: status[w.id]?.current || null,
    }))
    res.json({ success: true, data: result })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.post('/checkin', (req: Request, res: Response): void => {
  try {
    const { appointmentId } = req.body
    if (!appointmentId) {
      res.status(400).json({ success: false, error: 'appointmentId is required' })
      return
    }

    const appt = db.prepare(
      `SELECT a.*, sp.name as package_name, sp.station_type
       FROM appointments a
       JOIN service_packages sp ON a.package_id = sp.id
       WHERE a.id = ?`,
    ).get(appointmentId) as
      | { id: string; pet_name: string; owner_name: string; package_name: string; station_type: string }
      | undefined

    if (!appt) {
      res.status(404).json({ success: false, error: 'Appointment not found' })
      return
    }

    db.prepare("UPDATE appointments SET status = 'checked_in' WHERE id = ?").run(appointmentId)

    const entry = checkIn(
      appt.id,
      appt.pet_name,
      appt.owner_name,
      appt.package_name,
      appt.station_type,
    )

    db.prepare('UPDATE appointments SET assigned_window_id = ? WHERE id = ?').run(
      entry.windowId || null,
      appointmentId,
    )

    res.status(201).json({ success: true, data: entry })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.post('/call-next', (req: Request, res: Response): void => {
  try {
    const { windowId } = req.body
    if (!windowId) {
      res.status(400).json({ success: false, error: 'windowId is required' })
      return
    }

    const entry = callNext(windowId)
    if (!entry) {
      res.json({ success: true, data: null, message: '该窗口没有等待中的客户' })
      return
    }

    db.prepare("UPDATE appointments SET status = 'in_service' WHERE id = ?").run(
      entry.appointmentId,
    )

    res.json({ success: true, data: entry })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.post('/transfer', (req: Request, res: Response): void => {
  try {
    const { entryId, fromWindowId, toWindowId } = req.body
    if (!entryId || !fromWindowId || !toWindowId) {
      res.status(400).json({ success: false, error: 'entryId, fromWindowId, toWindowId are required' })
      return
    }

    const entry = transfer(entryId, fromWindowId, toWindowId)
    if (!entry) {
      res.status(404).json({ success: false, error: 'Queue entry not found in the specified window' })
      return
    }

    db.prepare('UPDATE appointments SET assigned_window_id = ? WHERE id = ?').run(
      toWindowId,
      entry.appointmentId,
    )

    res.json({ success: true, data: entry })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.get('/load-balance', (_req: Request, res: Response): void => {
  try {
    const info = getLoadBalanceInfo()
    res.json({ success: true, data: info })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

export default router
