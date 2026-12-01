// pages/admin/staff/index.js
const api = require('../../../utils/api')
const app = getApp()

Page({
  data: {
    staffList:     [],
    loading:       true,
    // Add staff form
    searchPhone:   '',
    foundUser:     null,
    searching:     false,
    selectedRole:  'operator',
    adding:        false,
  },

  async onLoad() {
    await app.waitLogin()
    if (!app.globalData.isAdmin) {
      wx.showToast({ title: '需要管理员权限', icon: 'error' })
      setTimeout(() => wx.navigateBack(), 1500)
      return
    }
    this.loadStaff()
  },

  onShow() { this.loadStaff() },

  async loadStaff() {
    this.setData({ loading: true })
    try {
      const res = await api.getStaff()
      this.setData({ staffList: res.data?.staff || [], loading: false })
    } catch (e) {
      this.setData({ loading: false })
    }
  },

  onPhoneInput(e)  { this.setData({ searchPhone: e.detail.value, foundUser: null }) },
  onRoleChange(e)  { this.setData({ selectedRole: e.currentTarget.dataset.role }) },

  async onSearchUser() {
    const phone = this.data.searchPhone.trim()
    if (!phone || !/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }
    this.setData({ searching: true, foundUser: null })
    try {
      const res = await api.findUserByPhone(phone)
      if (res.data?.found) {
        this.setData({ foundUser: res.data.user })
      } else {
        wx.showModal({
          title: '未找到用户',
          content: res.data?.message || '请确认对方手机号并已打开过小程序',
          showCancel: false,
        })
      }
    } catch (e) {
      wx.showToast({ title: '查询失败', icon: 'none' })
    } finally {
      this.setData({ searching: false })
    }
  },

  async onAddStaff() {
    const { foundUser, selectedRole } = this.data
    if (!foundUser) return

    // 已经是员工则提示
    if (foundUser.role === selectedRole) {
      wx.showToast({ title: '该用户已拥有此角色', icon: 'none' })
      return
    }

    const roleLabel = selectedRole === 'admin' ? '管理员' : '运营者'
    const ok = await new Promise(r => wx.showModal({
      title: '确认添加',
      content: `将 ${foundUser.nick_name} 设为${roleLabel}？`,
      confirmText: '确认', confirmColor: '#E84545',
      success: res => r(res.confirm),
    }))
    if (!ok) return

    this.setData({ adding: true })
    try {
      const res = await api.addStaff(foundUser.openid, selectedRole)
      if (res.data?.success) {
        wx.showToast({ title: '添加成功', icon: 'success' })
        this.setData({ searchPhone: '', foundUser: null })
        this.loadStaff()
      } else {
        wx.showToast({ title: res.data?.message || '添加失败', icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: '操作失败', icon: 'none' })
    } finally {
      this.setData({ adding: false })
    }
  },

  async onRemoveStaff(e) {
    const { openid, name } = e.currentTarget.dataset
    const ok = await new Promise(r => wx.showModal({
      title: '移除员工',
      content: `确定移除 ${name} 的员工权限？`,
      confirmText: '确认移除', confirmColor: '#E84545',
      success: res => r(res.confirm),
    }))
    if (!ok) return

    try {
      wx.showLoading({ title: '处理中...' })
      const res = await api.removeStaff(openid)
      wx.hideLoading()
      if (res.data?.success) {
        wx.showToast({ title: '已移除', icon: 'success' })
        this.loadStaff()
      } else {
        wx.showToast({ title: res.data?.message || '操作失败', icon: 'none' })
      }
    } catch (e) {
      wx.hideLoading()
      wx.showToast({ title: '操作失败', icon: 'none' })
    }
  },

  async onChangeRole(e) {
    const { openid, name, currentrole } = e.currentTarget.dataset
    const newRole    = currentrole === 'admin' ? 'operator' : 'admin'
    const newLabel   = newRole === 'admin' ? '管理员' : '运营者'

    const ok = await new Promise(r => wx.showModal({
      title: '修改角色',
      content: `将 ${name} 改为${newLabel}？`,
      confirmText: '确认', confirmColor: '#1C1C28',
      success: res => r(res.confirm),
    }))
    if (!ok) return

    try {
      wx.showLoading({ title: '处理中...' })
      const res = await api.addStaff(openid, newRole)
      wx.hideLoading()
      if (res.data?.success) {
        wx.showToast({ title: '已更新', icon: 'success' })
        this.loadStaff()
      }
    } catch (e) {
      wx.hideLoading()
    }
  },
})
