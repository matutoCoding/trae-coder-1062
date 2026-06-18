import initSqlJs, { type Database as SqlJsDatabase } from 'sql.js'
import path from 'path'
import fs from 'fs'

class PreparedStatement {
  private db: SqlJsDatabase
  private sql: string

  constructor(db: SqlJsDatabase, sql: string) {
    this.db = db
    this.sql = sql
  }

  run(...params: unknown[]): { changes: number; lastInsertRowid: number } {
    this.db.run(this.sql, params as (string | number | null | Uint8Array)[])
    return { changes: this.db.getRowsModified(), lastInsertRowid: 0 }
  }

  get(...params: unknown[]): Record<string, unknown> | undefined {
    const stmt = this.db.prepare(this.sql, params as (string | number | null | Uint8Array)[])
    try {
      if (stmt.step()) {
        return stmt.getAsObject() as Record<string, unknown>
      }
      return undefined
    } finally {
      stmt.free()
    }
  }

  all(...params: unknown[]): Record<string, unknown>[] {
    const stmt = this.db.prepare(this.sql, params as (string | number | null | Uint8Array)[])
    const results: Record<string, unknown>[] = []
    try {
      while (stmt.step()) {
        results.push(stmt.getAsObject() as Record<string, unknown>)
      }
      return results
    } finally {
      stmt.free()
    }
  }
}

class DatabaseWrapper {
  private db!: SqlJsDatabase
  private dbPath: string
  private initialized = false

  constructor(dbPath: string) {
    this.dbPath = dbPath
  }

  async init(): Promise<void> {
    if (this.initialized) return

    const SQL = await initSqlJs()
    const dbDir = path.dirname(this.dbPath)
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true })
    }

    if (fs.existsSync(this.dbPath)) {
      const buffer = fs.readFileSync(this.dbPath)
      this.db = new SQL.Database(buffer)
    } else {
      this.db = new SQL.Database()
    }
    this.initialized = true
  }

  exec(sql: string): void {
    this.db.exec(sql)
    this.save()
  }

  prepare(sql: string): PreparedStatement {
    return new PreparedStatement(this.db, sql)
  }

  save(): void {
    const data = this.db.export()
    const buffer = Buffer.from(data)
    fs.writeFileSync(this.dbPath, buffer)
  }
}

const dbDir = path.resolve(process.cwd(), 'data')
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true })
}
const dbPath = path.join(dbDir, 'petshop.db')
const db = new DatabaseWrapper(dbPath)

await db.init()

db.exec(`
  CREATE TABLE IF NOT EXISTS stations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('bath','grooming','full')),
    status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','occupied','maintenance')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS service_packages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    duration INTEGER NOT NULL,
    price REAL NOT NULL,
    pet_type TEXT NOT NULL CHECK(pet_type IN ('dog','cat','other')),
    station_type TEXT NOT NULL CHECK(station_type IN ('bath','grooming','full')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    pet_name TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    owner_phone TEXT NOT NULL,
    pet_type TEXT NOT NULL CHECK(pet_type IN ('dog','cat','other')),
    package_id TEXT NOT NULL REFERENCES service_packages(id),
    station_id TEXT REFERENCES stations(id),
    date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','checked_in','in_service','completed','cancelled')),
    queue_number INTEGER,
    assigned_window_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS service_windows (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    window_order INTEGER NOT NULL DEFAULT 0
  );
`)

const stationCount = (db.prepare('SELECT COUNT(*) as count FROM stations').get() as { count: number }).count
if (stationCount === 0) {
  const insertStation = db.prepare(
    'INSERT INTO stations (id, name, type, status) VALUES (?, ?, ?, ?)'
  )
  const stations = [
    ['s1', '1号洗浴台', 'bath', 'available'],
    ['s2', '2号洗浴台', 'bath', 'available'],
    ['s3', '1号美容台', 'grooming', 'available'],
    ['s4', '2号美容台', 'grooming', 'available'],
    ['s5', '综合服务台', 'full', 'available'],
  ] as const
  for (const row of stations) insertStation.run(...row)
}

const packageCount = (db.prepare('SELECT COUNT(*) as count FROM service_packages').get() as { count: number }).count
if (packageCount === 0) {
  const insertPackage = db.prepare(
    'INSERT INTO service_packages (id, name, description, duration, price, pet_type, station_type) VALUES (?, ?, ?, ?, ?, ?, ?)'
  )
  const packages = [
    ['p1', '基础洗浴', '包含洗澡、吹干、基础梳理', 60, 128, 'dog', 'bath'],
    ['p2', '精致美容', '包含洗澡、吹干、造型修剪', 90, 258, 'dog', 'grooming'],
    ['p3', '全套护理', '包含洗澡、美容、指甲修剪、耳道清洁', 120, 388, 'dog', 'full'],
    ['p4', '猫咪洗浴', '包含洗澡、吹干、梳理', 45, 108, 'cat', 'bath'],
    ['p5', '猫咪美容', '包含洗澡、吹干、造型修剪', 60, 198, 'cat', 'grooming'],
  ] as const
  for (const row of packages) insertPackage.run(...row)
}

const windowCount = (db.prepare('SELECT COUNT(*) as count FROM service_windows').get() as { count: number }).count
if (windowCount === 0) {
  const insertWindow = db.prepare(
    'INSERT INTO service_windows (id, name, window_order) VALUES (?, ?, ?)'
  )
  const windows = [
    ['w1', '前台A', 1],
    ['w2', '前台B', 2],
    ['w3', '前台C', 3],
  ] as const
  for (const row of windows) insertWindow.run(...row)
}

function getLocalToday(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const today = getLocalToday()
const apptCount = (db.prepare('SELECT COUNT(*) as count FROM appointments').get() as { count: number }).count
if (apptCount === 0) {
  const insertAppt = db.prepare(
    `INSERT INTO appointments (id, pet_name, owner_name, owner_phone, pet_type, package_id, station_id, date, start_time, end_time, status, queue_number, assigned_window_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
  const appointments = [
    [crypto.randomUUID(), '旺财', '张先生', '13800001111', 'dog', 'p1', 's1', today, '09:00', '10:00', 'completed', 1, 'w1'],
    [crypto.randomUUID(), '豆豆', '李女士', '13800002222', 'dog', 'p2', 's3', today, '09:30', '11:00', 'in_service', 2, 'w2'],
    [crypto.randomUUID(), '小白', '王先生', '13800003333', 'cat', 'p4', 's2', today, '10:00', '10:45', 'checked_in', 3, null],
    [crypto.randomUUID(), '大毛', '赵女士', '13800004444', 'dog', 'p3', 's5', today, '10:30', '12:30', 'pending', 4, null],
    [crypto.randomUUID(), '咪咪', '孙先生', '13800005555', 'cat', 'p5', 's4', today, '11:00', '12:00', 'pending', 5, null],
    [crypto.randomUUID(), '球球', '周女士', '13800006666', 'dog', 'p1', 's1', today, '10:30', '11:30', 'pending', 6, null],
  ] as const
  for (const row of appointments) insertAppt.run(...row)
}

db.save()

export default db
export type { DatabaseWrapper as Database }
