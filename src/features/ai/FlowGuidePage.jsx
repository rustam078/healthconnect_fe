import { Card, Button, Typography, Space } from 'antd'
import { DownloadOutlined, ReadOutlined } from '@ant-design/icons'
import MarkdownView from '../../components/common/MarkdownView.jsx'
import guideSource from './guide/flow-builder-guide.md?raw'

const { Title, Text } = Typography

// Static learning guide for the flow builder. Content lives in the bundled markdown file;
// this page just renders it and lets you download the raw file for offline reading.
export default function FlowGuidePage() {
  const download = () => {
    const blob = new Blob([guideSource], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'flow-builder-guide.md'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div style={{ maxWidth: 920, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <Space align="center">
          <ReadOutlined style={{ fontSize: 22 }} />
          <div>
            <Title level={4} style={{ margin: 0 }}>Flow Builder Guide</Title>
            <Text type="secondary">Har step aur field seekhne ke liye — beginner friendly (Hinglish)</Text>
          </div>
        </Space>
        <Button type="primary" icon={<DownloadOutlined />} onClick={download}>Download</Button>
      </div>
      <Card>
        <MarkdownView source={guideSource} />
      </Card>
    </div>
  )
}
