import { useState } from 'react'
import { Row, Col, Card, Button, Typography, Tag, Empty } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import TypedStepEditor, { TYPE_LABEL } from './TypedStepEditor.jsx'

const TYPE_COLOR = { COLLECT: '#1677ff', SELECT: '#722ed1', LIST: '#13c2c2', TOOL: '#52c41a', CONFIRM: '#fa8c16', RESPOND: '#8c8c8c' }

function stepLabel(s) {
  if (s.type === 'TOOL') return s.tool || 'tool'
  if (s.type === 'COLLECT') return s.slot || 'collect'
  if (s.type === 'SELECT') return s.saveAs || 'select'
  if (s.type === 'LIST') return s.tool || 'list'
  if (s.type === 'CONFIRM') return 'confirm'
  if (s.type === 'RESPOND') return (s.message || 'reply').slice(0, 24)
  return s.type
}

// Slots available to steps BEFORE index i (COLLECT.slot + SELECT/LIST.saveAs), and prior TOOL step ids
// (whose output a STEP_OUTPUT reference can read). These drive the editor's slot / step pickers.
const slotsBefore = (steps, i) =>
  steps.slice(0, i).map((s) => (s.type === 'COLLECT' ? s.slot : (s.type === 'SELECT' || s.type === 'LIST') ? s.saveAs : null)).filter(Boolean)
const stepsBefore = (steps, i) =>
  steps.slice(0, i).filter((s) => s.type === 'TOOL' && s.id).map((s) => ({ id: s.id, tool: s.tool, saveAs: s.saveAs }))
const stepIdsBefore = (steps, i) =>
  steps.slice(0, i).filter((s) => s.id).map((s) => s.id)

const NEW_STEP = { id: '', type: 'COLLECT', required: true }

const slug = (v) => String(v || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')

// A readable default id from what the step does (editable afterwards). Empty until the key field is set.
function deriveId(s) {
  if (s.type === 'COLLECT') return s.slot ? `collect_${slug(s.slot)}` : ''
  if (s.type === 'SELECT') return s.saveAs ? `select_${slug(String(s.saveAs).replace(/Id$/, ''))}` : ''
  if (s.type === 'LIST') return s.tool ? `list_${slug(s.tool)}` : ''
  if (s.type === 'TOOL') return s.tool ? slug(s.tool) : ''
  if (s.type === 'CONFIRM') return 'confirm'
  if (s.type === 'RESPOND') return 'respond'
  return ''
}

function uniqueId(base, taken) {
  if (!base || !taken.has(base)) return base
  let n = 2
  while (taken.has(`${base}_${n}`)) n++
  return `${base}_${n}`
}

// Two-pane builder for the typed flow: LEFT clickable step list (run order), RIGHT the editor. Arrows
// reorder; the list order IS the run order.
export default function TypedFlowBuilder({ steps, onChange, tools }) {
  const [selected, setSelected] = useState(steps.length ? 0 : null)

  const update = (i, step) => {
    let next = step
    // Auto-fill a blank id from what the step does, but only when that derived value just changed
    // (so clearing the id to retype it does not immediately refill). Stays editable.
    if (!step.id && deriveId(step) && deriveId(step) !== deriveId(steps[i])) {
      const taken = new Set(steps.filter((_, idx) => idx !== i).map((s) => s.id).filter(Boolean))
      next = { ...step, id: uniqueId(deriveId(step), taken) }
    }
    onChange(steps.map((s, idx) => (idx === i ? next : s)))
  }
  const move = (i, dir) => {
    const j = i + dir
    if (j < 0 || j >= steps.length) return
    const next = [...steps]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
    setSelected(j)
  }
  const remove = (i) => {
    onChange(steps.filter((_, idx) => idx !== i))
    setSelected(steps.length > 1 ? Math.max(0, i - 1) : null)
  }
  const add = () => {
    onChange([...steps, { ...NEW_STEP }])
    setSelected(steps.length)
  }

  return (
    <Row gutter={16}>
      <Col xs={24} md={9}>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>STEPS · {steps.length}</Typography.Text>
        <div style={{ marginTop: 8, maxHeight: 520, overflow: 'auto' }}>
          {steps.length === 0 && <Empty description="No steps" style={{ margin: '16px 0' }} />}
          {steps.map((s, i) => {
            const active = i === selected
            return (
              <Card
                key={i}
                size="small"
                onClick={() => setSelected(i)}
                style={{
                  marginBottom: 8, cursor: 'pointer',
                  borderLeft: `3px solid ${TYPE_COLOR[s.type]}`,
                  background: active ? '#f0f5ff' : undefined,
                  borderColor: active ? '#1677ff' : undefined,
                }}
                styles={{ body: { padding: '8px 12px' } }}
              >
                <Row justify="space-between" align="middle" wrap={false}>
                  <Col flex="auto" style={{ minWidth: 0 }}>
                    <Typography.Text strong ellipsis style={{ display: 'block' }}>{stepLabel(s)}</Typography.Text>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>{TYPE_LABEL[s.type]}</Typography.Text>
                  </Col>
                  <Tag color={TYPE_COLOR[s.type]} style={{ marginInlineEnd: 0 }}>{i + 1}</Tag>
                </Row>
              </Card>
            )
          })}
        </div>
        <Button type="dashed" icon={<PlusOutlined />} block onClick={add} style={{ marginTop: 4 }}>Add step</Button>
      </Col>

      <Col xs={24} md={15}>
        <Card size="small" style={{ minHeight: 460 }}>
          {selected == null || !steps[selected] ? (
            <Typography.Text type="secondary">Pick a step on the left to edit it, or add one.</Typography.Text>
          ) : (
            <TypedStepEditor
              key={selected}
              step={steps[selected]}
              index={selected}
              total={steps.length}
              tools={tools}
              priorSlots={slotsBefore(steps, selected)}
              priorSteps={stepsBefore(steps, selected)}
              priorStepIds={stepIdsBefore(steps, selected)}
              onChange={(step) => update(selected, step)}
              onMove={(dir) => move(selected, dir)}
              onDelete={() => remove(selected)}
            />
          )}
        </Card>
      </Col>
    </Row>
  )
}
