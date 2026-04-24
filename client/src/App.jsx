import { useState, useEffect } from 'react';
import { api } from './api';
import OverviewTab from './components/OverviewTab';
import ActivityTab from './components/ActivityTab';
import AssetTab from './components/AssetTab';
import ScreenTab from './components/ScreenTab';

const TABS = [
  { id: 'overview', label: '概览' },
  { id: 'activity', label: '活动日志' },
  { id: 'asset', label: '资产/安全' },
  { id: 'screen', label: '屏幕&文件' },
];

function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOverview();
  }, []);

  const loadOverview = async () => {
    try {
      const data = await api.getOverview();
      setOverview(data);
    } catch (error) {
      console.error('Failed to load overview:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderTab = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewTab overview={overview} loading={loading} />;
      case 'activity':
        return <ActivityTab />;
      case 'asset':
        return <AssetTab />;
      case 'screen':
        return <ScreenTab />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[var(--card)] border-b border-[var(--border)] backdrop-blur-lg bg-opacity-80">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[var(--accent)] to-[var(--accent2)] flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold text-[var(--text)]">GXTCM Monitor</h1>
                {overview && (
                  <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
                    <div className="status-dot"></div>
                    <span>监控中</span>
                    <span>·</span>
                    <span>最后更新: {new Date(overview.lastUpdate).toLocaleString('zh-CN')}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="tabs mt-4">
            {TABS.map(tab => (
              <button
                key={tab.id}
                className={`tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {renderTab()}
      </main>
    </div>
  );
}

export default App;
