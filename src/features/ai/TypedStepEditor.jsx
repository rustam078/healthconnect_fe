import { useState } from 'react'
import { Input, Select, Switch, Space, Button, Typography, Tag, Divider, AutoComplete } from 'antd'
import { ArrowUpOutlined, ArrowDownOutlined, CloseOutlined, PlusOutlined } from '@ant-design/icons'
import { toolInputFields, toolOutputFields } from './toolSchema.js'

export const STEP_TYPES = ['COLLECT', 'SELECT', 'TOOL', 'CONFIRM', 'RESPOND']
const VALUE_TYPES = ['STRING', 'DATE', 'TIME', 'INTEGER', 'DECIMAL', 'BOOLEAN']
export const TYPE_LABEL = {
  COLLECT: 'Collect a value', SELECT: 'Select an option', TOOL: 'Call a tool',
  CONFIRM: 'Confirm', RESPOND: 'Reply',
}
export const TYPE_COLOR = { COLLECT: 'blue', SELECT: 'purple', TOOL: 'green', CONFIRM: 'orange', RESPOND: 'default' }
const SOURCES = [{ value: 'SLOT' }, { value: 'STEP_OUTPUT' }, { value: 'CONSTANT' }]

const ADV = [
  { key: 'info', label: 'Info fields & Q&A' },
  { key: 'filter', label: 'Filter / sub-list' },
  { key: 'empty', label: 'Empty handling' },
  { key: 'recommend', label: 'AI recommendation' },
  { key: 'time', label: 'Time matching' },
]
const advBox = { background: '#f7f8fa', border: '1px solid #eef0f2', borderRadius: 8, padding: '10px 12px', marginBottom: 12 }
const advHead = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, fontSize: 13, fontWeight: 500 }

const Label = ({ children, extra }) => (
  <div style={{ marginBottom: 4 }}>
    <Typography.Text strong style={{ fontSize: 13 }}>{children}</Typography.Text>
    {extra && <Typography.Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>{extra}</Typography.Text>}
  </div>
)

