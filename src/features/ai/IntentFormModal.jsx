import { useEffect } from 'react'
import { Modal, Form, Input, Switch, App } from 'antd'
import { intents } from './aiAdminHooks.js'
import { getErrorMessage } from '../../utils/apiError.js'

// Create / edit an intent. An intent is just a name + description (what the user wants) + enabled flag;
// its flow is built separately in the Flow builder. The description feeds the AI's intent detection.
export default function IntentFormModal({ open, record, onClose }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const save = intents.useSave()
  const isEdit = !!record?.id

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: record?.name ?? '',
        description: record?.description ?? '',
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
    save.mutate(
      { id: record?.id, payload: { ...values, name: values.name.trim() } },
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
        <Form.Item name="enabled" label="Enabled" valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  )
}
