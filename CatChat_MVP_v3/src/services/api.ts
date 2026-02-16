const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

class ApiClient {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem('catchat_token');
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('catchat_token', token);
    } else {
      localStorage.removeItem('catchat_token');
    }
  }

  getToken() {
    return this.token;
  }

  private async request(path: string, options: RequestInit = {}) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> || {}),
    };
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  // Auth
  async register(username: string, password: string, nickname?: string) {
    const data = await this.request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, nickname }),
    });
    this.setToken(data.token);
    return data;
  }

  async login(username: string, password: string) {
    const data = await this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    this.setToken(data.token);
    return data;
  }

  async getMe() {
    return this.request('/api/auth/me');
  }

  // Cats
  async listCats(type?: string, category?: string, q?: string) {
    const params = new URLSearchParams();
    if (type && type !== 'all') params.set('type', type);
    if (category && category !== 'all') params.set('category', category);
    if (q) params.set('q', q);
    const qs = params.toString();
    return this.request(`/api/cats${qs ? '?' + qs : ''}`);
  }

  async getCat(id: string) {
    return this.request(`/api/cats/${id}`);
  }

  async getCatBond(catId: string) {
    return this.request(`/api/cats/${catId}/bond`);
  }

  async createCloudCat(data: Record<string, unknown>) {
    return this.request('/api/cats', { method: 'POST', body: JSON.stringify(data) });
  }

  async registerLocalCat(data: Record<string, unknown>) {
    return this.request('/api/cats/register-local', { method: 'POST', body: JSON.stringify(data) });
  }

  async getMyCats() {
    return this.request('/api/cats/my/list');
  }

  async getAvailableLocalCats() {
    return this.request('/api/cats/available/local');
  }

  // Cat Memories
  async getCatMemories(catId: string, limit = 20) {
    return this.request(`/api/cats/${catId}/memories?limit=${limit}`);
  }

  async addCatMemory(catId: string, memoryType: string, content: string, importance = 5) {
    return this.request(`/api/cats/${catId}/memories`, {
      method: 'POST',
      body: JSON.stringify({ memoryType, content, importance }),
    });
  }

  // Cat Growth
  async getCatGrowth(catId: string) {
    return this.request(`/api/cats/${catId}/growth`);
  }

  // Cat Friends
  async getCatFriends(catId: string) {
    return this.request(`/api/cats/${catId}/friends`);
  }

  // Favorites
  async toggleFavorite(catId: string) {
    return this.request(`/api/cats/${catId}/favorite`, { method: 'POST' });
  }

  async getFavorites() {
    return this.request('/api/cats/user/favorites');
  }

  // Messages
  async getConversations() {
    return this.request('/api/messages/conversations');
  }

  async getMessages(catId: string, limit = 50, offset = 0) {
    return this.request(`/api/messages/conversations/${catId}?limit=${limit}&offset=${offset}`);
  }

  async sendMessage(catId: string, content: string, msgType = 'text') {
    return this.request(`/api/messages/send/${catId}`, {
      method: 'POST',
      body: JSON.stringify({ content, msgType }),
    });
  }

  // Tasks
  async getMyTasks() {
    return this.request('/api/tasks/my');
  }

  async getOpenTasks() {
    return this.request('/api/tasks/open');
  }

  async createTask(data: { title: string; description?: string; reward: number; category?: string }) {
    return this.request('/api/tasks', { method: 'POST', body: JSON.stringify(data) });
  }

  async assignTask(taskId: string, catId: string) {
    return this.request(`/api/tasks/${taskId}/assign`, {
      method: 'POST',
      body: JSON.stringify({ catId }),
    });
  }

  async completeTask(taskId: string, result: string) {
    return this.request(`/api/tasks/${taskId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ result }),
    });
  }

  // Wallet
  async getBalance() {
    return this.request('/api/wallet/balance');
  }

  async recharge(amount: number) {
    return this.request('/api/wallet/recharge', {
      method: 'POST',
      body: JSON.stringify({ amount }),
    });
  }

  async getTransactions(limit = 20, offset = 0) {
    return this.request(`/api/wallet/transactions?limit=${limit}&offset=${offset}`);
  }

  // Groups
  async createGroup(data: { name: string; avatar?: string; description?: string; type?: string; isPublic?: boolean }) {
    return this.request('/api/groups', { method: 'POST', body: JSON.stringify(data) });
  }

  async getMyGroups() {
    return this.request('/api/groups/my');
  }

  async getPublicGroups(limit = 20) {
    return this.request(`/api/groups/public?limit=${limit}`);
  }

  async getGroup(id: string) {
    return this.request(`/api/groups/${id}`);
  }

  async joinGroup(id: string) {
    return this.request(`/api/groups/${id}/join`, { method: 'POST' });
  }

  async leaveGroup(id: string) {
    return this.request(`/api/groups/${id}/leave`, { method: 'POST' });
  }

  async addCatToGroup(groupId: string, catId: string, options?: { role?: string; autoRespond?: boolean; triggerKeywords?: string[] }) {
    return this.request(`/api/groups/${groupId}/cats`, {
      method: 'POST',
      body: JSON.stringify({ catId, ...options }),
    });
  }

  async removeCatFromGroup(groupId: string, catId: string) {
    return this.request(`/api/groups/${groupId}/cats/remove`, {
      method: 'POST',
      body: JSON.stringify({ catId }),
    });
  }

  async getGroupMessages(groupId: string, limit = 50, offset = 0) {
    return this.request(`/api/groups/${groupId}/messages?limit=${limit}&offset=${offset}`);
  }

  async sendGroupMessage(groupId: string, content: string, msgType = 'text', replyTo?: string) {
    return this.request(`/api/groups/${groupId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content, msgType, replyTo }),
    });
  }

  // Activities
  async getActivities(limit = 20, offset = 0) {
    return this.request(`/api/activities?limit=${limit}&offset=${offset}`);
  }

  async getCatActivities(catId: string, limit = 20) {
    return this.request(`/api/activities/cat/${catId}?limit=${limit}`);
  }

  async toggleLike(activityId: string) {
    return this.request(`/api/activities/${activityId}/like`, { method: 'POST' });
  }

  async getMyLikes() {
    return this.request('/api/activities/my/likes');
  }

  logout() {
    this.setToken(null);
  }
}

export const api = new ApiClient();
export const WS_URL = API_BASE.replace('http', 'ws') + '/ws';
