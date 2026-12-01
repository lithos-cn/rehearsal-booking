// worker/src/index.js
import { verifyToken } from './utils/jwt.js'
import { handleLogin }                                          from './handlers/auth.js'
import { handleGetSlots }                                       from './handlers/slots.js'
import { handleCreateBooking, handleCancelBooking }             from './handlers/booking.js'
import { handleGetMyBookings }                                  from './handlers/user.js'
import {
  handleLockSlot, handleUnlockSlot,
  handleStaffList, handleStaffFind, handleStaffAdd, handleStaffRemove,
} from './handlers/admin.js'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  })
}

/** 是否为员工（管理员或运营者） */
export const isStaff = (u) => u?.role === 'admin' || u?.role === 'operator'
/** 是否为管理员 */
export const isAdmin = (u) => u?.role === 'admin'

export default {
  async fetch(request, env) {
    // Preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS })
    }

    const url    = new URL(request.url)
    const path   = url.pathname
    const method = request.method

    try {
      // ─── 公开接口 ───────────────────────────────────────────────────
      if (path === '/auth/login' && method === 'POST')
        return handleLogin(request, env)

      if (path === '/slots' && method === 'GET')
        return handleGetSlots(request, env)

      // ─── 需要登录 ──────────────────────────────────────────────────
      const token = (request.headers.get('Authorization') || '').replace('Bearer ', '')
      const jwtPayload = await verifyToken(token, env.JWT_SECRET)
      if (!jwtPayload) return json({ error: '未登录或登录已过期，请重启小程序' }, 401)

      // 每次从 DB 读取最新角色（避免角色变更后需等 JWT 过期才生效）
      const dbUser = await env.DB.prepare('SELECT * FROM users WHERE openid = ?')
        .bind(jwtPayload.openid).first()
      if (!dbUser) return json({ error: '用户不存在' }, 401)

      const user = {
        openid:   dbUser.openid,
        nickName: dbUser.nick_name,
        phone:    dbUser.phone,
        role:     dbUser.role,     // null | 'operator' | 'admin'
      }

      // ─── 普通用户接口 ──────────────────────────────────────────────
      if (path === '/bookings/mine' && method === 'GET')
        return handleGetMyBookings(request, env, user)
      if (path === '/bookings' && method === 'POST')
        return handleCreateBooking(request, env, user)
      if (path === '/bookings/cancel' && method === 'POST')
        return handleCancelBooking(request, env, user)

      // ─── 员工接口（管理员 + 运营者） ───────────────────────────────
      if (!isStaff(user)) return json({ error: '无权限访问后台' }, 403)

      if (path === '/admin/lock' && method === 'POST')
        return handleLockSlot(request, env, user)
      if (path === '/admin/unlock' && method === 'POST')
        return handleUnlockSlot(request, env, user)
      if (path === '/admin/staff' && method === 'GET')
        return handleStaffList(request, env, user)
      if (path === '/admin/staff/find' && method === 'GET')
        return handleStaffFind(request, env, user)

      // ─── 纯管理员接口 ──────────────────────────────────────────────
      if (!isAdmin(user)) return json({ error: '此操作需要管理员权限' }, 403)

      if (path === '/admin/staff/add' && method === 'POST')
        return handleStaffAdd(request, env, user)
      if (path === '/admin/staff/remove' && method === 'POST')
        return handleStaffRemove(request, env, user)

      return json({ error: 'Not Found' }, 404)

    } catch (e) {
      console.error('Unhandled error:', e)
      return json({ error: '服务器内部错误', detail: e.message }, 500)
    }
  },
}
