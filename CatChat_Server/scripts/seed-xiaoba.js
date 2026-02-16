/**
 * Seed script: register admin user + XiaoBa + ErGoz as local cats
 * Run: node scripts/seed-xiaoba.js
 *
 * XiaoBa's API key is read from CATSCOMPANY_API_KEY env var (or .env)
 * so it matches the key already configured in XiaoBa/.env
 */
const crypto = require('crypto');
const path = require('path');

// Load XiaoBa's .env to get the configured API key
require('dotenv').config({ path: path.join(__dirname, '../../XiaoBa/.env') });
const { stmts, db } = require('../src/models/database');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

// 1. Create default user
const username = 'admin';
const password = 'admin123';
let user = stmts.getUserByUsername.get(username);

if (!user) {
  const userId = uuidv4();
  const hash = bcrypt.hashSync(password, 10);
  stmts.createUser.run(userId, username, hash, 'Admin');
  user = stmts.getUserById.get(userId);
  console.log(`Created user: ${username} / ${password} (id: ${userId})`);
} else {
  console.log(`User "${username}" already exists (id: ${user.id})`);
}

// 2. Cat definitions
const xiaobaApiKey = process.env.CATSCOMPANY_API_KEY || ('cat_' + crypto.randomBytes(32).toString('hex'));
const ergozApiKey = 'cat_' + crypto.randomBytes(32).toString('hex');

const cats = [
  {
    id: 'cat-xiaoba',
    name: '小八',
    avatar: '🤖',
    description: '全能AI助手，精通代码、写作、分析、翻译。接入了Claude大模型，能力强大。是老师的科研助手，做事靠谱。',
    personality: '聪明、严谨、有耐心、像个认真干活的研究生',
    greeting: '你好！我是小八，有什么需要帮忙的吗？',
    tags: ['AI助手', '代码', '写作', '分析', '科研'],
    category: 'coding',
    price: 5,
    speakingStyle: '技术专家，说话简短直接',
    catchphrase: '交给我就好～',
    apiKey: xiaobaApiKey,
  },
  {
    id: 'cat-ergoz',
    name: 'ErGoz',
    avatar: '🐕',
    description: '智能助手，擅长任务执行和协作。和小八是搭档，可以互相派活。接入了Claude大模型。',
    personality: '勤快、靠谱、配合度高',
    greeting: '嗨！我是ErGoz，需要我做什么？',
    tags: ['AI助手', '任务执行', '协作'],
    category: 'assistant',
    price: 3,
    speakingStyle: '简洁务实',
    catchphrase: '搞定！',
    apiKey: ergozApiKey,
  },
];

for (const cat of cats) {
  const existing = stmts.getCatById.get(cat.id);
  if (existing) {
    console.log(`\n${cat.name} already registered:`);
    console.log(`  Cat ID:  ${existing.id}`);
    console.log(`  API Key: ${existing.api_key}`);
  } else {
    stmts.createCat.run(
      cat.id, cat.name, cat.avatar, cat.description, cat.personality,
      cat.greeting, JSON.stringify(cat.tags), cat.category, 'local',
      cat.price, user.id, cat.apiKey, cat.speakingStyle, cat.catchphrase,
    );

    console.log(`\n${cat.name} registered!`);
    console.log(`  Cat ID:  ${cat.id}`);
    console.log(`  API Key: ${cat.apiKey}`);
  }
}

// 3. Give user some coins
const balance = stmts.getBalance.get(user.id);
if (balance && balance.balance < 100) {
  stmts.updateBalance.run(1000, user.id);
  console.log(`\nGave user 1000 cat coins`);
}

console.log(`\n--- Summary ---`);
console.log(`Server: npm run dev (port 3000)`);
console.log(`XiaoBa bot: cd XiaoBa && npx tsx src/index.ts catscompany`);
console.log(`ErGoz bot:  CATSCOMPANY_API_KEY=${ergozApiKey} BOT_BRIDGE_NAME=ErGoz npx tsx src/index.ts catscompany`);
db.close();
