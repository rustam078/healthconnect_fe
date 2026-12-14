import { useEffect, useState } from 'react'
import { Typography, Tag } from 'antd'

// Presentational chat bits shared by the admin test chat and the patient chat.

export const EXAMPLES = [
  'Mujhe chest pain hai, doctor se milna hai',
  'Kal ke liye appointment book karni hai',
  'Mere appointments dikhao',
]

// Greeting intro varies each chat so it does not feel canned.
export const GREETINGS = [
  'Main aapka HealthConnect AI assistant hoon.',
  'Aapki health ka khayal rakhne ke liye main hazir hoon.',
  'HealthConnect me aapka swagat hai — main aapka AI assistant hoon.',
  'Batayiye, aaj main aapki kaise madad karun?',
  'Main aapki appointment aur health queries me madad karunga.',
]

// Inline **bold** → <strong>; everything else stays plain text.
function renderInline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i) =>
    /^\*\*[^*]+\*\*$/.test(part)
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : <span key={i}>{part}</span>,
  )
}

// Light formatter: render **bold**, and turn "- item" bullet lists into a numbered list.
export function FormattedText({ text }) {
  const lines = (text || '').split('\n')
  const blocks = []
  let bullets = []
  const flush = () => {
    if (bullets.length) {
      blocks.push(
        <ul key={`l${blocks.length}`} style={{ margin: '4px 0', paddingLeft: 22, listStyle: 'none' }}>
          {bullets.map((b, i) => <li key={i}>{renderInline(b)}</li>)}
        </ul>,
      )
      bullets = []
    }
  }
  lines.forEach((line, idx) => {
    const m = line.match(/^\s*[-*]\s+(.*)/)
    if (m) { bullets.push(m[1]); return }
    flush()
    if (line.trim()) blocks.push(<div key={`d${idx}`}>{renderInline(line)}</div>)
  })
  flush()
  return <>{blocks}</>
}

// Reveal text progressively (typewriter). When disabled, returns the full text immediately.
export function useTypewriter(text, enabled) {
  const [shown, setShown] = useState(enabled ? '' : text)
  useEffect(() => {
    if (!enabled) { setShown(text); return undefined }
    let i = 0
    setShown('')
    const step = Math.max(2, Math.ceil((text?.length || 0) / 80))
    const t = setInterval(() => {
      i = Math.min(text.length, i + step)
      setShown(text.slice(0, i))
      if (i >= text.length) clearInterval(t)
    }, 25)
    return () => clearInterval(t)
  }, [text, enabled])
  return shown
}

// Simple three-dot "typing" bubble (no timer/counter) for the clean patient chat.
export function TypingDots({ label }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 10,
        background: '#fff', border: '1px solid #f0f0f0' }}>
        <span className="ai-typing"><span /><span /><span /></span>
        {label && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{label}</Typography.Text>}
      </div>
      <style>{`
        .ai-typing { display:inline-flex; gap:4px; }
        .ai-typing > span { width:6px; height:6px; border-radius:50%; background:#8c8c8c;
          display:inline-block; animation: ai-blink 1.2s infinite both; }
        .ai-typing > span:nth-child(2){ animation-delay:.2s; }
        .ai-typing > span:nth-child(3){ animation-delay:.4s; }
        @keyframes ai-blink { 0%,80%,100%{ opacity:.2; transform:translateY(0); } 40%{ opacity:1; transform:translateY(-3px); } }
      `}</style>
    </div>
  )
}

// Zero-cost welcome shown on an empty chat: greets the user and lists what the agent can do (from enabled intents).
export function WelcomeGreeting({ name, intro, capabilities, onExample }) {
  return (
    <div className="ai-greet" style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 10 }}>
      <div style={{ maxWidth: '90%', padding: '14px 16px', borderRadius: 12, background: '#fff', border: '1px solid #f0f0f0' }}>
        <Typography.Title level={5} style={{ marginTop: 0, marginBottom: 6 }}>
          Namaste{name ? `, ${name}` : ''}! 👋
        </Typography.Title>
        <Typography.Paragraph style={{ marginBottom: capabilities.length ? 8 : 4 }}>
          {intro}{' '}
          {capabilities.length ? 'Main in cheezon me madad kar sakta hoon:' : 'Apna sawaal neeche type karke shuru kijiye.'}
        </Typography.Paragraph>
        {capabilities.length > 0 && (
          <ul style={{ margin: '0 0 10px', paddingLeft: 20 }}>
            {capabilities.map((c) => (
              <li key={c.id} style={{ marginBottom: 2 }}>{c.description || c.name}</li>
            ))}
          </ul>
        )}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>Ek example try karein:</Typography.Text>
        <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {EXAMPLES.map((ex) => (
            <Tag
              key={ex}
              onClick={() => onExample(ex)}
              style={{ cursor: 'pointer', padding: '4px 10px', borderRadius: 14, margin: 0 }}
            >
              {ex}
            </Tag>
          ))}
        </div>
      </div>
      <style>{`
        .ai-greet { animation: ai-greet-in .45s ease-out both; }
        @keyframes ai-greet-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  )
}
