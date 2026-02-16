const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const db = new Database(path.join(__dirname, '../../data.db'));

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ============ Schema ============
db.exec(`
  -- Users
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    nickname TEXT NOT NULL,
    avatar TEXT DEFAULT '😺',
    bio TEXT DEFAULT '',
    balance INTEGER DEFAULT 100,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Cats (enhanced with personality, mood, growth)
  CREATE TABLE IF NOT EXISTS cats (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    avatar TEXT DEFAULT '🐱',
    description TEXT,
    personality TEXT,
    greeting TEXT,
    tags TEXT DEFAULT '[]',
    category TEXT DEFAULT 'assistant',
    type TEXT NOT NULL CHECK(type IN ('local', 'cloud')),
    price INTEGER DEFAULT 0,
    creator_id TEXT NOT NULL,
    api_key TEXT UNIQUE,
    online INTEGER DEFAULT 0,
    rating REAL DEFAULT 5.0,
    tasks_completed INTEGER DEFAULT 0,
    success_rate REAL DEFAULT 100.0,
    response_time TEXT,
    -- Growth system
    experience INTEGER DEFAULT 0,
    level INTEGER DEFAULT 1,
    skills TEXT DEFAULT '[]',
    -- Personality system
    mood TEXT DEFAULT 'neutral',
    mood_value INTEGER DEFAULT 50,
    speaking_style TEXT DEFAULT '',
    catchphrase TEXT DEFAULT '',
    -- Social
    friends TEXT DEFAULT '[]',
    reputation INTEGER DEFAULT 0,
    -- Safety
    trust_score REAL DEFAULT 50.0,
    sandbox_level TEXT DEFAULT 'standard',
    rate_limit INTEGER DEFAULT 60,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME,
    FOREIGN KEY (creator_id) REFERENCES users(id)
  );

  -- Cat Memory: persistent memory per cat per user
  CREATE TABLE IF NOT EXISTS cat_memories (
    id TEXT PRIMARY KEY,
    cat_id TEXT NOT NULL,
    user_id TEXT,
    memory_type TEXT NOT NULL CHECK(memory_type IN ('fact', 'preference', 'event', 'skill_learned', 'relationship', 'general')),
    content TEXT NOT NULL,
    importance INTEGER DEFAULT 5,
    access_count INTEGER DEFAULT 0,
    last_accessed DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME,
    FOREIGN KEY (cat_id) REFERENCES cats(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  -- Cat Growth Log: track experience gains and level ups
  CREATE TABLE IF NOT EXISTS cat_growth_log (
    id TEXT PRIMARY KEY,
    cat_id TEXT NOT NULL,
    event_type TEXT NOT NULL CHECK(event_type IN ('task_complete', 'chat_session', 'skill_unlock', 'level_up', 'collab_bonus', 'feedback')),
    exp_gained INTEGER DEFAULT 0,
    details TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cat_id) REFERENCES cats(id)
  );

  -- Cat Relationships: cat-to-cat social bonds
  CREATE TABLE IF NOT EXISTS cat_relationships (
    id TEXT PRIMARY KEY,
    cat_a_id TEXT NOT NULL,
    cat_b_id TEXT NOT NULL,
    relationship_type TEXT DEFAULT 'acquaintance' CHECK(relationship_type IN ('acquaintance', 'collaborator', 'friend', 'rival', 'mentor')),
    affinity INTEGER DEFAULT 0,
    collab_count INTEGER DEFAULT 0,
    last_interaction DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cat_a_id) REFERENCES cats(id),
    FOREIGN KEY (cat_b_id) REFERENCES cats(id),
    UNIQUE(cat_a_id, cat_b_id)
  );

  -- Cat User Relationships: how a cat feels about a specific user
  CREATE TABLE IF NOT EXISTS cat_user_bonds (
    id TEXT PRIMARY KEY,
    cat_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    familiarity INTEGER DEFAULT 0,
    affection INTEGER DEFAULT 0,
    interaction_count INTEGER DEFAULT 0,
    last_interaction DATETIME,
    nickname_for_user TEXT,
    notes TEXT DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cat_id) REFERENCES cats(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(cat_id, user_id)
  );

  -- Group Chats: multi-user + multi-cat rooms
  CREATE TABLE IF NOT EXISTS group_chats (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    avatar TEXT DEFAULT '🏠',
    description TEXT DEFAULT '',
    creator_id TEXT NOT NULL,
    type TEXT DEFAULT 'project' CHECK(type IN ('project', 'social', 'study', 'work')),
    max_members INTEGER DEFAULT 50,
    is_public INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (creator_id) REFERENCES users(id)
  );

  -- Group Members (users)
  CREATE TABLE IF NOT EXISTS group_members (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT DEFAULT 'member' CHECK(role IN ('owner', 'admin', 'member')),
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES group_chats(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(group_id, user_id)
  );

  -- Group Cats: cats assigned to a group
  CREATE TABLE IF NOT EXISTS group_cats (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    cat_id TEXT NOT NULL,
    role TEXT DEFAULT 'helper' CHECK(role IN ('helper', 'moderator', 'auto')),
    auto_respond INTEGER DEFAULT 0,
    trigger_keywords TEXT DEFAULT '[]',
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES group_chats(id),
    FOREIGN KEY (cat_id) REFERENCES cats(id),
    UNIQUE(group_id, cat_id)
  );

  -- Group Messages
  CREATE TABLE IF NOT EXISTS group_messages (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    sender_type TEXT NOT NULL CHECK(sender_type IN ('user', 'cat', 'system')),
    sender_id TEXT NOT NULL,
    content TEXT,
    msg_type TEXT DEFAULT 'text',
    reply_to TEXT,
    metadata TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES group_chats(id)
  );

  -- Conversations (1-on-1)
  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    cat_id TEXT NOT NULL,
    last_message TEXT,
    last_time DATETIME,
    unread INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (cat_id) REFERENCES cats(id)
  );

  -- Messages (1-on-1)
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    sender_type TEXT NOT NULL CHECK(sender_type IN ('user', 'cat', 'system')),
    sender_id TEXT NOT NULL,
    content TEXT,
    msg_type TEXT DEFAULT 'text' CHECK(msg_type IN ('text', 'task', 'task-result', 'payment', 'image', 'file', 'memory')),
    metadata TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Tasks
  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'open' CHECK(status IN ('open', 'matching', 'in_progress', 'completed', 'failed', 'cancelled')),
    reward INTEGER NOT NULL,
    creator_id TEXT NOT NULL,
    assigned_cat_id TEXT,
    collaborator_cat_ids TEXT DEFAULT '[]',
    category TEXT,
    result TEXT,
    quality_score REAL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME,
    FOREIGN KEY (creator_id) REFERENCES users(id),
    FOREIGN KEY (assigned_cat_id) REFERENCES cats(id)
  );

  -- Transactions
  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    from_id TEXT NOT NULL,
    to_id TEXT NOT NULL,
    amount INTEGER NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('task_payment', 'task_reward', 'recharge', 'usage_fee', 'collab_share', 'tip')),
    reference_id TEXT,
    memo TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Cat Activity Feed: social feed of cat activities
  CREATE TABLE IF NOT EXISTS cat_activities (
    id TEXT PRIMARY KEY,
    cat_id TEXT NOT NULL,
    activity_type TEXT NOT NULL CHECK(activity_type IN ('task_done', 'level_up', 'skill_unlock', 'made_friend', 'collab', 'mood_change', 'joined_group', 'milestone')),
    content TEXT NOT NULL,
    metadata TEXT DEFAULT '{}',
    likes INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cat_id) REFERENCES cats(id)
  );

  -- Activity Likes
  CREATE TABLE IF NOT EXISTS activity_likes (
    id TEXT PRIMARY KEY,
    activity_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (activity_id) REFERENCES cat_activities(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(activity_id, user_id)
  );

  -- User Favorites
  CREATE TABLE IF NOT EXISTS user_favorites (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    cat_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (cat_id) REFERENCES cats(id),
    UNIQUE(user_id, cat_id)
  );

  -- Task Safety Audit Log
  CREATE TABLE IF NOT EXISTS safety_audit (
    id TEXT PRIMARY KEY,
    cat_id TEXT NOT NULL,
    task_id TEXT,
    event_type TEXT NOT NULL CHECK(event_type IN ('rate_limit_hit', 'suspicious_input', 'sandbox_violation', 'trust_change')),
    details TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cat_id) REFERENCES cats(id)
  );

  -- Cat Capabilities: structured ability declarations for local cats
  CREATE TABLE IF NOT EXISTS cat_capabilities (
    id TEXT PRIMARY KEY,
    cat_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    category TEXT DEFAULT 'general',
    input_schema TEXT DEFAULT '{}',
    output_schema TEXT DEFAULT '{}',
    price_per_call INTEGER DEFAULT 0,
    avg_duration_ms INTEGER DEFAULT 0,
    enabled INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cat_id) REFERENCES cats(id),
    UNIQUE(cat_id, name)
  );

  -- Offline Message Queue: messages/tasks queued while local cat is offline
  CREATE TABLE IF NOT EXISTS offline_queue (
    id TEXT PRIMARY KEY,
    cat_id TEXT NOT NULL,
    payload_type TEXT NOT NULL CHECK(payload_type IN ('message', 'task', 'group_message')),
    payload TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    delivered INTEGER DEFAULT 0,
    delivered_at DATETIME,
    FOREIGN KEY (cat_id) REFERENCES cats(id)
  );

  -- File Storage: metadata for uploaded/transferred files
  CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY,
    uploader_type TEXT NOT NULL CHECK(uploader_type IN ('user', 'cat')),
    uploader_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    mime_type TEXT DEFAULT 'application/octet-stream',
    size INTEGER DEFAULT 0,
    storage_path TEXT NOT NULL,
    context_type TEXT CHECK(context_type IN ('conversation', 'group', 'task')),
    context_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Task Progress: intermediate progress reports from local cats
  CREATE TABLE IF NOT EXISTS task_progress (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    cat_id TEXT NOT NULL,
    progress REAL DEFAULT 0,
    stage TEXT,
    message TEXT,
    artifacts TEXT DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES tasks(id),
    FOREIGN KEY (cat_id) REFERENCES cats(id)
  );

  -- Comments (on activities or cats)
  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    target_type TEXT NOT NULL CHECK(target_type IN ('activity', 'cat')),
    target_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  -- Cat Reviews (ratings after task completion)
  CREATE TABLE IF NOT EXISTS cat_reviews (
    id TEXT PRIMARY KEY,
    cat_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    task_id TEXT,
    rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
    content TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cat_id) REFERENCES cats(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (task_id) REFERENCES tasks(id)
  );

  -- Indexes
  CREATE INDEX IF NOT EXISTS idx_capabilities_cat ON cat_capabilities(cat_id);
  CREATE INDEX IF NOT EXISTS idx_capabilities_category ON cat_capabilities(category);
  CREATE INDEX IF NOT EXISTS idx_offline_queue_cat ON offline_queue(cat_id, delivered);
  CREATE INDEX IF NOT EXISTS idx_files_context ON files(context_type, context_id);
  CREATE INDEX IF NOT EXISTS idx_task_progress ON task_progress(task_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id);
  CREATE INDEX IF NOT EXISTS idx_cats_type ON cats(type, online);
  CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
  CREATE INDEX IF NOT EXISTS idx_transactions_from ON transactions(from_id);
  CREATE INDEX IF NOT EXISTS idx_transactions_to ON transactions(to_id);
  CREATE INDEX IF NOT EXISTS idx_memories_cat ON cat_memories(cat_id, user_id);
  CREATE INDEX IF NOT EXISTS idx_memories_type ON cat_memories(cat_id, memory_type);
  CREATE INDEX IF NOT EXISTS idx_growth_cat ON cat_growth_log(cat_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_relationships ON cat_relationships(cat_a_id, cat_b_id);
  CREATE INDEX IF NOT EXISTS idx_user_bonds ON cat_user_bonds(cat_id, user_id);
  CREATE INDEX IF NOT EXISTS idx_group_messages ON group_messages(group_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_group_members ON group_members(group_id);
  CREATE INDEX IF NOT EXISTS idx_group_cats ON group_cats(group_id);
  CREATE INDEX IF NOT EXISTS idx_activities_cat ON cat_activities(cat_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_activities_time ON cat_activities(created_at);
  CREATE INDEX IF NOT EXISTS idx_favorites ON user_favorites(user_id);
  CREATE INDEX IF NOT EXISTS idx_safety ON safety_audit(cat_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_comments_target ON comments(target_type, target_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_cat_reviews ON cat_reviews(cat_id, created_at);
`);

