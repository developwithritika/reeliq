const BASE = '/api/v1'

export async function ingestVideos(youtubeUrl, instagramUrl) {
  const res = await fetch(`${BASE}/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ youtube_url: youtubeUrl, instagram_url: instagramUrl }),
  })
  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.detail || 'Ingest failed')
  }
  return res.json()
}

/**
 * Stream chat tokens.
 * onToken(str), onSources([...]), onDone()
 */
export async function streamChat({ sessionId, message, history, onToken, onSources, onDone, onError }) {
  const res = await fetch(`${BASE}/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, message, history }),
  })

  if (!res.ok) {
    const err = await res.json()
    onError?.(err.detail || 'Chat failed')
    return
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop()   // keep incomplete line

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      try {
        const payload = JSON.parse(line.slice(6))
        if (payload.type === 'token')   onToken?.(payload.content)
        if (payload.type === 'sources') onSources?.(payload.sources)
        if (payload.type === 'done')    onDone?.()
      } catch {}
    }
  }
}
