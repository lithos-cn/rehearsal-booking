// miniprogram/app.js
App({
  globalData: {
    userInfo:  null,
    openid:    null,
    role:      null,    // null | 'operator' | 'admin'
    isStaff:   false,   // true if operator or admin
    isAdmin:   false,   // true only if admin
    nickName:  '',
    token:     null,
  },

  onLaunch() {
    this.login()
  },

  async login() {
    try {
      const { code } = await wx.login()
      // 尝试获取已缓存昵称
      const cachedNick = wx.getStorageSync('nickName') || ''

      const res = await this._request('/auth/login', 'POST', { code, nickName: cachedNick }, false)

      if (res.statusCode !== 200) {
        console.error('Login failed', res.data)
        return
      }

      const { token, openid, role, nickName, isStaff, isAdmin } = res.data
      wx.setStorageSync('token', token)
      if (nickName) wx.setStorageSync('nickName', nickName)

      Object.assign(this.globalData, { token, openid, role, isStaff, isAdmin, nickName })

      // 通知已挂载的页面刷新
      if (this._loginResolve) {
        this._loginResolve()
        this._loginResolve = null
      }
    } catch (e) {
      console.error('login error:', e)
    }
  },

  /** 等待登录完成（页面 onLoad 时调用） */
  waitLogin() {
    if (this.globalData.token) return Promise.resolve()
    return new Promise(resolve => { this._loginResolve = resolve })
  },

  /**
   * 通用 HTTP 请求封装
   * @param {string} path
   * @param {'GET'|'POST'} method
   * @param {object} data
   * @param {boolean} auth - 是否携带 token
   */
  _request(path, method = 'GET', data = null, auth = true) {
    const BASE_URL = 'https://shuyin-booking.YOUR_NAME.workers.dev' // ⚠️ 替换为你的 Worker URL
    const token = this.globalData.token || wx.getStorageSync('token')

    return new Promise((resolve, reject) => {
      wx.request({
        url: `${BASE_URL}${path}`,
        method,
        data,
        header: {
          'Content-Type': 'application/json',
          ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
        },
        success: resolve,
        fail:    reject,
      })
    })
  },
})
