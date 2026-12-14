import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Card, Input, Button, Space, Typography, Tag, App, Row, Col, Empty, Collapse, Switch } from 'antd'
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
  const [pending, setPending] = useState(0)          // in-flight requests (so you can send while waiting)
  const [pendingSince, setPendingSince] = useState(null)
  const [stream, setStream] = useState(true)         // stream live progress stages while the reply is built
  const [stage, setStage] = useState(null)           // current progress stage text (when streaming)
  const [, setTick] = useState(0)                    // drives the live "typing" timer
  const endRef = useRef(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, pending])

  // Tick every 100ms while a reply is in flight, so the elapsed timer counts up live.
  useEffect(() => {
    if (pending === 0) return undefined
    const t = setInterval(() => setTick((n) => n + 1), 100)
    return () => clearInterval(t)
  }, [pending])

  // Client-side progress stages while a reply is in flight (purely cosmetic — no backend streaming).
  useEffect(() => {
    if (!stream || pending === 0) { setStage(null); return undefined }
    const stages = ['Understanding your message…', 'Preparing your response…', 'Almost there…']
    let i = 0
    setStage(stages[0])
    const t = setInterval(() => { i = (i + 1) % stages.length; setStage(stages[i]) }, 3500)
    return () => clearInterval(t)
  }, [stream, pending])

  const elapsedSec = pending > 0 && pendingSince ? ((Date.now() - pendingSince) / 1000).toFixed(1) : null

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
    if (!question) return                       // no pending-guard: you may send while a reply is in flight
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: question }])
    const start = Date.now()
    setPending((p) => p + 1)
    setPendingSince(start)
    try {
      const res = await assistant.mutateAsync({ question, sessionId, token: token.trim() || undefined })
      if (res?.sessionId) setSessionId(res.sessionId)
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          text: res.reply,
          usage: res,
          debug: res?.interpreterDebug ?? null,
          flowExecution: res?.flowExecution ?? null,
          durationMs: Date.now() - start,
          animate: stream,          // typewriter the reply when streaming is on
        },
      ])
      qc.invalidateQueries({ queryKey: ['ai-conversations'] })
    } catch (e) {
      message.error(getErrorMessage(e))
      setMessages((m) => [...m, { role: 'assistant', text: getErrorMessage(e), error: true, durationMs: Date.now() - start }])
    } finally {
      setPending((p) => Math.max(0, p - 1))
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
            {pending > 0 && <TypingIndicator elapsed={elapsedSec} count={pending} stage={stream ? stage : null} />}
            <div ref={endRef} />
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'flex-end' }}>
            <Input.TextArea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Type a message…  (Enter to send, Shift+Enter for a new line)"
              autoSize={{ minRows: 1, maxRows: 4 }}
              style={{ flex: 1 }}
            />
            <Button type="primary" icon={<SendOutlined />} onClick={send}>
              Send
            </Button>
          </div>
          <div style={{ marginTop: 8, textAlign: 'right' }}>
            <Typography.Text type="secondary" style={{ fontSize: 12, marginRight: 8 }}>Stream progress</Typography.Text>
            <Switch size="small" checked={stream} onChange={setStream} />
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

