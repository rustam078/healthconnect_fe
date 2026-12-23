import { Button, Space } from 'antd'
import { ArrowLeftOutlined, ExportOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'

// Rich visual guide (concept + technical) for the AI module. Content is a self-contained HTML bundled
// in /public. Poora full-screen iframe me render hota (app chrome ke bina). Controls bottom-right me rakhe
// (guide ke apne top tabs se overlap na ho) margin ke saath. Floating button se wapas aa sakte ho.
export default function AiConceptGuidePage() {
  const navigate = useNavigate()

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#0f1226' }}>
      <iframe
        title="AI Guide"
        src="/ai-guide.html"
        style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
      />
      <Space
        wrap
        style={{
          position: 'fixed',
          bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
          right: 'calc(28px + env(safe-area-inset-right, 0px))',
          zIndex: 1001,
        }}
      >
        <Button icon={<ExportOutlined />} onClick={() => window.open('/ai-guide.html', '_blank')}>
          New tab
        </Button>
        <Button type="primary" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
          Back
        </Button>
      </Space>
    </div>
  )
}
