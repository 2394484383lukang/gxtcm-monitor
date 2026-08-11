import { lazy, Suspense, useState } from 'react';
import { ConfigProvider, theme, Tabs, Badge, Spin } from 'antd';
import {
  DashboardOutlined, HistoryOutlined, SafetyCertificateOutlined, DesktopOutlined,
} from '@ant-design/icons';
import { api } from './api';
import useApiRequest from './hooks/useApiRequest';

const OverviewTab = lazy(() => import('./components/OverviewTab'));
const ActivityTab = lazy(() => import('./components/ActivityTab'));
const AssetTab = lazy(() => import('./components/AssetTab'));
const ScreenTab = lazy(() => import('./components/ScreenTab'));
const tabFallback = <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spin size="large" /></div>;

function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const overviewRequest = useApiRequest(({ signal }) => api.getOverview({ signal }), {
    initialData: null,
  });
  const healthRequest = useApiRequest(({ signal }) => api.getHealth({ signal }), {
    initialData: null,
    pollMs: 30000,
  });
  const healthStatus = healthRequest.data?.status || 'degraded';
  const healthColor = healthStatus === 'ok' ? '#00d68f' : healthStatus === 'error' ? '#e94560' : '#ffaa00';

  const tabItems = [
    {
      key: 'overview',
      label: <span><DashboardOutlined /> 概览</span>,
      children: <Suspense fallback={tabFallback}><OverviewTab overview={overviewRequest.data} loading={overviewRequest.loading} /></Suspense>,
    },
    {
      key: 'activity',
      label: <span><HistoryOutlined /> 活动日志</span>,
      children: <Suspense fallback={tabFallback}><ActivityTab /></Suspense>,
    },
    {
      key: 'asset',
      label: <span><SafetyCertificateOutlined /> 资产/安全</span>,
      children: <Suspense fallback={tabFallback}><AssetTab /></Suspense>,
    },
    {
      key: 'screen',
      label: <span><DesktopOutlined /> 屏幕&文件</span>,
      children: <Suspense fallback={tabFallback}><ScreenTab /></Suspense>,
    },
  ];

  return (
    <ConfigProvider theme={{
      algorithm: theme.darkAlgorithm,
      token: {
        colorPrimary: '#e94560', colorBgContainer: '#1a1d29', colorBgElevated: '#1e2233',
        colorBorder: '#2a2e3d', borderRadius: 8,
        fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
      },
    }}>
      <div style={{ minHeight: '100vh', background: '#0f1117' }}>
        <header style={{ background: '#1a1d29', borderBottom: '1px solid #2a2e3d', padding: '0 24px' }}>
          <div style={{ maxWidth: 1280, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 56 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, #e94560, #6c5ce7)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(233, 69, 96, 0.3)' }}>
                <DashboardOutlined style={{ color: '#fff', fontSize: 16 }} />
              </div>
              <span style={{ fontWeight: 700, fontSize: 16, color: '#e4e6eb' }}>GXTCM Monitor</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#8a8f98' }}>
              <Badge status="processing" color={healthColor} />
              <span>{healthStatus === 'ok' ? '监控正常' : healthStatus === 'error' ? '服务异常' : '部分降级'}</span>
              {overviewRequest.data?.lastUpdate && <><span style={{ opacity: 0.4 }}>|</span><span>{overviewRequest.data.lastUpdate}</span></>}
            </div>
          </div>
        </header>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '16px 24px' }}>
          <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabItems} size="large" destroyOnHidden={false} style={{ marginBottom: 0 }} />
        </div>
      </div>
    </ConfigProvider>
  );
}

export default App;
