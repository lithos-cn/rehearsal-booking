// worker/src/utils/wx.js

/** wx.login code → openid */
export async function code2session(code, appid, secret) {
  const url = `https://api.weixin.qq.com/sns/jscode2session`
    + `?appid=${appid}&secret=${secret}&js_code=${code}&grant_type=authorization_code`
  const res = await fetch(url)
  return res.json()
}

/** 获取 access_token（用于发送订阅消息） */
export async function getAccessToken(appid, secret) {
  const url = `https://api.weixin.qq.com/cgi-bin/token`
    + `?grant_type=client_credential&appid=${appid}&secret=${secret}`
  const res = await fetch(url)
  const data = await res.json()
  if (data.errcode) {
    console.error('getAccessToken failed:', data)
    return null
  }
  return data.access_token
}

/** 发送订阅消息 */
export async function sendSubscribeMsg(accessToken, { touser, templateId, page, data }) {
  if (!accessToken) return
  const res = await fetch(
    `https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${accessToken}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ touser, template_id: templateId, page, data }),
    }
  )
  const result = await res.json()
  if (result.errcode && result.errcode !== 0) {
    // 43101 = 用户未订阅，属正常情况
    if (result.errcode !== 43101) console.warn('subscribeMsg error:', result)
  }
  return result
}
