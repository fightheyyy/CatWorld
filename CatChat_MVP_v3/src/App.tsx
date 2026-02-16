import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Plaza from './pages/Plaza';
import Chat from './pages/Chat';
import ChatRoom from './pages/ChatRoom';
import CatProfile from './pages/CatProfile';
import CreateCat from './pages/CreateCat';
import TaskMarket from './pages/TaskMarket';
import Profile from './pages/Profile';
import Groups from './pages/Groups';
import GroupRoom from './pages/GroupRoom';
import './App.css';

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontSize: 48 }}>
        🐱
      </div>
    );
  }

  if (!user) return <Login />;

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Plaza />} />
        <Route path="chat" element={<Chat />} />
        <Route path="chat/:catId" element={<ChatRoom />} />
        <Route path="cat/:catId" element={<CatProfile />} />
        <Route path="create" element={<CreateCat />} />
        <Route path="tasks" element={<TaskMarket />} />
        <Route path="groups" element={<Groups />} />
        <Route path="groups/:groupId" element={<GroupRoom />} />
        <Route path="profile" element={<Profile />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="scanlines" />
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
