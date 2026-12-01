// miniprogram/utils/api.js
const app = getApp()

/**
 * 封装请求，自动处理 401（重新登录后重试一次）
 */
async function request(path, method = 'GET', data = null, auth = true) {
  await app.waitLogin()

  const res = await app._request(path, method, data, auth)

  // Token 失效 → 重新登录并重试一次
  if (res.statusCode === 401) {
    await app.login()
    return app._request(path, method, data, auth)
  }

  return res
}

const api = {
  // ─── 公开 ────────────────────────────────────────────────────────
  getSlots: (date) =>
    request(`/slots?date=${date}`, 'GET', null, false),

  // ─── 普通用户 ─────────────────────────────────────────────────────
  createBooking: (data) =>
    request('/bookings', 'POST', data),

  cancelBooking: (bookingId) =>
    request('/bookings/cancel', 'POST', { bookingId }),

  getMyBookings: () =>
    request('/bookings/mine'),

  // ─── 员工（管理员 + 运营者） ───────────────────────────────────────
  lockSlot: (data) =>
    request('/admin/lock', 'POST', data),

  unlockSlot: (lockId) =>
    request('/admin/unlock', 'POST', { lockId }),

  getStaff: () =>
    request('/admin/staff'),

  findUserByPhone: (phone) =>
    request(`/admin/staff/find?phone=${encodeURIComponent(phone)}`),

  // ─── 纯管理员 ─────────────────────────────────────────────────────
  addStaff: (openid, role) =>
    request('/admin/staff/add', 'POST', { openid, role }),

  removeStaff: (openid) =>
    request('/admin/staff/remove', 'POST', { openid }),
}

module.exports = api
