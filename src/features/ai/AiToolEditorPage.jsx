import { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Card, Row, Col, Form, Input, InputNumber, DatePicker, Select, Switch, Segmented,
  Button, Space, Typography, Divider, Tag, Spin, App,
} from 'antd'
import { ArrowLeftOutlined, SaveOutlined, PlayCircleOutlined, CopyOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { tools, useTestTool } from './aiAdminHooks.js'
import { getErrorMessage } from '../../utils/apiError.js'
import { jsonRule, beautifyJson } from './jsonUtil.js'
import { toolInputFields } from './toolSchema.js'
import CodeField from './CodeField.jsx'

// Build the test payload object from the filled field values (typed, empties skipped).
function buildPayload(fields, values) {
  const out = {}
  for (const f of fields) {
    const v = values[f.name]
    if (v === undefined || v === null || v === '') continue
    out[f.name] = v
  }
  return out
}

// One input control chosen from the schema field's type/format/enum.
function FieldControl({ field, value, onChange }) {
  if (field.type === 'boolean') return <Switch checked={!!value} onChange={onChange} />
  if (field.enumValues) {
    return <Select style={{ width: '100%' }} allowClear value={value ?? undefined} onChange={onChange}
      options={field.enumValues.map((e) => ({ value: e, label: String(e) }))} />
  }
  if (field.type === 'integer' || field.type === 'number') {
    return <InputNumber style={{ width: '100%' }} value={value ?? undefined} onChange={onChange} />
  }
  if (field.format === 'date') {
    return <DatePicker style={{ width: '100%' }} value={value ? dayjs(value) : null}
      onChange={(d) => onChange(d ? d.format('YYYY-MM-DD') : undefined)} />
  }
  return <Input value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={field.type || 'text'} />
}

const DEFAULT_INPUT = '{\n  "type": "object",\n  "properties": {},\n  "required": []\n}'
const DEFAULT_OUTPUT = '{\n  "type": "object"\n}'

// Full-page tool editor: LEFT = configuration, RIGHT = input/output schema, and a test panel below.
export default function AiToolEditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { message } = App.useApp()
  const isNew = id === 'new'

  const { data: list, isFetching } = tools.useList()
  const save = tools.useSave()
  const test = useTestTool()
  const record = isNew ? null : (list ?? []).find((t) => String(t.id) === String(id))

  const [form] = Form.useForm()
  const [testPayload, setTestPayload] = useState('{\n  \n}')
  const [inputValues, setInputValues] = useState({})
  const [inputMode, setInputMode] = useState('form')     // 'form' (field inputs) | 'json' (raw payload)
  const [testResult, setTestResult] = useState(null)
  const [testToken, setTestToken] = useState(() => localStorage.getItem('aiTestPatientToken') || '')
  const onTestTokenChange = (value) => {
    setTestToken(value)
    try {
      localStorage.setItem('aiTestPatientToken', value)
    } catch {
      /* ignore */
    }
  }
  const type = Form.useWatch('type', form) ?? record?.type ?? 'API'
  const inputSchemaVal = Form.useWatch('inputSchema', form) ?? record?.inputSchema ?? ''
  const inputFields = useMemo(() => toolInputFields(inputSchemaVal), [inputSchemaVal])

  // Seed each field's schema default (e.g. page=0, size=5) so the user doesn't type pagination values.
  useEffect(() => {
    setInputValues((prev) => {
      const next = { ...prev }
      let changed = false
      for (const f of inputFields) {
        if (f.default !== undefined && next[f.name] === undefined) {
          next[f.name] = f.default
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [inputFields])

  const setField = (name, val) => setInputValues((v) => ({ ...v, [name]: val }))
  const switchToJson = () => {
    setTestPayload(JSON.stringify(buildPayload(inputFields, inputValues), null, 2))
    setInputMode('json')
  }
  const copyPayload = async () => {
    const text = inputMode === 'json' ? testPayload : JSON.stringify(buildPayload(inputFields, inputValues), null, 2)
    try {
      await navigator.clipboard.writeText(text)
      message.success('Payload copied')
    } catch {
      message.error('Copy failed')
    }
  }

  if (!isNew && isFetching && !record) {
    return <Spin style={{ display: 'block', marginTop: 80 }} />
  }

  const handleSave = async () => {
    let values
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    save.mutate(
      { id: record?.id, payload: { ...values, name: values.name.trim() } },
      {
        onSuccess: () => {
          message.success(isNew ? 'Tool created' : 'Tool saved')
          navigate('/ai/tools')
        },
        onError: (e) => message.error(getErrorMessage(e)),
      },
    )
  }

  const handleTest = () => {
    let inputs
    if (inputMode === 'json') {
      try {
        inputs = JSON.parse(testPayload || '{}')
      } catch {
        message.error('Payload is not valid JSON')
        return
      }
    } else {
      const missing = inputFields.filter((f) => f.required && (inputValues[f.name] === undefined || inputValues[f.name] === ''))
      if (missing.length) {
        message.error('Please fill required: ' + missing.map((m) => m.name).join(', '))
        return
      }
      inputs = buildPayload(inputFields, inputValues)
    }
    if (testToken.trim()) {
      inputs.__token = testToken.trim() // run the tool's call as this patient
    }
    test.mutate(
      { id: record.id, inputs },
      {
        onSuccess: (res) => setTestResult(res),
        onError: (e) => message.error(getErrorMessage(e)),
      },
    )
  }

  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={{
        name: record?.name ?? '',
        description: record?.description ?? '',
        type: record?.type ?? 'API',
        httpMethod: record?.httpMethod ?? 'GET',
        baseUrl: record?.baseUrl ?? '',
        endpoint: record?.endpoint ?? '',
        sqlText: record?.sqlText ?? '',
        resultPath: record?.resultPath ?? 'data',
        inputSchema: beautifyJson(record?.inputSchema, DEFAULT_INPUT),
        outputSchema: beautifyJson(record?.outputSchema, DEFAULT_OUTPUT),
        confirmRequired: record?.confirmRequired ?? false,
        enabled: record?.enabled ?? true,
      }}
    >
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/ai/tools')} />
          <Typography.Title level={4} style={{ margin: 0 }}>
            {isNew ? 'New tool' : record?.name}
          </Typography.Title>
          {!isNew && <Tag color={type === 'SQL' ? 'purple' : 'blue'}>{type}</Tag>}
        </Space>
        <Button type="primary" icon={<SaveOutlined />} loading={save.isPending} onClick={handleSave}>
          Save
        </Button>
      </Space>

      <Row gutter={16}>
        {/* LEFT — configuration */}
        <Col xs={24} lg={10}>
          <Card title="Configuration" size="small">
            <Row gutter={12}>
              <Col span={16}>
                <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true, message: 'Required' }]}>
                  <Input placeholder="find_available_doctors" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="type" label="Type">
                  <Select options={[{ value: 'API' }, { value: 'SQL' }]} />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item name="description" label="Description">
              <Input placeholder="What this tool does" />
            </Form.Item>

            {type === 'SQL' ? (
              <Form.Item name="sqlText" label="SQL (read-only, :name params)">
                <CodeField language="sql" height="150px" />
              </Form.Item>
            ) : (
              <>
                <Row gutter={12}>
                  <Col span={8}>
                    <Form.Item name="httpMethod" label="Method">
                      <Select options={[{ value: 'GET' }, { value: 'POST' }]} />
                    </Form.Item>
                  </Col>
                  <Col span={16}>
                    <Form.Item name="baseUrl" label="Base URL" extra="Blank = this app">
                      <Input placeholder="(blank)" />
                    </Form.Item>
                  </Col>
                </Row>
                <Form.Item
                  name="endpoint"
                  label="Endpoint"
                  extra="{name} placeholders; query goes in the url"
                  rules={[{ required: true, message: 'Required' }]}
                >
                  <Input placeholder="/api/v1/.../available-doctors?specialtyId={specialtyId}&date={date}" />
                </Form.Item>
              </>
            )}

            <Row gutter={12}>
              <Col span={12}>
                <Form.Item name="resultPath" label="Result path" extra="e.g. data / data.content">
                  <Input placeholder="data" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="confirmRequired" label="Write" valuePropName="checked" extra="Needs confirm">
                  <Switch />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="enabled" label="Enabled" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </Col>
            </Row>
          </Card>
        </Col>

        {/* RIGHT — schemas */}
        <Col xs={24} lg={14}>
          <Card title="Schemas (JSON Schema)" size="small">
            <Form.Item
              name="inputSchema"
              label="Input — what the tool needs (required = mandatory)"
              rules={[jsonRule]}
            >
              <CodeField language="json" height="190px" />
            </Form.Item>
            <Form.Item
              name="outputSchema"
              label="Output — item fields (sirf ye LLM tak jate; baaki trim)"
              required
              extra="Sirf wahi fields rakho jo chahiye (response ke baaki fields auto-trim). Time/date pe format:time/date SELECT matching me bhi use hota."
              rules={[jsonRule, { required: true, message: 'Output schema is required' }]}
            >
              <CodeField language="json" height="160px" />
            </Form.Item>
          </Card>
        </Col>
      </Row>

      {/* TEST panel */}
      <Card
        size="small"
        title="Test"
        style={{ marginTop: 16 }}
        extra={
          <Button
            icon={<PlayCircleOutlined />}
            loading={test.isPending}
            disabled={isNew}
            onClick={handleTest}
          >
            Run
          </Button>
        }
      >
        {isNew ? (
          <Typography.Text type="secondary">Save the tool first, then test it here.</Typography.Text>
        ) : (
          <>
          <Input.Password
            value={testToken}
            onChange={(e) => onTestTokenChange(e.target.value)}
            placeholder="Patient token (paste raw token) — run this tool as a patient; needed for patient-scoped tools"
            style={{ marginBottom: 12 }}
          />
          <Row gutter={16}>
            <Col xs={24} lg={12}>
              <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 6 }}>
                <Typography.Text type="secondary">Inputs</Typography.Text>
                <Space size={6}>
                  {inputMode === 'json' && (
                    <Button size="small" type="text" icon={<CopyOutlined />} onClick={copyPayload}>Copy</Button>
                  )}
                  <Segmented
                    size="small"
                    value={inputMode === 'form' ? 'Form' : 'JSON'}
                    options={['Form', 'JSON']}
                    onChange={(v) => (v === 'JSON' ? switchToJson() : setInputMode('form'))}
                  />
                </Space>
              </Space>

              {inputMode === 'json' ? (
                <CodeField language="json" height="190px" value={testPayload} onChange={setTestPayload} />
              ) : inputFields.length === 0 ? (
                <Typography.Text type="secondary">This tool takes no inputs — just click Run.</Typography.Text>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {inputFields.map((f) => (
                    <div key={f.name}>
                      <div style={{ fontSize: 13, marginBottom: 4 }}>
                        {f.name}
                        {f.required && <span style={{ color: '#cf1322', marginLeft: 2 }}>*</span>}
                        {f.type && <Typography.Text type="secondary" style={{ fontSize: 11, marginLeft: 6 }}>{f.type}</Typography.Text>}
                      </div>
                      <FieldControl field={f} value={inputValues[f.name]} onChange={(val) => setField(f.name, val)} />
                    </div>
                  ))}
                </div>
              )}
            </Col>
            <Col xs={24} lg={12}>
              <Typography.Text type="secondary">Result</Typography.Text>
              <div style={{ marginTop: 6 }}>
                {testResult ? (
                  <>
                    <Tag color={testResult.ok ? 'green' : 'red'}>{testResult.ok ? 'ok' : 'failed'}</Tag>
                    {!testResult.ok && <Typography.Text type="danger"> {testResult.message}</Typography.Text>}
                    <Divider style={{ margin: '8px 0' }} />
                    <pre style={{ maxHeight: 220, overflow: 'auto', fontSize: 12, margin: 0 }}>
                      {JSON.stringify(testResult.output, null, 2)}
                    </pre>
                  </>
                ) : (
                  <Typography.Text type="secondary">Run to see the response.</Typography.Text>
                )}
              </div>
            </Col>
          </Row>
          </>
        )}
      </Card>
    </Form>
  )
}
