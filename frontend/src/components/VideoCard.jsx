import React from 'react'
import { Eye, Heart, MessageSquare, TrendingUp, Clock, Users, Calendar } from 'lucide-react'

const fmt = (n) => {
  if (!n && n !== 0) return '—'
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K'
  return n.toLocaleString()
}

const fmtDate = (d) => {
  if (!d) return '—'
  // yt-dlp returns YYYYMMDD
  if (/^\d{8}$/.test(d)) return `${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6,8)}`
  return d
}

export default function VideoCard({ video, label }) {
  const isA = label === 'A'
  const accentColor = isA ? 'var(--accent-a)' : 'var(--accent-b)'

  return (
    <div style={styles.card}>
      {/* Header strip */}
      <div style={{ ...styles.labelStrip, background: accentColor }}>
        <span style={styles.labelText}>VIDEO {label}</span>
        <span style={styles.platform}>{video.platform?.toUpperCase()}</span>
      </div>

      {/* Thumbnail */}
      {video.thumbnail_url && (
        <div style={styles.thumbWrap}>
          <img src={video.thumbnail_url} alt={video.title} style={styles.thumb} />
          {video.duration_seconds && (
            <span style={styles.duration}>
              {Math.floor(video.duration_seconds / 60)}:{String(video.duration_seconds % 60).padStart(2,'0')}
            </span>
          )}
        </div>
      )}

      {/* Title + creator */}
      <div style={styles.body}>
        <p style={styles.title}>{video.title || 'Untitled'}</p>
        <p style={{ ...styles.creator, color: accentColor }}>@{video.creator?.replace(/^@/, '')}</p>

        {/* Stats grid */}
        <div style={styles.statsGrid}>
          <Stat icon={<Eye size={12}/>} label="Views"    value={fmt(video.views)} />
          <Stat icon={<Heart size={12}/>} label="Likes"   value={fmt(video.likes)} />
          <Stat icon={<MessageSquare size={12}/>} label="Comments" value={fmt(video.comments)} />
          <Stat icon={<Users size={12}/>} label="Followers" value={fmt(video.follower_count)} />
          <Stat icon={<Calendar size={12}/>} label="Uploaded" value={fmtDate(video.upload_date)} />
          <Stat icon={<Clock size={12}/>} label="Duration"
            value={video.duration_seconds ? `${video.duration_seconds}s` : '—'} />
        </div>

        {/* Engagement rate — hero metric */}
        <div style={{ ...styles.engagementBox, borderColor: accentColor }}>
          <TrendingUp size={14} color={accentColor} />
          <span style={{ color: accentColor, fontFamily: 'var(--mono)', fontSize: 18, fontWeight: 700 }}>
            {video.engagement_rate?.toFixed(2)}%
          </span>
          <span style={{ color: 'var(--text-dim)', fontSize: 11 }}>engagement rate</span>
        </div>

        {/* Hashtags */}
        {video.hashtags?.length > 0 && (
          <div style={styles.tags}>
            {video.hashtags.slice(0, 6).map(t => (
              <span key={t} style={{ ...styles.tag, borderColor: accentColor + '44', color: accentColor }}>
                #{t}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Stat({ icon, label, value }) {
  return (
    <div style={styles.stat}>
      <span style={styles.statIcon}>{icon}</span>
      <div>
        <div style={styles.statVal}>{value}</div>
        <div style={styles.statLabel}>{label}</div>
      </div>
    </div>
  )
}

const styles = {
  card: {
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minWidth: 0,
  },
  labelStrip: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '6px 14px',
  },
  labelText: {
    fontFamily: 'var(--display)',
    fontSize: 11,
    fontWeight: 800,
    color: '#000',
    letterSpacing: 2,
  },
  platform: {
    fontFamily: 'var(--mono)',
    fontSize: 9,
    color: '#000',
    opacity: 0.7,
    letterSpacing: 1,
  },
  thumbWrap: {
    position: 'relative',
    width: '100%',
    aspectRatio: '16/9',
    overflow: 'hidden',
    background: '#111',
  },
  thumb: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    display: 'block',
  },
  duration: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    background: 'rgba(0,0,0,0.8)',
    color: '#fff',
    fontFamily: 'var(--mono)',
    fontSize: 11,
    padding: '2px 6px',
    borderRadius: 3,
  },
  body: { padding: 16, display: 'flex', flexDirection: 'column', gap: 12 },
  title: {
    fontFamily: 'var(--display)',
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--text)',
    lineHeight: 1.4,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  creator: { fontSize: 12, fontFamily: 'var(--mono)', fontWeight: 500 },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px 12px',
  },
  stat: { display: 'flex', alignItems: 'center', gap: 6 },
  statIcon: { color: 'var(--text-dim)' },
  statVal: { fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 500, color: 'var(--text)' },
  statLabel: { fontSize: 10, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: 0.5 },
  engagementBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 14px',
    border: '1px solid',
    borderRadius: 6,
    background: 'rgba(255,255,255,0.02)',
  },
  tags: { display: 'flex', flexWrap: 'wrap', gap: 4 },
  tag: {
    fontSize: 10,
    padding: '2px 6px',
    border: '1px solid',
    borderRadius: 3,
    fontFamily: 'var(--mono)',
  },
}
