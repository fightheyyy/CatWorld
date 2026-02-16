import { getToast } from '../components/Toast';

const API_BASE = import.meta.env.VITE_API_URL || '';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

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

  private async request(path: string, options: RequestInit = {}, silent = false) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> || {}),
    };
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    let res: Response;
    try {
      res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    } catch {
      const msg = '网络连接失败，请检查网络';
      if (!silent) getToast()(msg, 'error');
      throw new ApiError(msg, 0);
    }

    let data;
    try {
      data = await res.json();
    } catch {
      const msg = '服务器返回异常';
      if (!silent) getToast()(msg, 'error');
      throw new ApiError(msg, res.status);
    }

    if (!res.ok) {
      const msg = data.error || (res.status >= 500 ? '服务器错误，请稍后重试' : '请求失败');
      if (res.status === 401) {
        this.setToken(null);
        if (!silent) getToast()('登录已过期，请重新登录', 'error');
      } else if (!silent) {
        getToast()(msg, 'error');
      }
      throw new ApiError(msg, res.status);
    }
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
  async listCats(type?: string, category?: string, q?: string, limit?: number, offset?: number) {
    const params = new URLSearchParams();
    if (type && type !== 'all') params.set('type', type);
    if (category && category !== 'all') params.set('category', category);
    if (q) params.set('q', q);
    if (limit) params.set('limit', String(limit));
    if (offset) params.set('offset', String(offset));
    const qs = params.toString();
    return this.request(`/api/cats${qs ? '?' + qs : ''}`);
  }

  async getCat(id: string) {
    return this.request(`/api/cats/${id}`);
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

  // Wallet
  async getBalance() {
    return this.request('/api/wallet/balance');
  }

  // Cats - extended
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

  async toggleFavorite(catId: string) {
    return this.request(`/api/cats/${catId}/favorite`, { method: 'POST' });
  }

  async getFavorites() {
    return this.request('/api/cats/user/favorites');
  }

  // Tasks
  async getMyTasks() {
    return this.request('/api/tasks/my');
  }

  async getOpenTasks() {
    return this.request('/api/tasks/open');
  }

  async createTask(data: { title: string; description: string; reward: number; category: string }) {
    return this.request('/api/tasks', { method: 'POST', body: JSON.stringify(data) });
  }

  async assignTask(taskId: string, catId: string) {
    return this.request(`/api/tasks/${taskId}/assign`, { method: 'POST', body: JSON.stringify({ catId }) });
  }

  // Wallet
  async recharge(amount: number) {
    return this.request('/api/wallet/recharge', { method: 'POST', body: JSON.stringify({ amount }) });
  }

  async getTransactions(limit = 20) {
    return this.request(`/api/wallet/transactions?limit=${limit}`);
  }

  // Groups
  async createGroup(data: { name: string; description: string; type: string; isPublic: boolean }) {
    return this.request('/api/groups', { method: 'POST', body: JSON.stringify(data) });
  }

  async getMyGroups() {
    return this.request('/api/groups/my');
  }

  async getPublicGroups() {
    return this.request('/api/groups/public');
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

  async addCatToGroup(groupId: string, catId: string) {
    return this.request(`/api/groups/${groupId}/cats`, { method: 'POST', body: JSON.stringify({ catId, autoRespond: true }) });
  }

  async getGroupMessages(groupId: string, limit = 50) {
    return this.request(`/api/groups/${groupId}/messages?limit=${limit}`);
  }

  async sendGroupMessage(groupId: string, content: string) {
    return this.request(`/api/groups/${groupId}/messages`, { method: 'POST', body: JSON.stringify({ content }) });
  }

  // User Profile
  async getUserProfile() {
    return this.request('/api/auth/me');
  }

  // Activities
  async getActivities(limit = 20) {
    return this.request(`/api/activities?limit=${limit}`);
  }

  async getCatActivities(catId: string, limit = 20) {
    return this.request(`/api/activities/cat/${catId}?limit=${limit}`);
  }

  async likeActivity(activityId: string) {
    return this.request(`/api/activities/${activityId}/like`, { method: 'POST' });
  }

  async getMyLikes() {
    return this.request('/api/activities/my/likes');
  }

  // Stats (public, no auth needed)
  async getStats() {
    return this.request('/api/stats', {}, true);
  }

  // Comments
  async getComments(targetType: string, targetId: string, limit = 20, offset = 0) {
    return this.request(`/api/comments/${targetType}/${targetId}?limit=${limit}&offset=${offset}`);
  }

  async postComment(targetType: string, targetId: string, content: string) {
    return this.request(`/api/comments/${targetType}/${targetId}`, { method: 'POST', body: JSON.stringify({ content }) });
  }

  async deleteComment(id: string) {
    return this.request(`/api/comments/${id}`, { method: 'DELETE' });
  }

  // Cat Reviews
  async getCatReviews(catId: string, limit = 20, offset = 0) {
    return this.request(`/api/reviews/${catId}?limit=${limit}&offset=${offset}`);
  }

  async postReview(catId: string, rating: number, content: string, taskId?: string) {
    return this.request(`/api/reviews/${catId}`, { method: 'POST', body: JSON.stringify({ rating, content, taskId }) });
  }

  logout() {
    this.setToken(null);
  }
}

export const api = new ApiClient();

// WebSocket URL: derive from API_BASE or use current host
const wsBase = API_BASE
  ? API_BASE.replace(/^http/, 'ws')
  : `ws://${window.location.hostname}:3000`;
export const WS_URL = `${wsBase}/ws`;
