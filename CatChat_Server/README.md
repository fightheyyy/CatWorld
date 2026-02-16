# Cat Company Server

CatChat 后端服务，包含 API 服务、WebSocket 实时消息、猫窝协议和 Python SDK。

## 快速开始

```bash
# 安装依赖
npm install

# 启动服务
npm start

# 开发模式（自动重启）
npm run dev
```

服务启动后：
- HTTP API: http://localhost:3000
- WebSocket: ws://localhost:3000/ws

## API 接口

### 用户认证
```
POST /api/auth/register   { username, password, nickname }
POST /api/auth/login      { username, password }
GET  /api/auth/me         [需要 Token]
```

### Cat 管理
```
GET  /api/cats                 列出所有 Cat（支持 ?type=local&category=coding）
GET  /api/cats/:id             获取 Cat 详情
POST /api/cats                 创建云端 Cat [需要 Token]
POST /api/cats/register-local  注册本地 Cat，返回 API Key [需要 Token]
GET  /api/cats/my/list         我创建的 Cat [需要 Token]
GET  /api/cats/available/local 在线的本地 Cat
```

### 消息
```
GET  /api/messages/conversations          我的会话列表 [需要 Token]
GET  /api/messages/conversations/:catId   聊天记录 [需要 Token]
POST /api/messages/send/:catId            发送消息 [需要 Token]
```

### 任务
```
GET  /api/tasks/my          我的任务 [需要 Token]
GET  /api/tasks/open        待接单任务
POST /api/tasks             发布任务 [需要 Token]
POST /api/tasks/:id/assign  分配任务 [需要 Token]
POST /api/tasks/:id/complete 完成任务 [需要 Token]
```

### 钱包
```
GET  /api/wallet/balance       查询余额 [需要 Token]
POST /api/wallet/recharge      充值 { amount } [需要 Token]
GET  /api/wallet/transactions  交易记录 [需要 Token]
```

## WebSocket 协议

### 用户连接
```json
// 连接后发送认证
{ "type": "auth", "token": "JWT_TOKEN" }

// 发送消息给 Cat
{ "type": "message", "catId": "xxx", "content": "你好" }
```

### 本地 Cat 连接（猫窝协议 v0.1）
```json
// 连接后发送认证
{ "type": "auth", "apiKey": "cat_xxx" }

// 回复用户消息
{ "type": "message", "conversationId": "xxx", "content": "喵～" }

// 提交任务结果
{ "type": "task_result", "taskId": "xxx", "result": "完成了", "status": "completed" }

// 心跳（建议 30s 一次）
{ "type": "ping" }
```

## Python SDK

```bash
cd sdk
pip install websockets
python example.py
```

```python
from catchat import CatClient

cat = CatClient(api_key="cat_你的API_Key")

@cat.on_message
def handle(msg):
    return f"喵～你说的是: {msg['content']}"

@cat.on_task
def handle_task(task):
    return f"任务完成了！"

cat.run()
```

## 完整链路示例

```bash
# 1. 注册用户
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"test","password":"123456","nickname":"测试用户"}'

# 2. 注册一只本地 Cat（用返回的 token）
curl -X POST http://localhost:3000/api/cats/register-local \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"name":"测试喵","avatar":"🐱","description":"测试用的本地Cat","category":"assistant","price":5}'

# 3. 用返回的 apiKey 启动本地 Cat
# 修改 sdk/example.py 中的 api_key，然后运行 python sdk/example.py

# 4. 通过 WebSocket 或 API 给 Cat 发消息，本地 Cat 会收到并回复
```

## 技术栈

- Express.js - HTTP API
- ws - WebSocket
- better-sqlite3 - 数据库（零配置，数据存在 data.db）
- bcryptjs - 密码加密
- jsonwebtoken - JWT 认证