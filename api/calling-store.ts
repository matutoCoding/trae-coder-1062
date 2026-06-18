import db from './db.js'

export interface QueueEntry {
  id: string
  appointmentId: string
  petName: string
  ownerName: string
  packageName: string
  stationType: string
  queueNumber: number
  checkedInAt: string
  windowId?: string
  calledAt?: string
  status: 'waiting' | 'serving' | 'transferred' | 'completed'
}

interface WindowState {
  queue: QueueEntry[]
  current: QueueEntry | null
}

const windows = new Map<string, WindowState>()
let initialized = false

function getWindow(windowId: string): WindowState {
  if (!windows.has(windowId)) {
    windows.set(windowId, { queue: [], current: null })
  }
  return windows.get(windowId)!
}

function findEntryByAppointmentId(appointmentId: string): { windowId: string; entry: QueueEntry } | null {
  for (const [wid, ws] of windows) {
    if (ws.current && ws.current.appointmentId === appointmentId) {
      return { windowId: wid, entry: ws.current }
    }
    const inQueue = ws.queue.find((e) => e.appointmentId === appointmentId && e.status === 'waiting')
    if (inQueue) return { windowId: wid, entry: inQueue }
  }
  return null
}

export function initFromDatabase(): void {
  if (initialized) return
  initialized = true
  try {
    const rows = db
      .prepare(
        `SELECT a.*, sp.name as package_name, sp.station_type
         FROM appointments a
         JOIN service_packages sp ON a.package_id = sp.id
         WHERE a.status IN ('checked_in', 'in_service')
         ORDER BY a.queue_number`,
      )
      .all() as Array<{
      id: string
      pet_name: string
      owner_name: string
      package_name: string
      station_type: string
      queue_number: number | null
      assigned_window_id: string | null
      status: string
      created_at: string
    }>

    const allWindows = ['w1', 'w2', 'w3']
    const pickWindow = (): string => {
      let best = allWindows[0]
      let bestScore = Infinity
      for (const wid of allWindows) {
        const ws = getWindow(wid)
        const queueLength = ws.queue.filter((e) => e.status === 'waiting').length
        const servingCount = ws.current ? 1 : 0
        const loadScore = queueLength * 3 + servingCount
        if (loadScore < bestScore) {
          bestScore = loadScore
          best = wid
        }
      }
      return best
    }

    for (const r of rows) {
      const entry: QueueEntry = {
        id: `restored-${r.id}`,
        appointmentId: r.id,
        petName: r.pet_name,
        ownerName: r.owner_name,
        packageName: r.package_name,
        stationType: r.station_type,
        queueNumber: r.queue_number || 0,
        checkedInAt: r.created_at,
        status: r.status === 'in_service' ? 'serving' : 'waiting',
        windowId: r.assigned_window_id || undefined,
      }
      const winId = r.assigned_window_id || pickWindow()
      const ws = getWindow(winId)
      entry.windowId = winId
      if (entry.status === 'serving') {
        ws.current = entry
      } else {
        ws.queue.push(entry)
      }
    }
  } catch (_e) {
    // ignore
  }
}

export function checkIn(
  appointmentId: string,
  petName: string,
  ownerName: string,
  packageName: string,
  stationType: string,
): QueueEntry {
  initFromDatabase()
  const existing = findEntryByAppointmentId(appointmentId)
  if (existing) {
    return existing.entry
  }

  const apptRow = db
    .prepare('SELECT queue_number FROM appointments WHERE id = ?')
    .get(appointmentId) as { queue_number: number | null } | undefined
  let qn = apptRow?.queue_number
  if (!qn) {
    const maxQ = db.prepare('SELECT MAX(queue_number) as max_q FROM appointments').get() as {
      max_q: number | null
    }
    qn = (maxQ.max_q || 0) + 1
    db.prepare('UPDATE appointments SET queue_number = ? WHERE id = ?').run(qn, appointmentId)
  }

  const entry: QueueEntry = {
    id: crypto.randomUUID(),
    appointmentId,
    petName,
    ownerName,
    packageName,
    stationType,
    queueNumber: qn,
    checkedInAt: new Date().toISOString(),
    status: 'waiting',
  }

  const rec = recommendWindow()
  const ws = getWindow(rec.windowId)
  entry.windowId = rec.windowId
  ws.queue.push(entry)

  return entry
}

export function callNext(windowId: string): QueueEntry | null {
  const ws = getWindow(windowId)
  if (ws.current && ws.current.status === 'serving') {
    ws.current.status = 'completed'
  }

  const idx = ws.queue.findIndex((e) => e.status === 'waiting')
  if (idx === -1) return null

  const next = ws.queue[idx]
  next.status = 'serving'
  next.calledAt = new Date().toISOString()
  ws.current = next
  ws.queue.splice(idx, 1)

  return next
}

export function transfer(
  entryId: string,
  fromWindowId: string,
  toWindowId: string,
): QueueEntry | null {
  const fromWs = getWindow(fromWindowId)
  const toWs = getWindow(toWindowId)

  if (fromWs.current && fromWs.current.id === entryId) {
    const old = fromWs.current
    old.status = 'transferred'
    fromWs.current = null
    const newEntry: QueueEntry = {
      ...old,
      id: crypto.randomUUID(),
      status: 'waiting',
      windowId: toWindowId,
      calledAt: undefined,
    }
    toWs.queue.push(newEntry)
    return newEntry
  }

  const idx = fromWs.queue.findIndex((e) => e.id === entryId)
  if (idx === -1) return null

  const entry = fromWs.queue[idx]
  entry.status = 'transferred'
  fromWs.queue.splice(idx, 1)

  const newEntry: QueueEntry = {
    ...entry,
    id: crypto.randomUUID(),
    status: 'waiting',
    windowId: toWindowId,
    calledAt: undefined,
  }
  toWs.queue.push(newEntry)
  return newEntry
}

export function getWindowsStatus(): Record<
  string,
  { queue: QueueEntry[]; current: QueueEntry | null }
> {
  initFromDatabase()
  const result: Record<
    string,
    { queue: QueueEntry[]; current: QueueEntry | null }
  > = {}
  for (const [wid, ws] of windows) {
    result[wid] = {
      queue: ws.queue.filter((e) => e.status === 'waiting'),
      current: ws.current,
    }
  }
  return result
}

export interface LoadBalanceInfo {
  windowId: string
  queueLength: number
  servingCount: number
  loadScore: number
}

function recommendWindow(): { windowId: string; score: number } {
  initFromDatabase()
  const allWindows = ['w1', 'w2', 'w3']
  let best = allWindows[0]
  let bestScore = Infinity

  for (const wid of allWindows) {
    const ws = getWindow(wid)
    const queueLength = ws.queue.filter((e) => e.status === 'waiting').length
    const servingCount = ws.current ? 1 : 0
    const loadScore = queueLength * 3 + servingCount
    if (loadScore < bestScore) {
      bestScore = loadScore
      best = wid
    }
  }

  return { windowId: best, score: bestScore }
}

export function getLoadBalanceInfo(): LoadBalanceInfo[] {
  initFromDatabase()
  const allWindows = ['w1', 'w2', 'w3']
  return allWindows.map((wid) => {
    const ws = getWindow(wid)
    const queueLength = ws.queue.filter((e) => e.status === 'waiting').length
    const servingCount = ws.current ? 1 : 0
    return {
      windowId: wid,
      queueLength,
      servingCount,
      loadScore: queueLength * 3 + servingCount,
    }
  })
}

export { recommendWindow }
