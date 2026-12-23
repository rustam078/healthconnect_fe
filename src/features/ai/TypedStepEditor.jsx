import { useState } from 'react'
import { Input, Select, Switch, Space, Button, Typography, Tag, Divider, AutoComplete, Row, Col } from 'antd'
import { ArrowUpOutlined, ArrowDownOutlined, CloseOutlined, PlusOutlined } from '@ant-design/icons'
import { toolInputFields, toolOutputFields } from './toolSchema.js'

export const STEP_TYPES = ['COLLECT', 'SELECT', 'LIST', 'TOOL', 'CONFIRM', 'RESPOND']
const VALUE_TYPES = ['STRING', 'DATE', 'TIME', 'INTEGER', 'DECIMAL', 'BOOLEAN']
export const TYPE_LABEL = {
  COLLECT: 'Collect a value', SELECT: 'Select an option', LIST: 'List (paginated)', TOOL: 'Call a tool',
  CONFIRM: 'Confirm', RESPOND: 'Reply',
}
export const TYPE_COLOR = { COLLECT: 'blue', SELECT: 'purple', LIST: 'cyan', TOOL: 'green', CONFIRM: 'orange', RESPOND: 'default' }
const SOURCES = [{ value: 'SLOT' }, { value: 'STEP_OUTPUT' }, { value: 'CONSTANT' }]

