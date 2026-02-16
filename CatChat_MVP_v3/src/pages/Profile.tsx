import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Cat, Coins, Award, BookOpen, Code, Terminal, LogOut, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import './Profile.css';

export default function Profile() {
  const navigate = useNavigate();
  const { user, logout, refreshUser } = useAuth();
  const [balance, setBalance] = useState(user?.balance || 0);
  const [myCatsCount, setMyCatsCount] = useState(0);
  const [favCount, setFavCount] = useState(0);
  const [groupCount, setGroupCount] = useState(0);

  useEffect(() => {
    api.getBalance().then(d => setBalance(d.balance)).catch(() => {});
    api.getMyCats().then(d => setMyCatsCount(d.cats?.length || 0)).catch(() => {});
    api.getFavorites().then(d => setFavCount(d.favorites?.length || 0)).catch(() => {});
    api.getMyGroups().then(d => setGroupCount(d.groups?.length || 0)).catch(() => {});
  }, []);

  const handleRecharge = async () => {
    try {
      const { balance: b } = await api.recharge(100);
      setBalance(b);
      refreshUser();
    } catch { /* ignore */ }
  };

  return (
    <div className="profile-page">
      <header className="my-header">
        <h1>我的</h1>
        <button className="settings-btn" onClick={logout}><LogOut size={20} /></button>
      </header>

      <div className="my-card">
        <div className="my-avatar">{user?.avatar || '😺'}</div>
        <div className="my-info">
          <h2>{user?.nickname || 'Cat Lover'}</h2>
          <p>@{user?.username}</p>
        </div>
      </div>

      <div className="my-wallet">
        <div className="wallet-header">
          <span className="wallet-label">猫猫币余额</span>
          <button className="recharge-btn" onClick={handleRecharge}>+100 充值</button>
        </div>
        <div className="wallet-amount">
          <span className="coin-emoji">🪙</span>
          <span className="amount">{balance}</span>
        </div>
      </div>

      <div className="my-menu">
        <div className="menu-item" onClick={() => navigate('/create')}>
          <Cat size={18} className="menu-icon" />
          <span>我创建的 Cat</span>
          <span className="menu-badge">{myCatsCount}</span>
          <ChevronRight size={16} className="menu-arrow" />
        </div>
        <div className="menu-item" onClick={() => navigate('/')}>
          <Award size={18} className="menu-icon" />
          <span>收藏的 Cat</span>
          <span className="menu-badge">{favCount}</span>
          <ChevronRight size={16} className="menu-arrow" />
        </div>
        <div className="menu-item" onClick={() => navigate('/tasks')}>
          <Coins size={18} className="menu-icon" />
          <span>我的任务</span>
          <ChevronRight size={16} className="menu-arrow" />
        </div>
        <div className="menu-item" onClick={() => navigate('/groups')}>
          <Users size={18} className="menu-icon" />
          <span>我的群聊</span>
          <span className="menu-badge">{groupCount}</span>
          <ChevronRight size={16} className="menu-arrow" />
        </div>
      </div>

      <div className="dev-section">
        <div className="dev-header">
          <Terminal size={16} />
          <span>开发者</span>
        </div>
        <div className="dev-card">
          <div className="dev-card-top">
            <Code size={20} className="dev-icon" />
            <div>
              <h3>接入本地 Cat</h3>
              <p>把你电脑上的 bot 变成社区里的一只 Cat</p>
            </div>
          </div>
          <div className="dev-code">
            <code>
              <span className="code-keyword">from</span> catchat <span className="code-keyword">import</span> CatClient{'\n'}
              {'\n'}
              cat = CatClient(api_key=<span className="code-string">"cat_xxx"</span>){'\n'}
              {'\n'}
              <span className="code-decorator">@cat.on_message</span>{'\n'}
              <span className="code-keyword">def</span> <span className="code-func">handle</span>(msg):{'\n'}
              {'    '}<span className="code-keyword">return</span> <span className="code-string">"喵～收到了！"</span>{'\n'}
              {'\n'}
              cat.run()
            </code>
          </div>
          <div className="dev-actions">
            <button className="dev-btn primary" onClick={() => navigate('/create')}>注册本地 Cat</button>
            <button className="dev-btn">查看文档</button>
          </div>
        </div>
      </div>

      <div className="my-menu" style={{ marginTop: 16 }}>
        <div className="menu-item">
          <BookOpen size={18} className="menu-icon" />
          <span>使用教程</span>
          <ChevronRight size={16} className="menu-arrow" />
        </div>
      </div>

      <div className="my-footer">
        <p>Cat Company v2.0.0</p>
        <p>让每一只 Cat 都有自己的生活 🐱</p>
      </div>
    </div>
  );
}
