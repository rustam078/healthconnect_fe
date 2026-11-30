import { useNavigate } from 'react-router-dom'
import { Card, Table, Button, Space, Typography, Switch, Tag, Popconfirm, App } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import { tools } from './aiAdminHooks.js'
import { getErrorMessage } from '../../utils/apiError.js'

const METHOD_COLORS = { GET: 'green', POST: 'blue' }

export default function AiToolsPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const { data, isFetching, isError, error } = tools.useList()
  const save = tools.useSave()
  const remove = tools.useRemove()

  const toggle = (record, enabled) =>
    save.mutate({ id: record.id, payload: { ...record, enabled } }, {
      onError: (e) => message.error(getErrorMessage(e)),
    })

  const handleDelete = (record) =>
    remove.mutate(record.id, {
      onSuccess: () => message.success('Tool deleted'),
      onError: (e) => message.error(getErrorMessage(e)),
    })

  const columns = [
    { title: 'Name', dataIndex: 'name', render: (v) => <Tag color="green">{v}</Tag> },
    { title: 'Type', dataIndex: 'type', width: 72, render: (v) => <Tag color={v === 'SQL' ? 'purple' : 'blue'}>{v}</Tag> },
    {
      title: 'Endpoint / SQL',
      render: (_, r) =>
        r.type === 'SQL' ? (
          <Typography.Text type="secondary" style={{ fontFamily: 'monospace', fontSize: 12 }} ellipsis>
            {r.sqlText}
          </Typography.Text>
        ) : (
          <Space size={6}>
            <Tag color={METHOD_COLORS[r.httpMethod] || 'default'}>{r.httpMethod}</Tag>
            <Typography.Text type="secondary" style={{ fontFamily: 'monospace', fontSize: 12 }}>
              {r.endpoint}
            </Typography.Text>
          </Space>
        ),
    },
    {
      title: 'Write',
      dataIndex: 'confirmRequired',
      width: 80,
      render: (v) => (v ? <Tag color="orange">confirm</Tag> : null),
    },
    {
      title: 'Enabled',
      dataIndex: 'enabled',
      width: 100,
      render: (v, r) => <Switch size="small" checked={v} onChange={(c) => toggle(r, c)} />,
    },
    {
      title: '',
      width: 96,
      align: 'right',
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/ai/tools/${r.id}`)} />
          <Popconfirm title="Delete this tool?" onConfirm={() => handleDelete(r)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <Card>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          AI Tools
        </Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/ai/tools/new')}>
          Add tool
        </Button>
      </Space>

      {isError && <Typography.Text type="danger">{getErrorMessage(error)}</Typography.Text>}

      <Table rowKey="id" size="middle" loading={isFetching} columns={columns} dataSource={data ?? []} pagination={false} />
    </Card>
  )
}
