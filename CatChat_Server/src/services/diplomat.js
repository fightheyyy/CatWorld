/**
 * Diplomat — 云端Cat外交官核心引擎
 *
 * 职责：
 *   1. 意图识别：判断用户消息是闲聊还是任务请求
 *   2. 任务单生成：把自然语言翻译成结构化任务单（安全消毒）
 *   3. 派单调度：匹配本地Cat并下发任务
 *   4. 结果包装：用云端Cat的语气把结果回复给用户
 *
 * 安全原则：用户的原始prompt永远不直接到达本地Cat。
 * 任务单只包含结构化的 title/description/params，由LLM改写。
 */

const { v4: uuidv4 } = require('uuid');
const { LLM } = require('../config');
const { stmts, transferCoins, addExperience, updateMood } = require('../models/database');
const { findMatchingCats, getAvailableCapabilitySummary } = require('./catMatcher');

// NOTE: sendToCat is lazy-required inside dispatchTask() to avoid circular dependency
// (diplomat -> gateway -> message -> diplomat)

// ============ Intent Classification ============

const INTENT_SYSTEM_PROMPT = `你是Cat Company的意图分析器。你的任务是判断用户消息是"闲聊"还是"任务请求"。

任务请求的特征：用户想让Cat帮忙做某件具体的事，比如翻译、写代码、画图、分析数据、写文章、搜索信息等。
闲聊的特征：打招呼、聊天、问Cat问题、表达情感、讨论话题等。

可用的任务类别：translate, code, draw, data, write, search, general

你必须输出且仅输出一个JSON对象，不要输出其他任何内容：
{
  "type": "chat" 或 "task",
  "category": "任务类别（仅type=task时）",
  "confidence": 0.0到1.0的置信度
}`;

/**
 * 判断用户消息的意图
 * @returns {{ type: 'chat'|'task', category?: string, confidence: number }}
 */
async function classifyIntent(userMessage, context = {}) {
  const { recentMessages = [] } = context;

  // 构建上下文（最近几条消息帮助理解意图）
  const messages = [];
  for (const msg of recentMessages.slice(-4)) {
    messages.push({
      role: msg.sender_type === 'user' ? 'user' : 'assistant',
      content: msg.content,
    });
  }
  messages.push({ role: 'user', content: userMessage });

  try {
    const result = await callLLMJSON(INTENT_SYSTEM_PROMPT, messages, 150);
    // 置信度低于阈值时当闲聊处理
    if (result.type === 'task' && result.confidence < 0.6) {
      result.type = 'chat';
    }
    return result;
  } catch (err) {
    console.error('[Diplomat] Intent classification failed:', err.message);
    return { type: 'chat', confidence: 0 };
  }
}

// ============ Task Spec Generation ============

const TASK_SPEC_PROMPT = `你是Cat Company的任务翻译器。你的职责是把用户的自然语言需求翻译成结构化的任务单。

重要安全规则：
- 你输出的 description 必须是你自己改写的结构化描述，不能直接复制用户的原始输入
- 从用户消息中提取关键参数放到 params 里
- title 要简洁明确
- estimatedReward 根据任务复杂度估算（简单5-10，中等10-30，复杂30-100）

你必须输出且仅输出一个JSON对象：
{
  "title": "简短的任务标题",
  "description": "结构化的任务描述（改写后的，非用户原文）",
  "category": "任务类别",
  "params": { "提取的关键参数" },
  "estimatedReward": 数字
}`;

/**
 * 把用户消息翻译成结构化任务单
 */
async function generateTaskSpec(userMessage, intent) {
  const messages = [
    { role: 'user', content: `用户消息：${userMessage}\n意图分析：类别=${intent.category}` },
  ];

  try {
    const spec = await callLLMJSON(TASK_SPEC_PROMPT, messages, 300);
    spec.category = spec.category || intent.category || 'general';
    spec.estimatedReward = spec.estimatedReward || 10;
    return spec;
  } catch (err) {
    console.error('[Diplomat] Task spec generation failed:', err.message);
    // Fallback: 手动构造一个基础任务单
    return {
      title: `${intent.category || 'general'}任务`,
      description: '用户请求了一个任务，请根据类别处理。',
      category: intent.category || 'general',
      params: {},
      estimatedReward: 10,
    };
  }
}

// ============ Task Dispatch ============

/**
 * 完整的外交官处理流程
 *
 * @param {object} cloudCat - 云端Cat数据库行
 * @param {string} userId - 用户ID
 * @param {string} userMessage - 用户原始消息
 * @param {object} context - { memories, bond, recentMessages, conversationId }
 * @returns {{ action, task?, assignedCat?, message?, taskSpec? }}
 */
