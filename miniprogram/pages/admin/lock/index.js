// pages/admin/lock/index.js
const timeUtil = require('../../../utils/time')
const api      = require('../../../utils/api')
const app      = getApp()

Page({
  data: {
    date: '', dateCN: '',
    startTimeOptions: [], endTimeOptions: [],
    startIndex: 0, endIndex: 1,
    startMinutes: 0, endMinutes: 0,
    startTime: '', endTime: '',
    reason: '',
    submitting: false,
  },

  async onLoad(options) {
    await app.waitLogin()
    if (!app.globalData.isStaff) { wx.navigateBack(); return }

    const date    = options.date || timeUtil.formatDate(new Date())
    const allSlots = timeUtil.generateSlots()
    const startOpts = allSlots.map(s => ({ label: s.startTime, value: s.startMinutes }))
    const endOpts   = timeUtil.getEndTimeOptions(startOpts[0].value)

    this.setData({
      date, dateCN: timeUtil.formatDateCN(date),
      startTimeOptions: startOpts,
      endTimeOptions: endOpts,
      startMinutes: startOpts[0].value, startTime: startOpts[0].label,
      endMinutes:   endOpts[Math.min(1, endOpts.length - 1)].value,
      endTime:      endOpts[Math.min(1, endOpts.length - 1)].label,
    })
  },

  onStartChange(e) {
    const idx  = parseInt(e.detail.value)
    const opt  = this.data.startTimeOptions[idx]
    const ends = timeUtil.getEndTimeOptions(opt.value)
    this.setData({
      startIndex: idx, startMinutes: opt.value, startTime: opt.label,
      endTimeOptions: ends,
      endIndex: Math.min(1, ends.length - 1),
      endMinutes: ends[Math.min(1, ends.length - 1)].value,
      endTime:    ends[Math.min(1, ends.length - 1)].label,
    })
  },

  onEndChange(e) {
    const idx = parseInt(e.detail.value)
    const opt = this.data.endTimeOptions[idx]
    this.setData({ endIndex: idx, endMinutes: opt.value, endTime: opt.label })
  },

  onReasonInput(e) { this.setData({ reason: e.detail.value }) },

  async onSubmit() {
    const { date, startMinutes, endMinutes, startTime, endTime, reason } = this.data
    if (endMinutes <= startMinutes) {
      wx.showToast({ title: '结束时间须晚于开始时间', icon: 'none' })
      return
    }
    this.setData({ submitting: true })
    try {
      const res = await api.lockSlot({ date, startMinutes, endMinutes, startTime, endTime, reason })
      if (res.data?.success) {
        wx.showToast({ title: '锁定成功', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 1500)
      } else {
        wx.showModal({ title: '锁定失败', content: res.data?.message || '请稍后重试', showCancel: false })
      }
    } catch (e) {
      wx.showToast({ title: '操作失败', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  },
})
