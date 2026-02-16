const express = require('express');
const cors = require('cors');
const http = require('http');
const { URL } = require('url');
const { PORT } = require('./config');
const { setupWebSocket } = require('./ws/gateway');
const { setupBotAdapter, setupUploadRoute } = require('./ws/bot-adapter');

// Import routes
const authRoutes = require('./routes/auth');
const catRoutes = require('./routes/cats');
const messageRoutes = require('./routes/messages');
const taskRoutes = require('./routes/tasks');
const walletRoutes = require('./routes/wallet');
const groupRoutes = require('./routes/groups');
const activityRoutes = require('./routes/activities');
const fileRoutes = require('./routes/files');
const capabilityRoutes = require('./routes/capabilities');
const statsRoutes = require('./routes/stats');
const commentRoutes = require('./routes/comments');
const reviewRoutes = require('./routes/reviews');

const app = express();
const server = http.createServer(app);

const { rateLimitMiddleware } = require('./middleware/rateLimit');

// Middleware
app.use(cors());
app.use(express.json());

// Global rate limit: 120 requests per minute per IP
app.use(rateLimitMiddleware({ maxRequests: 120, windowMs: 60000 }));

// Stricter rate limit for auth endpoints (prevent brute force)
app.use('/api/auth', rateLimitMiddleware({
  maxRequests: 10,
  windowMs: 60000,
  keyFn: (req) => `auth:${req.ip || req.socket.remoteAddress}`,
  message: 'Too many auth attempts, please try again later',
}));

// Health check
app.get('/', (req, res) => {
  res.json({
    name: 'Cat Company API',
    version: '0.3.0',
    status: 'running',
    protocol: 'CatNest v0.3',
    features: ['memory', 'growth', 'social', 'groups', 'personality', 'safety', 'capabilities', 'file-transfer', 'offline-queue', 'task-progress'],
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/cats', catRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/capabilities', capabilityRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/reviews', reviewRoutes);

// WebSocket servers (both noServer: true)
const wss = setupWebSocket(server);
const botWss = setupBotAdapter(server);
setupUploadRoute(app);

// Manual upgrade routing — required because ws library doesn't support
// multiple WebSocket.Server instances with different paths on the same server.
server.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url, `http://${request.headers.host}`).pathname;

  if (pathname === '/ws') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else if (pathname === '/v0/channels') {
    botWss.handleUpgrade(request, socket, head, (ws) => {
      botWss.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

// Start server
server.listen(PORT, () => {
  console.log(`
  🐱 Cat Company Server v0.3.0

  HTTP API:    http://localhost:${PORT}
  WebSocket:   ws://localhost:${PORT}/ws
  Bot-SDK:     ws://localhost:${PORT}/v0/channels
  Protocol:    CatNest v0.3

  New in v0.3:
    - Cat Capability Declaration
    - Task Progress Reporting
    - File Transfer (upload/download)
    - Offline Message Queue
    - Group Chat for Local Cats
    - Task Reject/Negotiate
    - Bot-SDK Adapter (/v0/channels)
  `);
});
