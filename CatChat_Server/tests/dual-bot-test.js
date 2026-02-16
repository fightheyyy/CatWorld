/**
 * 双 Bot 测试脚本 v2
 * 小八 + ErGoz 同时上线，测试 P2P、群聊广播、能力声明
 */

const WebSocket = require('ws');
const http = require('http');

const XIAOBA_KEY = 'cat_3c51659d26584af4fb706c7840c7615d0421577d9f807d74b7cdb15f3b31c204';
const ERGOZ_KEY = 'cat_fc89ad14c9b7842827b3a92d48094f11a9f89b411f7080068219e65b9a9f45d5';
const USER_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2MDNmZTc1NC1jZDFjLTQwZDMtYTdiZi0wNDMzNzg3MmZmOGEiLCJpYXQiOjE3NzEyMTM4NjUsImV4cCI6MTc3MzgwNTg2NX0.dGTTyuD4BWPBBVxiffU-gr3oPSg00Y_U80RF4flXSUo';
const XIAOBA_ID = 'e6f4e09f-e856-47b1-b791-ce5c592bfc0d';
const ERGOZ_ID = '843ad4cb-83c4-4994-908c-1a5ed60fad82';
const GROUP_ID = 'e56ff2ba-0432-4dda-9506-5e4ed40e879e';

const results = [];
function log(tag, msg) { process.stdout.write('[' + tag + '] ' + msg + '\n'); }
function pass(name) { results.push({ name, ok: true }); log('PASS', name); }
function fail(name, reason) { results.push({ name, ok: false, reason }); log('FAIL', name + ': ' + reason); }

function connectCat(name, apiKey) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket('ws://localhost:3000/v0/channels');
    const cat = { name, ws, msgs: [] };
    ws.on('open', () => ws.send(JSON.stringify({ type: 'auth', apiKey })));
    ws.on('message', d => {
      const f = JSON.parse(d.toString());
      if (f.type === 'ready') { cat.uid = f.uid; resolve(cat); }
      else if (f.type === 'message') { cat.msgs.push({ kind: 'msg', text: f.text, isGroup: f.isGroup, topic: f.topic }); }
      else if (f.type === 'group_message') { cat.msgs.push({ kind: 'grp', text: f.message?.content || '', from: f.message?.sender_id }); }
    });
    ws.on('error', e => reject(e));
    setTimeout(() => reject(new Error(name + ' timeout')), 5000);
  });
}

function connectUser() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket('ws://localhost:3000/ws');
    const user = { ws, msgs: [] };
    ws.on('open', () => ws.send(JSON.stringify({ type: 'auth', token: USER_TOKEN })));
    ws.on('message', d => {
      const f = JSON.parse(d.toString());
      if (f.type === 'auth_ok') { user.userId = f.userId; resolve(user); }
      else if (f.type === 'message') { user.msgs.push({ kind: 'msg', content: f.message?.content, from: f.message?.sender_id }); }
      else if (f.type === 'group_message') { user.msgs.push({ kind: 'grp', content: f.message?.content, from: f.message?.sender_id }); }
    });
    ws.on('error', e => reject(e));
    setTimeout(() => reject(new Error('user timeout')), 5000);
  });
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
function waitFor(fn, ms) {
  return new Promise(r => {
    const t = Date.now();
    const c = () => { if (fn()) r(true); else if (Date.now() - t > ms) r(false); else setTimeout(c, 50); };
    c();
  });
}

function httpGet(url) {
  return new Promise((resolve) => {
    http.get(url, res => {
      let d = ''; res.on('data', c => d += c);
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch { resolve(null); } });
    }).on('error', () => resolve(null));
  });
}

