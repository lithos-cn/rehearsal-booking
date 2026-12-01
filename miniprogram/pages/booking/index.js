// pages/booking/index.js
const timeUtil = require('../../utils/time')
const api      = require('../../utils/api')
const app      = getApp()

const EQUIPMENT = {
  band: [
    { icon: '🥁', name: '架子鼓',       spec: 'Pearl Export EXX' },
    { icon: '🎸', name: '吉他音箱',     spec: 'Marshall DSL40CR × 2' },
    { icon: '🎵', name: '贝斯音箱',     spec: 'Ampeg BA-210V2' },
    { icon: '🎛️', name: '调音台 + PA',  spec: 'Yamaha MG10XU' },
    { icon: '🎤', name: '麦克风',       spec: 'Shure SM58 × 3 含支架' },
    { icon: '🔌', name: '效果器插板',   spec: '多路供电，含 DI 盒' },
  ],
  drum: [
    { icon: '🥁', name: '架子鼓',       spec: 'Yamaha Stage Custom' },
    { icon: '🪘', name: '镲片套装',     spec: 'Zildjian A 系列 Full Set' },
    { icon: '⏱️', name: '节拍器',       spec: 'Boss DB-90' },
    { icon: '🪑', name: '鼓椅',         spec: '可调节升降' },
    { icon: '🥢', name: '备用鼓棒',     spec: 'Vic Firth 5A × 2 pairs' },
    { icon: '🔇', name: '隔音处理',     spec: '四面吸音棉，独立空调' },
  ],
}

Page({
  data: {
    date: '', dateCN: '',
    roomType: 'band',
    startMinutes: 0, endMinutes: 0,
    startTime: '', endTime: '',
    endTimeOptions: [], endTimeIndex: 1,
    phone: '', message: '',
    equipment: EQUIPMENT.band,
    submitting: false,
    // ⚠️ 替换为你在微信公众平台申请的订阅消息模板ID
    subscribeTemplateIds: ['YOUR_TMPL_SUCCESS_ID', 'YOUR_TMPL_CANCEL_ID'],
  },

  onLoad(options) {
    const { date, startMinutes } = options
    const sm = parseInt(startMinutes)
    const endOpts = timeUtil.getEndTimeOptions(sm)
    const defaultIdx = Math.min(1, endOpts.length - 1) // 默认1小时

    this.setData({
      date, dateCN: timeUtil.formatDateCN(date),
      startMinutes: sm, startTime: timeUtil.minutesToTime(sm),
      endTimeOptions: endOpts,
      endTimeIndex: defaultIdx,
      endMinutes: endOpts[defaultIdx].value,
      endTime:    endOpts[defaultIdx].label,
    })
  },

  onRoomTypeChange(e) {
    const roomType = e.currentTarget.dataset.type
    this.setData({ roomType, equipment: EQUIPMENT[roomType] })
  },

  onEndTimeChange(e) {
    const idx = parseInt(e.detail.value)
    const opt = this.data.endTimeOptions[idx]
    this.setData({ endTimeIndex: idx, endMinutes: opt.value, endTime: opt.label })
  },

  onPhoneInput(e)   { this.setData({ phone:   e.detail.value }) },
  onMessageInput(e) { this.setData({ message: e.detail.value }) },

  async onSubmit() {
    const { date, roomType, startMinutes, endMinutes, startTime, endTime, phone, message, subscribeTemplateIds } = this.data

    if (!phone || !/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }
    if (endMinutes <= startMinutes) {
      wx.showToast({ title: '请选择正确的结束时间', icon: 'none' })
      return
    }

    this.setData({ submitting: true })

    // 请求订阅消息授权（用户拒绝不影响预约流程）
    try {
      await wx.requestSubscribeMessage({ tmplIds: subscribeTemplateIds })
    } catch (e) {
      console.log('subscribe declined or failed:', e.errMsg)
    }

    try {
      const res = await api.createBooking({ date, roomType, startMinutes, endMinutes, startTime, endTime, phone, message })
      if (res.data?.success) {
        wx.showToast({ title: '预约成功！', icon: 'success', duration: 2000 })
        setTimeout(() => wx.navigateBack(), 2000)
      } else {
        wx.showModal({
          title: '预约失败',
          content: res.data?.message || '请稍后重试',
          showCancel: false,
        })
      }
    } catch (e) {
      console.error(e)
      wx.showToast({ title: '网络错误，请重试', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  },
})
