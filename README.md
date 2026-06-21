# 列车票务 — 12306 风格火车票订购网站

一个类似 12306 的火车票订购系统，包含**用户端**、**管理员后台**和 **Node.js + Express + SQLite** 后端 API。前端与后台均使用原生 HTML/CSS/JavaScript 编写。

## 功能

### 用户端（`/`）
- 用户注册 / 登录（JWT 认证）
- 车票查询：按出发地、目的地、日期搜索车次
- 车次列表：车次号、出发/到达站、出发/到达时间、历时、各席别余票与票价
- 在线订票：选择车次、席别、填写乘车人并提交订单
- 我的订单：查看、取消订单（取消后自动恢复余票）

### 管理员后台（`/admin/`）
- 管理员登录
- 车次管理：车次、站点、时刻、席别、票价、余票的增删改查
- 订单管理：查看所有订单
- 用户管理：查看用户列表

### 后端 API
- 用户认证（注册 / 登录 / JWT）
- 车次与车票数据管理
- 余票查询与扣减，**并发下单不会超卖**
- 订单创建、查询、取消（取消后恢复余票）

## 技术栈
- 后端：Node.js + Express + better-sqlite3（SQLite）
- 认证：JWT（jsonwebtoken）+ bcryptjs 密码哈希
- 前端 / 后台：原生 HTML / CSS / JavaScript（静态资源由 Express 托管）

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 初始化数据库并写入演示数据
npm run seed

# 3. 启动服务
npm start
```

服务默认运行在 `http://localhost:3000`（可用环境变量 `PORT` 修改）：

- 用户端：http://localhost:3000/
- 管理员后台：http://localhost:3000/admin/

### 演示账号
| 角色 | 用户名 | 密码 |
| --- | --- | --- |
| 管理员 | `admin` | `admin123` |
| 普通用户 | `test` | `test123` |

`npm run seed` 会重置数据库，并生成上述账号、9 个站点以及未来 7 天的多条车次数据。

## 防超卖说明

下单时，余票扣减与订单写入在同一个 SQLite 事务中完成，且扣减语句为条件更新：

```sql
UPDATE seat_classes SET remaining = remaining - 1 WHERE id = ? AND remaining > 0
```

只有当 `remaining > 0` 时该更新才会生效（`changes === 1`），否则视为余票不足并回滚事务。因此在并发下单场景下，售出数量不会超过库存。

## 目录结构

```
.
├── package.json
├── server/
│   ├── index.js          # Express 入口，挂载路由 + 静态资源
│   ├── db.js             # SQLite 连接与建表
│   ├── auth.js           # JWT 签发与鉴权中间件
│   ├── seed.js           # 初始化演示数据
│   └── routes/
│       ├── auth.js       # 注册 / 登录
│       ├── trains.js     # 站点 / 车次查询
│       ├── orders.js     # 下单 / 我的订单 / 取消（防超卖）
│       └── admin.js      # 车次 / 订单 / 用户管理（需管理员）
└── public/
    ├── index.html        # 车票查询 + 订票
    ├── login.html        # 用户登录
    ├── register.html     # 用户注册
    ├── orders.html       # 我的订单
    ├── css/style.css
    ├── js/
    │   ├── common.js     # API 客户端 + 导航
    │   ├── index.js      # 查询 / 订票逻辑
    │   └── orders.js     # 订单页逻辑
    └── admin/
        ├── login.html    # 管理员登录
        ├── index.html    # 后台仪表盘（车次/订单/用户）
        ├── admin.js      # 后台 API 客户端
        └── dashboard.js  # 后台业务逻辑
```

## 主要 API

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | 注册 | - |
| POST | `/api/auth/login` | 登录 | - |
| GET | `/api/trains/stations` | 站点列表 | - |
| GET | `/api/trains/search?from=&to=&date=` | 查询车次 | - |
| GET | `/api/trains/:id` | 车次详情 | - |
| POST | `/api/orders` | 下单 | 用户 |
| GET | `/api/orders` | 我的订单 | 用户 |
| POST | `/api/orders/:id/cancel` | 取消订单 | 用户 |
| GET | `/api/admin/trains` | 车次列表 | 管理员 |
| POST | `/api/admin/trains` | 新增车次 | 管理员 |
| PUT | `/api/admin/trains/:id` | 修改车次 | 管理员 |
| DELETE | `/api/admin/trains/:id` | 删除车次 | 管理员 |
| GET | `/api/admin/orders` | 全部订单 | 管理员 |
| GET | `/api/admin/users` | 用户列表 | 管理员 |
