import { Router, type Request, type Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import db from '../db.js'
import { findBestStation } from '../allocation.js'

const router = Router()

router.get('/', (req: Request, res: Response): void => {
  try {
    const { status, date } = req.query
    let sql = `
      SELECT a.*, sp.name as package_name, sp.duration, sp.price, sp.station_type, sp.pet_type as package_pet_type,
             s.name as station_name, s.type as station_type_name
      FROM appointments a
      JOIN service_packages sp ON a.package_id = sp.id
      LEFT JOIN stations s ON a.station_id = s.id
      WHERE 1=1
    `
    const params: unknown[] = []

    if (status) {
      sql += ' AND a.status = ?'
      params.push(status)
    }
    if (date) {
      sql += ' AND a.date = ?'
      params.push(date)
    }

    sql += ' ORDER BY a.date, a.start_time'

    const appointments = db.prepare(sql).all(...params)
    res.json({ success: true, data: appointments })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.post('/', (req: Request, res: Response): void => {
  try {
    const { pet_name, owner_name, owner_phone, pet_type, package_id, date, start_time } = req.body

    if (!pet_name || !owner_name || !owner_phone || !pet_type || !package_id || !date || !start_time) {
      res.status(400).json({ success: false, error: 'Missing required fields' })
      return
    }

    const pkg = db.prepare('SELECT * FROM service_packages WHERE id = ?').get(package_id) as
      | { id: string; duration: number; station_type: string }
      | undefined
    if (!pkg) {
      res.status(400).json({ success: false, error: 'Package not found' })
      return
    }

    const [h, m] = start_time.split(':').map(Number)
    const endMinutes = h * 60 + m + pkg.duration
    const endHour = Math.floor(endMinutes / 60)
    const endMin = endMinutes % 60
    const end_time = `${String(endHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')}`

    const allocation = findBestStation(db, date, start_time, pkg.duration, pkg.station_type)
    if (!allocation.stationId) {
      res.status(400).json({
        success: false,
        error: '没有可用工位',
        details: {
          reason: allocation.reason,
          alternatives: allocation.alternatives,
        },
      })
      return
    }

    const id = uuidv4()
    const maxQueue = db.prepare('SELECT MAX(queue_number) as max FROM appointments').get() as { max: number | null }
    const queueNumber = (maxQueue.max || 0) + 1

    db.prepare(
      `INSERT INTO appointments (id, pet_name, owner_name, owner_phone, pet_type, package_id, station_id, date, start_time, end_time, status, queue_number)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    ).run(id, pet_name, owner_name, owner_phone, pet_type, package_id, allocation.stationId, date, start_time, end_time, queueNumber)

    const appointment = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id)
    res.status(201).json({
      success: true,
      data: appointment,
      allocation: {
        stationId: allocation.stationId,
        score: allocation.score,
        reason: allocation.reason,
      },
    })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.put('/:id', (req: Request, res: Response): void => {
  try {
    const { id } = req.params
    const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id)
    if (!existing) {
      res.status(404).json({ success: false, error: 'Appointment not found' })
      return
    }

    const { pet_name, owner_name, owner_phone, pet_type, package_id, station_id, date, start_time, end_time, status, queue_number, assigned_window_id } = req.body
    db.prepare(
      `UPDATE appointments SET
        pet_name = COALESCE(?, pet_name),
        owner_name = COALESCE(?, owner_name),
        owner_phone = COALESCE(?, owner_phone),
        pet_type = COALESCE(?, pet_type),
        package_id = COALESCE(?, package_id),
        station_id = COALESCE(?, station_id),
        date = COALESCE(?, date),
        start_time = COALESCE(?, start_time),
        end_time = COALESCE(?, end_time),
        status = COALESCE(?, status),
        queue_number = COALESCE(?, queue_number),
        assigned_window_id = COALESCE(?, assigned_window_id)
       WHERE id = ?`,
    ).run(
      pet_name ?? null, owner_name ?? null, owner_phone ?? null,
      pet_type ?? null, package_id ?? null, station_id ?? null,
      date ?? null, start_time ?? null, end_time ?? null,
      status ?? null, queue_number ?? null, assigned_window_id ?? null, id,
    )
    const updated = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id)
    res.json({ success: true, data: updated })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.put('/:id/assign', (req: Request, res: Response): void => {
  try {
    const { id } = req.params
    const { station_id } = req.body
    if (!station_id) {
      res.status(400).json({ success: false, error: 'station_id is required' })
      return
    }

    const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id)
    if (!existing) {
      res.status(404).json({ success: false, error: 'Appointment not found' })
      return
    }

    const station = db.prepare('SELECT * FROM stations WHERE id = ?').get(station_id)
    if (!station) {
      res.status(400).json({ success: false, error: 'Station not found' })
      return
    }

    db.prepare('UPDATE appointments SET station_id = ? WHERE id = ?').run(station_id, id)
    const updated = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id)
    res.json({ success: true, data: updated })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.delete('/:id', (req: Request, res: Response): void => {
  try {
    const { id } = req.params
    const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id)
    if (!existing) {
      res.status(404).json({ success: false, error: 'Appointment not found' })
      return
    }
    db.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?").run(id)
    const updated = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id)
    res.json({ success: true, data: updated })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

export default router
