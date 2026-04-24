import { useEffect, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { api } from '../api';
import HourlyBarChart from './charts/HourlyBarChart';
import AppDonutChart from './charts/AppDonutChart';

const APP_COLORS = {
  'google chrome': '#4285f4',
  '微信': '#07c160',
  '终端': '#e94560',
  'wps office': '#ff8800',
  '豆包': '#9b59b6',
  '企业微信': '#00bcd4',
  'safari': '#00d68f',
  'sourcetree': '#3498db',
  'intellij idea': '#e74c3c',
  'docker': '#2496ed',
  'postman': '#ff6c37',
  'code': '#007acc',
  '活动监视器': '#ff9800',
  '预览': '#9b59b6',
  '访达': '#4285f4',
};

function StatCard({ title, value, subtitle, color, icon: Icon }) {
  const colorMap = {
    red: 'from-red-500/20 to-red-600/10',
    green: 'from-green-500/20 to-green-600/10',
    blue: 'from-blue-500/20 to-blue-600/10',
    orange: 'from-orange-500/20 to-orange-600/10',
  };

  const borderColor = {
    red: '#e94560',
    green: '#00d68f',
    blue: '#0095ff',
    orange: '#ffaa00',
  };

  return (
    <div className={`card bg-gradient-to-br ${colorMap[color]} relative overflow-hidden`}>
      <div
        className="absolute left-0 top-0 bottom-0 w-1"
        style={{ backgroundColor: borderColor[color], boxShadow: `0 0 10px ${borderColor[color]}` }}
      />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[var(--muted)] text-sm font-medium mb-2">{title}</p>
          <p
            className="text-3xl font-bold mb-1"
            style={{ color: borderColor[color], textShadow: `0 0 20px ${borderColor[color]}40` }}
          >
            {value}
          </p>
          <p className="text-[var(--muted)] text-xs">{subtitle}</p>
        </div>
        {Icon && (
          <div
            className="w-12 h-12 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: `${borderColor[color]}20` }}
          >
            <Icon className="w-6 h-6" style={{ color: borderColor[color] }} />
          </div>
        )}
      </div>
    </div>
  );
}

function AlertItem({ alert }) {
  const alertIcons = {
    warning: '⚠️',
    error: '❌',
    info: 'ℹ️',
    success: '✅',
  };

  const alertColors = {
    warning: 'text-[var(--warning)]',
    error: 'text-[var(--accent)]',
    info: 'text-[var(--info)]',
    success: 'text-[var(--success)]',
  };

  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--accent)] transition-all">
      <span className={`text-xl ${alertColors[alert.type] || alertColors.info}`}>
        {alert.icon || alertIcons[alert.type] || alertIcons.info}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-[var(--text)] truncate">{alert.text}</p>
        <p className="text-xs text-[var(--muted)] mt-1">{new Date(alert.time).toLocaleString('zh-CN')}</p>
      </div>
    </div>
  );
}

function OverviewTab({ overview, loading }) {
  const [hourlyData, setHourlyData] = useState([]);
  const [topApps, setTopApps] = useState([]);

  useEffect(() => {
    loadHourlyData();
    loadTopApps();
  }, []);

  const loadHourlyData = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const activities = await api.getActivities({ date: today, limit: 9999 });
      const hourCounts = {};
      for (const a of activities) {
        const h = parseInt((a.time || '').split(':')[0]);
        if (!isNaN(h) && h >= 0 && h < 24) {
          hourCounts[h] = (hourCounts[h] || 0) + 1;
        }
      }
      const hourly = Array.from({ length: 24 }, (_, i) => ({
        hour: i,
        count: hourCounts[i] || 0,
      }));
      setHourlyData(hourly);
    } catch (error) {
      console.error('Failed to load hourly data:', error);
    }
  };

  const loadTopApps = async () => {
    try {
      if (overview?.topApps) {
        setTopApps(overview.topApps);
      }
    } catch (error) {
      console.error('Failed to load top apps:', error);
    }
  };

  const formatDuration = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          title="今日活动"
          value={overview?.todayActivityCount || 0}
          subtitle="次活动记录"
          color="red"
          icon={({ className }) => (
            <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          )}
        />
        <StatCard
          title="活跃时长"
          value={formatTime(overview?.activeTime || 0)}
          subtitle="今日活跃"
          color="green"
          icon={({ className }) => (
            <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          )}
        />
        <StatCard
          title="屏幕截取"
          value={overview?.screenCount || 0}
          subtitle="次截图"
          color="blue"
          icon={({ className }) => (
            <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          )}
        />
        <StatCard
          title="发现设备"
          value={overview?.deviceCount || 0}
          subtitle="网络设备"
          color="orange"
          icon={({ className }) => (
            <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
            </svg>
          )}
        />
      </div>

      {/* Bottom Section */}
      <div className="grid grid-cols-3 gap-6">
        {/* Left: Hourly Activity Chart */}
        <div className="col-span-2 card">
          <h3 className="text-lg font-semibold mb-4">24小时活动分布</h3>
          <HourlyBarChart data={hourlyData} />
        </div>

        {/* Right: App Usage & Alerts */}
        <div className="space-y-6">
          {/* App Usage Donut Chart */}
          <div className="card">
            <h3 className="text-lg font-semibold mb-4">应用使用时长</h3>
            <AppDonutChart data={topApps} />
          </div>

          {/* Recent Alerts */}
          <div className="card">
            <h3 className="text-lg font-semibold mb-4">最近告警</h3>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {overview?.alerts?.length > 0 ? (
                overview.alerts.map((alert, index) => <AlertItem key={index} alert={alert} />)
              ) : (
                <p className="text-[var(--muted)] text-sm text-center py-4">暂无告警</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OverviewTab;
