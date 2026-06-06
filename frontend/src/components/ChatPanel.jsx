import React, { useState, useRef, useEffect } from 'react'
import { Send, Loader, ChevronDown } from 'lucide-react'
import { streamChat } from '../lib/api'

const SUGGESTIONS = [
  'Why did Video A get more engagement than Video B?',
  "What's the engagement rate of each video?",
  'Compare the hooks in the first 5 seconds.',
  'Who is the creator of Video B and what is their follower count?',
  'Suggest improvements for B based on what worked in A.',
]

export default function ChatPanel({ sessionId }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const bottomRef = useRef(null)
  const textareaRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const appendAssistantToken = (token) => {
    setMessages(prev => {
      const last = prev[prev.length - 1]
      if (last?.role === 'assistant' && last.streaming) {
        return [
          ...prev.slice(0, -1),
          { ...last, content: last.content + token },
        ]
      }
      return [...prev, { role: 'assistant', content: token, streaming: true, sources: [] }]
    })
  }

  const finalizeAssistant = (sources) => {
    setMessages(prev => {
      const last = prev[prev.length - 1]
      if (last?.role === 'assistant') {
        return [...prev.slice(0, -1), { ...last, streaming: false, sources }]
      }
      return prev
    })
    setStreaming(false)
  }

  const send = async (text) => {
    const msg = text || input.trim()
    if (!msg || streaming) return
    setInput('')

    const userMsg = { role: 'user', content: msg }
    const historyForApi = messages.map(m => ({ role: m.role, content: m.content }))
    setMessages(prev => [...prev, userMsg])
    setStreaming(true)

    await streamChat({
      sessionId,
      message: msg,
      history: historyForApi,
      onToken: appendAssistantToken,
      onSources: (sources) => finalizeAssistant(sources),
      onDone: () => setStreaming(false),
      onError: (err) => {
        setMessages(prev => [...prev, { role: 'assistant', content: `⚠️ Error: ${err}`, sources: [] }])
        setStreaming(false)
      },
    })
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <div style={styles.panel}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.headerTitle}>INTELLIGENCE CHAT</span>
        <span style={styles.headerSub}>{messages.length} messages</span>
      </div>

      {/* Messages */}
      <div style={styles.messages}>
        {messages.length === 0 && (
          <div style={styles.emptyState}>
            <p style={styles.emptyTitle}>Ask anything about both videos</p>
            <div style={styles.suggestions}>
              {SUGGESTIONS.map((s, i) => (
                <button key={i} style={styles.suggestion} onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <MessageBubble key={i} msg={msg} />
        ))}

        {streaming && messages[messages.length - 1]?.role !== 'assistant' && (
          <div style={styles.thinkingDot}>
            <Loader size={12} style={{ animation: 'spin 1s linear infinite' }} />
            <span>thinking…</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={styles.inputWrap}>
        <textarea
          ref={textareaRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about the videos…"
          rows={2}
          style={styles.textarea}
          disabled={streaming}
        />
        <button
          onClick={() => send()}
          disabled={!input.trim() || streaming}
          style={{
            ...styles.sendBtn,
            opacity: (!input.trim() || streaming) ? 0.4 : 1,
          }}
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  )
}

function MessageBubble({ msg }) {
  const isUser = msg.role === 'user'
  const [showSources, setShowSources] = useState(false)

  return (
    <div style={{ ...styles.bubble, alignItems: isUser ? 'flex-end' : 'flex-start' }}>
      <div style={{
        ...styles.bubbleInner,
        background: isUser ? 'rgba(92, 234, 212, 0.08)' : 'var(--bg-input)',
        border: isUser ? '1px solid rgba(92,234,212,0.2)' : '1px solid var(--border)',
        borderRadius: isUser ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
      }}>
        <p style={styles.bubbleText}>{msg.content}</p>
        {msg.streaming && <span style={styles.cursor}>▋</span>}
      </div>

      {/* Sources accordion */}
      {!isUser && msg.sources?.length > 0 && (
        <div style={styles.sourcesWrap}>
          <button style={styles.sourcesToggle} onClick={() => setShowSources(v => !v)}>
            <ChevronDown size={10} style={{ transform: showSources ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
            {msg.sources.length} source{msg.sources.length !== 1 ? 's' : ''}
          </button>
          {showSources && (
            <div style={styles.sourcesList}>
              {msg.sources.map((s, i) => (
                <div key={i} style={{
                  ...styles.sourceChip,
                  borderColor: s.video_id === 'A' ? 'rgba(94,234,212,0.3)' : 'rgba(251,146,60,0.3)',
                  color: s.video_id === 'A' ? 'var(--accent-a)' : 'var(--accent-b)',
                }}>
                  <span style={styles.sourceLabel}>Video {s.video_id} · chunk {s.chunk_index}</span>
                  <span style={styles.sourceScore}>{(s.score * 100).toFixed(0)}% match</span>
                  <p style={styles.sourceText}>{s.text}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const styles = {
  panel: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 16px',
    borderBottom: '1px solid var(--border)',
    background: 'var(--bg)',
  },
  headerTitle: {
    fontFamily: 'var(--display)',
    fontSize: 10,
    fontWeight: 800,
    letterSpacing: 2,
    color: 'var(--accent)',
  },
  headerSub: { fontSize: 11, color: 'var(--text-dim)', fontFamily: 'var(--mono)' },
  messages: {
    flex: 1,
    overflowY: 'auto',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  emptyState: { display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 },
  emptyTitle: { fontFamily: 'var(--display)', fontSize: 13, color: 'var(--text-dim)', textAlign: 'center' },
  suggestions: { display: 'flex', flexDirection: 'column', gap: 6 },
  suggestion: {
    padding: '8px 12px',
    background: 'var(--bg-input)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    color: 'var(--text-dim)',
    fontSize: 12,
    textAlign: 'left',
    cursor: 'pointer',
    transition: 'border-color 0.15s, color 0.15s',
  },
  bubble: { display: 'flex', flexDirection: 'column', gap: 4 },
  bubbleInner: { maxWidth: '85%', padding: '10px 14px' },
  bubbleText: { fontSize: 13, lineHeight: 1.6, color: 'var(--text)', whiteSpace: 'pre-wrap' },
  cursor: { display: 'inline-block', animation: 'blink 1s step-end infinite', color: 'var(--accent)' },
  thinkingDot: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    color: 'var(--text-dim)',
    fontSize: 12,
    fontFamily: 'var(--mono)',
  },
  sourcesWrap: { maxWidth: '85%', display: 'flex', flexDirection: 'column', gap: 4 },
  sourcesToggle: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 10,
    color: 'var(--text-dim)',
    fontFamily: 'var(--mono)',
    cursor: 'pointer',
    background: 'none',
    border: 'none',
    padding: 0,
  },
  sourcesList: { display: 'flex', flexDirection: 'column', gap: 4 },
  sourceChip: {
    padding: '8px 10px',
    border: '1px solid',
    borderRadius: 4,
    background: 'var(--bg)',
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  sourceLabel: { fontFamily: 'var(--mono)', fontSize: 9, fontWeight: 500, letterSpacing: 1 },
  sourceScore: { fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--text-dim)' },
  sourceText: { fontSize: 11, color: 'var(--text-dim)', lineHeight: 1.5, marginTop: 4 },
  inputWrap: {
    display: 'flex',
    gap: 8,
    padding: '12px 16px',
    borderTop: '1px solid var(--border)',
    background: 'var(--bg)',
    alignItems: 'flex-end',
  },
  textarea: {
    flex: 1,
    background: 'var(--bg-input)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    color: 'var(--text)',
    fontSize: 13,
    padding: '8px 12px',
    resize: 'none',
    lineHeight: 1.5,
    fontFamily: 'var(--sans)',
  },
  sendBtn: {
    width: 36,
    height: 36,
    background: 'var(--accent)',
    color: '#000',
    borderRadius: 6,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    cursor: 'pointer',
    transition: 'opacity 0.15s',
  },
}
