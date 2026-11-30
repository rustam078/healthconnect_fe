import { useState } from 'react'
import { Input, Select, Switch, Space, Button, Typography, Tag, Divider } from 'antd'
import { ArrowUpOutlined, ArrowDownOutlined, CloseOutlined } from '@ant-design/icons'
import { toolInputFields, toolOutputFields } from './toolSchema.js'

export const STEP_TYPES = ['COLLECT', 'SELECT', 'TOOL', 'CONFIRM', 'RESPOND']
const VALUE_TYPES = ['STRING', 'DATE', 'INTEGER', 'DECIMAL', 'BOOLEAN']
export const TYPE_LABEL = {
  COLLECT: 'Collect a value', SELECT: 'Select an option', TOOL: 'Call a tool',
  CONFIRM: 'Confirm', RESPOND: 'Reply',
}
export const TYPE_COLOR = { COLLECT: 'blue', SELECT: 'purple', TOOL: 'green', CONFIRM: 'orange', RESPOND: 'default' }
const SOURCES = [{ value: 'SLOT' }, { value: 'STEP_OUTPUT' }, { value: 'CONSTANT' }]

const Label = ({ children, extra }) => (
  <div style={{ marginBottom: 4 }}>
    <Typography.Text strong style={{ fontSize: 13 }}>{children}</Typography.Text>
    {extra && <Typography.Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>{extra}</Typography.Text>}
  </div>
)

// The right-hand editor for the selected typed step. Local state mirrors the step and pushes every change
// up. Fields shown depend on the step type; TOOL inputs are auto-listed from the tool's input schema so
// the admin only chooses where each value comes from (slot / prior step output / a constant).
export default function TypedStepEditor({ step, index, total, tools, priorSlots, priorSteps, onMove, onDelete, onChange }) {
  const [s, setS] = useState(step)
  const set = (patch) => { const next = { ...s, ...patch }; setS(next); onChange(next) }
  const setNested = (key, patch) => set({ [key]: { ...s[key], ...patch } })
  const setInput = (name, patch) =>
    set({ inputs: { ...s.inputs, [name]: { source: 'SLOT', ...s.inputs?.[name], ...patch } } })

  const type = s.type
  const slotOpts = priorSlots.map((v) => ({ value: v }))
  const stepOpts = priorSteps.map((v) => ({ value: v }))
  const toolOpts = tools.map((t) => ({ value: t.name }))
  const selectedTool = tools.find((t) => t.name === s.tool)
  const inputFields = selectedTool ? toolInputFields(selectedTool.inputSchema) : []
  const optionTool = tools.find((t) => t.name === s.options?.tool)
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
          <Label extra="unique in this flow">Step id</Label>
          <Input value={s.id} onChange={(e) => set({ id: e.target.value })} placeholder="collect_symptom" />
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
          <Input.TextArea rows={2} value={s.prompt} onChange={(e) => set({ prompt: e.target.value })} placeholder="Please describe your health problem." />
        </>
      )}

      {type === 'SELECT' && (
        <>
          <Space style={{ width: '100%', marginBottom: 12 }}>
            <div>
              <Label extra="SUGGEST = AI recommends; CHOOSE = user picks">Mode</Label>
              <Select style={{ width: 180 }} value={s.mode || 'CHOOSE'} options={[{ value: 'SUGGEST' }, { value: 'CHOOSE' }]} onChange={(v) => set({ mode: v })} />
            </div>
            <div>
              <Label>Save as (slot)</Label>
              <Input value={s.saveAs} onChange={(e) => set({ saveAs: e.target.value })} placeholder="specialtyId" />
            </div>
          </Space>

          <Label>Options from</Label>
          <Space style={{ width: '100%', marginBottom: 12 }}>
            <Select style={{ width: 150 }} value={s.options?.source || 'TOOL'} options={[{ value: 'TOOL' }, { value: 'STEP_OUTPUT' }]} onChange={(v) => setNested('options', { source: v })} />
            {(s.options?.source || 'TOOL') === 'TOOL' ? (
              <Select showSearch style={{ width: 240 }} value={s.options?.tool} options={toolOpts} placeholder="list_specialties" onChange={(v) => setNested('options', { tool: v })} />
            ) : (
              <>
                <Select showSearch style={{ width: 170 }} value={s.options?.step} options={stepOpts} placeholder="find_doctors" onChange={(v) => setNested('options', { step: v })} />
                <Input style={{ width: 150 }} value={s.options?.path} onChange={(e) => setNested('options', { path: e.target.value })} placeholder="path (e.g. doctors)" />
              </>
            )}
          </Space>

          <div style={{ marginBottom: 12 }}>
            <Typography.Text style={{ fontSize: 13 }}>
              <Switch size="small" checked={!s.display} onChange={(scalar) => set({ display: scalar ? undefined : { labelKey: '', valueKey: '' } })} style={{ marginRight: 8 }} />
              Scalar options (option itself is the label &amp; value — e.g. time strings)
            </Typography.Text>
          </div>
          {s.display && (
            <Space style={{ width: '100%', marginBottom: 12 }}>
              <div>
                <Label>Show (labelKey)</Label>
                <Select style={{ width: 170 }} value={s.display?.labelKey || undefined} options={keyOpts} placeholder="name" onChange={(v) => setNested('display', { labelKey: v })} showSearch allowClear />
              </div>
              <div>
                <Label>Save value (valueKey)</Label>
                <Select style={{ width: 170 }} value={s.display?.valueKey || undefined} options={keyOpts} placeholder="id" onChange={(v) => setNested('display', { valueKey: v })} showSearch allowClear />
              </div>
            </Space>
          )}

          {s.mode === 'SUGGEST' && (
            <div style={{ marginBottom: 12 }}>
              <Label extra="which collected slots the AI uses to recommend">Recommend based on</Label>
              <Select mode="multiple" style={{ width: '100%' }} value={s.recommendation?.basedOn || []} options={slotOpts} placeholder="symptom" onChange={(v) => setNested('recommendation', { basedOn: v })} />
            </div>
          )}

          <Space style={{ width: '100%', marginBottom: 12 }}>
            <div>
              <Label extra="optional — filter options by a prior value">Filter field</Label>
              <Input value={s.filter?.field} onChange={(e) => set({ filter: e.target.value ? { ...s.filter, field: e.target.value } : undefined })} placeholder="doctorId" />
            </div>
            <div>
              <Label>equals slot</Label>
              <Select style={{ width: 160 }} value={s.filter?.equals?.key} options={slotOpts} placeholder="doctorId" onChange={(v) => set({ filter: { ...s.filter, equals: { source: 'SLOT', key: v } } })} showSearch allowClear />
            </div>
            <div>
              <Label extra="nested list, e.g. slots">Children path</Label>
              <Input value={s.childrenPath} onChange={(e) => set({ childrenPath: e.target.value || undefined })} placeholder="slots" />
            </div>
          </Space>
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
