import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card, Space, Select, Input, Button, Typography, App, Alert } from 'antd'
import { SaveOutlined, EyeOutlined, EyeInvisibleOutlined } from '@ant-design/icons'
import { intents, tools, useIntentFlows, useSaveIntentFlow } from './aiAdminHooks.js'
import { getErrorMessage } from '../../utils/apiError.js'
import TypedFlowBuilder from './TypedFlowBuilder.jsx'

// Drop empty strings / nulls / empty objects+arrays so the saved JSON stays clean (keeps false / 0).
function prune(value) {
  if (Array.isArray(value)) {
    const arr = value.map(prune).filter((v) => v !== undefined)
    return arr.length ? arr : undefined
  }
  if (value && typeof value === 'object') {
    const out = {}
    Object.entries(value).forEach(([k, v]) => {
      const p = prune(v)
      if (p !== undefined) out[k] = p
    })
    return Object.keys(out).length ? out : undefined
  }
  return value === '' || value === null ? undefined : value
}

// Full-page builder for the new typed intent flows. Pick an intent (loads its flow if one exists), build
// the steps visually, preview the JSON, and save. The body sent to the API IS the flow JSON.
export default function IntentFlowBuilderPage() {
  const { message } = App.useApp()
  const { data: intentList } = intents.useList()
  const { data: toolList } = tools.useList()
  const { data: flowList } = useIntentFlows()
  const save = useSaveIntentFlow()
  const [searchParams] = useSearchParams()

  const [intentName, setIntentName] = useState(null)
  const [flowName, setFlowName] = useState('')
  const [steps, setSteps] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [showJson, setShowJson] = useState(false)
  const [jsonDraft, setJsonDraft] = useState(null)

  const toolsSafe = toolList ?? []

  // Pick an intent and load its saved flow (matched on the intent name INSIDE the flow JSON, which is
  // always present - no reliance on the nested intent association).
  const onPickIntent = useCallback((name) => {
    setIntentName(name)
    const parse = (f) => { try { return JSON.parse(f.flowDefinition || '{}') } catch { return null } }
    const hit = (flowList ?? []).map((f) => ({ f, def: parse(f) })).find((x) => x.def?.intent === name)
    setFlowName(hit?.def?.name || name)
    setSteps(Array.isArray(hit?.def?.steps) ? hit.def.steps : [])
    setEditingId(hit?.f?.id ?? null)
  }, [flowList])

  // Deep-linked from an intent row (?intent=NAME): auto-pick once the lists have loaded.
  useEffect(() => {
    const pre = searchParams.get('intent')
    if (pre && !intentName && (intentList?.length) && flowList) onPickIntent(pre)
  }, [searchParams, intentList, flowList, intentName, onPickIntent])

  const flowJson = useMemo(() => {
    const def = {
      intent: intentName,
      name: flowName || intentName,
      steps: steps.map((s) => prune(s) || {}),
    }
    return JSON.stringify(def, null, 2)
  }, [intentName, flowName, steps])

  // The JSON panel mirrors the builder until the user edits it (jsonDraft != null), then it is their text.
  const jsonText = jsonDraft ?? flowJson
  const jsonError = useMemo(() => {
    if (jsonDraft == null) return null
    try { JSON.parse(jsonDraft); return null } catch (e) { return e.message }
  }, [jsonDraft])

  const formatJson = () => {
    try { setJsonDraft(JSON.stringify(JSON.parse(jsonText), null, 2)) }
    catch (e) { message.error('Invalid JSON: ' + e.message) }
  }
  const applyJson = () => {
    let obj
    try { obj = JSON.parse(jsonText) } catch (e) { message.error('Invalid JSON: ' + e.message); return }
    if (obj.intent) setIntentName(obj.intent)
    setFlowName(obj.name ?? '')
    setSteps(Array.isArray(obj.steps) ? obj.steps : [])
    setJsonDraft(null)
    message.success('JSON applied to the builder')
  }

  // AGENT-mode intents ko flow/steps nahi chahiye — wo LLM + tools se chalte hain.
  const currentIntent = useMemo(
    () => (intentList ?? []).find((i) => i.name === intentName),
    [intentList, intentName],
  )
  const isAgentIntent = currentIntent?.mode === 'AGENT'

  // AGENT config (tools + instructions) builder me hi edit ho — intent pick hote hi load.
  const saveIntent = intents.useSave()
  const [agentTools, setAgentTools] = useState([])
  const [agentPrompt, setAgentPrompt] = useState('')
  useEffect(() => {
    if (!currentIntent) return
    setAgentTools(currentIntent.agentTools ? currentIntent.agentTools.split(',').map((t) => t.trim()).filter(Boolean) : [])
    setAgentPrompt(currentIntent.agentPrompt ?? '')
  }, [currentIntent])

  // AGENT intent ki config same intents endpoint se save hoti hai (flow JSON nahi).
  const onSaveAgent = () => {
    saveIntent.mutate(
      {
        id: currentIntent.id,
        payload: {
          name: currentIntent.name,
          description: currentIntent.description,
          enabled: currentIntent.enabled,
          mode: 'AGENT',
          agentTools: agentTools.join(','),
          agentPrompt: agentPrompt.trim() || null,
        },
      },
      {
        onSuccess: () => message.success('Agent config saved'),
        onError: (e) => message.error(getErrorMessage(e)),
      },
    )
  }

  const problems = useMemo(() => {
    const list = []
    if (!intentName) list.push('Pick an intent.')
    if (isAgentIntent) return list // AGENT intent -> koi flow validation nahi
    if (steps.length === 0) list.push('Add at least one step.')
    const byId = new Map()
    steps.forEach((s, i) => {
      if (!s.id) list.push(`Step ${i + 1} needs an id.`)
      else if (byId.has(s.id)) list.push(`Duplicate step id: ${s.id}`)
      if (s.id) byId.set(s.id, s)
    })
    steps.forEach((s) => {
      const who = s.id || 'A step'
      if (s.options?.source === 'STEP_OUTPUT') {
        const ref = s.options?.step
        if (!ref) list.push(`${who}: pick the tool step for its options.`)
        else if (!byId.has(ref)) list.push(`${who}: options step "${ref}" does not exist.`)
        else if (byId.get(ref).type !== 'TOOL') list.push(`${who}: options step "${ref}" must be a TOOL step.`)
      }
      if (s.onEmptyGoTo && !byId.has(s.onEmptyGoTo)) list.push(`${who}: "on empty, go to" step "${s.onEmptyGoTo}" does not exist.`)
    })
    return list
  }, [intentName, steps, isAgentIntent])

  const onSave = () => {
    if (problems.length) {
      message.error(problems[0])
      return
    }
    save.mutate(
      { id: editingId, json: flowJson },
      {
        onSuccess: () => message.success(editingId ? 'Flow updated' : 'Flow created'),
        onError: (e) => message.error(getErrorMessage(e)),
      },
    )
  }

  return (
    <div>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>Flow builder</Typography.Title>
        <Space>
          <Button icon={showJson ? <EyeInvisibleOutlined /> : <EyeOutlined />} onClick={() => setShowJson((v) => !v)}>
            {showJson ? 'Hide JSON' : 'View JSON'}
          </Button>
          <Button type="primary" icon={<SaveOutlined />} loading={save.isPending || saveIntent.isPending} disabled={!intentName} onClick={isAgentIntent ? onSaveAgent : onSave}>
            {isAgentIntent || editingId ? 'Update' : 'Save'}
          </Button>
        </Space>
      </Space>

      <Card size="small" style={{ marginBottom: 16 }}>
        <Space wrap>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>Intent</Typography.Text>
            <br />
            <Select
              showSearch
              style={{ width: 240 }}
              value={intentName}
              placeholder="BOOK_APPOINTMENT"
              options={(intentList ?? []).map((i) => ({ value: i.name, label: i.name }))}
              onChange={onPickIntent}
            />
          </div>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>Flow name</Typography.Text>
            <br />
            <Input style={{ width: 220 }} value={flowName} onChange={(e) => setFlowName(e.target.value)} placeholder="Book Appointment" />
          </div>
        </Space>
      </Card>

      {problems.length > 0 && intentName && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }} message={problems.join('  ·  ')} />
      )}

      {showJson && (
        <Card
          size="small"
          title="Flow JSON (editable — paste & apply)"
          style={{ marginBottom: 16 }}
          extra={
            <Space>
              <Button size="small" onClick={formatJson}>Format</Button>
              <Button size="small" type="primary" disabled={!!jsonError} onClick={applyJson}>Apply to builder</Button>
              {jsonDraft != null && <Button size="small" onClick={() => setJsonDraft(null)}>Reset</Button>}
            </Space>
          }
        >
          <Input.TextArea
            value={jsonText}
            onChange={(e) => setJsonDraft(e.target.value)}
            autoSize={{ minRows: 10, maxRows: 26 }}
            spellCheck={false}
            status={jsonError ? 'error' : undefined}
            style={{ fontFamily: 'monospace', fontSize: 12 }}
          />
          {jsonError && (
            <Typography.Text type="danger" style={{ fontSize: 12, display: 'block', marginTop: 6 }}>
              ⚠ Invalid JSON: {jsonError}
            </Typography.Text>
          )}
        </Card>
      )}

      {!intentName ? (
        <Card><Typography.Text type="secondary">Pick an intent above to start building its flow.</Typography.Text></Card>
      ) : isAgentIntent ? (
        <Card size="small" title="Agent config — LLM + tools (koi step flow nahi)">
          <div style={{ marginBottom: 12 }}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>Agent tools</Typography.Text>
            <br />
            <Select
              mode="multiple"
              style={{ width: '100%' }}
              value={agentTools}
              onChange={setAgentTools}
              options={toolsSafe.map((t) => ({ value: t.name, label: t.name }))}
              placeholder="list_appointments, get_consultation"
            />
          </div>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>Agent instructions</Typography.Text>
            <Input.TextArea
              rows={6}
              value={agentPrompt}
              onChange={(e) => setAgentPrompt(e.target.value)}
              placeholder="is agent ka kaam + rules (blank = default)"
            />
          </div>
        </Card>
      ) : (
        <TypedFlowBuilder steps={steps} onChange={setSteps} tools={toolsSafe} />
      )}
    </div>
  )
}
