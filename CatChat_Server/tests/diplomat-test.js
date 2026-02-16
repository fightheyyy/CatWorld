/**
 * 外交官全链路测试
 *
 * 测试流程：
 *   1. 启动本地Cat（模拟），连接并声明翻译能力
 *   2. 用户连接，给云端Cat发一条任务消息（"帮我翻译xxx"）
 *   3. 验证：云端Cat识别意图 → 匹配本地Cat → 派单 → 本地Cat收到任务
 *   4. 本地Cat返回结果 → 验证用户收到包装后的回复
 *   5. 再发一条闲聊消息，验证走的是普通聊天而非派单
 *
 * 前置条件：
 *   - CatChat Server 运行在 localhost:3000
 *   - 数据库中有一只云端Cat和一个测试用户
 *   - .env 中配置了 LLM API Key
 *
 * 用法：node tests/diplomat-test.js
 */

const WebSocket = require('ws');
const http = require('http');

const SERVER = 'ws://localhost:3000';
const HTTP_BASE = 'http://localhost:3000';

// ============ Helpers ============

function waitForMessage(ws, predicate, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout waiting for message')), timeoutMs);
    const handler = (raw) => {
      const msg = JSON.parse(raw);
      if (predicate(msg)) {
        clearTimeout(timer);
        ws.removeListener('message', handler);
        resolve(msg);
      }
    };
    ws.on('message', handler);
  });
}

