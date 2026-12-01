# Rehearsal Booking · 树音琴行排练室预约小程序

树音琴行（Shuyin Music）的排练室预约小程序：学生选日期、看时段、在线预约，琴行员工在后台查看/撤销预约并锁定不可约时段。

**技术栈**：微信小程序 + Cloudflare Workers + Cloudflare D1（SQLite）
**后端费用**：完全免费（Workers 免费额度 10万次请求/天，D1 免费 5GB）

---

## 项目结构

```
rehearsal-booking/
├── worker/                    # Cloudflare Worker 后端
│   ├── wrangler.toml          # 部署配置
│   ├── schema.sql             # 数据库建表脚本
│   ├── package.json
│   └── src/
│       ├── index.js           # 路由入口
│       ├── utils/
│       │   ├── jwt.js         # JWT 签发/验证
│       │   └── wx.js          # 微信 API 封装
│       └── handlers/
│           ├── auth.js        # 登录
│           ├── slots.js       # 获取预约/锁定情况
│           ├── booking.js     # 创建/撤销预约
│           ├── user.js        # 我的预约
│           └── admin.js       # 后台操作 + 员工管理
└── miniprogram/               # 小程序前端
    ├── app.js / app.json / app.wxss
    ├── utils/
    │   ├── time.js            # 时间工具
    │   └── api.js             # HTTP 请求封装
    └── pages/
        ├── index/             # 主页：日历 + 时间轴
        ├── booking/           # 预约表单
        ├── my-bookings/       # 我的预约
        └── admin/
            ├── index/         # 后台：查看/撤销/解锁
            ├── staff/         # 员工管理（仅管理员）
            └── lock/          # 锁定时段
```

---

## 部署步骤

### 第一步：准备账号

1. 注册微信小程序账号（[mp.weixin.qq.com](https://mp.weixin.qq.com)），获取 **AppID** 和 **AppSecret**
2. 注册 Cloudflare 账号（[cloudflare.com](https://cloudflare.com)，完全免费）

---

### 第二步：部署 Cloudflare Worker

```bash
# 进入 worker 目录
cd worker

# 安装 Wrangler CLI
npm install

# 登录 Cloudflare（浏览器授权）
npx wrangler login

# 创建 D1 数据库，复制返回的 database_id
npx wrangler d1 create rehearsal-db
```

把返回的 `database_id` 填入 `wrangler.toml`：
```toml
[[d1_databases]]
database_id = "粘贴到这里"
```

同时把 `[vars]` 里的 `WX_APPID` 替换为你的小程序 AppID。

```bash
# 初始化数据库表结构（先本地，再远程）
npx wrangler d1 execute rehearsal-db --file=schema.sql --local
npx wrangler d1 execute rehearsal-db --file=schema.sql --remote

# 写入敏感配置（会提示你逐个输入）
npx wrangler secret put WX_SECRET        # 小程序 AppSecret
npx wrangler secret put JWT_SECRET       # 随机长字符串，如：openssl rand -base64 32 的输出
npx wrangler secret put TMPL_SUCCESS     # 订阅消息模板ID（预约成功）
npx wrangler secret put TMPL_CANCEL      # 订阅消息模板ID（预约取消）

# 部署，成功后会显示 Worker URL
npx wrangler deploy
```

**部署成功**后你会得到一个 URL，格式类似：
`https://shuyin-booking.你的用户名.workers.dev`

---

### 第三步：配置小程序前端

**① 填入 Worker URL**

打开 `miniprogram/app.js`，第 28 行：
```js
const BASE_URL = 'https://shuyin-booking.你的用户名.workers.dev'
```

**② 填入 AppID**

打开 `project.config.json`，替换 `REPLACE_WITH_YOUR_APPID`。

**③ 填入订阅消息模板 ID**

在微信公众平台 → **功能** → **订阅消息** → 申请两个模板：
- **预约成功通知**：需含字段：预约类型(thing)、时间(time)、备注(thing)、状态(phrase)
- **预约取消通知**：需含字段：时间(time)、预约类型(thing)、状态(phrase)

将申请到的模板 ID 填入 `miniprogram/pages/booking/index.js`：
```js
subscribeTemplateIds: ['模板ID_1', '模板ID_2'],
```

**④ 添加合法域名**

在微信公众平台 → **开发** → **开发设置** → **服务器域名** → **request 合法域名** 中添加你的 Worker URL（不含路径）。

---

### 第四步：设置第一个管理员

这一步需要在数据库中手动写入。

```bash
# 先用微信开发者工具打开小程序，编译并运行一次（让你的 openid 写入数据库）
# 然后查询你的 openid：
npx wrangler d1 execute rehearsal-db --remote \
  --command "SELECT openid, nick_name FROM users ORDER BY created_at DESC LIMIT 5"

# 将你的 openid 设为管理员：
npx wrangler d1 execute rehearsal-db --remote \
  --command "UPDATE users SET role = 'admin' WHERE openid = '你的openid'"

# 验证：
npx wrangler d1 execute rehearsal-db --remote \
  --command "SELECT openid, nick_name, role FROM users WHERE role IS NOT NULL"
```

**重启小程序**后即可看到后台入口。

---

### 第五步：添加运营者

1. 新运营者打开小程序，进行**一次预约**（这样会绑定手机号到账号上）
2. 管理员进入 **后台 → 员工管理**
3. 输入运营者的手机号 → 查询 → 选择「运营者」角色 → 确认添加
4. 运营者**重启小程序**后即可进入后台

> **角色权限说明**：
> - **运营者**：查看所有预约、撤销预约、锁定/解锁时段
> - **管理员**：运营者所有权限 + 管理员工账号（添加/移除/修改角色）

---

## 本地开发调试

```bash
# 启动本地 Worker（带 D1 本地数据库）
cd worker && npx wrangler dev

# 本地 URL：http://localhost:8787
# 在微信开发者工具中，app.js 的 BASE_URL 临时改为 http://localhost:8787 即可
# 注意：微信开发者工具需要勾选「不校验合法域名」
```

---

## 订阅消息字段对照

`createBooking/index.js` 中的字段 key（如 `thing1`, `time2`）需与你实际申请的模板字段顺序一致。如果申请到的模板字段不同，按以下方式对照修改：

| 用途 | 字段类型 | Worker 中的 key |
|------|---------|----------------|
| 预约类型 | thing | thing1 |
| 预约时间 | time | time2 |
| 备注 | thing | thing3 |
| 状态 | phrase | phrase4 |

---

## 常见问题

**Q：Worker 请求失败 / 401 报错**
A：检查 `app.js` 中 BASE_URL 是否正确，以及微信公众平台是否添加了合法域名。

**Q：订阅消息发送失败（errcode: 43101）**
A：正常现象，用户未授权订阅消息，不影响预约功能。

**Q：`wrangler d1 execute` 报错**
A：检查 `wrangler.toml` 中的 `database_id` 是否已正确填写。

**Q：如何查看数据库内容**
A：`npx wrangler d1 execute rehearsal-db --remote --command "SELECT * FROM bookings WHERE date = '2024-06-15'"`
