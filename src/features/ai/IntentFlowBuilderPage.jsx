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
  const [version, setVersion] = useState(1)
  const [steps, setSteps] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [showJson, setShowJson] = useState(false)

  const toolsSafe = toolList ?? []

  // Pick an intent and load its saved flow (matched on the intent name INSIDE the flow JSON, which is
  // always present - no reliance on the nested intent association).
  const onPickIntent = useCallback((name) => {
    setIntentName(name)
    const parse = (f) => { try { return JSON.parse(f.flowDefinition || '{}') } catch { return null } }
    const hit = (flowList ?? []).map((f) => ({ f, def: parse(f) })).find((x) => x.def?.intent === name)
    setFlowName(hit?.def?.name || name)
    setVersion(hit?.def?.version || 1)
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
      version: Number(version) || 1,
      steps: steps.map((s) => prune(s) || {}),
    }
    return JSON.stringify(def, null, 2)
  }, [intentName, flowName, version, steps])

  const problems = useMemo(() => {
    const list = []
    if (!intentName) list.push('Pick an intent.')
    if (steps.length === 0) list.push('Add at least one step.')
    const ids = new Set()
    steps.forEach((s, i) => {
      if (!s.id) list.push(`Step ${i + 1} needs an id.`)
      else if (ids.has(s.id)) list.push(`Duplicate step id: ${s.id}`)
      ids.add(s.id)
    })
    return list
  }, [intentName, steps])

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
          <Button type="primary" icon={<SaveOutlined />} loading={save.isPending} disabled={!intentName} onClick={onSave}>
            {editingId ? 'Update' : 'Save'}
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
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>Version</Typography.Text>
            <br />
            <Input type="number" style={{ width: 90 }} value={version} onChange={(e) => setVersion(e.target.value)} min={1} />
          </div>
        </Space>
      </Card>

      {problems.length > 0 && intentName && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }} message={problems.join('  ·  ')} />
      )}

      {showJson && (
        <Card size="small" title="Flow JSON" style={{ marginBottom: 16 }}>
          <pre style={{ margin: 0, maxHeight: 320, overflow: 'auto', fontSize: 12 }}>{flowJson}</pre>
        </Card>
      )}

      {intentName ? (
        <TypedFlowBuilder steps={steps} onChange={setSteps} tools={toolsSafe} />
      ) : (
        <Card><Typography.Text type="secondary">Pick an intent above to start building its flow.</Typography.Text></Card>
      )}
    </div>
  )
}
