import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Card, Input, Button, Space, Typography, Tag, App, Row, Col, Empty } from 'antd'
import { SendOutlined, PlusOutlined } from '@ant-design/icons'
import { useAssistant, useConversations } from './aiAdminHooks.js'
import { getConversationMessages } from './aiAdminApi.js'
import { getErrorMessage } from '../../utils/apiError.js'

const STATUS_COLOR = { ACTIVE: 'blue', COMPLETED: 'green', FAILED: 'red' }

// Test chat for the AI agent, with a session list on the left (like a normal chat app). Paste a patient
// token to chat AS that patient. Click a past session to reopen its history (user + assistant only).
export default function AiChatTestPage() {
  const { message } = App.useApp()
  const qc = useQueryClient()
  const assistant = useAssistant()
  const [token, setToken] = useState(() => localStorage.getItem('aiTestPatientToken') || '')
  const { data: sessions } = useConversations(token)   // list scoped to the pasted token's user

  const [sessionId, setSessionId] = useState(() => crypto.randomUUID())
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [showToken, setShowToken] = useState(false)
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

  // Reopen a past session: load its transcript (USER + ASSISTANT turns) and switch to it.
  const openSession = async (sid) => {
    if (sid === sessionId) return
    setSessionId(sid)
    setMessages([])
    try {
      const rows = await getConversationMessages(sid, token.trim() || undefined)
      setMessages((rows ?? []).map((r) => ({
        role: r.role === 'USER' ? 'user' : 'assistant',
        text: r.content,
        usage: r.role === 'ASSISTANT' && r.totalTokens != null
          ? { promptTokens: r.promptTokens, completionTokens: r.completionTokens, totalTokens: r.totalTokens }
          : undefined,
      })))
    } catch (e) {
      message.error(getErrorMessage(e))
    }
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
      qc.invalidateQueries({ queryKey: ['ai-conversations'] })   // new/updated session shows in the list
    } catch (e) {
      message.error(getErrorMessage(e))
      setMessages((m) => [...m, { role: 'assistant', text: getErrorMessage(e), error: true }])
    }
  }

  // Enter sends; Shift+Enter inserts a new line.
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  // Per-session token totals: sum the tokens stored on the assistant turns we have loaded (no DB needed).
  const totals = messages.reduce(
    (a, m) => {
      if (m.usage) {
        a.in += m.usage.promptTokens || 0
        a.out += m.usage.completionTokens || 0
        a.total += m.usage.totalTokens || 0
      }
      return a
    },
    { in: 0, out: 0, total: 0 },
  )

  const panelHeight = 'calc(100vh - 50px)'

  return (
    <Row gutter={12} style={{ height: panelHeight }}>
      <Col xs={24} md={7} style={{ height: '100%' }}>
        <Card
          size="small"
          title="Chats"
          extra={<Button size="small" icon={<PlusOutlined />} onClick={newChat}>New</Button>}
          style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
          styles={{ body: { flex: 1, overflow: 'hidden', padding: 8 } }}
        >
          <div style={{ height: '100%', overflowY: 'auto' }}>
            {(sessions ?? []).length === 0 && (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No chats yet" />
            )}
            {(sessions ?? []).map((s) => (
              <SessionItem key={s.sessionId} s={s} active={s.sessionId === sessionId} onClick={() => openSession(s.sessionId)} />
            ))}
          </div>
        </Card>
      </Col>

      <Col xs={24} md={17} style={{ height: '100%' }}>
        <Card
          title="AI Chat (test)"
          extra={
            <Space size={8} wrap>
              <Typography.Text type="secondary" ellipsis title={sessionId} style={{ fontSize: 11, maxWidth: 170 }}>
                session: {sessionId}
              </Typography.Text>
              <Tag color="geekblue" style={{ fontSize: 11, margin: 0 }}>
                in {totals.in} · out {totals.out} · total {totals.total}
              </Tag>
            </Space>
          }
          style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
          styles={{ body: { flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' } }}
        >
          <div style={{ marginBottom: 12 }}>
            <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setShowToken((v) => !v)}>
              {showToken ? 'Hide token' : token ? 'Patient token set ✓ — change' : '+ Set patient token (optional)'}
            </Button>
            {showToken && (
              <Input
                value={token}
                onChange={(e) => onToken(e.target.value)}
                placeholder="Paste raw patient token — chat AS this patient; blank = admin"
                autoComplete="off"
                style={{ marginTop: 6 }}
              />
            )}
          </div>

          <div style={{ flex: 1, overflowY: 'auto', background: 'rgba(0,0,0,0.02)', borderRadius: 8, padding: 12 }}>
            {messages.length === 0 && (
              <Typography.Text type="secondary">
                Start the conversation — e.g. “I have chest pain, I want to see a doctor”.
              </Typography.Text>
            )}
            {messages.map((m, i) => <Bubble key={i} m={m} />)}
            {assistant.isPending && <Typography.Text type="secondary">Assistant is typing…</Typography.Text>}
            <div ref={endRef} />
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'flex-end' }}>
            <Input.TextArea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Type a message…  (Enter to send, Shift+Enter for a new line)"
              autoSize={{ minRows: 1, maxRows: 4 }}
              disabled={assistant.isPending}
              style={{ flex: 1 }}
            />
            <Button type="primary" icon={<SendOutlined />} onClick={send} loading={assistant.isPending}>
              Send
            </Button>
          </div>
        </Card>
      </Col>
    </Row>
  )
}

// One row in the session list: the chat's name + a status badge.
function SessionItem({ s, active, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        padding: '8px 10px',
        borderRadius: 8,
        cursor: 'pointer',
        marginBottom: 4,
        background: active ? 'rgba(22,119,255,0.1)' : 'transparent',
      }}
    >
      <Typography.Text ellipsis style={{ display: 'block', fontSize: 13 }}>
        {s.name || 'Untitled chat'}
      </Typography.Text>
      <Tag color={STATUS_COLOR[s.status] || 'default'} style={{ fontSize: 10, marginTop: 2 }}>
        {s.status}
      </Tag>
    </div>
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
