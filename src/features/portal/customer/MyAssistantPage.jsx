import { useEffect, useRef, useState } from 'react'
import { Input, Button, App } from 'antd'
import { SendOutlined } from '@ant-design/icons'
import { useSelector } from 'react-redux'
import { useAssistant } from '../../ai/aiAdminHooks.js'
import { getConversations, getConversationMessages } from '../../ai/aiAdminApi.js'
import { getErrorMessage } from '../../../utils/apiError.js'
import { selectUser } from '../../../store/authSlice.js'
import { BRAND } from '../../../app/theme.js'
import { WelcomeGreeting, GREETINGS, FormattedText, useTypewriter, TypingDots } from '../../ai/chatShared.jsx'

// Friendly, patient-facing capabilities (curated — the raw admin intent list isn't reachable here).
const CAPABILITIES = [
  { id: 'book', description: 'Doctor ke saath appointment book karna' },
  { id: 'list', description: 'Apne upcoming aur past appointments dekhna' },
]

const ONE_HOUR_MS = 60 * 60 * 1000

// True if a timestamp is within the last hour. Unparseable/missing → treat as recent (don't drop a chat).
function isRecent(updatedAt) {
  const ts = updatedAt ? new Date(updatedAt).getTime() : NaN
  return Number.isNaN(ts) ? true : Date.now() - ts < ONE_HOUR_MS
}

// Clean patient chat: runs as the logged-in patient, resumes the last active conversation, and hides all
// the admin diagnostics (interpreter/flow panels, token tags, timers, session sidebar).
export default function MyAssistantPage() {
  const { message } = App.useApp()
  const user = useSelector(selectUser)
  const assistant = useAssistant()

  const [sessionId, setSessionId] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [booting, setBooting] = useState(true)        // resolving resume-vs-fresh on open
  const [greetReady, setGreetReady] = useState(false)
  const [greetVariant] = useState(() => Math.floor(Math.random() * GREETINGS.length))
  const endRef = useRef(null)

  const emptyChat = messages.length === 0

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, pending])

  // On open: resume the last conversation only if it is still active AND was used within the last hour;
  // otherwise start a fresh chat (so returning after a long gap feels like a new conversation).
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const list = await getConversations(undefined)
        const last = (list ?? [])[0]
        if (alive && last && last.status === 'ACTIVE' && isRecent(last.updatedAt)) {
          setSessionId(last.sessionId)
          const rows = await getConversationMessages(last.sessionId, undefined)
          if (alive) {
            setMessages((rows ?? []).map((r) => ({
              role: r.role === 'USER' ? 'user' : 'assistant',
              text: r.content,
            })))
          }
        } else if (alive) {
          setSessionId(crypto.randomUUID())
        }
      } catch {
        if (alive) setSessionId(crypto.randomUUID())
      } finally {
        if (alive) setBooting(false)
      }
    })()
    return () => { alive = false }
  }, [])

  // Greeting shows after a short delay (only on an empty, settled chat) so it feels generated.
  useEffect(() => {
    if (booting || !emptyChat) return undefined
    setGreetReady(false)
    const t = setTimeout(() => setGreetReady(true), 2500)
    return () => clearTimeout(t)
  }, [booting, emptyChat, sessionId])

  const send = async () => {
    const question = input.trim()
    if (!question || pending) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: question }])
    setPending(true)
    try {
      const res = await assistant.mutateAsync({ question, sessionId, token: undefined })
      if (res?.sessionId) setSessionId(res.sessionId)
      setMessages((m) => [...m, { role: 'assistant', text: res.reply, animate: true }])
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', text: getErrorMessage(e), error: true }])
      message.error(getErrorMessage(e))
    } finally {
      setPending(false)
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: 'calc(100vh / var(--ui-scale) - 64px)',
      margin: '-28px -32px', background: '#fff',
    }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '24px 32px 8px' }}>
        {!booting && emptyChat && !greetReady && <TypingDots label="Aapke liye tayyari kar raha hoon…" />}
        {!booting && emptyChat && greetReady && (
          <WelcomeGreeting
            name={user?.name || user?.username}
            intro={GREETINGS[greetVariant]}
            capabilities={CAPABILITIES}
            onExample={setInput}
          />
        )}
        {messages.map((m, i) => <Bubble key={i} m={m} />)}
        {pending && <TypingDots />}
        <div ref={endRef} />
      </div>

      <div style={{ borderTop: `1px solid ${BRAND.border}`, padding: '14px 32px 18px', display: 'flex', gap: 10, alignItems: 'flex-end' }}>
        <Input.TextArea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Apna message likhein…  (Enter bhejne ke liye)"
          autoSize={{ minRows: 1, maxRows: 6 }}
          style={{ flex: 1 }}
        />
        <Button type="primary" icon={<SendOutlined />} onClick={send} loading={pending}>Send</Button>
      </div>
    </div>
  )
}

// One clean chat bubble — no token/debug, just the formatted reply (typewriter for fresh assistant replies).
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
      </div>
    </div>
  )
}
