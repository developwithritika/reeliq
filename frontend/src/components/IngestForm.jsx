import React, { useState } from 'react'
import { Youtube, Instagram, Zap, AlertCircle } from 'lucide-react'
import { ingestVideos } from '../lib/api'

export default function IngestForm({ onComplete }) {
  const [ytUrl, setYtUrl] = useState('')
  const [igUrl, setIgUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')

  const steps = [
    'Fetching metadata…',
    'Pulling transcripts…',
    'Chunking + embedding…',
    'Indexing into vector DB…',
    'Ready.',
  ]

  const handleSubmit = async () => {
    if (!ytUrl.trim() || !igUrl.trim()) {
      setError('Both URLs are required.')
      return
    }
    setError('')
    setLoading(true)

    // Cycle progress messages while waiting
    let step = 0
    const interval = setInterval(() => {
      setProgress(steps[step % steps.length])
      step++
    }, 1800)

    try {
      const result = await ingestVideos(ytUrl.trim(), igUrl.trim())
      clearInterval(interval)
      onComplete(result)
    } catch (err) {
      clearInterval(interval)
      setError(err.message)
      setLoading(false)
      setProgress('')
    }
  }

  return (
    <div style={styles.wrap}>
      {/* Logo / header */}
      <div style={styles.logo}>
        <span style={styles.logoMark}>⬡</span>
        <span style={styles.logoText}>REELIQ</span>
      </div>
      <p style={styles.tagline}>Video intelligence. Powered by RAG.</p>

      {/* URL inputs */}
      <div style={styles.form}>
        <UrlInput
          icon={<Youtube size={16} color="#ff4444" />}
          label="YouTube URL"
          placeholder="https://youtube.com/watch?v=..."
          value={ytUrl}
          onChange={setYtUrl}
          disabled={loading}
        />
        <UrlInput
          icon={<Instagram size={16} color="#e040fb" />}
          label="Instagram Reel URL"
          placeholder="https://www.instagram.com/reel/..."
          value={igUrl}
          onChange={setIgUrl}
          disabled={loading}
        />

        {error && (
          <div style={styles.error}>
            <AlertCircle size={13} />
            <span>{error}</span>
          </div>
        )}

        <button
          onClick={handleSubmit}
          disabled={loading}
          style={{ ...styles.submitBtn, opacity: loading ? 0.7 : 1 }}
        >
          {loading ? (
            <>
              <span style={styles.spinner} />
              <span style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>{progress}</span>
            </>
          ) : (
            <>
              <Zap size={15} />
              Analyse Videos
            </>
          )}
        </button>
      </div>

      <p style={styles.disclaimer}>
        Pulls transcripts, computes engagement, embeds into ChromaDB. No data stored after session ends.
      </p>
    </div>
  )
}

function UrlInput({ icon, label, placeholder, value, onChange, disabled }) {
  return (
    <div style={styles.inputGroup}>
      <label style={styles.label}>
        {icon}
        <span>{label}</span>
      </label>
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        style={styles.input}
      />
    </div>
  )
}

const styles = {
  wrap: {
    maxWidth: 520,
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
    padding: 32,
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 12,
  },
  logo: { display: 'flex', alignItems: 'center', gap: 10 },
  logoMark: { fontSize: 28, color: 'var(--accent)' },
  logoText: {
    fontFamily: 'var(--display)',
    fontSize: 28,
    fontWeight: 800,
    color: 'var(--text)',
    letterSpacing: 4,
  },
  tagline: { fontSize: 13, color: 'var(--text-dim)', marginTop: -16 },
  form: { display: 'flex', flexDirection: 'column', gap: 16 },
  inputGroup: { display: 'flex', flexDirection: 'column', gap: 6 },
  label: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 11,
    color: 'var(--text-dim)',
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontFamily: 'var(--mono)',
  },
  input: {
    background: 'var(--bg-input)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    padding: '10px 14px',
    color: 'var(--text)',
    fontSize: 13,
    width: '100%',
    transition: 'border-color 0.15s',
  },
  error: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    color: '#ff6b6b',
    padding: '8px 12px',
    background: 'rgba(255,107,107,0.08)',
    borderRadius: 6,
    border: '1px solid rgba(255,107,107,0.2)',
  },
  submitBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '12px 20px',
    background: 'var(--accent)',
    color: '#000',
    fontFamily: 'var(--display)',
    fontWeight: 700,
    fontSize: 13,
    letterSpacing: 1,
    borderRadius: 6,
    cursor: 'pointer',
    border: 'none',
    transition: 'opacity 0.15s',
    width: '100%',
  },
  spinner: {
    width: 14,
    height: 14,
    border: '2px solid rgba(0,0,0,0.2)',
    borderTop: '2px solid #000',
    borderRadius: '50%',
    display: 'inline-block',
    animation: 'spin 0.8s linear infinite',
  },
  disclaimer: { fontSize: 11, color: 'var(--text-mute)', textAlign: 'center' },
}
