// worker/src/handlers/booking.js
import { json, isStaff } from '../index.js'
import { getAccessToken, sendSubscribeMsg } from '../utils/wx.js'

export async function handleCreateBooking(request, env, user) {
  const body = await request.json().catch(() => ({}))
  const { date, roomType, startMinutes, endMinutes, startTime, endTime, phone, message } = body

  // ─── 参数校验 ──────────────────────────────────────────────────────────
  if (!date || !roomType || startMinutes == null || endMinutes == null || !phone)
    return json({ success: false, message: '参数不完整' }, 400)

  if (endMinutes <= startMinutes)
    return json({ success: false, message: '结束时间必须晚于开始时间' }, 400)

  if (!['band', 'drum'].includes(roomType))
    return json({ success: false, message: '房间类型不合法' }, 400)

  // ─── 冲突检测（原子 SQL） ──────────────────────────────────────────────
  const bookingConflict = await env.DB.prepare(
    `SELECT COUNT(*) as cnt FROM bookings
     WHERE date = ? AND status = 'confirmed'
       AND start_minutes < ? AND end_minutes > ?`
  ).bind(date, endMinutes, startMinutes).first()

  if (bookingConflict.cnt > 0)
    return json({ success: false, message: '该时间段已被预约，请选择其他时间' })

  const lockConflict = await env.DB.prepare(
    `SELECT COUNT(*) as cnt FROM locked_slots
     WHERE date = ? AND start_minutes < ? AND end_minutes > ?`
  ).bind(date, endMinutes, startMinutes).first()

  if (lockConflict.cnt > 0)
    return json({ success: false, message: '该时段已锁定，无法预约' })

  // ─── 写入预约 ──────────────────────────────────────────────────────────
  const now = Date.now()
  const { meta } = await env.DB.prepare(
    `INSERT INTO bookings
       (openid, nick_name, phone, room_type, date, start_time, end_time,
        start_minutes, end_minutes, message, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)`
  ).bind(
    user.openid, user.nickName, phone, roomType,
    date, startTime, endTime, startMinutes, endMinutes,
    message || '', now
  ).run()

  // 更新用户手机号
  if (phone) {
    await env.DB.prepare('UPDATE users SET phone = ? WHERE openid = ?')
      .bind(phone, user.openid).run()
  }

  // ─── 发送订阅消息（预约成功） ──────────────────────────────────────────
  try {
    const at = await getAccessToken(env.WX_APPID, env.WX_SECRET)
    await sendSubscribeMsg(at, {
      touser:     user.openid,
      templateId: env.TMPL_SUCCESS,
      page:       'pages/my-bookings/index',
      data: {
        thing1:  { value: roomType === 'band' ? '乐队排练室' : '鼓房' },
        time2:   { value: `${date} ${startTime}–${endTime}` },
        thing3:  { value: (message || '无').slice(0, 20) },
        phrase4: { value: '预约成功' },
      },
    })
  } catch (e) {
    console.warn('发送预约成功通知失败:', e.message)
  }

  return json({ success: true, bookingId: meta.last_row_id })
}

export async function handleCancelBooking(request, env, user) {
  const { bookingId } = await request.json().catch(() => ({}))
  if (!bookingId) return json({ success: false, message: '参数不完整' }, 400)

  const booking = await env.DB.prepare('SELECT * FROM bookings WHERE id = ?')
    .bind(bookingId).first()

  if (!booking)               return json({ success: false, message: '预约不存在' }, 404)
  if (booking.status === 'cancelled') return json({ success: false, message: '该预约已取消' })

  // 权限：本人或员工
  const canCancel = booking.openid === user.openid || isStaff(user)
  if (!canCancel) return json({ success: false, message: '无权限操作' }, 403)

  await env.DB.prepare(
    `UPDATE bookings SET status = 'cancelled', cancelled_at = ?, cancelled_by = ? WHERE id = ?`
  ).bind(Date.now(), isStaff(user) && booking.openid !== user.openid ? 'staff' : 'user', bookingId).run()

  // ─── 员工取消他人预约时，通知预约者 ──────────────────────────────────
  if (isStaff(user) && booking.openid !== user.openid) {
    try {
      const at = await getAccessToken(env.WX_APPID, env.WX_SECRET)
      await sendSubscribeMsg(at, {
        touser:     booking.openid,
        templateId: env.TMPL_CANCEL,
        page:       'pages/my-bookings/index',
        data: {
          time1:   { value: `${booking.date} ${booking.start_time}–${booking.end_time}` },
          thing2:  { value: booking.room_type === 'band' ? '乐队排练室' : '鼓房' },
          phrase3: { value: '已取消' },
          thing4:  { value: '如有疑问请联系树音琴行' },
        },
      })
    } catch (e) {
      console.warn('发送取消通知失败:', e.message)
    }
  }

  return json({ success: true })
}
