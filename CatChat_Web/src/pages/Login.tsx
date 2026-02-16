import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import CatSprite from '../components/CatSprite'
import './Login.css'

export default function Login() {
  const { login, register } = useAuth()
  const [isRegister, setIsRegister] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password.trim()) return
    setError('')
    setLoading(true)
    try {
      if (isRegister) {
        await register(username, password, nickname || username)
      } else {
        await login(username, password)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card pixel-window">
        <div className="login-header">
          <CatSprite color="orange" size={5} />
          <h1 className="login-title">CAT COMPANY</h1>
          <p className="login-subtitle">— THE FELINE TASK ECONOMY —</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <h2 className="form-title">{isRegister ? '▶ REGISTER' : '▶ LOGIN'}</h2>

          <div className="form-field">
            <label className="field-label">USERNAME</label>
            <input
              type="text"
              className="field-input"
              placeholder="输入用户名"
              value={username}
              onChange={e => setUsername(e.target.value)}
              autoComplete="username"
            />
          </div>

          {isRegister && (
            <div className="form-field">
              <label className="field-label">NICKNAME</label>
              <input
                type="text"
                className="field-input"
                placeholder="昵称（选填）"
                value={nickname}
                onChange={e => setNickname(e.target.value)}
              />
            </div>
          )}

          <div className="form-field">
            <label className="field-label">PASSWORD</label>
            <input
              type="password"
              className="field-input"
              placeholder="输入密码"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
            />
          </div>

          {error && <p className="login-error">⚠ {error}</p>}

          <button
            type="submit"
            className="pixel-btn login-btn"
            disabled={loading || !username.trim() || !password.trim()}
          >
            {loading ? '...' : (isRegister ? 'REGISTER ▶' : 'START ▶')}
          </button>

          <p className="login-switch">
            {isRegister ? '已有账号？' : '没有账号？'}
            <button type="button" onClick={() => { setIsRegister(!isRegister); setError('') }}>
              {isRegister ? '去登录' : '去注册'}
            </button>
          </p>
        </form>
      </div>
    </div>
  )
}
