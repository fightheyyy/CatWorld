import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './components/Toast'
import NavBar from './components/NavBar'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Plaza from './pages/Plaza'
import ChatRoom from './pages/ChatRoom'
import ChatList from './pages/ChatList'
import CatProfile from './pages/CatProfile'
import CreateCat from './pages/CreateCat'
import TaskMarket from './pages/TaskMarket'
import Profile from './pages/Profile'
import Groups from './pages/Groups'

function AppRoutes() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        background: '#0a0a1a',
        fontFamily: "'Press Start 2P', monospace",
        fontSize: 12,
        color: '#f0c040',
        gap: 12,
      }}>
        <span style={{ fontSize: 24 }}>🐱</span>
        LOADING...
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      {!user ? (
        <Route path="*" element={<Login />} />
      ) : (
        <>
          <Route path="/plaza" element={<><NavBar /><Plaza /></>} />
          <Route path="/chat" element={<><NavBar /><ChatList /></>} />
          <Route path="/chat/:catId" element={<><NavBar /><ChatRoom /></>} />
          <Route path="/cat/:catId" element={<><NavBar /><CatProfile /></>} />
          <Route path="/create" element={<><NavBar /><CreateCat /></>} />
          <Route path="/tasks" element={<><NavBar /><TaskMarket /></>} />
          <Route path="/profile" element={<><NavBar /><Profile /></>} />
          <Route path="/groups" element={<><NavBar /><Groups /></>} />
        </>
      )}
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