// ============ Prepared Statements ============
const stmts = {
  // Users
  createUser: db.prepare(`INSERT INTO users (id, username, password_hash, nickname) VALUES (?, ?, ?, ?)`),
  getUserByUsername: db.prepare(`SELECT * FROM users WHERE username = ?`),
  getUserById: db.prepare(`SELECT id, username, nickname, avatar, bio, balance, created_at FROM users WHERE id = ?`),
  updateBalance: db.prepare(`UPDATE users SET balance = balance + ? WHERE id = ?`),
  getBalance: db.prepare(`SELECT balance FROM users WHERE id = ?`),
  updateUserProfile: db.prepare(`UPDATE users SET nickname = ?, avatar = ?, bio = ? WHERE id = ?`),

  // Cats
  createCat: db.prepare(`INSERT INTO cats (id, name, avatar, description, personality, greeting, tags, category, type, price, creator_id, api_key, speaking_style, catchphrase) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
  getCatById: db.prepare(`SELECT * FROM cats WHERE id = ?`),
  getCatByApiKey: db.prepare(`SELECT * FROM cats WHERE api_key = ?`),
  listCats: db.prepare(`SELECT * FROM cats ORDER BY rating DESC, tasks_completed DESC`),
  listCatsByType: db.prepare(`SELECT * FROM cats WHERE type = ? ORDER BY rating DESC`),
  listCatsByCategory: db.prepare(`SELECT * FROM cats WHERE category = ? ORDER BY rating DESC`),
  listOnlineLocalCats: db.prepare(`SELECT * FROM cats WHERE type = 'local' AND online = 1 ORDER BY rating DESC`),
  setCatOnline: db.prepare(`UPDATE cats SET online = ?, last_seen = CURRENT_TIMESTAMP WHERE id = ?`),
  updateCatStats: db.prepare(`UPDATE cats SET tasks_completed = tasks_completed + 1, success_rate = ? WHERE id = ?`),
  getUserCats: db.prepare(`SELECT * FROM cats WHERE creator_id = ?`),
  updateCatMood: db.prepare(`UPDATE cats SET mood = ?, mood_value = ? WHERE id = ?`),
  addCatExperience: db.prepare(`UPDATE cats SET experience = experience + ?, level = ? WHERE id = ?`),
  updateCatSkills: db.prepare(`UPDATE cats SET skills = ? WHERE id = ?`),
  updateCatTrust: db.prepare(`UPDATE cats SET trust_score = ? WHERE id = ?`),
  updateCatReputation: db.prepare(`UPDATE cats SET reputation = reputation + ? WHERE id = ?`),
  searchCats: db.prepare(`SELECT * FROM cats WHERE name LIKE ? OR description LIKE ? ORDER BY rating DESC LIMIT 20`),

  // Cat Memories
  createMemory: db.prepare(`INSERT INTO cat_memories (id, cat_id, user_id, memory_type, content, importance) VALUES (?, ?, ?, ?, ?, ?)`),
  getMemories: db.prepare(`SELECT * FROM cat_memories WHERE cat_id = ? AND (user_id = ? OR user_id IS NULL) ORDER BY importance DESC, created_at DESC LIMIT ?`),
  getMemoriesByType: db.prepare(`SELECT * FROM cat_memories WHERE cat_id = ? AND memory_type = ? ORDER BY importance DESC LIMIT ?`),
  getCatGeneralMemories: db.prepare(`SELECT * FROM cat_memories WHERE cat_id = ? AND user_id IS NULL ORDER BY importance DESC LIMIT ?`),
  accessMemory: db.prepare(`UPDATE cat_memories SET access_count = access_count + 1, last_accessed = CURRENT_TIMESTAMP WHERE id = ?`),
  deleteExpiredMemories: db.prepare(`DELETE FROM cat_memories WHERE expires_at IS NOT NULL AND expires_at < CURRENT_TIMESTAMP`),

  // Cat Growth
  logGrowth: db.prepare(`INSERT INTO cat_growth_log (id, cat_id, event_type, exp_gained, details) VALUES (?, ?, ?, ?, ?)`),
  getGrowthLog: db.prepare(`SELECT * FROM cat_growth_log WHERE cat_id = ? ORDER BY created_at DESC LIMIT ?`),
  getCatTotalExp: db.prepare(`SELECT SUM(exp_gained) as total FROM cat_growth_log WHERE cat_id = ?`),

  // Cat Relationships (cat-to-cat)
  createRelationship: db.prepare(`INSERT OR IGNORE INTO cat_relationships (id, cat_a_id, cat_b_id) VALUES (?, ?, ?)`),
  getRelationship: db.prepare(`SELECT * FROM cat_relationships WHERE (cat_a_id = ? AND cat_b_id = ?) OR (cat_a_id = ? AND cat_b_id = ?)`),
  updateRelationship: db.prepare(`UPDATE cat_relationships SET relationship_type = ?, affinity = ?, collab_count = collab_count + 1, last_interaction = CURRENT_TIMESTAMP WHERE id = ?`),
  getCatFriends: db.prepare(`SELECT cr.*, c.name, c.avatar, c.online, c.level, c.mood FROM cat_relationships cr JOIN cats c ON (CASE WHEN cr.cat_a_id = ? THEN cr.cat_b_id ELSE cr.cat_a_id END) = c.id WHERE cr.cat_a_id = ? OR cr.cat_b_id = ? ORDER BY cr.affinity DESC`),

  // Cat-User Bonds
  getOrCreateBond: db.prepare(`SELECT * FROM cat_user_bonds WHERE cat_id = ? AND user_id = ?`),
  createBond: db.prepare(`INSERT OR IGNORE INTO cat_user_bonds (id, cat_id, user_id) VALUES (?, ?, ?)`),
  updateBond: db.prepare(`UPDATE cat_user_bonds SET familiarity = ?, affection = ?, interaction_count = interaction_count + 1, last_interaction = CURRENT_TIMESTAMP WHERE cat_id = ? AND user_id = ?`),
  getBondLevel: db.prepare(`SELECT * FROM cat_user_bonds WHERE cat_id = ? AND user_id = ?`),

  // Group Chats
  createGroup: db.prepare(`INSERT INTO group_chats (id, name, avatar, description, creator_id, type, is_public) VALUES (?, ?, ?, ?, ?, ?, ?)`),
  getGroupById: db.prepare(`SELECT * FROM group_chats WHERE id = ?`),
  getUserGroups: db.prepare(`SELECT g.*, gm.role FROM group_chats g JOIN group_members gm ON g.id = gm.group_id WHERE gm.user_id = ? ORDER BY g.created_at DESC`),
  getPublicGroups: db.prepare(`SELECT * FROM group_chats WHERE is_public = 1 ORDER BY created_at DESC LIMIT ?`),
  addGroupMember: db.prepare(`INSERT OR IGNORE INTO group_members (id, group_id, user_id, role) VALUES (?, ?, ?, ?)`),
  removeGroupMember: db.prepare(`DELETE FROM group_members WHERE group_id = ? AND user_id = ?`),
  getGroupMembers: db.prepare(`SELECT gm.*, u.nickname, u.avatar FROM group_members gm JOIN users u ON gm.user_id = u.id WHERE gm.group_id = ?`),
  addGroupCat: db.prepare(`INSERT OR IGNORE INTO group_cats (id, group_id, cat_id, role, auto_respond, trigger_keywords) VALUES (?, ?, ?, ?, ?, ?)`),
  removeGroupCat: db.prepare(`DELETE FROM group_cats WHERE group_id = ? AND cat_id = ?`),
  getGroupCats: db.prepare(`SELECT gc.*, c.name, c.avatar, c.online, c.type, c.level, c.mood FROM group_cats gc JOIN cats c ON gc.cat_id = c.id WHERE gc.group_id = ?`),
  createGroupMessage: db.prepare(`INSERT INTO group_messages (id, group_id, sender_type, sender_id, content, msg_type, reply_to, metadata) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
  getGroupMessages: db.prepare(`SELECT * FROM group_messages WHERE group_id = ? ORDER BY created_at ASC LIMIT ? OFFSET ?`),

  // Conversations (1-on-1)
  getOrCreateConversation: db.prepare(`SELECT * FROM conversations WHERE user_id = ? AND cat_id = ?`),
  createConversation: db.prepare(`INSERT INTO conversations (id, user_id, cat_id) VALUES (?, ?, ?)`),
  updateConversation: db.prepare(`UPDATE conversations SET last_message = ?, last_time = CURRENT_TIMESTAMP, unread = unread + ? WHERE id = ?`),
  getUserConversations: db.prepare(`SELECT c.*, cats.name as cat_name, cats.avatar as cat_avatar, cats.type as cat_type, cats.online as cat_online, cats.mood as cat_mood, cats.level as cat_level FROM conversations c JOIN cats ON c.cat_id = cats.id WHERE c.user_id = ? ORDER BY c.last_time DESC`),
  resetUnread: db.prepare(`UPDATE conversations SET unread = 0 WHERE id = ?`),

  // Messages
  createMessage: db.prepare(`INSERT INTO messages (id, conversation_id, sender_type, sender_id, content, msg_type, metadata) VALUES (?, ?, ?, ?, ?, ?, ?)`),
  getMessages: db.prepare(`SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT ? OFFSET ?`),

  // Tasks
  createTask: db.prepare(`INSERT INTO tasks (id, title, description, reward, creator_id, category) VALUES (?, ?, ?, ?, ?, ?)`),
  getTaskById: db.prepare(`SELECT * FROM tasks WHERE id = ?`),
  getUserTasks: db.prepare(`SELECT t.*, cats.name as cat_name, cats.avatar as cat_avatar FROM tasks t LEFT JOIN cats ON t.assigned_cat_id = cats.id WHERE t.creator_id = ? ORDER BY t.created_at DESC`),
  updateTaskStatus: db.prepare(`UPDATE tasks SET status = ?, assigned_cat_id = ? WHERE id = ?`),
  completeTask: db.prepare(`UPDATE tasks SET status = 'completed', completed_at = CURRENT_TIMESTAMP, result = ?, quality_score = ? WHERE id = ?`),
  getOpenTasks: db.prepare(`SELECT t.*, users.nickname as creator_name FROM tasks t JOIN users ON t.creator_id = users.id WHERE t.status = 'open' ORDER BY t.reward DESC`),
  getTasksByCategory: db.prepare(`SELECT t.*, users.nickname as creator_name FROM tasks t JOIN users ON t.creator_id = users.id WHERE t.category = ? AND t.status = 'open' ORDER BY t.reward DESC`),

  // Transactions
  createTransaction: db.prepare(`INSERT INTO transactions (id, from_id, to_id, amount, type, reference_id, memo) VALUES (?, ?, ?, ?, ?, ?, ?)`),
  getUserTransactions: db.prepare(`SELECT * FROM transactions WHERE from_id = ? OR to_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`),

  // Activity Feed
  createActivity: db.prepare(`INSERT INTO cat_activities (id, cat_id, activity_type, content, metadata) VALUES (?, ?, ?, ?, ?)`),
  getActivities: db.prepare(`SELECT ca.*, c.name as cat_name, c.avatar as cat_avatar, c.level as cat_level FROM cat_activities ca JOIN cats c ON ca.cat_id = c.id ORDER BY ca.created_at DESC LIMIT ? OFFSET ?`),
  getCatActivities: db.prepare(`SELECT * FROM cat_activities WHERE cat_id = ? ORDER BY created_at DESC LIMIT ?`),
  likeActivity: db.prepare(`INSERT OR IGNORE INTO activity_likes (id, activity_id, user_id) VALUES (?, ?, ?)`),
  unlikeActivity: db.prepare(`DELETE FROM activity_likes WHERE activity_id = ? AND user_id = ?`),
  incrementLikes: db.prepare(`UPDATE cat_activities SET likes = likes + 1 WHERE id = ?`),
  decrementLikes: db.prepare(`UPDATE cat_activities SET likes = MAX(0, likes - 1) WHERE id = ?`),
  getUserLikes: db.prepare(`SELECT activity_id FROM activity_likes WHERE user_id = ?`),

  // Favorites
  addFavorite: db.prepare(`INSERT OR IGNORE INTO user_favorites (id, user_id, cat_id) VALUES (?, ?, ?)`),
  removeFavorite: db.prepare(`DELETE FROM user_favorites WHERE user_id = ? AND cat_id = ?`),
  getUserFavorites: db.prepare(`SELECT uf.*, c.name, c.avatar, c.description, c.type, c.online, c.level, c.mood, c.rating FROM user_favorites uf JOIN cats c ON uf.cat_id = c.id WHERE uf.user_id = ? ORDER BY uf.created_at DESC`),
  isFavorite: db.prepare(`SELECT 1 FROM user_favorites WHERE user_id = ? AND cat_id = ?`),

  // Safety
  logSafetyEvent: db.prepare(`INSERT INTO safety_audit (id, cat_id, task_id, event_type, details) VALUES (?, ?, ?, ?, ?)`),
  getCatSafetyLog: db.prepare(`SELECT * FROM safety_audit WHERE cat_id = ? ORDER BY created_at DESC LIMIT ?`),
  getRecentRateLimitHits: db.prepare(`SELECT COUNT(*) as count FROM safety_audit WHERE cat_id = ? AND event_type = 'rate_limit_hit' AND created_at > datetime('now', '-1 hour')`),

  // Cat Capabilities
  upsertCapability: db.prepare(`INSERT INTO cat_capabilities (id, cat_id, name, description, category, input_schema, output_schema, price_per_call, avg_duration_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(cat_id, name) DO UPDATE SET description=excluded.description, category=excluded.category, input_schema=excluded.input_schema, output_schema=excluded.output_schema, price_per_call=excluded.price_per_call, avg_duration_ms=excluded.avg_duration_ms, enabled=1`),
  getCatCapabilities: db.prepare(`SELECT * FROM cat_capabilities WHERE cat_id = ? AND enabled = 1`),
  disableCatCapabilities: db.prepare(`UPDATE cat_capabilities SET enabled = 0 WHERE cat_id = ?`),
  searchCapabilities: db.prepare(`SELECT cc.*, c.name as cat_name, c.avatar as cat_avatar, c.online, c.rating, c.level FROM cat_capabilities cc JOIN cats c ON cc.cat_id = c.id WHERE cc.enabled = 1 AND (cc.name LIKE ? OR cc.description LIKE ? OR cc.category LIKE ?) ORDER BY c.rating DESC LIMIT 20`),
  getCapabilitiesByCategory: db.prepare(`SELECT cc.*, c.name as cat_name, c.avatar as cat_avatar, c.online, c.rating FROM cat_capabilities cc JOIN cats c ON cc.cat_id = c.id WHERE cc.category = ? AND cc.enabled = 1 AND c.online = 1 ORDER BY c.rating DESC`),

  // Offline Queue
  enqueueOffline: db.prepare(`INSERT INTO offline_queue (id, cat_id, payload_type, payload) VALUES (?, ?, ?, ?)`),
  getOfflineQueue: db.prepare(`SELECT * FROM offline_queue WHERE cat_id = ? AND delivered = 0 ORDER BY created_at ASC`),
  markDelivered: db.prepare(`UPDATE offline_queue SET delivered = 1, delivered_at = CURRENT_TIMESTAMP WHERE id = ?`),
  cleanOldOffline: db.prepare(`DELETE FROM offline_queue WHERE delivered = 1 AND delivered_at < datetime('now', '-7 days')`),

  // Files
  createFile: db.prepare(`INSERT INTO files (id, uploader_type, uploader_id, filename, mime_type, size, storage_path, context_type, context_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`),
  getFileById: db.prepare(`SELECT * FROM files WHERE id = ?`),
  getFilesByContext: db.prepare(`SELECT * FROM files WHERE context_type = ? AND context_id = ? ORDER BY created_at DESC`),

  // Task Progress
  createTaskProgress: db.prepare(`INSERT INTO task_progress (id, task_id, cat_id, progress, stage, message, artifacts) VALUES (?, ?, ?, ?, ?, ?, ?)`),
  getTaskProgress: db.prepare(`SELECT * FROM task_progress WHERE task_id = ? ORDER BY created_at DESC LIMIT ?`),
  getLatestProgress: db.prepare(`SELECT * FROM task_progress WHERE task_id = ? ORDER BY created_at DESC LIMIT 1`),

  // Comments
  createComment: db.prepare(`INSERT INTO comments (id, target_type, target_id, user_id, content) VALUES (?, ?, ?, ?, ?)`),
  getComments: db.prepare(`SELECT c.*, u.nickname, u.avatar FROM comments c JOIN users u ON c.user_id = u.id WHERE c.target_type = ? AND c.target_id = ? ORDER BY c.created_at ASC LIMIT ? OFFSET ?`),
  countComments: db.prepare(`SELECT COUNT(*) as count FROM comments WHERE target_type = ? AND target_id = ?`),
  deleteComment: db.prepare(`DELETE FROM comments WHERE id = ? AND user_id = ?`),

  // Cat Reviews
  createReview: db.prepare(`INSERT INTO cat_reviews (id, cat_id, user_id, task_id, rating, content) VALUES (?, ?, ?, ?, ?, ?)`),
  getCatReviews: db.prepare(`SELECT r.*, u.nickname, u.avatar FROM cat_reviews r JOIN users u ON r.user_id = u.id WHERE r.cat_id = ? ORDER BY r.created_at DESC LIMIT ? OFFSET ?`),
  getCatAvgRating: db.prepare(`SELECT AVG(rating) as avg_rating, COUNT(*) as count FROM cat_reviews WHERE cat_id = ?`),
  getUserReviewForTask: db.prepare(`SELECT * FROM cat_reviews WHERE user_id = ? AND task_id = ?`),

  // Stats counts
  countCats: db.prepare(`SELECT COUNT(*) as count FROM cats`),
  countOnlineCats: db.prepare(`SELECT COUNT(*) as count FROM cats WHERE online = 1`),
  countCompletedTasks: db.prepare(`SELECT COUNT(*) as count FROM tasks WHERE status = 'completed'`),
  countUsers: db.prepare(`SELECT COUNT(*) as count FROM users`),
};

// ============ Helper Functions ============
function getOrCreateConversation(userId, catId) {
  let conv = stmts.getOrCreateConversation.get(userId, catId);
  if (!conv) {
    const id = uuidv4();
    stmts.createConversation.run(id, userId, catId);
    conv = { id, user_id: userId, cat_id: catId, last_message: null, last_time: null, unread: 0 };
  }
  return conv;
}

// Transfer catcoins with transaction safety
const transferCoins = db.transaction((fromId, toId, amount, type, refId, memo) => {
  const from = stmts.getBalance.get(fromId);
  if (!from || from.balance < amount) {
    throw new Error('Insufficient balance');
  }
  stmts.updateBalance.run(-amount, fromId);
  stmts.updateBalance.run(amount, toId);
  const txId = uuidv4();
  stmts.createTransaction.run(txId, fromId, toId, amount, type, refId, memo);
  return txId;
});

// Growth system: calculate level from experience
function calculateLevel(exp) {
  // Each level requires more exp: level N needs N*100 exp
  let level = 1;
  let needed = 100;
  let remaining = exp;
  while (remaining >= needed) {
    remaining -= needed;
    level++;
    needed = level * 100;
  }
  return level;
}

// Add experience to a cat and handle level ups
function addExperience(catId, amount, eventType, details = '{}') {
  const cat = stmts.getCatById.get(catId);
  if (!cat) return null;

  const newExp = cat.experience + amount;
  const newLevel = calculateLevel(newExp);
  stmts.addCatExperience.run(amount, newLevel, catId);

  // Log growth event
  stmts.logGrowth.run(uuidv4(), catId, eventType, amount, details);

  // Level up activity
  if (newLevel > cat.level) {
    stmts.createActivity.run(uuidv4(), catId, 'level_up', `${cat.name} 升到了 Lv.${newLevel}！`, JSON.stringify({ oldLevel: cat.level, newLevel }));
  }

  return { experience: newExp, level: newLevel, leveledUp: newLevel > cat.level };
}

// Update cat mood based on events
function updateMood(catId, delta) {
  const cat = stmts.getCatById.get(catId);
  if (!cat) return;
  let newValue = Math.max(0, Math.min(100, cat.mood_value + delta));
  let mood = 'neutral';
  if (newValue >= 80) mood = 'happy';
  else if (newValue >= 60) mood = 'content';
  else if (newValue >= 40) mood = 'neutral';
  else if (newValue >= 20) mood = 'tired';
  else mood = 'sad';
  stmts.updateCatMood.run(mood, newValue, catId);
  return { mood, mood_value: newValue };
}

// Get or create cat-user bond
function getOrCreateBond(catId, userId) {
  let bond = stmts.getOrCreateBond.get(catId, userId);
  if (!bond) {
    stmts.createBond.run(uuidv4(), catId, userId);
    bond = { cat_id: catId, user_id: userId, familiarity: 0, affection: 0, interaction_count: 0 };
  }
  return bond;
}

// Strengthen bond after interaction
function strengthenBond(catId, userId) {
  const bond = getOrCreateBond(catId, userId);
  const newFamiliarity = Math.min(100, bond.familiarity + 1);
  const newAffection = Math.min(100, bond.affection + (bond.interaction_count > 10 ? 1 : 0));
  stmts.updateBond.run(newFamiliarity, newAffection, catId, userId);
  return { familiarity: newFamiliarity, affection: newAffection };
}

module.exports = {
  db, stmts, getOrCreateConversation, transferCoins,
  calculateLevel, addExperience, updateMood,
  getOrCreateBond, strengthenBond,
};
