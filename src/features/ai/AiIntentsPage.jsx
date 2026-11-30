import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Table, Button, Space, Typography, Switch, Tag, Popconfirm, App } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, PartitionOutlined } from '@ant-design/icons'
import { intents } from './aiAdminHooks.js'
import { getErrorMessage } from '../../utils/apiError.js'
import IntentFormModal from './IntentFormModal.jsx'

// Intent list + simple create/edit (in a modal). The flow for an intent is built on the Flow builder page.
export default function AiIntentsPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const { data, isFetching, isError, error } = intents.useList()
  const save = intents.useSave()
  const remove = intents.useRemove()

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)

  const openNew = () => {
    setEditing(null)
    setModalOpen(true)
  }
  const openEdit = (record) => {
    setEditing(record)
    setModalOpen(true)
  }

  const toggle = (record, enabled) => {
    const { name, description } = record
    save.mutate({ id: record.id, payload: { name, description, enabled } }, {
      onError: (e) => message.error(getErrorMessage(e)),
    })
  }

  const handleDelete = (record) =>
    remove.mutate(record.id, {
      onSuccess: () => message.success('Intent deleted'),
      onError: (e) => message.error(getErrorMessage(e)),
    })

  const columns = [
    { title: 'Name', dataIndex: 'name', render: (v) => <Tag color="geekblue">{v}</Tag> },
    { title: 'Description', dataIndex: 'description', ellipsis: true },
    {
      title: 'Enabled',
      dataIndex: 'enabled',
      width: 100,
      render: (v, r) => <Switch size="small" checked={v} onChange={(c) => toggle(r, c)} />,
    },
    {
      title: '',
      width: 150,
      align: 'right',
      render: (_, r) => (
        <Space>
          <Button
            size="small"
            icon={<PartitionOutlined />}
            onClick={() => navigate(`/ai/flow-builder?intent=${encodeURIComponent(r.name)}`)}
          >
            Flow
          </Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          <Popconfirm title="Delete this intent?" onConfirm={() => handleDelete(r)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <Card>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>AI Intents</Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={openNew}>Add intent</Button>
      </Space>

      {isError && <Typography.Text type="danger">{getErrorMessage(error)}</Typography.Text>}

      <Table rowKey="id" size="middle" loading={isFetching} columns={columns} dataSource={data ?? []} pagination={false} />

      <IntentFormModal open={modalOpen} record={editing} onClose={() => setModalOpen(false)} />
    </Card>
  )
}