// The right-hand editor for the selected typed step. Local state mirrors the step and pushes every change
// up. Fields shown depend on the step type; TOOL inputs are auto-listed from the tool's input schema so
// the admin only chooses where each value comes from (slot / prior step output / a constant).
export default function TypedStepEditor({ step, index, total, tools, priorSlots, priorSteps, priorStepIds = [], onMove, onDelete, onChange }) {
  const [s, setS] = useState(step)
  const set = (patch) => { const next = { ...s, ...patch }; setS(next); onChange(next) }
  const setNested = (key, patch) => set({ [key]: { ...s[key], ...patch } })

  const [openAdv, setOpenAdv] = useState(() => {
    const keys = new Set()
    if (step.infoFields) keys.add('info')
    if (step.filter || step.childrenPath) keys.add('filter')
    if (step.emptyMessage || step.onEmptyGoTo) keys.add('empty')
    if (step.recommendation) keys.add('recommend')
    if (step.valueType) keys.add('time')
    return keys
  })
  const [showPath, setShowPath] = useState(!!step.options?.path)
  const addAdv = (k) => setOpenAdv((prev) => new Set(prev).add(k))
  const removeAdv = (k) => {
    setOpenAdv((prev) => { const n = new Set(prev); n.delete(k); return n })
    if (k === 'info') set({ infoFields: undefined })
    else if (k === 'filter') set({ filter: undefined, childrenPath: undefined })
    else if (k === 'empty') set({ emptyMessage: undefined, onEmptyGoTo: undefined })
    else if (k === 'recommend') set({ recommendation: undefined })
    else if (k === 'time') set({ valueType: undefined })
  }
  const setInput = (name, patch) =>
    set({ inputs: { ...s.inputs, [name]: { source: 'SLOT', ...s.inputs?.[name], ...patch } } })

  const type = s.type
  const slotOpts = priorSlots.map((v) => ({ value: v }))
  const stepOpts = priorSteps.map((v) => ({ value: v.id }))
  const stepIdOpts = priorStepIds.map((v) => ({ value: v }))
  const toolOpts = tools.map((t) => ({ value: t.name }))
  const selectedTool = tools.find((t) => t.name === s.tool)
  const inputFields = selectedTool ? toolInputFields(selectedTool.inputSchema) : []
  // STEP_OUTPUT is the default even when options.source is unset, so resolve fields off the defaulted value.
  const optSource = s.options?.source || 'STEP_OUTPUT'
  const isConstant = optSource === 'CONSTANT'
  const sourceOpts = [
    { value: 'STEP_OUTPUT', label: 'Previous tool step' },
    { value: 'CONSTANT', label: 'Fixed list (type the options)' },
    ...(optSource === 'TOOL' ? [{ value: 'TOOL', label: 'Tool (legacy)' }] : []),
  ]

  // Option fields come from the options' tool — via the referenced prior TOOL step (STEP_OUTPUT) or the
  // tool itself (legacy) — so label / value / info / sub-list keys can be suggested.
  const optionTool = optSource === 'TOOL'
    ? tools.find((t) => t.name === s.options?.tool)
    : tools.find((t) => t.name === priorSteps.find((p) => p.id === s.options?.step)?.tool)
  const outFields = optionTool ? toolOutputFields(optionTool.outputSchema) : []
  const keyOpts = outFields.map((v) => ({ value: v }))

  return (
    <div>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 12 }}>
        <Space>
          <Tag color={TYPE_COLOR[type]}>STEP {index + 1}</Tag>
          <Typography.Text type="secondary">{TYPE_LABEL[type]}</Typography.Text>
        </Space>
        <Space size={2}>
          <Button size="small" type="text" icon={<ArrowUpOutlined />} disabled={index === 0} onClick={() => onMove(-1)} />
          <Button size="small" type="text" icon={<ArrowDownOutlined />} disabled={index === total - 1} onClick={() => onMove(1)} />
          <Button size="small" type="text" danger icon={<CloseOutlined />} onClick={onDelete} />
        </Space>
      </Space>

      <Space style={{ width: '100%' }} styles={{ item: { width: '50%' } }}>
        <div style={{ width: '50%' }}>
          <Label extra="auto-filled, editable · unique in this flow">Step id</Label>
          <Input value={s.id} onChange={(e) => set({ id: e.target.value })} placeholder="auto from slot / tool" />
        </div>
        <div style={{ width: '50%' }}>
          <Label>Type</Label>
          <Select
            style={{ width: '100%' }}
            value={type}
            options={STEP_TYPES.map((t) => ({ value: t, label: `${t} — ${TYPE_LABEL[t]}` }))}
            onChange={(v) => set({ type: v })}
          />
        </div>
      </Space>
      <Divider style={{ margin: '14px 0' }} />

      {type === 'COLLECT' && (
        <>
          <Label>Slot (what to fill)</Label>
          <Input value={s.slot} onChange={(e) => set({ slot: e.target.value })} placeholder="symptom" style={{ marginBottom: 12 }} />
          <Space style={{ width: '100%', marginBottom: 12 }}>
            <div>
              <Label>Value type</Label>
              <Select style={{ width: 160 }} value={s.valueType || 'STRING'} options={VALUE_TYPES.map((v) => ({ value: v }))} onChange={(v) => set({ valueType: v })} />
            </div>
            <div>
              <Label>Required</Label>
              <Switch checked={s.required !== false} onChange={(v) => set({ required: v })} />
            </div>
          </Space>
          <Label>Prompt (shown when the value is missing)</Label>
          <Input.TextArea rows={2} value={s.prompt} onChange={(e) => set({ prompt: e.target.value })} placeholder="Please describe your health problem." style={{ marginBottom: 12 }} />

          <Label extra="optional — one per line; a random one is shown each time (keep 5+ so it feels natural)">Prompt variants</Label>
          <Input.TextArea
            rows={6}
            value={(s.prompts || []).join('\n')}
            placeholder={'Which date works for you?\nWhat date would you prefer?\nPlease pick a date for your visit.\nWhen would you like to come in?\nGo ahead and choose a date.'}
            onChange={(e) => {
              const arr = e.target.value.split('\n').map((x) => x.trim()).filter(Boolean)
              set({ prompts: arr.length ? arr : undefined })
            }}
          />
        </>
      )}

      {type === 'SELECT' && (
        <>
          <Space style={{ width: '100%', marginBottom: 12 }}>
            <div style={{ width: 210 }}>
              <Label>Mode</Label>
              <Select style={{ width: '100%' }} value={s.mode || 'CHOOSE'}
                options={[{ value: 'SUGGEST', label: 'SUGGEST (AI recommends)' }, { value: 'CHOOSE', label: 'CHOOSE (user picks)' }]}
                onChange={(v) => set({ mode: v })} />
            </div>
            <div style={{ width: 200 }}>
              <Label>Save as (slot)</Label>
              <Input value={s.saveAs} onChange={(e) => set({ saveAs: e.target.value })} placeholder="specialtyId" />
            </div>
          </Space>

          <Label>Options from</Label>
          <Space style={{ width: '100%', marginBottom: 12 }} wrap>
            <Select style={{ width: 210 }} value={optSource} options={sourceOpts} onChange={(v) => setNested('options', { source: v })} />
            {optSource === 'STEP_OUTPUT' && (
              <>
                <Select showSearch style={{ width: 190 }} value={s.options?.step} options={stepOpts} placeholder="which tool step"
                  onChange={(v) => setNested('options', { source: 'STEP_OUTPUT', step: v })} />
                {showPath ? (
                  <AutoComplete style={{ width: 180 }} value={s.options?.path} options={keyOpts} placeholder="data.content (nested)" allowClear
                    onChange={(v) => setNested('options', { path: v || undefined })} />
                ) : (
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setShowPath(true)}>+ sub-field</Button>
                )}
              </>
            )}
            {isConstant && (
              <Select mode="tags" style={{ minWidth: 340 }} value={s.options?.values || []}
                placeholder="type each option, e.g. Male, Female, Other" onChange={(v) => setNested('options', { values: v.length ? v : undefined })} />
            )}
            {optSource === 'TOOL' && (
              <Select showSearch style={{ width: 240 }} value={s.options?.tool} options={toolOpts} placeholder="list_specialties" onChange={(v) => setNested('options', { tool: v })} />
            )}
          </Space>

          {!isConstant && !s.childrenPath && (
            <>
              <div style={{ marginBottom: 12 }}>
                <Typography.Text style={{ fontSize: 13 }}>
                  <Switch size="small" checked={!s.display} onChange={(scalar) => set({ display: scalar ? undefined : { labelKey: '', valueKey: '' } })} style={{ marginRight: 8 }} />
                  Scalar options (e.g. time strings)
                </Typography.Text>
              </div>
              {s.display && (
                <>
                  <Space style={{ width: '100%', marginBottom: 10 }}>
                    <div>
                      <Label extra={s.display?.template ? 'used to match what the user types' : undefined}>Show (label)</Label>
                      <Select style={{ width: 170 }} value={s.display?.labelKey || undefined} options={keyOpts} placeholder="name" onChange={(v) => setNested('display', { labelKey: v })} showSearch allowClear />
                    </div>
                    <div>
                      <Label>Save value</Label>
                      <Select style={{ width: 170 }} value={s.display?.valueKey || undefined} options={keyOpts} placeholder="id" onChange={(v) => setNested('display', { valueKey: v })} showSearch allowClear />
                    </div>
                  </Space>
                  <div style={{ marginBottom: 12 }}>
                    <Label extra="optional — {field} format, changes only how it's shown">Display template</Label>
                    <Input value={s.display?.template} placeholder="Dr {name} — {qualification} · ₹{consultationFee}"
                      onChange={(e) => setNested('display', { template: e.target.value || undefined })} />
                    {keyOpts.length > 0 && (
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        Fields: {keyOpts.map((o) => `{${o.value}}`).join('  ')}
                      </Typography.Text>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {openAdv.has('info') && !isConstant && (
            <div style={advBox}>
              <div style={advHead}><span>Info fields &amp; Q&amp;A</span><CloseOutlined style={{ cursor: 'pointer', color: '#999' }} onClick={() => removeAdv('info')} /></div>
              <Select mode="tags" style={{ width: '100%' }} value={s.infoFields || []} options={keyOpts}
                placeholder="qualification, experienceYears, consultationFee" onChange={(v) => set({ infoFields: v.length ? v : undefined })} allowClear />
            </div>
          )}
          {openAdv.has('recommend') && s.mode === 'SUGGEST' && (
            <div style={advBox}>
              <div style={advHead}><span>AI recommendation</span><CloseOutlined style={{ cursor: 'pointer', color: '#999' }} onClick={() => removeAdv('recommend')} /></div>
              <Select mode="multiple" style={{ width: '100%' }} value={s.recommendation?.basedOn || []} options={slotOpts}
                placeholder="appointmentReason" onChange={(v) => setNested('recommendation', { basedOn: v })} />
            </div>
          )}
          {openAdv.has('filter') && !isConstant && (
            <div style={advBox}>
              <div style={advHead}><span>Filter / sub-list</span><CloseOutlined style={{ cursor: 'pointer', color: '#999' }} onClick={() => removeAdv('filter')} /></div>
              <Space wrap>
                <div>
                  <Label>Match on choice</Label>
                  <Select style={{ width: 170 }} value={s.filter?.equals?.key} options={slotOpts} placeholder="doctorId" showSearch allowClear
                    onChange={(v) => set({ filter: v ? { field: v, equals: { source: 'SLOT', key: v } } : undefined })} />
                </div>
                <div>
                  <Label>Show sub-list</Label>
                  <AutoComplete style={{ width: 160 }} value={s.childrenPath} options={keyOpts} placeholder="slots" allowClear
                    onChange={(v) => set({ childrenPath: v || undefined, display: v ? undefined : s.display })} />
                </div>
              </Space>
              {s.childrenPath && (
                <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 6 }}>
                  Sub-items shown as-is. Add &ldquo;Time matching&rdquo; if they are times.
                </Typography.Text>
              )}
            </div>
          )}
          {openAdv.has('empty') && !isConstant && (
            <div style={advBox}>
              <div style={advHead}><span>Empty handling</span><CloseOutlined style={{ cursor: 'pointer', color: '#999' }} onClick={() => removeAdv('empty')} /></div>
              <Space wrap>
                <div style={{ flex: 1, minWidth: 260 }}><Label>Empty message</Label><Input value={s.emptyMessage} onChange={(e) => set({ emptyMessage: e.target.value || undefined })} placeholder="No doctors available for that date." /></div>
                <div><Label>On empty, go to</Label><Select style={{ width: 180 }} value={s.onEmptyGoTo} options={stepIdOpts} placeholder="collect_date" showSearch allowClear onChange={(v) => set({ onEmptyGoTo: v || undefined })} /></div>
              </Space>
            </div>
          )}
          {openAdv.has('time') && !isConstant && (
            <div style={advBox}>
              <div style={advHead}><span>Time matching</span><CloseOutlined style={{ cursor: 'pointer', color: '#999' }} onClick={() => removeAdv('time')} /></div>
              <Select style={{ width: 160 }} allowClear placeholder="(none)" value={s.valueType} options={VALUE_TYPES.map((v) => ({ value: v }))} onChange={(v) => set({ valueType: v })} />
            </div>
          )}

          {!isConstant && (
            <div style={{ marginBottom: 12 }}>
              <Typography.Text type="secondary" style={{ fontSize: 13 }}><PlusOutlined /> Add to this step</Typography.Text>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                {ADV.filter((a) => !openAdv.has(a.key) && (a.key !== 'recommend' || s.mode === 'SUGGEST')).map((a) => (
                  <Button key={a.key} size="small" onClick={() => addAdv(a.key)}>{a.label}</Button>
                ))}
              </div>
            </div>
          )}

          <Typography.Text style={{ fontSize: 13 }}>
            <Switch size="small" checked={s.required !== false} onChange={(v) => set({ required: v })} style={{ marginRight: 8 }} />Required
          </Typography.Text>
        </>
      )}

      {type === 'TOOL' && (
        <>
          <Label>Tool</Label>
          <Select showSearch style={{ width: '100%', marginBottom: 12 }} value={s.tool} options={toolOpts} placeholder="find_available_doctors" onChange={(v) => set({ tool: v })} />

          {s.tool && (
            <>
              <Label extra="auto-detected from the tool — set where each value comes from">Inputs</Label>
              {inputFields.length === 0 && <Typography.Text type="secondary" style={{ fontSize: 12 }}>This tool needs no inputs.</Typography.Text>}
              {inputFields.map((f) => {
                const ref = s.inputs?.[f.name] || { source: 'SLOT' }
                return (
                  <Space key={f.name} style={{ width: '100%', marginBottom: 6 }} align="center">
                    <Typography.Text style={{ width: 120, display: 'inline-block' }} ellipsis>
                      {f.name}{f.required && <Typography.Text type="danger"> *</Typography.Text>}
                    </Typography.Text>
                    <Select style={{ width: 130 }} value={ref.source} options={SOURCES} onChange={(v) => setInput(f.name, { source: v })} />
                    {ref.source === 'SLOT' && (
                      <Select showSearch style={{ width: 170 }} value={ref.key} options={slotOpts} placeholder="slot" onChange={(v) => setInput(f.name, { key: v })} />
                    )}
                    {ref.source === 'STEP_OUTPUT' && (
                      <>
                        <Select showSearch style={{ width: 120 }} value={ref.step} options={stepOpts} placeholder="step" onChange={(v) => setInput(f.name, { step: v })} />
                        <Input style={{ width: 110 }} value={ref.key} onChange={(e) => setInput(f.name, { key: e.target.value })} placeholder="path" />
                      </>
                    )}
                    {ref.source === 'CONSTANT' && (
                      <Input style={{ width: 170 }} value={ref.value} onChange={(e) => setInput(f.name, { value: e.target.value })} placeholder="fixed value" />
                    )}
                  </Space>
                )
              })}
              <Divider style={{ margin: '12px 0' }} />
            </>
          )}

          <Space style={{ width: '100%' }}>
            <div>
              <Label>Save result as</Label>
              <Input value={s.saveAs} onChange={(e) => set({ saveAs: e.target.value })} placeholder="doctors" />
            </div>
            <div>
              <Label extra="runs only after CONFIRM">Needs confirmation</Label>
              <Switch checked={!!s.requiresConfirmation} onChange={(v) => set({ requiresConfirmation: v })} />
            </div>
          </Space>
        </>
      )}

      {type === 'CONFIRM' && (
        <>
          <Label>Confirmation message</Label>
          <Input.TextArea rows={2} value={s.message} onChange={(e) => set({ message: e.target.value })} placeholder="Please confirm your details before booking." style={{ marginBottom: 12 }} />
          <Label extra="slots to show for review">Summary</Label>
          <Select mode="multiple" style={{ width: '100%' }} value={s.summary || []} options={slotOpts} placeholder="symptom, specialtyId, date…" onChange={(v) => set({ summary: v })} />
        </>
      )}

      {type === 'RESPOND' && (
        <>
          <Label>Message</Label>
          <Input.TextArea rows={2} value={s.message} onChange={(e) => set({ message: e.target.value })} placeholder="Your appointment has been booked." />
        </>
      )}
    </div>
  )
}