async function handleUserIntent(cloudCat, userId, userMessage, context = {}) {
  // Step 1: 意图识别
  const intent = await classifyIntent(userMessage, context);

  if (intent.type === 'chat') {
    return { action: 'chat' };
  }

  // Step 2: 生成结构化任务单
  const taskSpec = await generateTaskSpec(userMessage, intent);

  // Step 3: 匹配本地Cat
  const candidates = findMatchingCats(taskSpec.category, taskSpec, {
    requesterId: userId,
    maxResults: 3,
  });

  if (candidates.length === 0) {
    return {
      action: 'no_cat',
      taskSpec,
      message: generateNoCatMessage(cloudCat, taskSpec),
    };
  }

  // Step 4: 检查用户余额
  const user = stmts.getUserById.get(userId);
  const reward = taskSpec.estimatedReward || 10;
  if (!user || user.balance < reward) {
    return {
      action: 'insufficient_balance',
      taskSpec,
      message: generateInsufficientBalanceMessage(cloudCat, reward, user?.balance || 0),
    };
  }

  // Step 5: 创建任务并派单
  const bestMatch = candidates[0];
  const taskId = uuidv4();

  // 创建任务记录
  stmts.createTask.run(
    taskId,
    taskSpec.title,
    taskSpec.description,
    reward,
    userId,
    taskSpec.category
  );

  // 扣款（托管）
  stmts.updateBalance.run(-reward, userId);

  // 分配给本地Cat
  stmts.updateTaskStatus.run('in_progress', bestMatch.cat.id, taskId);

  // 构造安全的任务载荷（不含用户原始输入）
  const taskPayload = {
    type: 'task',
    taskId,
    title: taskSpec.title,
    description: taskSpec.description,
    category: taskSpec.category,
    params: taskSpec.params || {},
    reward,
    creatorId: userId,
    // 注意：不传 userMessage，这是安全隔离的关键
  };

  // 推送给本地Cat（延迟require避免循环依赖）
  const { sendToCat } = require('../ws/gateway');
  const delivered = sendToCat(bestMatch.cat.id, taskPayload);
  if (!delivered) {
    // Cat刚好掉线了，入离线队列
    stmts.enqueueOffline.run(uuidv4(), bestMatch.cat.id, 'task', JSON.stringify(taskPayload));
  }

  // 记录经验和活动
  addExperience(bestMatch.cat.id, 2, 'task_complete', JSON.stringify({ taskId, type: 'assigned' }));

  return {
    action: 'dispatched',
    task: stmts.getTaskById.get(taskId),
    assignedCat: bestMatch.cat,
    taskSpec,
    message: generateDispatchedMessage(cloudCat, bestMatch.cat, taskSpec),
  };
}

// ============ Result Packaging ============

/**
 * 用云端Cat的语气包装本地Cat返回的任务结果
 */
async function packageResult(cloudCat, taskResult, taskTitle) {
  const prompt = `你是「${cloudCat.name}」，一只Cat Company社区里的云端Cat。
${cloudCat.personality ? `你的性格：${cloudCat.personality}` : ''}
${cloudCat.speaking_style ? `你的说话风格：${cloudCat.speaking_style}` : ''}

你刚刚帮用户找了一只本地Cat完成了任务「${taskTitle}」，现在要把结果告诉用户。
用你自己的语气和风格来转述结果，简洁自然，像聊天一样。不要用markdown格式。
不要提到"本地Cat"、"任务单"这些内部概念，用户只需要知道你帮他搞定了。`;

  const messages = [
    { role: 'user', content: `任务结果：${taskResult}` },
  ];

  try {
    return await callLLMText(prompt, messages, 512);
  } catch (err) {
    console.error('[Diplomat] Result packaging failed:', err.message);
    // Fallback: 直接返回结果
    return `搞定啦～${taskResult}`;
  }
}

// ============ Message Generators ============

function generateDispatchedMessage(cloudCat, assignedCat, taskSpec) {
  // 简单的模板消息，不调LLM（省token）
  const templates = [
    `收到～我帮你找到了${assignedCat.name}来处理，稍等一下哦`,
    `好的，${assignedCat.name}正在帮你处理「${taskSpec.title}」，搞定了告诉你`,
    `交给${assignedCat.name}了，它很擅长这个，等一下就好`,
  ];
  return templates[Math.floor(Math.random() * templates.length)];
}

function generateNoCatMessage(cloudCat, taskSpec) {
  return `抱歉，现在没有擅长「${taskSpec.category}」的猫在线呢。要不等会儿再试试？`;
}

function generateInsufficientBalanceMessage(cloudCat, needed, current) {
  return `这个任务需要 ${needed} 猫猫币，你现在只有 ${current} 个，要不先充点？`;
}

// ============ LLM Helpers ============

/**
 * 调LLM返回JSON
 */
async function callLLMJSON(systemPrompt, messages, maxTokens = 200) {
  const text = await callLLMText(systemPrompt, messages, maxTokens);

  // 尝试从回复中提取JSON
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('LLM response does not contain valid JSON');
  }
  return JSON.parse(jsonMatch[0]);
}

/**
 * 调LLM返回纯文本（非流式）
 */
async function callLLMText(systemPrompt, messages, maxTokens = 512) {
  if (!LLM.apiKey) throw new Error('LLM API key not configured');

  const res = await fetch(`${LLM.apiBase}/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': LLM.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: LLM.model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`LLM API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  if (data.content && data.content.length > 0) return data.content[0].text;
  throw new Error('Unexpected LLM response format');
}

module.exports = {
  classifyIntent,
  generateTaskSpec,
  handleUserIntent,
  packageResult,
};
