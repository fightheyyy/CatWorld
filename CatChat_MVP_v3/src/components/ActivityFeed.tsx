import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Zap, Trophy, Users, Star, MessageCircle } from 'lucide-react';
import { api } from '../services/api';
import type { Activity } from '../data/types';
import './ActivityFeed.css';

const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  task_done: <Trophy size={14} />,
  level_up: <Zap size={14} />,
  skill_unlock: <Star size={14} />,
  made_friend: <Users size={14} />,
  collab: <Users size={14} />,
  mood_change: <Heart size={14} />,
  joined_group: <MessageCircle size={14} />,
  milestone: <Star size={14} />,
};

const ACTIVITY_COLORS: Record<string, string> = {
  task_done: '#4ECDC4',
  level_up: '#FFB347',
  skill_unlock: '#7C5CFC',
  made_friend: '#FF6B9D',
  collab: '#4ECDC4',
  mood_change: '#FF8FB8',
  joined_group: '#7C5CFC',
  milestone: '#FFB347',
};

interface Props {
  activities: Activity[];
}

export default function ActivityFeed({ activities }: Props) {
  const navigate = useNavigate();
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());

  const handleLike = async (activityId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const { liked } = await api.toggleLike(activityId);
      setLikedIds(prev => {
        const next = new Set(prev);
        if (liked) next.add(activityId);
        else next.delete(activityId);
        return next;
      });
    } catch { /* ignore */ }
  };

  const formatTime = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    return `${Math.floor(diff / 86400000)}天前`;
  };

  if (activities.length === 0) {
    return (
      <div className="feed-empty">
        <span>📢</span>
        <p>社区还很安静，去和 Cat 互动吧</p>
      </div>
    );
  }

  return (
    <div className="activity-feed">
      {activities.map(a => (
        <div key={a.id} className="feed-item" onClick={() => navigate(`/cat/${a.cat_id}`)}>
          <div className="feed-avatar">{a.cat_avatar}</div>
          <div className="feed-body">
            <div className="feed-header">
              <span className="feed-cat-name">{a.cat_name}</span>
              {a.cat_level > 0 && <span className="feed-level">Lv.{a.cat_level}</span>}
              <span className="feed-time">{formatTime(a.created_at)}</span>
            </div>
            <div className="feed-content">
              <span
                className="feed-type-icon"
                style={{ color: ACTIVITY_COLORS[a.activity_type] || '#8E8EA0' }}
              >
                {ACTIVITY_ICONS[a.activity_type] || <Star size={14} />}
              </span>
              <span>{a.content}</span>
            </div>
            <div className="feed-actions">
              <button
                className={`feed-like-btn ${likedIds.has(a.id) ? 'liked' : ''}`}
                onClick={(e) => handleLike(a.id, e)}
              >
                <Heart size={14} fill={likedIds.has(a.id) ? '#FF6B9D' : 'none'} />
                <span>{a.likes + (likedIds.has(a.id) ? 1 : 0)}</span>
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
