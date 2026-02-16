import { useState, useEffect } from 'react'
import { useLocation, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'
import './NavBar.css'

export default function NavBar() {
  const location = useLocation()
  const { user, logout } = useAuth()
  const [balance, setBalance] = useState(user?.balance || 0)

  useEffect(() => {
    api.getBalance()
      .then(data => { if (data.balance != null) setBalance(data.balance) })
      .catch(() => {})
  }, [location.pathname])

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-logo">
        <span className="logo-icon">🐱</span>
        <span className="logo-text">CAT CO.</span>
      </Link>

      <div className="navbar-links">
        <Link to="/plaza" className={`nav-link ${location.pathname === '/plaza' ? 'active' : ''}`}>
          <span className="nav-icon">★</span>
          <span>Cat广场</span>
        </Link>
        <Link to="/chat" className={`nav-link ${location.pathname.startsWith('/chat') ? 'active' : ''}`}>
          <span className="nav-icon">▶</span>
          <span>聊天</span>
        </Link>
        <Link to="/tasks" className={`nav-link ${location.pathname === '/tasks' ? 'active' : ''}`}>
          <span className="nav-icon">◈</span>
          <span>任务</span>
        </Link>
        <Link to="/groups" className={`nav-link ${location.pathname.startsWith('/group') ? 'active' : ''}`}>
          <span className="nav-icon">◆</span>
          <span>群组</span>
        </Link>
      </div>

      <div className="navbar-right">
        <div className="coin-display">
          <span className="coin-sprite"></span>
          <span className="coin-amount">{balance.toLocaleString()}</span>
        </div>
        <Link to="/create" className="nav-create-btn" title="创建 Cat">+</Link>
        {user && (
          <div className="user-section">
            <Link to="/profile" className="user-avatar-small">{(user.nickname || user.username).slice(0, 2).toUpperCase()}</Link>
            <button className="logout-btn" onClick={logout}>EXIT</button>
          </div>
        )}
      </div>
    </nav>
  )
}
