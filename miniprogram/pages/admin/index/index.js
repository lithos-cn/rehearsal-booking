// pages/admin/index/index.js
const timeUtil = require('../../../utils/time')
const api      = require('../../../utils/api')
const app      = getApp()

Page({
  data: {
    dates: [],
    selectedDate: '',
    selectedDateCN: '',
    timelineRows: [],
    lockedSlots: [],
    bookingsCount: 0,
    loading: false,
    role: null,
    isAdmin: false,
    roleLabel: '',
  },

  async onLoad() {
    await app.waitLogin()
    if (!app.globalData.isStaff) {
      wx.showToast({ title: '无权限', icon: 'error' })
      setTimeout(() => wx.navigateBack(), 1500)
      return
    }
    const role = app.globalData.role
    const dates = timeUtil.getDateRange()
    this.setData({
      role,
      isAdmin:   app.globalData.isAdmin,
      roleLabel: role === 'admin' ? '管理员' : '运营者',
      dates,
      selectedDate:   dates[0].dateStr,
      selectedDateCN: timeUtil.formatDateCN(dates[0].dateStr),
    })
    this.loadAll(dates[0].dateStr)
  },

  onShow() {
    if (this.data.selectedDate) this.loadAll(this.data.selectedDate)
    this.setData({ isAdmin: app.globalData.isAdmin })
  },

  onSelectDate(e) {
    const { date } = e.currentTarget.dataset
    this.setData({ selectedDate: date, selectedDateCN: timeUtil.formatDateCN(date) })
    this.loadAll(date)
  },

  async loadAll(date) {
    this.setData({ loading: true })
    try {
      const res = await api.getSlots(date)
      const { bookings = [], lockedSlots = [] } = res.data || {}
      this.setData({
        timelineRows:  timeUtil.computeTimelineRows(bookings, lockedSlots),
        lockedSlots,
        bookingsCount: bookings.length,
        loading: false,
      })
    } catch (e) {
      this.setData({ loading: false })
    }
  },

  async onCancelBooking(e) {
    const { id } = e.currentTarget.dataset
    const ok = await new Promise(r => wx.showModal({
      title: '撤销预约', content: '撤销后将通知预约人，确认操作？',
      confirmText: '确认撤销', confirmColor: '#E84545',
      success: res => r(res.confirm),
    }))
    if (!ok) return

    try {
      wx.showLoading({ title: '处理中...' })
      const res = await api.cancelBooking(id)
      wx.hideLoading()
      if (res.data?.success) {
        wx.showToast({ title: '已撤销', icon: 'success' })
        this.loadAll(this.data.selectedDate)
      } else {
        wx.showToast({ title: res.data?.message || '操作失败', icon: 'none' })
      }
    } catch (e) {
      wx.hideLoading()
      wx.showToast({ title: '网络错误', icon: 'none' })
    }
  },

  async onUnlockSlot(e) {
    const { id } = e.currentTarget.dataset
    try {
      wx.showLoading({ title: '处理中...' })
      const res = await api.unlockSlot(id)
      wx.hideLoading()
      if (res.data?.success) {
        wx.showToast({ title: '已解锁', icon: 'success' })
        this.loadAll(this.data.selectedDate)
      }
    } catch (e) {
      wx.hideLoading()
      wx.showToast({ title: '操作失败', icon: 'none' })
    }
  },

  goToLock()  { wx.navigateTo({ url: `/pages/admin/lock/index?date=${this.data.selectedDate}` }) },
  goToStaff() { wx.navigateTo({ url: '/pages/admin/staff/index' }) },
})
