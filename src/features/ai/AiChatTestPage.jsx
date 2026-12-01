import { useEffect, useRef, useState } from 'react'
import { Card, Input, Button, Space, Typography, Tag, App } from 'antd'
import { SendOutlined, ReloadOutlined } from '@ant-design/icons'
import { useAssistant } from './aiAdminHooks.js'
import { getErrorMessage } from '../../utils/apiError.js'

// Test chat for the AI agent. Paste a patient token to chat AS that patient (so patient-scoped tools work),
// or leave it blank to run as the current admin. Each assistant reply shows how many tokens that turn used.
export default function AiChatTestPage() {
  const { message } = App.useApp()
  const assistant = useAssistant()
  const [token, setToken] = useState(() => localStorage.getItem('aiTestPatientToken') || '')
  const [sessionId, setSessionId] = useState(() => crypto.randomUUID())
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const endRef = useRef(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, assistant.isPending])

  const onToken = (value) => {
    setToken(value)
    try { localStorage.setItem('aiTestPatientToken', value) } catch { /* ignore */ }
  }

  const newChat = () => {
    setSessionId(crypto.randomUUID())
    setMessages([])
  }

  const send = async () => {
    const question = input.trim()
    if (!question || assistant.isPending) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: question }])
    try {
      const res = await assistant.mutateAsync({ question, sessionId, token: token.trim() || undefined })
      if (res?.sessionId) setSessionId(res.sessionId)
      setMessages((m) => [...m, { role: 'assistant', text: res.reply, usage: res }])
    } catch (e) {
      message.error(getErrorMessage(e))
      setMessages((m) => [...m, { role: 'assistant', text: getErrorMessage(e), error: true }])
    }
  }

  return (
    <Card
      title="AI Chat (test)"
      extra={<Button size="small" icon={<ReloadOutlined />} onClick={newChat}>New chat</Button>}
    >
      <Input.Password
        value={token}
        onChange={(e) => onToken(e.target.value)}
        placeholder="Patient token (paste raw token) — chat AS this patient; blank = run as admin"
        autoComplete="new-password"
        style={{ marginBottom: 12 }}
      />

      <div style={{ height: 420, overflowY: 'auto', background: 'rgba(0,0,0,0.02)', borderRadius: 8, padding: 12 }}>
        {messages.length === 0 && (
          <Typography.Text type="secondary">
            Start the conversation — e.g. “I have chest pain, I want to see a doctor”.
          </Typography.Text>
        )}
        {messages.map((m, i) => (
          <Bubble key={i} m={m} />
        ))}
        {assistant.isPending && <Typography.Text type="secondary">Assistant is typing…</Typography.Text>}
        <div ref={endRef} />
      </div>

      <Space.Compact style={{ width: '100%', marginTop: 12 }}>
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onPressEnter={send}
          placeholder="Type a message…"
          disabled={assistant.isPending}
        />
        <Button type="primary" icon={<SendOutlined />} onClick={send} loading={assistant.isPending}>
          Send
        </Button>
      </Space.Compact>

      <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 6 }}>
        session: {sessionId}
      </Typography.Text>
    </Card>
  )
}

// Inline **bold** → <strong>; everything else stays plain text.
function renderInline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i) =>
    /^\*\*[^*]+\*\*$/.test(part)
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : <span key={i}>{part}</span>,
  )
}

// Light formatter for the assistant's reply: render **bold**, and turn "- item" bullet lists into a
// NUMBERED list so the user can reply with just the number.
function FormattedText({ text }) {
  const lines = (text || '').split('\n')
  const blocks = []
  let bullets = []
  const flush = () => {
    if (bullets.length) {
      blocks.push(
        <ol key={`l${blocks.length}`} style={{ margin: '4px 0', paddingLeft: 22 }}>
          {bullets.map((b, i) => <li key={i}>{renderInline(b)}</li>)}
        </ol>,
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

// One chat bubble; assistant replies are formatted and also show the token usage of that turn.
function Bubble({ m }) {
  const isUser = m.role === 'user'
  const plain = isUser || m.error
  return (
    <div style={{ display: 'flex', justifyContent: isUser ? 'flex-end' : 'flex-start', marginBottom: 10 }}>
      <div
        style={{
          maxWidth: '78%',
          padding: '8px 12px',
          borderRadius: 10,
          background: isUser ? '#1677ff' : '#fff',
          color: isUser ? '#fff' : m.error ? '#cf1322' : 'inherit',
          border: isUser ? 'none' : '1px solid #f0f0f0',
          whiteSpace: plain ? 'pre-wrap' : 'normal',
        }}
      >
        {plain ? m.text : <FormattedText text={m.text} />}
        {m.usage && (
          <div style={{ marginTop: 6 }}>
            <Tag color="geekblue" style={{ fontSize: 11 }}>
              {m.usage.totalTokens ?? 0} tokens · in {m.usage.promptTokens ?? 0} / out {m.usage.completionTokens ?? 0}
            </Tag>
          </div>
        )}
      </div>
    </div>
  )
}
