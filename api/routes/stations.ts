import { Router, type Request, type Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import db from '../db.js'

const router = Router()

router.get('/', (_req: Request, res: Response): void => {
  try {
    const stations = db.prepare('SELECT * FROM stations ORDER BY id').all()
    res.json({ success: true, data: stations })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.post('/', (req: Request, res: Response): void => {
  try {
    const { name, type, status } = req.body
    if (!name || !type) {
      res.status(400).json({ success: false, error: 'name and type are required' })
      return
    }
    const id = uuidv4()
    db.prepare(
      'INSERT INTO stations (id, name, type, status) VALUES (?, ?, ?, ?)',
    ).run(id, name, type, status || 'available')
    const station = db.prepare('SELECT * FROM stations WHERE id = ?').get(id)
    res.status(201).json({ success: true, data: station })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.put('/:id', (req: Request, res: Response): void => {
  try {
    const { id } = req.params
    const existing = db.prepare('SELECT * FROM stations WHERE id = ?').get(id)
    if (!existing) {
      res.status(404).json({ success: false, error: 'Station not found' })
      return
    }
    const { name, type, status } = req.body
    db.prepare(
      'UPDATE stations SET name = COALESCE(?, name), type = COALESCE(?, type), status = COALESCE(?, status) WHERE id = ?',
    ).run(name ?? null, type ?? null, status ?? null, id)
    const updated = db.prepare('SELECT * FROM stations WHERE id = ?').get(id)
    res.json({ success: true, data: updated })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.delete('/:id', (req: Request, res: Response): void => {
  try {
    const { id } = req.params
    const result = db.prepare('DELETE FROM stations WHERE id = ?').run(id)
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: 'Station not found' })
      return
    }
    res.json({ success: true, message: 'Station deleted' })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.get('/:id/schedule', (req: Request, res: Response): void => {
  try {
    const { id } = req.params
    const date = req.query.date as string
    if (!date) {
      res.status(400).json({ success: false, error: 'date query parameter is required' })
      return
    }
    const appointments = db
      .prepare(
        `SELECT a.*, sp.name as package_name, sp.duration, sp.price
         FROM appointments a
         JOIN service_packages sp ON a.package_id = sp.id
         WHERE a.station_id = ? AND a.date = ? AND a.status NOT IN ('cancelled')
         ORDER BY a.start_time`,
      )
      .all(id, date)
    res.json({ success: true, data: appointments })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

export default router
