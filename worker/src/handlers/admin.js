// worker/src/handlers/admin.js
import { json } from '../index.js'

// ─── 锁定时段 ──────────────────────────────────────────────────────────────

export async function handleLockSlot(request, env, user) {
  const { date, startMinutes, endMinutes, startTime, endTime, reason } =
    await request.json().catch(() => ({}))

  if (!date || startMinutes == null || endMinutes == null)
    return json({ success: false, message: '参数不完整' }, 400)

  if (endMinutes <= startMinutes)
    return json({ success: false, message: '结束时间须晚于开始时间' }, 400)

  // 检查是否有已确认的预约（有则拒绝锁定）
  const bookingConflict = await env.DB.prepare(
    `SELECT COUNT(*) as cnt FROM bookings
     WHERE date = ? AND status = 'confirmed'
       AND start_minutes < ? AND end_minutes > ?`
  ).bind(date, endMinutes, startMinutes).first()

  if (bookingConflict.cnt > 0)
    return json({
      success: false,
      message: `该时段内有 ${bookingConflict.cnt} 条已确认预约，请先撤销后再锁定`,
    })

  // 检查是否已有重叠锁定
  const lockConflict = await env.DB.prepare(
    `SELECT COUNT(*) as cnt FROM locked_slots
     WHERE date = ? AND start_minutes < ? AND end_minutes > ?`
  ).bind(date, endMinutes, startMinutes).first()

  if (lockConflict.cnt > 0)
    return json({ success: false, message: '该时段内已存在锁定，请先解锁' })

  await env.DB.prepare(
    `INSERT INTO locked_slots
       (date, start_time, end_time, start_minutes, end_minutes, reason, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(date, startTime, endTime, startMinutes, endMinutes, reason || '', user.openid, Date.now()).run()

  return json({ success: true })
}

export async function handleUnlockSlot(request, env, user) {
  const { lockId } = await request.json().catch(() => ({}))
  if (!lockId) return json({ success: false, message: '参数不完整' }, 400)

  const existing = await env.DB.prepare('SELECT id FROM locked_slots WHERE id = ?')
    .bind(lockId).first()
  if (!existing) return json({ success: false, message: '锁定记录不存在' }, 404)

  await env.DB.prepare('DELETE FROM locked_slots WHERE id = ?').bind(lockId).run()
  return json({ success: true })
}

// ─── 员工管理（仅管理员可调用 add/remove，员工可调用 list/find） ──────────────

/** 员工列表 */
export async function handleStaffList(request, env, user) {
  const res = await env.DB.prepare(
    `SELECT openid, nick_name, phone, role FROM users
     WHERE role IN ('admin', 'operator') ORDER BY role DESC`
  ).all()
  return json({ staff: res.results || [] })
}

/** 按手机号查找用户（用于添加员工前确认身份） */
export async function handleStaffFind(request, env, user) {
  const url   = new URL(request.url)
  const phone = url.searchParams.get('phone')?.trim()

  if (!phone) return json({ error: '请输入手机号' }, 400)

  const found = await env.DB.prepare(
    `SELECT openid, nick_name, phone, role FROM users WHERE phone = ?`
  ).bind(phone).first()

  if (!found) return json({ found: false, message: '未找到该手机号对应的用户，请确认对方已打开过小程序' })
  return json({ found: true, user: found })
}

/** 添加或更新员工角色 */
export async function handleStaffAdd(request, env, user) {
  const { openid, role } = await request.json().catch(() => ({}))

  if (!openid) return json({ success: false, message: '参数不完整' }, 400)
  if (!['operator', 'admin'].includes(role))
    return json({ success: false, message: 'role 必须为 operator 或 admin' }, 400)

  // 不能修改自己的角色
  if (openid === user.openid)
    return json({ success: false, message: '不能修改自己的角色' })

  const target = await env.DB.prepare('SELECT openid FROM users WHERE openid = ?')
    .bind(openid).first()
  if (!target) return json({ success: false, message: '目标用户不存在' }, 404)

  await env.DB.prepare('UPDATE users SET role = ? WHERE openid = ?')
    .bind(role, openid).run()

  return json({ success: true })
}

/** 移除员工权限 */
export async function handleStaffRemove(request, env, user) {
  const { openid } = await request.json().catch(() => ({}))
  if (!openid) return json({ success: false, message: '参数不完整' }, 400)

  if (openid === user.openid)
    return json({ success: false, message: '不能移除自己的管理员权限' })

  await env.DB.prepare("UPDATE users SET role = NULL WHERE openid = ?")
    .bind(openid).run()

  return json({ success: true })
}
