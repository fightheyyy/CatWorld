/**
 * Rate Limit 中间件
 * 基于内存的滑动窗口限流，同时支持 HTTP API 和 WS 消息计数
 */

// 滑动窗口存储: key -> [timestamp, timestamp, ...]
const windows = new Map();

// 定期清理过期数据（每 5 分钟）
setInterval(() => {
  const now = Date.now();
  windows.forEach((hits, key) => {
    const filtered = hits.filter(t => now - t < 60000);
    if (filtered.length === 0) {
      windows.delete(key);
    } else {
      windows.set(key, filtered);
    }
  });
}, 5 * 60 * 1000);

/**
 * 检查并记录一次请求，返回是否超限
 * @param {string} key - 限流 key（如 ip、userId）
 * @param {number} limit - 窗口内最大请求数
 * @param {number} windowMs - 窗口时长（毫秒），默认 60s
 * @returns {{ limited: boolean, remaining: number, total: number }}
 */
function checkRate(key, limit, windowMs = 60000) {
  const now = Date.now();
  let hits = windows.get(key) || [];

  // 清除窗口外的记录
  hits = hits.filter(t => now - t < windowMs);
  hits.push(now);
  windows.set(key, hits);

  return {
    limited: hits.length > limit,
    remaining: Math.max(0, limit - hits.length),
    total: hits.length,
  };
}

/**
 * Express 中间件工厂
 * @param {object} opts
 * @param {number} opts.maxRequests - 窗口内最大请求数（默认 60）
 * @param {number} opts.windowMs - 窗口时长毫秒（默认 60000）
 * @param {function} opts.keyFn - 从 req 提取限流 key 的函数（默认用 IP）
 * @param {string} opts.message - 超限时的错误消息
 */
function rateLimitMiddleware(opts = {}) {
  const {
    maxRequests = 60,
    windowMs = 60000,
    keyFn = (req) => req.ip || req.socket.remoteAddress || 'unknown',
    message = 'Too many requests, please try again later',
  } = opts;

  return (req, res, next) => {
    const key = `http:${keyFn(req)}`;
    const result = checkRate(key, maxRequests, windowMs);

    // 设置标准 rate limit headers
    res.set('X-RateLimit-Limit', String(maxRequests));
    res.set('X-RateLimit-Remaining', String(result.remaining));

    if (result.limited) {
      res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ error: message });
    }

    next();
  };
}

/**
 * WS 消息限流检查
 * @param {string} connId - 连接标识（userId 或 catId）
 * @param {string} connType - 'user' 或 'cat'
 * @param {number} limit - 每分钟最大消息数（默认 30）
 * @returns {boolean} true = 被限流
 */
function checkWsRate(connId, connType, limit = 30) {
  const key = `ws:${connType}:${connId}`;
  const result = checkRate(key, limit);
  return result.limited;
}

module.exports = { rateLimitMiddleware, checkWsRate, checkRate };
