// worker/src/utils/jwt.js
// 使用 Web Crypto API（Cloudflare Workers 原生支持，无需 npm 依赖）

const enc = new TextEncoder()

function b64url(input) {
  const bytes = input instanceof ArrayBuffer
    ? new Uint8Array(input)
    : typeof input === 'string'
      ? enc.encode(input)
      : new Uint8Array(input)
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

function b64urlDecode(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/')
  while (str.length % 4) str += '='
  return atob(str)
}

async function getKey(secret) {
  return crypto.subtle.importKey(
    'raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false, ['sign', 'verify']
  )
}

/**
 * 签发 JWT，有效期 30 天
 * @param {object} payload - { openid, role, nickName }
 * @param {string} secret
 */
export async function signToken(payload, secret) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body   = b64url(JSON.stringify({
    ...payload,
    iat: Date.now(),
    exp: Date.now() + 30 * 24 * 3600 * 1000,
  }))
  const key = await getKey(secret)
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${header}.${body}`))
  return `${header}.${body}.${b64url(sig)}`
}

/**
 * 验证 JWT，返回 payload 或 null
 */
export async function verifyToken(token, secret) {
  if (!token || typeof token !== 'string') return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const [h, p, s] = parts
    const sigBytes = Uint8Array.from(b64urlDecode(s), c => c.charCodeAt(0))
    const key = await getKey(secret)
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(`${h}.${p}`))
    if (!valid) return null
    const payload = JSON.parse(b64urlDecode(p))
    if (payload.exp < Date.now()) return null
    return payload
  } catch (e) {
    return null
  }
}
