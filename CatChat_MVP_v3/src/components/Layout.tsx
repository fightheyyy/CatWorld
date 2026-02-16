import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { Home, MessageCircle, ClipboardList, Users, User } from 'lucide-react';
import './Layout.css';

export default function Layout() {
  const location = useLocation();
  const hideTabBar = location.pathname.startsWith('/chat/') ||
    location.pathname.startsWith('/cat/') ||
    location.pathname.startsWith('/groups/');

  return (
    <div className="layout">
      <div className="layout-content">
        <Outlet />
      </div>
      {!hideTabBar && (
        <nav className="tab-bar">
          <NavLink to="/" className={({ isActive }) => `tab-item ${isActive ? 'active' : ''}`} end>
            <Home size={22} />
            <span>广场</span>
          </NavLink>
          <NavLink to="/chat" className={({ isActive }) => `tab-item ${isActive ? 'active' : ''}`}>
            <MessageCircle size={22} />
            <span>聊天</span>
          </NavLink>
          <NavLink to="/groups" className={({ isActive }) => `tab-item ${isActive ? 'active' : ''}`}>
            <Users size={22} />
            <span>群聊</span>
          </NavLink>
          <NavLink to="/tasks" className={({ isActive }) => `tab-item ${isActive ? 'active' : ''}`}>
            <ClipboardList size={22} />
            <span>任务</span>
          </NavLink>
          <NavLink to="/profile" className={({ isActive }) => `tab-item ${isActive ? 'active' : ''}`}>
            <User size={22} />
            <span>我的</span>
          </NavLink>
        </nav>
      )}
    </div>
  );
}