const ADV = [
  { key: 'filter', label: 'Filter / sub-list' },
  { key: 'empty', label: 'Empty handling' },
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
    if (step.filter || step.childrenPath) keys.add('filter')
    if (step.emptyMessage || step.onEmptyGoTo) keys.add('empty')
    return keys
  })
  const [showPath, setShowPath] = useState(!!step.options?.path)
  const [showTemplate, setShowTemplate] = useState(!!step.display?.template)
  const addAdv = (k) => setOpenAdv((prev) => new Set(prev).add(k))
  const removeAdv = (k) => {
    setOpenAdv((prev) => { const n = new Set(prev); n.delete(k); return n })
    if (k === 'filter') set({ filter: undefined, childrenPath: undefined })
    else if (k === 'empty') set({ emptyMessage: undefined, onEmptyGoTo: undefined })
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
  ]

  // Option fields come from the referenced prior TOOL step's output — so label / value / info / sub-list
  // keys ko suggest kar sakein.
  const optionTool = tools.find((t) => t.name === priorSteps.find((p) => p.id === s.options?.step)?.tool)
  const outFields = optionTool ? toolOutputFields(optionTool.outputSchema) : []
  const keyOpts = outFields.map((v) => ({ value: v }))
  // Object mode = tool object-list laut raha ho (fields hain) + sub-list nahi. Warna scalar (plain text) -
  // koi label/value picker nahi (CONSTANT, timing-slots sub-list, ya plain string output). Auto, manual toggle nahi.
  const isObjectMode = optSource === 'STEP_OUTPUT' && !s.childrenPath && keyOpts.length > 0

  // LIST step apne tool ko seedha call karta hai — uske output fields template/valueKey ke liye suggest karo.
  const listTool = tools.find((t) => t.name === s.tool)
  const listKeyOpts = (listTool ? toolOutputFields(listTool.outputSchema) : []).map((v) => ({ value: v }))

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
          {/* parent auto-derive id karta hai -> local s.id ke bajaye step.id se bind, taaki turant dikhe (switch ka wait nahi) */}
          <Input value={step.id} onChange={(e) => set({ id: e.target.value })} placeholder="auto from slot / tool" />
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
          {/* Slot + Value type + Required ek hi row me */}
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', marginBottom: 12 }}>
            <div style={{ flex: 1 }}>
              <Label>Slot (what to fill)</Label>
              <Input value={s.slot} onChange={(e) => set({ slot: e.target.value })} placeholder="symptom" />
            </div>
            <div>
              <Label>Value type</Label>
              <Select style={{ width: 140 }} value={s.valueType || 'STRING'} options={VALUE_TYPES.map((v) => ({ value: v }))} onChange={(v) => set({ valueType: v })} />
            </div>
            <div style={{ paddingBottom: 4 }}>
              <Label>Required</Label>
              <Switch checked={s.required !== false} onChange={(v) => set({ required: v })} />
            </div>
          </div>
          {/* Ek hi Prompt field — har line ek variant (random dikhta); single line = single prompt */}
          <Label extra="ek ya zyada — har line ek variant, random dikhta hai">Prompt</Label>
          <Input.TextArea
            rows={3}
            value={(s.prompts && s.prompts.length ? s.prompts : (s.prompt ? [s.prompt] : [])).join('\n')}
            placeholder={'Please describe your health problem.'}
            onChange={(e) => {
              const arr = e.target.value.split('\n').map((x) => x.trim()).filter(Boolean)
              set({ prompts: arr.length ? arr : undefined, prompt: undefined })
            }}
          />
        </>
      )}

      {type === 'SELECT' && (
        <>
          {/* Options from (wide, pehle) + Mode / Save / Required ek row me right side - labels top pe align */}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: 12 }}>
            <div style={{ flex: 1, minWidth: 300 }}>
              <Label>Options from</Label>
              <Space wrap>
                <Select style={{ width: 200 }} value={optSource} options={sourceOpts} onChange={(v) => setNested('options', { source: v })} />
                {optSource === 'STEP_OUTPUT' && (
                  <>
                    <Select showSearch style={{ width: 180 }} value={s.options?.step} options={stepOpts} placeholder="which tool step"
                      onChange={(v) => setNested('options', { source: 'STEP_OUTPUT', step: v })} />
                    {showPath ? (
                      <AutoComplete style={{ width: 170 }} value={s.options?.path} options={keyOpts} placeholder="data.content (nested)" allowClear
                        onChange={(v) => setNested('options', { path: v || undefined })} />
                    ) : (
                      <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setShowPath(true)}>+ sub-field</Button>
                    )}
                  </>
                )}
                {isConstant && (
                  <Select mode="tags" tokenSeparators={[',', '\n']} style={{ minWidth: 320 }} value={s.options?.values || []}
                    placeholder="type each option — comma/Enter se alag, e.g. Male, Female, Other"
                    onChange={(v) => setNested('options', { values: v.length ? v : undefined })} />
                )}
              </Space>
            </div>
            <div>
              <Label>Mode</Label>
              <Select style={{ width: 160 }} value={s.mode || 'CHOOSE'}
                options={[{ value: 'CHOOSE', label: 'CHOOSE (user picks)' }, { value: 'SUGGEST', label: 'SUGGEST (AI recommends)' }]}
                onChange={(v) => set({ mode: v })} />
            </div>
            <div>
              <Label>Save as (slot)</Label>
              <Input style={{ width: 160 }} value={s.saveAs} onChange={(e) => set({ saveAs: e.target.value })} placeholder="specialtyId" />
            </div>
            <div>
              <Label>Required</Label>
              <div style={{ height: 32, display: 'flex', alignItems: 'center' }}>
                <Switch checked={s.required !== false} onChange={(v) => set({ required: v })} />
              </div>
            </div>
          </div>

          {/* SUGGEST: bas "based on" slot — AI usi text pe recommend karta (keyword ki zarurat nahi) */}
          {s.mode === 'SUGGEST' && (
            <div style={{ marginBottom: 12 }}>
              <Label extra="jis slot ke text par AI option suggest kare (jaise symptom)">Recommend based on</Label>
              <Select mode="multiple" style={{ width: '100%' }} value={s.recommendation?.basedOn || []} options={slotOpts}
                placeholder="appointmentReason"
                onChange={(v) => set({ recommendation: v.length ? { ...s.recommendation, basedOn: v } : undefined })} />
            </div>
          )}

          {/* Object options: ek "Show" (label + extra fields) + "Save value" (id). Scalar auto (CONSTANT /
              sub-list / plain text) pe kuch nahi — value khud string hota. */}
          {isObjectMode && (
            <>
              {/* Show (kya dikhe + Q&A) aur Save value (kya save ho) ek row me */}
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Label extra="pehla = label, baaki extra + Q&A">Show</Label>
                  <Select mode="multiple" style={{ width: '100%' }} options={keyOpts} showSearch allowClear
                    value={[s.display?.labelKey, ...(s.infoFields || [])].filter(Boolean)}
                    placeholder="name, qualification, consultationFee"
                    onChange={(v) => {
                      const [first, ...rest] = v
                      set({ display: { ...s.display, labelKey: first || undefined }, infoFields: rest.length ? rest : undefined })
                    }} />
                </div>
                <div style={{ width: 200 }}>
                  <Label extra="save hoga (id)">Save value</Label>
                  <Select style={{ width: '100%' }} value={s.display?.valueKey || undefined} options={keyOpts} placeholder="doctorId" showSearch allowClear
                    onChange={(v) => setNested('display', { valueKey: v || undefined })} />
                </div>
              </div>
              {showTemplate ? (
                <div style={{ marginBottom: 12 }}>
                  <Label extra="optional — exact format, {field}">Custom format</Label>
                  <Input value={s.display?.template} placeholder="Dr {name} — {qualification} · ₹{consultationFee}"
                    onChange={(e) => setNested('display', { template: e.target.value || undefined })} />
                  {keyOpts.length > 0 && (
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      Fields: {keyOpts.map((o) => `{${o.value}}`).join('  ')}
                    </Typography.Text>
                  )}
                </div>
              ) : (
                <Button type="link" size="small" style={{ padding: 0, marginBottom: 12, display: 'block' }} onClick={() => setShowTemplate(true)}>+ Custom format</Button>
              )}
            </>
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
                  Sub-items (jaise time slots) ko matching ke liye tool ke output schema ka <code>format</code> (time/date) khud handle karta — koi field set nahi karni.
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
          {!isConstant && (
            <div style={{ marginBottom: 12 }}>
              <Typography.Text type="secondary" style={{ fontSize: 13 }}><PlusOutlined /> Add to this step</Typography.Text>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                {ADV.filter((a) => !openAdv.has(a.key)).map((a) => (
                  <Button key={a.key} size="small" onClick={() => addAdv(a.key)}>{a.label}</Button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {type === 'LIST' && (
        <>
          {/* 1) kya laaye + kaunsi value → 2) kaise dikhe → 3) kahan save + khaali case */}
          <Row gutter={[12, 12]} align="bottom" style={{ marginBottom: 12 }}>
            <Col span={12}>
              <Label extra="page & size → array">Tool (paginated)</Label>
              <Select showSearch style={{ width: '100%' }} value={s.tool} options={toolOpts} placeholder="get_my_appointments" onChange={(v) => set({ tool: v })} />
            </Col>
            <Col span={12}>
              <Label extra="id field">Save value</Label>
              <Select style={{ width: '100%' }} value={s.display?.valueKey || undefined} options={listKeyOpts} placeholder="id" showSearch allowClear onChange={(v) => setNested('display', { valueKey: v || undefined })} />
            </Col>
          </Row>

          <Row gutter={[12, 12]} align="top" style={{ marginBottom: 12 }}>
            <Col span={12}>
              <Label>List header</Label>
              <Input value={s.message} onChange={(e) => set({ message: e.target.value || undefined })} placeholder="Yeh rahe aapke appointments:" />
            </Col>
            <Col span={12}>
              {/* Show aur Custom format ek hi jagah toggle — dono same template edit karte hain */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Label extra={showTemplate ? 'exact {field} format' : 'columns — khud type mat karo'}>
                  {showTemplate ? 'Custom format' : 'Show'}
                </Label>
                <Button type="link" size="small" style={{ padding: 0, fontSize: 12, height: 'auto' }} onClick={() => setShowTemplate((v) => !v)}>
                  {showTemplate ? '↩ columns' : 'custom format'}
                </Button>
              </div>
              {showTemplate ? (
                <>
                  <Input value={s.display?.template} placeholder="Dr. {doctorName} — {startTime} ({status})"
                    onChange={(e) => setNested('display', { template: e.target.value || undefined })} />
                  {listKeyOpts.length > 0 && (
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      Fields: {listKeyOpts.map((o) => `{${o.value}}`).join('  ')}
                    </Typography.Text>
                  )}
                </>
              ) : (
                <Select mode="multiple" style={{ width: '100%' }} options={listKeyOpts} showSearch allowClear
                  value={(s.display?.template?.match(/\{(\w+)\}/g) || []).map((t) => t.slice(1, -1))}
                  placeholder="doctorName, appointmentDate, startTime, status"
                  onChange={(v) => setNested('display', { template: v.length ? v.map((f) => `{${f}}`).join(' — ') : undefined })} />
              )}
            </Col>
          </Row>

          <Row gutter={[12, 12]} align="bottom" style={{ marginBottom: 12 }}>
            <Col span={12}>
              <Label extra="slot">Save as</Label>
              <Input value={s.saveAs} onChange={(e) => set({ saveAs: e.target.value })} placeholder="selectedAppointmentId" />
            </Col>
            <Col span={12}>
              <Label>Empty message</Label>
              <Input value={s.emptyMessage} onChange={(e) => set({ emptyMessage: e.target.value || undefined })} placeholder="Abhi aapke paas koi appointment nahi hai." />
            </Col>
          </Row>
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
