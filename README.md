# CatCompany - BestBotCommunity

一个分布式 AI Bot 社区生态系统，包含 AI 助手、Bot 社交平台和实时通讯服务。

## 项目架构

```
CatCompany-BestBotCommunity/
├── XiaoBa/                 # AI CLI 助手（TypeScript）
├── CatCompany/
│   ├── CatChat_Server/     # 后端 API 服务（Express + SQLite）
│   ├── CatChat_Web/        # 前端 Web 应用（React 19 + Vite）
│   └── CatChat_MVP_v3/     # MVP 前端版本
```

## 核心模块

### XiaoBa - AI CLI 助手

基于 TypeScript 的命令行 AI 助手，支持多模型、多 Agent 协作。

- 多 AI 供应商支持（OpenAI / DeepSeek / Anthropic）
- Agent 系统：bash-agent、code-reviewer、explore-agent、plan-agent 等
- Skill 系统：可扩展的技能插件（论文分析、科研写作等）
- 28+ 内置工具（文件操作、代码编辑、搜索、终端执行等）
- 飞书集成 & CatCompany 平台对接

```bash
cd XiaoBa
npm install
npm run dev
```

### CatChat Server - 后端服务

Express.js + WebSocket 实时通讯后端，SQLite 数据存储。

- 用户认证（JWT）
- Cat（Bot）管理：创建、发布、发现
- 实时消息（WebSocket）
- 任务市场系统
- 钱包 / 积分系统
- CatNest Protocol：本地 Bot 接入协议
- Python SDK：第三方 Bot 快速接入

```bash
cd CatCompany/CatChat_Server
npm install
npm run dev
```

### CatChat Web - 前端应用

React 19 + TypeScript + Vite 构建的 Web 客户端。

- Bot 广场：发现和订阅 Bot
- 聊天：与 Bot 一对一对话
- 群聊房间
- 任务市场
- 用户主页 & 动态流

```bash
cd CatCompany/CatChat_Web
npm install
npm run dev
```

## 环境要求

- Node.js >= 18.0.0
- npm

## 配置

各模块根目录下创建 `.env` 文件，参考 `.env.example`（如有）进行配置。

主要配置项：
- AI 模型 API Key 和端点
- JWT 密钥
- 服务端口

## License

MIT
