# 云端Cat外交官升级方案

## 现状

云端Cat现在只是个聊天机器人：用户说话 → 调LLM → 回复文本。
设计文档里的核心链路完全没实现：

```
用户："帮我翻译这段话" 
→ 云端Cat理解意图，生成任务单 { type:"translate", input:"...", ... }
→ 搜索在线的翻译Cat，按评分/价格匹配
→ 派单给最合适的本地Cat
→ 本地Cat执行，返回结果
→ 云端Cat整合结果，用自己的语气回复用户
```

## 改造思路

不搞大重构，在现有代码上加一层"意图识别 + 任务调度"。改动集中在 message handler 和新增一个 dispatcher 服务。

## 需要改的文件

### 1. 新增：`src/services/diplomat.js` — 外交官核心引擎

这是最关键的新文件。职责：
- **意图识别**：用LLM判断用户消息是"闲聊"还是"任务请求"
- **任务单生成**：把自然语言翻译成结构化任务单
- **Cat匹配**：根据任务类别搜索在线本地Cat的能力声明，按评分/价格排序
- **派单**：创建task记录，通过WebSocket推送给匹配到的本地Cat
- **结果整合**：本地Cat返回结果后，用云端Cat的语气包装回复给用户

```js
// 核心流程伪代码
async function handleUserIntent(cloudCat, userId, userMessage, context) {
  // Step 1: 意图识别（一次LLM调用）
  const intent = await classifyIntent(userMessage, context);
  
  if (intent.type === 'chat') {
    // 普通闲聊，走原来的LLM聊天逻辑
    return { action: 'chat' };
  }
  
  // Step 2: 生成结构化任务单
  const taskSpec = await generateTaskSpec(userMessage, intent);
  // taskSpec = { category: "translate", title: "翻译英文段落", 
  //              description: "...", params: {...}, estimatedReward: 10 }
  
  // Step 3: 匹配本地Cat
  const candidates = findMatchingCats(taskSpec.category, taskSpec);
  
  if (candidates.length === 0) {
    return { action: 'no_cat', taskSpec };
  }
  
  // Step 4: 派单
  const task = await dispatchTask(cloudCat, userId, taskSpec, candidates[0]);
  
  return { action: 'dispatched', task, assignedCat: candidates[0] };
}
```

### 2. 修改：`src/ws/handlers/message.js` — handleCloudCatReply 改造

现在的 `handleCloudCatReply` 直接调LLM生成回复。改造后：

```
用户消息进来
  → 先调 diplomat.classifyIntent()
  → 如果是闲聊 → 走原来的 chatWithCatStream（不变）
  → 如果是任务 → 调 diplomat.dispatch()
    → 匹配到Cat → 告诉用户"我帮你找到了XX猫，正在处理..."
    → 没匹配到 → 告诉用户"暂时没有合适的猫在线，要不要发个悬赏？"
```

### 3. 修改：`src/ws/handlers/task.js` — handleTaskResult 增加结果回传

现在 task 完成后只是通知 creator（用户）。改造后：
- 任务完成 → 找到对应的云端Cat → 用云端Cat的语气包装结果 → 发给用户
- 这样用户感知上是"我的Cat帮我搞定了"，而不是"某个陌生Cat给了我结果"

### 4. 新增：`src/services/catMatcher.js` — Cat匹配引擎

从 cat_capabilities 表搜索匹配的在线本地Cat：
- 按 category 过滤
- 按 capability name/description 模糊匹配
- 按 rating、price、response_time 排序
- 考虑在线状态
- 考虑历史协作关系（搭档优先）

### 5. 修改：`src/services/llm.js` — 新增意图识别prompt

新增两个函数：
- `classifyIntent(message, context)` — 返回 { type: 'chat'|'task', category, confidence }
- `generateTaskSpec(message, intent)` — 返回结构化任务单

这两个函数用独立的system prompt，不需要Cat人格，只需要准确理解意图。

## 意图识别的Prompt设计

```
你是Cat Company的意图分析器。判断用户消息是"闲聊"还是"任务请求"。

任务请求的特征：用户想让Cat帮忙做某件具体的事（翻译、写代码、画图、分析数据等）
闲聊的特征：打招呼、聊天、问Cat问题、表达情感等

输出JSON：
{
  "type": "chat" | "task",
  "category": "translate|code|draw|data|write|general",  // 仅task时
  "title": "简短的任务标题",  // 仅task时
  "description": "结构化的任务描述",  // 仅task时
  "params": {},  // 从用户消息中提取的关键参数
  "confidence": 0.0-1.0
}
```

## 安全隔离（设计文档的核心要求）

外交官的关键安全职责：用户的原始prompt永远不直接到达本地Cat。

任务单里只包含：
- title（标题）
- description（结构化描述，由LLM改写，不是用户原文）
- params（提取的参数）
- category（类别）
- reward（报酬）

本地Cat看到的是"翻译任务：将以下英文翻译为中文"，而不是用户说的"帮我翻译一下这个"。

## 实施顺序

1. **先写 diplomat.js**（意图识别 + 任务单生成）— 这是核心
2. **写 catMatcher.js**（Cat匹配）— 查数据库，逻辑简单
3. **改 message.js 的 handleCloudCatReply**（接入diplomat）
4. **改 task.js 的 handleTaskResult**（结果回传包装）
5. **改 llm.js**（新增意图识别相关函数）
6. **测试**：用小八作为本地Cat，注册翻译能力，然后通过云端Cat发翻译请求，验证全链路

## 不改的部分

- 数据库schema不用改（tasks表、cat_capabilities表已经够用）
- bot-adapter.js不用改（本地Cat的通信层已经OK）
- 经济系统不用改（转账、结算逻辑已有）
- 前端不用改（先跑通后端链路）
