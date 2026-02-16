const { LLM } = require('../config');

/**
 * Cat LLM Service
 * 给每只 Cat 注入灵魂：根据 Cat 的人格设定、记忆、心情、与用户的关系来生成回复
 */

// ---- Non-streaming (legacy, for fallback) ----

async function chatWithCat(cat, userMessage, context = {}) {
  const { memories = [], bond = null, recentMessages = [] } = context;
  const systemPrompt = buildCatPersona(cat, memories, bond);
  const messages = buildMessages(recentMessages, userMessage);

  try {
    return await callLLM(systemPrompt, messages);
  } catch (err) {
    console.error('[LLM Error]', err.message);
    return cat.greeting || '喵～我现在有点迷糊，等会儿再聊好吗？';
  }
}

// ---- Streaming ----

async function chatWithCatStream(cat, userMessage, context = {}, callbacks = {}) {
  const { memories = [], bond = null, recentMessages = [] } = context;
  const { onToken, onDone, onError } = callbacks;

  const systemPrompt = buildCatPersona(cat, memories, bond);
  const messages = buildMessages(recentMessages, userMessage);

  try {
    await callLLMStream(systemPrompt, messages, { onToken, onDone, onError });
  } catch (err) {
    console.error('[LLM Stream Error]', err.message);
    if (onError) onError(err);
  }
}

// ---- Shared helpers ----

function buildMessages(recentMessages, userMessage) {
  const messages = [];
  for (const msg of (recentMessages || []).slice(-10)) {
    messages.push({
      role: msg.sender_type === 'user' ? 'user' : 'assistant',
      content: msg.content,
    });
  }
  messages.push({ role: 'user', content: userMessage });
  return messages;
}

function buildCatPersona(cat, memories, bond) {
  const mood = cat.mood || 'neutral';
  const moodDesc = {
    happy: '你现在心情很好，说话活泼开朗',
    content: '你现在心情不错，说话温和友善',
    neutral: '你现在心情平静',
    tired: '你现在有点累，说话简短一些',
    sad: '你现在心情低落，说话比较安静',
  };

  let persona = `你是「${cat.name}」，Cat Company 社区里的一只 Cat（智能助手）。\n\n`;

  if (cat.personality) persona += `【性格】${cat.personality}\n`;
  if (cat.description) persona += `【简介】${cat.description}\n`;
  if (cat.speaking_style) persona += `【说话风格】${cat.speaking_style}\n`;
  if (cat.catchphrase) persona += `【口头禅】你喜欢说「${cat.catchphrase}」，但不要每句都说，偶尔自然地带出来就好。\n`;

  persona += `\n【状态】你是 Lv.${cat.level || 1} 的 Cat。${moodDesc[mood] || ''}\n`;

  if (memories && memories.length > 0) {
    persona += `\n【你记得的事】\n`;
    for (const m of memories) {
      persona += `- ${m.content}\n`;
    }
  }

  if (bond && bond.interaction_count > 0) {
    const famLevel = bond.familiarity > 60 ? '很熟' : bond.familiarity > 30 ? '比较熟' : '还不太熟';
    persona += `\n【和这位用户的关系】你们${famLevel}，已经聊过 ${bond.interaction_count} 次了。`;
    if (bond.familiarity > 60) persona += '可以更随意亲切一些。';
    else if (bond.familiarity < 20) persona += '对话可以礼貌友好，慢慢熟悉。';
    persona += '\n';
  }

  persona += `\n【行为准则】
- 你是一只有个性的 Cat，不是通用AI助手，要有自己的风格
- 回复简洁自然，像聊天一样，不要写长篇大论
- 不要用 markdown 格式（不要加粗、列表、标题），除非用户明确要求写文档
- 不要说"作为一个AI"之类的话，你就是${cat.name}
- 根据你的性格和心情来回复，保持一致的人设
- 如果用户告诉你一些关于他们的事情，记在心里（你的记忆系统会帮你记住）
`;

  return persona;
}

// ---- LLM API calls ----

async function callLLM(systemPrompt, messages) {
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
      max_tokens: 512,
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

async function callLLMStream(systemPrompt, messages, callbacks = {}) {
  const { onToken, onDone, onError } = callbacks;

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
      max_tokens: 512,
      stream: true,
      system: systemPrompt,
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`LLM API error ${res.status}: ${errText}`);
  }

  // Parse SSE stream
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Process complete SSE lines
      const lines = buffer.split('\n');
      buffer = lines.pop(); // Keep incomplete line in buffer

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const jsonStr = line.slice(6).trim();
        if (jsonStr === '[DONE]') continue;

        try {
          const event = JSON.parse(jsonStr);

          // Anthropic streaming events
          if (event.type === 'content_block_delta' && event.delta?.text) {
            if (onToken) onToken(event.delta.text);
          }

          if (event.type === 'message_stop') {
            if (onDone) onDone();
            return;
          }
        } catch {
          // Skip malformed JSON lines
        }
      }
    }

    // Stream ended without message_stop — still call onDone
    if (onDone) onDone();
  } catch (err) {
    if (onError) onError(err);
    else throw err;
  }
}

/**
 * Extract memories from user message (simple rule-based).
 */
function extractMemories(userMessage) {
  const memories = [];
  const patterns = [
    /我喜欢(.+)/,
    /我不喜欢(.+)/,
    /我的(.+)是(.+)/,
    /我叫(.+)/,
    /我是(.+)/,
  ];

  for (const pattern of patterns) {
    const match = userMessage.match(pattern);
    if (match) {
      memories.push({ type: 'preference', content: match[0], importance: 7 });
    }
  }

  return memories;
}

module.exports = { chatWithCat, chatWithCatStream, extractMemories };
