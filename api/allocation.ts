import type { Database as DatabaseType } from './db.js'

export interface AllocationResult {
  stationId: string | null
  score: number
  reason: string
  alternatives: { stationId: string; score: number; reason: string }[]
}

interface ExistingAppointment {
  start_time: string
  end_time: string
}

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function hasOverlap(
  existingList: ExistingAppointment[],
  newStart: number,
  newEnd: number,
): boolean {
  for (const appt of existingList) {
    const es = timeToMinutes(appt.start_time)
    const ee = timeToMinutes(appt.end_time)
    if (newStart < ee && newEnd > es) return true
  }
  return false
}

export function findBestStation(
  db: DatabaseType,
  date: string,
  startTime: string,
  duration: number,
  stationType?: string,
): AllocationResult {
  const newStart = timeToMinutes(startTime)
  const newEnd = newStart + duration

  let stations: { id: string; name: string; type: string }[]
  if (stationType) {
    stations = db
      .prepare(
        "SELECT id, name, type FROM stations WHERE status = 'available' AND type IN (?, 'full')",
      )
      .all(stationType) as { id: string; name: string; type: string }[]
  } else {
    stations = db
      .prepare("SELECT id, name, type FROM stations WHERE status = 'available'")
      .all() as { id: string; name: string; type: string }[]
  }

  if (stations.length === 0) {
    return {
      stationId: null,
      score: 0,
      reason: '没有可用工位',
      alternatives: [],
    }
  }

  const scored: { stationId: string; score: number; reason: string }[] = []

  for (const station of stations) {
    const existing = db
      .prepare(
        `SELECT start_time, end_time FROM appointments
         WHERE station_id = ? AND date = ? AND status NOT IN ('cancelled')
         ORDER BY start_time`,
      )
      .all(station.id, date) as unknown as ExistingAppointment[]

    if (hasOverlap(existing, newStart, newEnd)) {
      scored.push({
        stationId: station.id,
        score: -1,
        reason: `${station.name} 时间段有冲突`,
      })
      continue
    }

    let gapBefore = newStart
    let gapAfter = 24 * 60 - newEnd

    for (const appt of existing) {
      const es = timeToMinutes(appt.start_time)
      const ee = timeToMinutes(appt.end_time)
      if (ee <= newStart) {
        gapBefore = Math.min(gapBefore, newStart - ee)
      }
      if (es >= newEnd) {
        gapAfter = Math.min(gapAfter, es - newEnd)
      }
    }

    if (existing.length === 0) {
      gapBefore = 0
      gapAfter = 0
    }

    const compactScore = 100 - gapBefore - gapAfter
    scored.push({
      stationId: station.id,
      score: Math.max(0, compactScore),
      reason: `${station.name} 紧凑度 ${compactScore}分 (前间隙${gapBefore}分钟, 后间隙${gapAfter}分钟)`,
    })
  }

  const viable = scored.filter((s) => s.score >= 0).sort((a, b) => b.score - a.score)
  const blocked = scored.filter((s) => s.score < 0)

  if (viable.length === 0) {
    return {
      stationId: null,
      score: 0,
      reason: '所有工位时间段均有冲突',
      alternatives: blocked,
    }
  }

  const best = viable[0]
  return {
    stationId: best.stationId,
    score: best.score,
    reason: best.reason,
    alternatives: [...viable.slice(1), ...blocked],
  }
}