async function run() {
  log('TEST', '========== Dual Bot Test ==========');

  // Phase 1: Connect
  log('TEST', '--- Phase 1: Connect ---');
  let xiaoba, ergoz, user;
  try {
    [xiaoba, ergoz, user] = await Promise.all([connectCat('XiaoBa', XIAOBA_KEY), connectCat('ErGoz', ERGOZ_KEY), connectUser()]);
    pass('All three connected');
  } catch (e) { fail('Connect', e.message); process.exit(1); }

  // Join group
  xiaoba.ws.send(JSON.stringify({ type: 'join_group', groupId: GROUP_ID }));
  ergoz.ws.send(JSON.stringify({ type: 'join_group', groupId: GROUP_ID }));
  user.ws.send(JSON.stringify({ type: 'join_group', groupId: GROUP_ID }));
  await wait(500);

  // Phase 2: P2P user -> xiaoba
  log('TEST', '--- Phase 2: P2P user -> XiaoBa ---');
  xiaoba.msgs = [];
  user.msgs = [];
  user.ws.send(JSON.stringify({ type: 'message', catId: XIAOBA_ID, content: 'hello xiaoba p2p' }));
  let ok = await waitFor(() => xiaoba.msgs.some(m => m.kind === 'msg' && m.text === 'hello xiaoba p2p'), 3000);
  if (ok) {
    pass('XiaoBa received P2P');
    const m = xiaoba.msgs.find(m => m.text === 'hello xiaoba p2p');
    xiaoba.ws.send(JSON.stringify({ type: 'send', topic: m.topic, text: 'xiaoba reply ok' }));
    ok = await waitFor(() => user.msgs.some(m => m.content === 'xiaoba reply ok'), 3000);
    if (ok) pass('User received XiaoBa reply'); else fail('User received XiaoBa reply', 'timeout');
  } else fail('XiaoBa received P2P', 'timeout');

  // Phase 3: P2P user -> ergoz
  log('TEST', '--- Phase 3: P2P user -> ErGoz ---');
  ergoz.msgs = [];
  user.msgs = [];
  user.ws.send(JSON.stringify({ type: 'message', catId: ERGOZ_ID, content: 'hello ergoz p2p' }));
  ok = await waitFor(() => ergoz.msgs.some(m => m.kind === 'msg' && m.text === 'hello ergoz p2p'), 3000);
  if (ok) {
    pass('ErGoz received P2P');
    const m = ergoz.msgs.find(m => m.text === 'hello ergoz p2p');
    ergoz.ws.send(JSON.stringify({ type: 'send', topic: m.topic, text: 'ergoz reply ok' }));
    ok = await waitFor(() => user.msgs.some(m => m.content === 'ergoz reply ok'), 3000);
    if (ok) pass('User received ErGoz reply'); else fail('User received ErGoz reply', 'timeout');
  } else fail('ErGoz received P2P', 'timeout');

  // Phase 4: Group broadcast
  log('TEST', '--- Phase 4: Group broadcast ---');
  xiaoba.msgs = [];
  ergoz.msgs = [];
  user.msgs = [];
  user.ws.send(JSON.stringify({ type: 'group_message', groupId: GROUP_ID, content: 'group test from user' }));
  await wait(500);
  if (xiaoba.msgs.some(m => m.kind === 'msg' && m.isGroup && m.text.includes('group test'))) pass('XiaoBa got group msg from user');
  else fail('XiaoBa got group msg from user', 'not received');
  if (ergoz.msgs.some(m => m.kind === 'msg' && m.isGroup && m.text.includes('group test'))) pass('ErGoz got group msg from user');
  else fail('ErGoz got group msg from user', 'not received');

  // Cat replies to group
  xiaoba.msgs = [];
  ergoz.msgs = [];
  xiaoba.ws.send(JSON.stringify({ type: 'send', topic: 'grp_' + GROUP_ID, text: 'xiaoba group reply' }));
  await wait(500);
  if (ergoz.msgs.some(m => m.kind === 'grp' && m.text.includes('xiaoba group reply'))) pass('ErGoz sees XiaoBa group reply');
  else fail('ErGoz sees XiaoBa group reply', 'not received');

  ergoz.msgs = [];
  xiaoba.msgs = [];
  ergoz.ws.send(JSON.stringify({ type: 'send', topic: 'grp_' + GROUP_ID, text: 'ergoz group reply' }));
  await wait(500);
  if (xiaoba.msgs.some(m => m.kind === 'grp' && m.text.includes('ergoz group reply'))) pass('XiaoBa sees ErGoz group reply');
  else fail('XiaoBa sees ErGoz group reply', 'not received');

  // Phase 5: Capabilities
  log('TEST', '--- Phase 5: Capabilities ---');
  xiaoba.ws.send(JSON.stringify({ type: 'declare_capabilities', capabilities: [
    { name: 'paper_reading', category: 'research', description: 'Read papers' },
    { name: 'lit_review', category: 'research', description: 'Literature review' },
  ]}));
  ergoz.ws.send(JSON.stringify({ type: 'declare_capabilities', capabilities: [
    { name: 'code_review', category: 'coding', description: 'Code review' },
    { name: 'frontend', category: 'coding', description: 'Frontend dev' },
  ]}));
  await wait(500);
  const xCaps = await httpGet('http://localhost:3000/api/capabilities/cat/' + XIAOBA_ID);
  const eCaps = await httpGet('http://localhost:3000/api/capabilities/cat/' + ERGOZ_ID);
  const xLen = Array.isArray(xCaps) ? xCaps.length : (xCaps?.capabilities?.length || 0);
  const eLen = Array.isArray(eCaps) ? eCaps.length : (eCaps?.capabilities?.length || 0);
  if (xLen === 2) pass('XiaoBa capabilities registered'); else fail('XiaoBa capabilities', 'got ' + xLen);
  if (eLen === 2) pass('ErGoz capabilities registered'); else fail('ErGoz capabilities', 'got ' + eLen);

  // Summary
  log('TEST', '');
  log('TEST', '========== Results ==========');
  const p = results.filter(r => r.ok).length;
  const f = results.filter(r => !r.ok).length;
  results.forEach(r => process.stdout.write('  ' + (r.ok ? 'PASS' : 'FAIL') + ' ' + r.name + (r.reason ? ' (' + r.reason + ')' : '') + '\n'));
  process.stdout.write('\n  Total: ' + results.length + ' | Pass: ' + p + ' | Fail: ' + f + '\n\n');

  xiaoba.ws.close(); ergoz.ws.close(); user.ws.close();
  process.exit(f > 0 ? 1 : 0);
}

run().catch(e => { console.error(e); process.exit(1); });
