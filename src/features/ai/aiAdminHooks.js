import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as api from './aiAdminApi.js'

// Test-run a tool by id with admin-supplied inputs.
export const useTestTool = () =>
  useMutation({ mutationFn: ({ id, inputs }) => api.testTool(id, inputs) })

// Send one message to the assistant (live flow test). sessionId = the conversation; token = run as that patient.
export const useAssistant = () =>
  useMutation({ mutationFn: ({ question, sessionId, token }) => api.handleAssistant({ question }, token, sessionId) })

// One small helper builds the list query + create/update/delete mutations for a resource, so intents,
// tools and flows all share the same react-query wiring (list auto-refreshes after any change).
function makeHooks(key, fns) {
  const useList = () => useQuery({ queryKey: [key], queryFn: fns.list })
  const useSave = () => {
    const qc = useQueryClient()
    return useMutation({
      mutationFn: ({ id, payload }) => (id ? fns.update(id, payload) : fns.create(payload)),
      onSuccess: () => qc.invalidateQueries({ queryKey: [key] }),
    })
  }
  const useRemove = () => {
    const qc = useQueryClient()
    return useMutation({
      mutationFn: fns.remove,
      onSuccess: () => qc.invalidateQueries({ queryKey: [key] }),
    })
  }
  return { useList, useSave, useRemove }
}

export const intents = makeHooks('ai-intents', {
  list: api.getIntents, create: api.createIntent, update: api.updateIntent, remove: api.deleteIntent,
})
export const tools = makeHooks('ai-tools', {
  list: api.getTools, create: api.createTool, update: api.updateTool, remove: api.deleteTool,
})
// Chat session list for the test-chat sidebar, scoped to the pasted token's user (refreshes after each send).
export const useConversations = (token) =>
  useQuery({ queryKey: ['ai-conversations', token || 'admin'], queryFn: () => api.getConversations(token) })

// Intent flows (new typed model): save sends the raw flow JSON string (not an object).
export const useIntentFlows = () => useQuery({ queryKey: ['ai-intent-flows'], queryFn: api.getIntentFlows })
export const useSaveIntentFlow = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, json }) => (id ? api.updateIntentFlow(id, json) : api.createIntentFlow(json)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai-intent-flows'] }),
  })
}
