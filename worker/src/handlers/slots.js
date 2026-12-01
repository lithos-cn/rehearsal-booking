// worker/src/handlers/slots.js
import { json } from '../index.js'

export async function handleGetSlots(request, env) {
  const url  = new URL(request.url)
  const date = url.searchParams.get('date')

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return json({ error: '请提供合法的日期参数 (YYYY-MM-DD)' }, 400)

  const [bookingsRes, locksRes] = await Promise.all([
    env.DB.prepare(
      `SELECT id, openid, nick_name, phone, room_type, date,
              start_time, end_time, start_minutes, end_minutes, message, status
       FROM bookings WHERE date = ? AND status = 'confirmed'
       ORDER BY start_minutes ASC`
    ).bind(date).all(),
    env.DB.prepare(
      `SELECT id, date, start_time, end_time, start_minutes, end_minutes, reason
       FROM locked_slots WHERE date = ? ORDER BY start_minutes ASC`
    ).bind(date).all(),
  ])

  return json({
    bookings:    bookingsRes.results || [],
    lockedSlots: locksRes.results    || [],
  })
}
