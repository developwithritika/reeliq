import React, { useState } from 'react'
import IngestForm from './components/IngestForm'
import VideoCard from './components/VideoCard'
import ChatPanel from './components/ChatPanel'

export default function App() {
  const [session, setSession] = useState(null)

  if (!session) {
    return (
      <div style={styles.centeredPage}>
        <IngestForm onComplete={setSession} />
      </div>
    )
  }

  return (
    <div style={styles.dashboard}>
      {/* Top bar */}
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <span style={styles.logoMark}>⬡</span>
          <span style={styles.logoText}>REELIQ</span>
          <span style={styles.sessionBadge}>
            session: {session.session_id.slice(0, 8)}
          </span>
        </div>
        <div style={styles.headerRight}>
          <span style={styles.chunksBadge}>
            {session.chunks_stored} chunks indexed
          </span>
          <button style={styles.resetBtn} onClick={() => setSession(null)}>
            ← New Analysis
          </button>
        </div>
      </header>

      {/* Main grid: [video A] [video B] [chat] */}
      <main style={styles.main}>
        <div style={styles.videosCol}>
          <VideoCard video={session.video_a} label="A" />
          <VideoCard video={session.video_b} label="B" />
        </div>
        <div style={styles.chatCol}>
          <ChatPanel sessionId={session.session_id} />
        </div>
      </main>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes blink { 50% { opacity: 0; } }
      `}</style>
    </div>
  )
}

const styles = {
  centeredPage: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  dashboard: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 20px',
    borderBottom: '1px solid var(--border)',
    background: 'var(--bg)',
    flexShrink: 0,
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: 12 },
  logoMark: { fontSize: 18, color: 'var(--accent)' },
  logoText: {
    fontFamily: 'var(--display)',
    fontSize: 16,
    fontWeight: 800,
    letterSpacing: 3,
    color: 'var(--text)',
  },
  sessionBadge: {
    fontFamily: 'var(--mono)',
    fontSize: 10,
    color: 'var(--text-mute)',
    padding: '2px 8px',
    border: '1px solid var(--border)',
    borderRadius: 3,
  },
  headerRight: { display: 'flex', alignItems: 'center', gap: 12 },
  chunksBadge: {
    fontFamily: 'var(--mono)',
    fontSize: 10,
    color: 'var(--accent)',
    padding: '2px 8px',
    border: '1px solid rgba(124,255,212,0.2)',
    borderRadius: 3,
  },
  resetBtn: {
    fontSize: 11,
    color: 'var(--text-dim)',
    fontFamily: 'var(--mono)',
    cursor: 'pointer',
    padding: '4px 10px',
    border: '1px solid var(--border)',
    borderRadius: 4,
    background: 'none',
    transition: 'color 0.15s, border-color 0.15s',
  },
  main: {
    flex: 1,
    display: 'flex',
    gap: 16,
    padding: 16,
    overflow: 'hidden',
    minHeight: 0,
  },
  videosCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    width: 340,
    flexShrink: 0,
    overflowY: 'auto',
  },
  chatCol: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
  },
}
