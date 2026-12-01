// worker/src/handlers/user.js
import { json } from '../index.js'

export async function handleGetMyBookings(request, env, user) {
  const res = await env.DB.prepare(
    `SELECT * FROM bookings WHERE openid = ?
     ORDER BY date DESC, start_minutes DESC LIMIT 60`
  ).bind(user.openid).all()

  const todayStr = new Date().toISOString().slice(0, 10)

  const bookings = (res.results || []).map(b => ({
    ...b,
    // 可取消：已确认 + 日期不早于今天
    canCancel: b.status === 'confirmed' && b.date >= todayStr,
  }))

  return json({ bookings })
}
