import { Router, type Request, type Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import db from '../db.js'

const router = Router()

router.get('/', (_req: Request, res: Response): void => {
  try {
    const packages = db.prepare('SELECT * FROM service_packages ORDER BY id').all()
    res.json({ success: true, data: packages })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.post('/', (req: Request, res: Response): void => {
  try {
    const { name, description, duration, price, pet_type, station_type } = req.body
    if (!name || !duration || !price || !pet_type || !station_type) {
      res.status(400).json({ success: false, error: 'Missing required fields' })
      return
    }
    const id = uuidv4()
    db.prepare(
      'INSERT INTO service_packages (id, name, description, duration, price, pet_type, station_type) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(id, name, description || '', duration, price, pet_type, station_type)
    const pkg = db.prepare('SELECT * FROM service_packages WHERE id = ?').get(id)
    res.status(201).json({ success: true, data: pkg })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.put('/:id', (req: Request, res: Response): void => {
  try {
    const { id } = req.params
    const existing = db.prepare('SELECT * FROM service_packages WHERE id = ?').get(id)
    if (!existing) {
      res.status(404).json({ success: false, error: 'Package not found' })
      return
    }
    const { name, description, duration, price, pet_type, station_type } = req.body
    db.prepare(
      `UPDATE service_packages SET
        name = COALESCE(?, name),
        description = COALESCE(?, description),
        duration = COALESCE(?, duration),
        price = COALESCE(?, price),
        pet_type = COALESCE(?, pet_type),
        station_type = COALESCE(?, station_type)
       WHERE id = ?`,
    ).run(
      name ?? null, description ?? null, duration ?? null,
      price ?? null, pet_type ?? null, station_type ?? null, id,
    )
    const updated = db.prepare('SELECT * FROM service_packages WHERE id = ?').get(id)
    res.json({ success: true, data: updated })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

router.delete('/:id', (req: Request, res: Response): void => {
  try {
    const { id } = req.params
    const count = db
      .prepare('SELECT COUNT(*) as cnt FROM appointments WHERE package_id = ?')
      .get(id) as { cnt: number }
    if (count.cnt > 0) {
      res.status(400).json({
        success: false,
        error: `该套餐已被 ${count.cnt} 个预约使用，无法删除。请先取消或完成相关预约。`,
      })
      return
    }
    const result = db.prepare('DELETE FROM service_packages WHERE id = ?').run(id)
    if (result.changes === 0) {
      res.status(404).json({ success: false, error: 'Package not found' })
      return
    }
    res.json({ success: true, message: 'Package deleted' })
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message })
  }
})

export default router
