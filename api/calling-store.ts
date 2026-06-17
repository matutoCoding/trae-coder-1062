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
let queueCounter = 0

function getWindow(windowId: string): WindowState {
  if (!windows.has(windowId)) {
    windows.set(windowId, { queue: [], current: null })
  }
  return windows.get(windowId)!
}

export function checkIn(
  appointmentId: string,
  petName: string,
  ownerName: string,
  packageName: string,
  stationType: string,
): QueueEntry {
  queueCounter++
  const entry: QueueEntry = {
    id: crypto.randomUUID(),
    appointmentId,
    petName,
    ownerName,
    packageName,
    stationType,
    queueNumber: queueCounter,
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