// Expandable Phase 1 interpreter debug panel rendered below an assistant reply in the test chat.
function InterpreterDebugPanel({ debug, hasFlowEngine }) {
  const isValid = debug.validationStatus === 'VALID'
  const extractedEntries = Object.entries(debug.extractedSlots || {})
  const mentionEntries = Object.entries(debug.mentions || {})
  const allowedIntents = debug.allowedIntents || []
  const declaredSlots = debug.declaredSlots || []

  const items = [
    {
      key: 'debug',
      label: (
        <Space size={6}>
          <Typography.Text style={{ fontSize: 12 }}>Interpreter Preview / Understanding</Typography.Text>
          <Tag color={isValid ? 'green' : 'red'} style={{ fontSize: 10, margin: 0 }}>
            {debug.validationStatus || 'UNKNOWN'}
          </Tag>
        </Space>
      ),
      children: (
        <div style={{ fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {!hasFlowEngine && (
            <Typography.Text type="secondary" italic style={{ fontSize: 11, marginBottom: 4 }}>
              Diagnostic interpretation only. The current agent execution does not yet consume this result.
            </Typography.Text>
          )}
          <div>
            <Typography.Text type="secondary">Action: </Typography.Text>
            <Tag color="blue" style={{ fontSize: 11 }}>{debug.action || '—'}</Tag>
          </div>
          <div>
            <Typography.Text type="secondary">Intent: </Typography.Text>
            <Typography.Text strong>{debug.intent || '—'}</Typography.Text>
          </div>
          <div>
            <Typography.Text type="secondary">Extracted slots: </Typography.Text>
            {extractedEntries.length === 0 ? (
              <Typography.Text code>{'{}'}</Typography.Text>
            ) : (
              <ul style={{ margin: '2px 0', paddingLeft: 18 }}>
                {extractedEntries.map(([k, v]) => (
                  <li key={k}>
                    <Typography.Text code>{k}</Typography.Text>: {String(v)}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <Typography.Text type="secondary">Hint mentions (SELECT): </Typography.Text>
            {mentionEntries.length === 0 ? (
              <Typography.Text code>{'{}'}</Typography.Text>
            ) : (
              <ul style={{ margin: '2px 0', paddingLeft: 18 }}>
                {mentionEntries.map(([k, v]) => (
                  <li key={k}>
                    <Typography.Text code>{k}</Typography.Text>: {String(v)}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <Typography.Text type="secondary">Allowed intents: </Typography.Text>
            {allowedIntents.length === 0 ? '—' : (
              <Space size={4} wrap>
                {allowedIntents.map((name) => (
                  <Tag key={name} style={{ fontSize: 11, margin: 0 }}>{name}</Tag>
                ))}
              </Space>
            )}
          </div>
          <div>
            <Typography.Text type="secondary">Declared COLLECT slots: </Typography.Text>
            {declaredSlots.length === 0 ? (
              <Typography.Text type="secondary">(none)</Typography.Text>
            ) : (
              <ul style={{ margin: '2px 0', paddingLeft: 18 }}>
                {declaredSlots.map((s) => (
                  <li key={s.name}>
                    <Typography.Text code>{s.name}</Typography.Text>
                    {s.valueType ? ` (${s.valueType})` : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {debug.optionId && (
            <div>
              <Typography.Text type="secondary">Selected option ID: </Typography.Text>
              <Typography.Text code>{debug.optionId}</Typography.Text>
            </div>
          )}
          <div>
            <Typography.Text type="secondary">Validation: </Typography.Text>
            <Tag color={isValid ? 'green' : 'red'} style={{ fontSize: 11, margin: 0 }}>
              {debug.validationStatus || 'UNKNOWN'}
            </Tag>
          </div>
          {debug.error && (
            <div>
              <Typography.Text type="secondary">Error: </Typography.Text>
              <Typography.Text type="danger">{debug.error}</Typography.Text>
            </div>
          )}
        </div>
      ),
    },
  ]

  return (
    <Collapse
      size="small"
      ghost
      items={items}
      style={{ marginTop: 6, background: 'rgba(0,0,0,0.02)', borderRadius: 6 }}
    />
  )
}

const FLOW_STATUS_COLOR = {
  IDLE: 'default',
  ACTIVE: 'processing',
  COMPLETED: 'green',
  CANCELLED: 'orange',
  FAILED: 'red',
}

// Expandable Phase 3 Flow Engine & Tool Execution diagnostics panel.
function FlowExecutionPanel({ flow }) {
  const tools = flow.toolExecutions || []
  const items = [
    {
      key: 'flow',
      label: (
        <Space size={6} wrap>
          <Typography.Text style={{ fontSize: 12 }}>Flow Engine Execution</Typography.Text>
          <Tag color={FLOW_STATUS_COLOR[flow.status] || 'default'} style={{ fontSize: 10, margin: 0 }}>
            {flow.status || 'IDLE'}
          </Tag>
          {flow.waitingForInput && (
            <Tag color="gold" style={{ fontSize: 10, margin: 0 }}>Waiting for input</Tag>
          )}
          {flow.waitingForConfirmation && (
            <Tag color="volcano" style={{ fontSize: 10, margin: 0 }}>Waiting for confirmation</Tag>
          )}
        </Space>
      ),
      children: (
        <div style={{ fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div>
            <Typography.Text type="secondary">Current intent: </Typography.Text>
            <Typography.Text strong>{flow.intent || '—'}</Typography.Text>
          </div>
          <div>
            <Typography.Text type="secondary">Current step ID: </Typography.Text>
            <Typography.Text code>{flow.currentStepId || '—'}</Typography.Text>
          </div>
          <div>
            <Typography.Text type="secondary">Flow status: </Typography.Text>
            <Tag color={FLOW_STATUS_COLOR[flow.status] || 'default'} style={{ fontSize: 11, margin: 0 }}>
              {flow.status || 'IDLE'}
            </Tag>
          </div>
          <div>
            <Typography.Text type="secondary">Waiting for patient input: </Typography.Text>
            <Typography.Text>{flow.waitingForInput ? 'Yes' : 'No'}</Typography.Text>
          </div>
          <div>
            <Typography.Text type="secondary">Waiting for confirmation: </Typography.Text>
            <Typography.Text>{flow.waitingForConfirmation ? 'Yes' : 'No'}</Typography.Text>
          </div>
          <div>
            <Typography.Text type="secondary">Tool Execution: </Typography.Text>
            {tools.length === 0 ? (
              <Typography.Text type="secondary">(none this turn)</Typography.Text>
            ) : (
              <ul style={{ margin: '2px 0', paddingLeft: 18 }}>
                {tools.map((t, idx) => (
                  <li key={`${t.toolName}-${idx}`}>
                    <Typography.Text code>{t.toolName}</Typography.Text>{' '}
                    <Tag color={t.ok ? 'green' : 'red'} style={{ fontSize: 10, margin: 0 }}>
                      {t.ok ? 'OK' : 'FAILED'}
                    </Tag>
                    {t.message ? ` — ${t.message}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {flow.error && (
            <div>
              <Typography.Text type="secondary">Error: </Typography.Text>
              <Typography.Text type="danger">{flow.error}</Typography.Text>
            </div>
          )}
        </div>
      ),
    },
  ]

  return (
    <Collapse
      size="small"
      ghost
      items={items}
      style={{ marginTop: 6, background: 'rgba(22,119,255,0.04)', borderRadius: 6 }}
    />
  )
}

// Reveal text progressively (typewriter). When disabled, returns the full text immediately.
function useTypewriter(text, enabled) {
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

// One chat bubble; assistant replies are formatted and also show the token usage + interpreter & flow debug of that turn.
function Bubble({ m }) {
  const isUser = m.role === 'user'
  const plain = isUser || m.error
  const animating = !!m.animate && !plain
  const shownText = useTypewriter(m.text, animating)
  const typingDone = !animating || shownText === m.text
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
        {plain
          ? m.text
          : typingDone
            ? <FormattedText text={m.text} />
            : <span style={{ whiteSpace: 'pre-wrap' }}>{shownText}</span>}
        {(m.usage || m.durationMs != null) && (
          <div style={{ marginTop: 6 }}>
            {m.usage && (
              <Tag color="geekblue" style={{ fontSize: 11 }}>
                {m.usage.totalTokens ?? 0} tokens · in {m.usage.promptTokens ?? 0} / out {m.usage.completionTokens ?? 0}
              </Tag>
            )}
            {m.durationMs != null && (
              <Tag color="default" style={{ fontSize: 11 }}>⏱ {(m.durationMs / 1000).toFixed(1)}s</Tag>
            )}
          </div>
        )}
        {!isUser && m.debug && <InterpreterDebugPanel debug={m.debug} hasFlowEngine={Boolean(m.flowExecution)} />}
        {!isUser && m.flowExecution && <FlowExecutionPanel flow={m.flowExecution} />}
      </div>
    </div>
  )
}

// Animated three-dot "assistant is typing" bubble with a live elapsed-time counter.
function TypingIndicator({ elapsed, count, stage }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 10,
        background: '#fff', border: '1px solid #f0f0f0' }}>
        <span className="ai-typing"><span /><span /><span /></span>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {stage || 'Assistant is typing'}{elapsed ? ` · ${elapsed}s` : ''}{count > 1 ? ` · ${count} pending` : ''}
        </Typography.Text>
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
