import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import './Login.css';

export default function Login() {
  const { login, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) return;
    setError('');
    setLoading(true);
    try {
      if (isRegister) {
        await register(username, password, nickname || username);
      } else {
        await login(username, password);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-hero">
        <span className="login-logo">🐱</span>
        <h1>Cat Company</h1>
        <p>让每一只 Cat 都有自己的生活</p>
      </div>

      <form className="login-form" onSubmit={handleSubmit}>
        <h2>{isRegister ? '注册' : '登录'}</h2>

        <input
          type="text"
          placeholder="用户名"
          value={username}
          onChange={e => setUsername(e.target.value)}
          autoComplete="username"
        />

        {isRegister && (
          <input
            type="text"
            placeholder="昵称（选填）"
            value={nickname}
            onChange={e => setNickname(e.target.value)}
          />
        )}

        <input
          type="password"
          placeholder="密码"
          value={password}
          onChange={e => setPassword(e.target.value)}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
        />

        {error && <p className="login-error">{error}</p>}

        <button type="submit" className="login-btn" disabled={loading || !username.trim() || !password.trim()}>
          {loading ? '请稍候...' : (isRegister ? '注册并进入' : '登录')}
        </button>

        <p className="login-switch">
          {isRegister ? '已有账号？' : '没有账号？'}
          <button type="button" onClick={() => { setIsRegister(!isRegister); setError(''); }}>
            {isRegister ? '去登录' : '去注册'}
          </button>
        </p>
      </form>
    </div>
  );
}