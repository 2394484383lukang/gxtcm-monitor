import { useState, useEffect, useCallback } from 'react';
import { ConfigProvider, theme, Tabs, Badge, message } from 'antd';
import {
  DashboardOutlined,
  HistoryOutlined,
  SafetyCertificateOutlined,
  DesktopOutlined,
} from '@ant-design/icons';
import { api } from './api';
import OverviewTab from './components/OverviewTab';
import ActivityTab from './components/ActivityTab';
import AssetTab from './components/AssetTab';
import ScreenTab from './components/ScreenTab';

function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadOverview = useCallback(async () => {
    try {
      const data = await api.getOverview();
      setOverview(data);
    } catch (error) {
      console.error('Failed to load overview:', error);
      message.error('加载概览数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleTabChange = (key) => {
    setActiveTab(key);
    if (key === 'overview') {
      loadOverview();
    }
    // Force remount child tabs to refresh data
    setRefreshKey(prev => prev + 1);
  };

  const tabItems = [
    {
      key: 'overview',
      label: (
        <span>
          <DashboardOutlined /> 概览
        </span>
      ),
      children: <OverviewTab overview={overview} loading={loading} />,
    },
    {
      key: 'activity',
      label: (
        <span>
          <HistoryOutlined /> 活动日志
        </span>
      ),
      children: <ActivityTab key={`activity-${refreshKey}`} />,
    },
    {
      key: 'asset',
      label: (
        <span>
          <SafetyCertificateOutlined /> 资产/安全
        </span>
      ),
      children: <AssetTab key={`asset-${refreshKey}`} />,
    },
    {
      key: 'screen',
      label: (
        <span>
          <DesktopOutlined /> 屏幕&文件
        </span>
      ),
      children: <ScreenTab key={`screen-${refreshKey}`} />,
    },
  ];

  return (
    <ConfigProvider
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: '#e94560',
          colorBgContainer: '#1a1d29',
          colorBgElevated: '#1e2233',
          colorBorder: '#2a2e3d',
          borderRadius: 8,
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
        },
      }}
    >
      <div style={{ minHeight: '100vh', background: '#0f1117' }}>
        {/* Header */}
        <header
          style={{
            background: '#1a1d29',
            borderBottom: '1px solid #2a2e3d',
            padding: '0 24px',
          }}
        >
          <div
            style={{
              maxWidth: 1280,
              margin: '0 auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              height: 56,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: 'linear-gradient(135deg, #e94560, #6c5ce7)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(233, 69, 96, 0.3)',
                }}
              >
                <DashboardOutlined style={{ color: '#fff', fontSize: 16 }} />
              </div>
              <span style={{ fontWeight: 700, fontSize: 16, color: '#e4e6eb' }}>
                GXTCM Monitor
              </span>
            </div>
            {overview && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#8a8f98' }}>
                <Badge status="processing" color="#00d68f" />
                <span>监控中</span>
                <span style={{ opacity: 0.4 }}>|</span>
                <span>{overview.lastUpdate}</span>
              </div>
            )}
          </div>
        </header>

        {/* Main Tabs */}
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '16px 24px' }}>
          <Tabs
            activeKey={activeTab}
            onChange={handleTabChange}
            items={tabItems}
            size="large"
            style={{ marginBottom: 0 }}
          />
        </div>
      </div>
    </ConfigProvider>
  );
}

export default App;
