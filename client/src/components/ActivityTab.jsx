import { useState, useEffect } from 'react';
import { api } from '../api';
import MiniHeatmap from './charts/MiniHeatmap';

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

const SENSITIVE_KEYWORDS = ['ssh', 'password', 'remote', 'root@', 'sudo', 'passwd'];

function ActivityTab() {
  const [dates, setDates] = useState([]);
  const [apps, setApps] = useState([]);
  const [activities, setActivities] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedApp, setSelectedApp] = useState('');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDates();
  }, []);

  useEffect(() => {
    if (selectedDate) {
      loadActivities();
      loadApps();
      loadStats();
    }
  }, [selectedDate, selectedApp]);

  const loadDates = async () => {
    try {
      const data = await api.getActivityDates();
      setDates(data.reverse());
      if (data.length > 0) {
        setSelectedDate(data[data.length - 1]);
      }
    } catch (error) {
      console.error('Failed to load dates:', error);
    }
  };

  const loadApps = async () => {
    try {
      const data = await api.getActivityApps(selectedDate);
      setApps(data);
    } catch (error) {
      console.error('Failed to load apps:', error);
    }
  };

  const loadActivities = async () => {
    try {
      setLoading(true);
      const params = { date: selectedDate, limit: 9999 };
      if (selectedApp) params.app = selectedApp;
      const data = await api.getActivities(params);
      setActivities(data);
    } catch (error) {
      console.error('Failed to load activities:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const data = await api.getActivityStats(selectedDate);
      setStats(data);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const groupByHour = (activities) => {
    const groups = {};
    activities.forEach(activity => {
      const hour = activity.time.substring(0, 2);
      if (!groups[hour]) {
        groups[hour] = [];
      }
      groups[hour].push(activity);
    });
    return groups;
  };

  const formatDuration = (seconds) => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  };

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  };

  const isSensitive = (text) => {
    const lowerText = text.toLowerCase();
    return SENSITIVE_KEYWORDS.some(keyword => lowerText.includes(keyword));
  };

  const getAppColor = (appName) => {
    return APP_COLORS[appName.toLowerCase()] || '#6c5ce7';
  };

  const groupedActivities = groupByHour(activities);

  return (
    <div className="flex gap-6 h-[calc(100vh-180px)]">
      {/* Sidebar */}
      <div className="w-64 flex-shrink-0 space-y-4">
        {/* Mini Heatmap */}
        <div className="card">
          <h3 className="text-sm font-semibold mb-3 text-[var(--muted)]">活动热力图</h3>
          <MiniHeatmap onDateSelect={setSelectedDate} selectedDate={selectedDate} />
        </div>

        {/* Date List */}
        <div className="card overflow-hidden">
          <h3 className="text-sm font-semibold mb-3 text-[var(--muted)]">日期</h3>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {dates.map(date => (
              <button
                key={date}
                onClick={() => setSelectedDate(date)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all ${
                  selectedDate === date
                    ? 'bg-[var(--bg)] border-l-4 border-[var(--accent)] text-[var(--text)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]'
                }`}
              >
                {date}
              </button>
            ))}
          </div>
        </div>

        {/* App Filter */}
        <div className="card overflow-hidden">
          <h3 className="text-sm font-semibold mb-3 text-[var(--muted)]">应用过滤</h3>
          <div className="space-y-1 max-h-64 overflow-y-auto">
            <button
              onClick={() => setSelectedApp('')}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all flex items-center gap-2 ${
                !selectedApp
                  ? 'bg-[var(--bg)] border-l-4 border-[var(--accent)] text-[var(--text)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]'
              }`}
            >
              <div className="w-2 h-2 rounded-full bg-[var(--muted)]" />
              全部应用
            </button>
            {apps.map(app => (
              <button
                key={app}
                onClick={() => setSelectedApp(app)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all flex items-center gap-2 ${
                  selectedApp === app
                    ? 'bg-[var(--bg)] border-l-4 border-[var(--accent)] text-[var(--text)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]'
                }`}
              >
                <div
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: getAppColor(app) }}
                />
                <span className="truncate">{app}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="card mb-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">{selectedDate || '选择日期'}</h2>
            {stats && (
              <div className="flex gap-6 text-sm">
                <div>
                  <span className="text-[var(--muted)]">活跃:</span>
                  <span className="ml-2 font-semibold text-[var(--success)]">
                    {formatTime(stats.active)}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--muted)]">离开:</span>
                  <span className="ml-2 font-semibold text-[var(--warning)]">
                    {formatTime(stats.afk)}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--muted)]">锁定:</span>
                  <span className="ml-2 font-semibold text-[var(--info)]">
                    {formatTime(stats.lock)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Activities List */}
        <div className="flex-1 overflow-y-auto space-y-6 pr-2">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full" />
            </div>
          ) : Object.keys(groupedActivities).length > 0 ? (
            Object.entries(groupedActivities)
              .sort(([a], [b]) => b.localeCompare(a))
              .map(([hour, hourActivities]) => (
                <div key={hour}>
                  <h3 className="text-lg font-semibold mb-3 text-[var(--muted)] sticky top-0 bg-[var(--bg)] py-2">
                    {hour}:00
                  </h3>
                  <div className="space-y-2">
                    {hourActivities.map(activity => (
                      <div
                        key={activity.id}
                        className={`card relative overflow-hidden transition-all hover:translate-x-[-2px] ${
                          isSensitive(activity.title) ? 'border-[var(--accent)]' : ''
                        }`}
                      >
                        <div
                          className="absolute left-0 top-0 bottom-0 w-1"
                          style={{ backgroundColor: getAppColor(activity.app) }}
                        />
                        <div className="pl-4">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-[var(--text)] truncate mb-1">
                                {activity.title}
                              </p>
                              <div className="flex items-center gap-3 text-sm text-[var(--muted)]">
                                <span>{activity.time}</span>
                                <span>·</span>
                                <span className="flex items-center gap-1">
                                  <div
                                    className="w-2 h-2 rounded-full"
                                    style={{ backgroundColor: getAppColor(activity.app) }}
                                  />
                                  {activity.app}
                                </span>
                                <span>·</span>
                                <span>{formatDuration(activity.duration)}</span>
                              </div>
                            </div>
                            {activity.duration > 60 && (
                              <span className="badge badge-info flex-shrink-0">
                                {formatDuration(activity.duration)}
                              </span>
                            )}
                          </div>
                          {isSensitive(activity.title) && (
                            <div className="mt-2 inline-flex">
                              <span className="badge badge-danger">敏感</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
          ) : (
            <div className="text-center py-12 text-[var(--muted)]">
              <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <p>暂无活动记录</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ActivityTab;