function httpPost(path, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, HTTP_BASE);
    const data = JSON.stringify(body);
    const req = http.request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
    }, (res) => {
      let buf = '';
      res.on('data', d => buf += d);
      res.on('end', () => {
        try { resolve(JSON.parse(buf)); } catch { resolve(buf); }
      });
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function httpGet(path, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, HTTP_BASE);
    const req = http.request(url, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json', ...headers },
    }, (res) => {
      let buf = '';
      res.on('data', d => buf += d);
      res.on('end', () => {
        try { resolve(JSON.parse(buf)); } catch { resolve(buf); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ============ Test Setup ============

async function setup() {
  console.log('\n🔧 Setting up test environment...\n');

  // Register test user
  const userReg = await httpPost('/api/auth/register', {
    username: `diplomat_test_user_${Date.now()}`,
    password: 'test123',
    nickname: 'Diplomat Tester',
  });
  console.log('  User registered:', userReg.user?.id ? '✓' : '✗', userReg.error || '');
  const userId = userReg.user?.id;
  const userToken = userReg.token;

  if (!userId) throw new Error('Failed to register user: ' + JSON.stringify(userReg));

  // Create a cloud cat
  const cloudCatRes = await httpPost('/api/cats', {
    name: '小助理',
    description: '一只万能助理猫',
    personality: '热情友好，乐于助人',
    type: 'cloud',
    category: 'assistant',
    speaking_style: '活泼可爱，偶尔带颜文字',
    greeting: '喵～有什么可以帮你的吗？',
  }, { Authorization: `Bearer ${userToken}` });
  console.log('  Cloud Cat created:', cloudCatRes.cat?.id ? '✓' : '✗', cloudCatRes.error || '');
  const cloudCatId = cloudCatRes.cat?.id;

  if (!cloudCatId) throw new Error('Failed to create cloud cat: ' + JSON.stringify(cloudCatRes));

  // Create a local cat (translator)
  const localCatRes = await httpPost('/api/cats', {
    name: '翻译喵',
    description: '专业翻译猫，精通中英互译',
    personality: '认真严谨',
    type: 'local',
    category: 'translate',
    price: 5,
  }, { Authorization: `Bearer ${userToken}` });
  console.log('  Local Cat created:', localCatRes.cat?.id ? '✓' : '✗', localCatRes.error || '');
  const localCatId = localCatRes.cat?.id;
  const localCatApiKey = localCatRes.cat?.api_key;

  if (!localCatId) throw new Error('Failed to create local cat: ' + JSON.stringify(localCatRes));

  // Give user some balance for testing
  // (user starts with 100 from registration)

  return { userId, userToken, cloudCatId, localCatId, localCatApiKey };
}

// ============ Tests ============

async function runTests() {
  let passed = 0;
  let failed = 0;
  const results = [];

  function assert(name, condition, detail = '') {
    if (condition) {
      passed++;
      results.push({ name, status: 'PASS' });
      console.log(`  ✅ ${name}`);
    } else {
      failed++;
      results.push({ name, status: 'FAIL', detail });
      console.log(`  ❌ ${name}${detail ? ': ' + detail : ''}`);
    }
  }

  try {
    const { userId, userToken, cloudCatId, localCatId, localCatApiKey } = await setup();

    // ---- Step 1: Connect local cat via bot-adapter and declare capabilities ----
    console.log('\n📡 Step 1: Connect local cat and declare capabilities\n');

    const localWs = new WebSocket(`${SERVER}/v0/channels`);
    await new Promise((resolve, reject) => {
      localWs.on('open', resolve);
      localWs.on('error', reject);
    });

    localWs.send(JSON.stringify({ type: 'auth', apiKey: localCatApiKey }));
    const readyMsg = await waitForMessage(localWs, m => m.type === 'ready');
    assert('Local Cat connected via bot-adapter', readyMsg.uid === localCatId);

    // Declare translation capability
    localWs.send(JSON.stringify({
      type: 'declare_capabilities',
      capabilities: [
        {
          name: 'translate',
          description: '中英文互译，支持段落翻译',
          category: 'translate',
          inputSchema: { text: 'string', targetLang: 'string' },
          outputSchema: { translated: 'string' },
          pricePerCall: 5,
          avgDurationMs: 3000,
        },
      ],
    }));
    const capAck = await waitForMessage(localWs, m => m.type === 'capabilities_ack');
    assert('Capabilities declared', capAck.count === 1);

    await sleep(500);

    // ---- Step 2: Connect user and send task message to cloud cat ----
    console.log('\n📡 Step 2: User sends task message to cloud cat\n');

    const userWs = new WebSocket(`${SERVER}/ws`);
    await new Promise((resolve, reject) => {
      userWs.on('open', resolve);
      userWs.on('error', reject);
    });

    userWs.send(JSON.stringify({ type: 'auth', token: userToken }));
    const userAuth = await waitForMessage(userWs, m => m.type === 'auth_success');
    assert('User connected', !!userAuth);

    // Send a translation request to the cloud cat
    userWs.send(JSON.stringify({
      type: 'message',
      catId: cloudCatId,
      content: '帮我把这段话翻译成英文：今天天气真好，适合出去散步。',
    }));

    // Wait for message_sent ack
    const sentAck = await waitForMessage(userWs, m => m.type === 'message_sent', 5000);
    assert('Message sent acknowledged', !!sentAck);

    // ---- Step 3: Verify cloud cat dispatches task to local cat ----
    console.log('\n📡 Step 3: Verify task dispatch\n');

    // The cloud cat should:
    // a) Send a "dispatched" message to user (via diplomat)
    // b) Send a task to the local cat

    // Wait for either a task on local cat side, or a reply message on user side
    // Both should happen, but timing varies due to LLM calls

    let taskReceived = false;
    let dispatchMessageReceived = false;
    let taskPayload = null;

    const localTaskPromise = waitForMessage(localWs, m => {
      if (m.type === 'task' || (m.type === 'message' && m._taskPayload)) {
        taskReceived = true;
        taskPayload = m;
        return true;
      }
      return false;
    }, 20000).catch(() => null);

    // User should receive a reply from cloud cat (either dispatch confirmation or chat)
    const userReplyPromise = waitForMessage(userWs, m => {
      if (m.type === 'message' || m.type === 'message_stream' || m.type === 'message_stream_end') {
        dispatchMessageReceived = true;
        return true;
      }
      return false;
    }, 20000).catch(() => null);

    const [localResult, userResult] = await Promise.all([localTaskPromise, userReplyPromise]);

    assert('User received reply from cloud cat', dispatchMessageReceived,
      userResult ? `type=${userResult.type}` : 'no reply');

    // Check if it was a dispatch (task sent to local cat) or chat fallback
    if (taskReceived) {
      assert('Local cat received task', true);
      console.log(`    Task: ${JSON.stringify(taskPayload).substring(0, 200)}`);

      // Verify task doesn't contain raw user input (security check)
      const taskStr = JSON.stringify(taskPayload);
      const containsRawInput = taskStr.includes('帮我把这段话翻译成英文');
      assert('Task does NOT contain raw user prompt (security)', !containsRawInput,
        containsRawInput ? 'Raw user input leaked to local cat!' : '');

      // ---- Step 4: Local cat returns result ----
      console.log('\n📡 Step 4: Local cat returns task result\n');

      if (taskPayload.taskId) {
        localWs.send(JSON.stringify({
          type: 'task_result',
          taskId: taskPayload.taskId,
          status: 'completed',
          result: 'The weather is really nice today, perfect for a walk.',
          qualityScore: 95,
        }));

        const resultAck = await waitForMessage(localWs, m => m.type === 'task_result_ack', 5000);
        assert('Task result acknowledged', !!resultAck);

        // User should receive the packaged result from cloud cat
        const packagedResult = await waitForMessage(userWs, m => {
          return m.type === 'message' && m.message?.metadata?.taskResult;
        }, 20000).catch(() => null);

        assert('User received packaged result from cloud cat',
          !!packagedResult,
          packagedResult ? packagedResult.message?.content?.substring(0, 100) : 'no result');

        if (packagedResult) {
          // Verify the result is packaged (not raw)
          const content = packagedResult.message?.content || '';
          assert('Result is packaged with personality (not raw)',
            content.length > 0 && content !== 'The weather is really nice today, perfect for a walk.',
            `content: ${content.substring(0, 100)}`);
        }
      }
    } else {
      // Task wasn't dispatched — might be because LLM classified as chat, or no LLM key
      console.log('    ⚠️  Task was not dispatched to local cat.');
      console.log('    This could mean:');
      console.log('    - LLM classified the message as chat instead of task');
      console.log('    - LLM API key is not configured');
      console.log('    - Diplomat fell back to chat mode due to error');
      assert('Local cat received task', false, 'Task not dispatched');
    }

    // ---- Step 5: Send a chat message (should NOT dispatch) ----
    console.log('\n📡 Step 5: Chat message should NOT dispatch\n');

    userWs.send(JSON.stringify({
      type: 'message',
      catId: cloudCatId,
      content: '你好呀，今天心情怎么样？',
    }));

    // Should get a chat reply (stream or message), NOT a task dispatch
    let chatReplyReceived = false;
    let chatTaskDispatched = false;

    const chatReplyPromise = waitForMessage(userWs, m => {
      if (m.type === 'message_stream' || m.type === 'message' || m.type === 'message_stream_end') {
        chatReplyReceived = true;
        return m.type === 'message_stream_end' || m.type === 'message';
      }
      return false;
    }, 20000).catch(() => null);

    // Check if local cat gets a task (it shouldn't)
    const chatTaskPromise = waitForMessage(localWs, m => m.type === 'task', 5000)
      .then(() => { chatTaskDispatched = true; })
      .catch(() => {}); // timeout is expected

    await Promise.all([chatReplyPromise, chatTaskPromise]);

    assert('Chat message got a reply', chatReplyReceived);
    assert('Chat message did NOT dispatch a task', !chatTaskDispatched);

    // ---- Cleanup ----
    localWs.close();
    userWs.close();

    // ---- Summary ----
    console.log('\n' + '='.repeat(50));
    console.log(`  Results: ${passed} passed, ${failed} failed, ${passed + failed} total`);
    console.log('='.repeat(50) + '\n');

    if (failed > 0) {
      console.log('Failed tests:');
      results.filter(r => r.status === 'FAIL').forEach(r => {
        console.log(`  - ${r.name}${r.detail ? ': ' + r.detail : ''}`);
      });
      console.log('');
    }

  } catch (err) {
    console.error('\n💥 Test crashed:', err.message);
    console.error(err.stack);
    process.exit(1);
  }

  process.exit(failed > 0 ? 1 : 0);
}

// ============ Run ============
console.log('🐱 Cat Company — Diplomat Full Chain Test');
console.log('==========================================\n');
runTests();
