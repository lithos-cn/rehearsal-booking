// pages/index/index.js
const timeUtil = require('../../utils/time')
const api      = require('../../utils/api')
const app      = getApp()

Page({
  data: {
    dates: [],
    selectedDate: '',
    selectedDateCN: '',
    timelineRows: [],
    loading: false,
    isStaff: false,
  },

  async onLoad() {
    await app.waitLogin()
    const dates = timeUtil.getDateRange()
    this.setData({
      dates,
      selectedDate:   dates[0].dateStr,
      selectedDateCN: timeUtil.formatDateCN(dates[0].dateStr),
      isStaff: app.globalData.isStaff,
    })
    this.loadSlots(dates[0].dateStr)
  },

  onShow() {
    if (this.data.selectedDate) this.loadSlots(this.data.selectedDate)
    this.setData({ isStaff: app.globalData.isStaff })
  },

  onSelectDate(e) {
    const { date } = e.currentTarget.dataset
    this.setData({ selectedDate: date, selectedDateCN: timeUtil.formatDateCN(date) })
    this.loadSlots(date)
  },

  async loadSlots(date) {
    this.setData({ loading: true })
    try {
      const res = await api.getSlots(date)
      if (res.statusCode !== 200) throw new Error(res.data?.error)
      const { bookings = [], lockedSlots = [] } = res.data
      this.setData({ timelineRows: timeUtil.computeTimelineRows(bookings, lockedSlots), loading: false })
    } catch (e) {
      console.error(e)
      wx.showToast({ title: '加载失败，请重试', icon: 'none' })
      this.setData({ loading: false })
    }
  },

  onSlotTap(e) {
    const { row } = e.currentTarget.dataset
    if (row.status !== 'available') return
    wx.navigateTo({ url: `/pages/booking/index?date=${this.data.selectedDate}&startMinutes=${row.m}` })
  },

  goToMyBookings() { wx.navigateTo({ url: '/pages/my-bookings/index' }) },
  goToAdmin()      { wx.navigateTo({ url: '/pages/admin/index/index' }) },
})
