// pages/my-bookings/index.js
const api = require('../../utils/api')
const app = getApp()

Page({
  data: {
    bookings: [],
    loading: true,
    isStaff: false,
    shortId: '',
  },

  async onLoad() {
    await app.waitLogin()
    const openid = app.globalData.openid || ''
    this.setData({
      isStaff: app.globalData.isStaff,
      shortId: openid.slice(-8).toUpperCase(),
    })
    this.loadBookings()
  },

  onShow() {
    this.loadBookings()
    this.setData({ isStaff: app.globalData.isStaff })
  },

  async loadBookings() {
    this.setData({ loading: true })
    try {
      const res = await api.getMyBookings()
      this.setData({ bookings: res.data?.bookings || [], loading: false })
    } catch (e) {
      this.setData({ loading: false })
    }
  },

  copyShortId() {
    wx.setClipboardData({
      data: this.data.shortId,
      success: () => wx.showToast({ title: '已复制', icon: 'success' }),
    })
  },

  async onCancelBooking(e) {
    const { id } = e.currentTarget.dataset
    const ok = await new Promise(r => wx.showModal({
      title: '取消预约', content: '确定要取消这次预约吗？',
      confirmText: '确认取消', confirmColor: '#E84545',
      success: res => r(res.confirm),
    }))
    if (!ok) return

    try {
      wx.showLoading({ title: '处理中...' })
      const res = await api.cancelBooking(id)
      wx.hideLoading()
      if (res.data?.success) {
        wx.showToast({ title: '已取消', icon: 'success' })
        this.loadBookings()
      } else {
        wx.showToast({ title: res.data?.message || '操作失败', icon: 'none' })
      }
    } catch (e) {
      wx.hideLoading()
      wx.showToast({ title: '网络错误', icon: 'none' })
    }
  },

  goToAdmin() { wx.navigateTo({ url: '/pages/admin/index/index' }) },
})
