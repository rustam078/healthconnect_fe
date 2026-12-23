import { useEffect } from 'react'
import { Modal, Form, Input, Switch, Select, Alert, App } from 'antd'
import { intents } from './aiAdminHooks.js'
import { getErrorMessage } from '../../utils/apiError.js'

// Create / edit an intent: name + description + mode + enabled.
// FLOW  = deterministic step flow (Flow builder).  AGENT = LLM + selected tools (query intents).
// AGENT ke tools + instructions Flow builder ke AGENT panel me set hote hain — yahan nahi (edit pe preserve).
export default function IntentFormModal({ open, record, onClose }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const save = intents.useSave()
  const isEdit = !!record?.id
  const mode = Form.useWatch('mode', form)

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: record?.name ?? '',
        description: record?.description ?? '',
        mode: record?.mode ?? 'FLOW',
        enabled: record?.enabled ?? true,
      })
    }
  }, [open, record, form])

  const onOk = async () => {
    let values
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    const payload = {
      ...values,
      name: values.name.trim(),
      // Agent config Flow builder me set hoti hai — yahan existing values jaise ke taise rakho.
      agentTools: record?.agentTools ?? null,
      agentPrompt: record?.agentPrompt ?? null,
    }
    save.mutate(
      { id: record?.id, payload },
      {
        onSuccess: () => {
          message.success(isEdit ? 'Intent updated' : 'Intent created')
          onClose()
        },
        onError: (e) => message.error(getErrorMessage(e)),
      },
    )
  }

  return (
    <Modal
      title={isEdit ? 'Edit intent' : 'New intent'}
      open={open}
      onOk={onOk}
      onCancel={onClose}
      confirmLoading={save.isPending}
      okText="Save"
      destroyOnClose
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label="Name"
          rules={[{ required: true, whitespace: true, message: 'Required' }]}
          extra="UPPER_SNAKE key, e.g. BOOK_APPOINTMENT"
        >
          <Input placeholder="BOOK_APPOINTMENT" />
        </Form.Item>
        <Form.Item
          name="description"
          label="Description"
          rules={[{ required: true, message: 'Required' }]}
          extra="what the user wants — helps the AI detect this intent"
        >
          <Input.TextArea rows={2} placeholder="Book a doctor appointment" />
        </Form.Item>
        <Form.Item name="mode" label="Mode" extra="FLOW = step flow (transactional); AGENT = LLM + tools (query)">
          <Select
            options={[
              { value: 'FLOW', label: 'FLOW — step flow (e.g. booking)' },
              { value: 'AGENT', label: 'AGENT — LLM + tools (e.g. my appointments)' },
            ]}
          />
        </Form.Item>
        {mode === 'AGENT' && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message="Tools + instructions Flow builder me"
            description="Save karke is intent ko Flow builder me kholo — AGENT panel me uske tools aur instructions set karo."
          />
        )}
        <Form.Item name="enabled" label="Enabled" valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  )
}
