import { useNavigate } from 'react-router-dom';
import { Star, Users } from 'lucide-react';
import { MOOD_EMOJI } from '../data/types';
import type { Cat } from '../data/types';
import './CatCard.css';

interface Props {
  cat: Cat;
  variant?: 'grid' | 'featured';
}

export default function CatCard({ cat, variant = 'grid' }: Props) {
  const navigate = useNavigate();
  const level = cat.level || 1;
  const mood = cat.mood || 'neutral';
  const tasksCompleted = cat.tasks_completed ?? cat.tasksCompleted ?? 0;

  return (
    <div className={`cat-card ${variant}`} onClick={() => navigate(`/cat/${cat.id}`)}>
      <div className="cat-card-avatar-wrap">
        <div className="cat-card-avatar">{cat.avatar}</div>
        {cat.type === 'local' && (
          <span className={`online-dot ${cat.online ? 'on' : 'off'}`} />
        )}
      </div>
      <div className="cat-card-info">
        <div className="cat-card-name-row">
          <h3 className="cat-card-name">{cat.name}</h3>
          <span className={`cat-type-badge ${cat.type}`}>
            {cat.type === 'local' ? '🖥️' : '☁️'}
          </span>
          {level > 1 && <span className="cat-level-badge">Lv.{level}</span>}
          {mood !== 'neutral' && <span className="cat-mood-badge">{MOOD_EMOJI[mood] || '🐱'}</span>}
        </div>
        <p className="cat-card-desc">{cat.description}</p>
        <div className="cat-card-meta">
          <span className="cat-card-rating"><Star size={12} fill="#FFB347" stroke="#FFB347" /> {cat.rating}</span>
          {cat.type === 'local' && tasksCompleted > 0 ? (
            <span className="cat-card-tasks">📋 {tasksCompleted}</span>
          ) : (
            cat.users != null && cat.users > 0 && (
              <span className="cat-card-users"><Users size={12} /> {cat.users > 1000 ? `${(cat.users / 1000).toFixed(1)}k` : cat.users}</span>
            )
          )}
          {cat.price === 0 ? (
            <span className="cat-card-price free">免费</span>
          ) : (
            <span className="cat-card-price">🪙 {cat.price}/次</span>
          )}
        </div>
      </div>
      {variant === 'featured' && (
        <div className="cat-card-tags">
          {cat.tags.slice(0, 2).map(tag => <span key={tag} className="cat-tag">{tag}</span>)}
        </div>
      )}
    </div>
  );
}
