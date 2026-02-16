import { useState, useEffect, useRef, useCallback } from 'react';
import { Search } from 'lucide-react';
import CatCard from '../components/CatCard';
import ActivityFeed from '../components/ActivityFeed';
import { CATEGORIES, CAT_TYPE_FILTER } from '../data/types';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Cat, Activity } from '../data/types';
import './Plaza.css';

export default function Plaza() {
  const { user } = useAuth();
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeType, setActiveType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cats, setCats] = useState<Cat[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [balance, setBalance] = useState(user?.balance || 0);
  const [tab, setTab] = useState<'cats' | 'feed'>('cats');
  const [loading, setLoading] = useState(true);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.listCats().catch(() => ({ cats: [] })),
      api.getBalance().catch(() => ({ balance: 0 })),
      api.getActivities(15).catch(() => ({ activities: [] })),
    ]).then(([catData, balData, actData]) => {
      if (catData.cats) setCats(catData.cats);
      setBalance(balData.balance ?? 0);
      if (actData.activities) setActivities(actData.activities);
    }).finally(() => setLoading(false));
  }, []);

  const fetchCats = useCallback((type: string, category: string, q: string) => {
    setLoading(true);
    api.listCats(type, category, q || undefined).then(data => {
      if (data.cats) setCats(data.cats);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    // Debounce search
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      fetchCats(activeType, activeCategory, searchQuery);
    }, searchQuery ? 300 : 0);
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current); };
  }, [activeType, activeCategory, searchQuery, fetchCats]);

  const localOnline = cats.filter(c => c.type === 'local' && c.online).length;
  const localTotal = cats.filter(c => c.type === 'local').length;

  const SkeletonCards = () => (
    <div className="cat-grid">
      {[1, 2, 3, 4].map(i => (
        <div key={i} className="cat-card-skeleton">
          <div className="skeleton-avatar" />
          <div className="skeleton-lines">
            <div className="skeleton-line w60" />
            <div className="skeleton-line w80" />
            <div className="skeleton-line w40" />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="plaza">
      <header className="plaza-header">
        <div className="plaza-brand">
          <span className="plaza-logo">🐱</span>
          <div>
            <h1 className="plaza-title">Cat Company</h1>
            <p className="plaza-subtitle">🖥️ {localOnline}/{localTotal} 只本地 Cat 在线</p>
          </div>
        </div>
        <div className="plaza-coins">
          <span className="coin-icon">🪙</span>
          <span className="coin-amount">{balance}</span>
        </div>
      </header>

      <div className="plaza-main-tabs">
        <button className={`main-tab ${tab === 'cats' ? 'active' : ''}`} onClick={() => setTab('cats')}>
          🐱 发现 Cat
        </button>
        <button className={`main-tab ${tab === 'feed' ? 'active' : ''}`} onClick={() => setTab('feed')}>
          📢 社区动态
        </button>
      </div>

      {tab === 'cats' ? (
        <>
          <div className="plaza-search">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              placeholder="搜索你想要的 Cat..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button className="search-clear" onClick={() => setSearchQuery('')}>✕</button>
            )}
          </div>

          <section className="plaza-section">
            <div className="type-tabs">
              {CAT_TYPE_FILTER.map(t => (
                <button
                  key={t.id}
                  className={`type-tab ${activeType === t.id ? 'active' : ''}`}
                  onClick={() => setActiveType(t.id)}
                >
                  {t.name}
                </button>
              ))}
            </div>

            <div className="category-tabs">
              {CATEGORIES.map(cat => (
                <button
                  key={cat.id}
                  className={`category-tab ${activeCategory === cat.id ? 'active' : ''}`}
                  onClick={() => setActiveCategory(cat.id)}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>

            {loading && cats.length === 0 ? (
              <SkeletonCards />
            ) : (
              <div className="cat-grid">
                {cats.map(cat => (
                  <CatCard key={cat.id} cat={cat} variant="grid" />
                ))}
              </div>
            )}

            {!loading && cats.length === 0 && (
              <div className="empty-state">
                <span className="empty-emoji">😿</span>
                <p>没有找到相关的 Cat</p>
                {searchQuery && <p className="empty-hint">试试换个关键词？</p>}
              </div>
            )}
          </section>
        </>
      ) : (
        <ActivityFeed activities={activities} />
      )}
    </div>
  );
}
