// worker/src/handlers/auth.js
import { json } from '../index.js'
import { signToken } from '../utils/jwt.js'
import { code2session } from '../utils/wx.js'

export async function handleLogin(request, env) {
  const body = await request.json().catch(() => ({}))
  const { code, nickName } = body

  if (!code) return json({ error: '缺少 code 参数' }, 400)

  // code → openid
  const wxRes = await code2session(code, env.WX_APPID, env.WX_SECRET)
  if (wxRes.errcode) {
    console.error('code2session error:', wxRes)
    return json({ error: '微信登录失败，请重试', detail: wxRes.errmsg }, 400)
  }

  const { openid } = wxRes
  const now = Date.now()

  // 查询或创建用户记录
  const existing = await env.DB.prepare('SELECT * FROM users WHERE openid = ?')
    .bind(openid).first()

  if (!existing) {
    await env.DB.prepare(
      'INSERT INTO users (openid, nick_name, role, created_at) VALUES (?, ?, NULL, ?)'
    ).bind(openid, nickName || '用户', now).run()
  } else if (nickName && nickName !== existing.nick_name) {
    await env.DB.prepare('UPDATE users SET nick_name = ? WHERE openid = ?')
      .bind(nickName, openid).run()
  }

  const role = existing?.role || null
  const token = await signToken({ openid, role, nickName: nickName || existing?.nick_name || '用户' }, env.JWT_SECRET)

  return json({
    token,
    openid,
    role,
    nickName: nickName || existing?.nick_name || '用户',
    isStaff: role === 'admin' || role === 'operator',
    isAdmin: role === 'admin',
  })
}
