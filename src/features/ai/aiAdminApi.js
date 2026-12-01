import axios from 'axios'
import axiosClient from '../../api/axiosClient.js'

// Unwrap the ApiResponse envelope (same as axiosClient does) for raw calls made with a custom token.
const unwrap = (res) =>
  res.data && typeof res.data === 'object' && 'success' in res.data ? (res.data.data ?? null) : res.data

// --- Intents ---
export const getIntents = () => axiosClient.get('/ai-admin/intents')
export const createIntent = (payload) => axiosClient.post('/ai-admin/intents', payload)
export const updateIntent = (id, payload) => axiosClient.put(`/ai-admin/intents/${id}`, payload)
export const deleteIntent = (id) => axiosClient.delete(`/ai-admin/intents/${id}`)

// --- Tools ---
export const getTools = () => axiosClient.get('/ai-admin/tools')
export const createTool = (payload) => axiosClient.post('/ai-admin/tools', payload)
export const updateTool = (id, payload) => axiosClient.put(`/ai-admin/tools/${id}`, payload)
export const deleteTool = (id) => axiosClient.delete(`/ai-admin/tools/${id}`)
export const testTool = (id, inputs) => axiosClient.post(`/ai-admin/tools/${id}/test`, inputs)

// --- Flows ---
// Assistant chat (live-test a flow). With a patient token it runs AS that patient (so patient-scoped
// tools work); without it, as the current admin.
export const handleAssistant = (payload, token, sessionId) => {
  const sessionHeader = sessionId ? { 'X-Ai-Session-Id': sessionId } : {} // one row per conversation
  if (!token) return axiosClient.post('/assistant/handle', payload, { headers: sessionHeader })
  const raw = token.replace(/^Bearer\s+/i, '').trim() // accept with or without the "Bearer " prefix
  return axios
    .post('/api/v1/assistant/handle', payload,
      { headers: { ...sessionHeader, Authorization: `Bearer ${raw}`, 'Content-Type': 'application/json' } })
    .then(unwrap)
}

// A GET that runs AS the pasted patient token when present, else as the current admin — so the whole
// chat page (list + history) is scoped to the same user as the conversation.
const authGet = (path, token) => {
  if (!token) return axiosClient.get(path)
  const raw = token.replace(/^Bearer\s+/i, '').trim()
  return axios.get(`/api/v1${path}`, { headers: { Authorization: `Bearer ${raw}` } }).then(unwrap)
}

// Chat session list + one session's history (USER + ASSISTANT only) for the test chat sidebar.
export const getConversations = (token) => authGet('/assistant/conversations', token)
export const getConversationMessages = (sessionId, token) =>
  authGet(`/assistant/conversations/${encodeURIComponent(sessionId)}/messages`, token)

// --- Intent flows (new typed model) --- the body IS the raw flow JSON (intent + version live inside it).
const jsonBody = { headers: { 'Content-Type': 'application/json' } }
export const getIntentFlows = () => axiosClient.get('/ai-admin/intent-flows')
export const createIntentFlow = (json) => axiosClient.post('/ai-admin/intent-flows', json, jsonBody)
export const updateIntentFlow = (id, json) => axiosClient.put(`/ai-admin/intent-flows/${id}`, json, jsonBody)
export const deleteIntentFlow = (id) => axiosClient.delete(`/ai-admin/intent-flows/${id}`)
