import { useState, useEffect, useCallback } from 'react';
import { Card, Row, Col, Tag, Spin, Timeline, message } from 'antd';
import {
  ClockCircleOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { api } from '../api';
import { getAppColor, formatDuration, formatTimeOfDay } from '../constants';
import MiniHeatmap from './charts/MiniHeatmap';

const SENSITIVE_KEYWORDS = ['ssh', 'password', 'remote', 'root@', 'sudo', 'passwd'];

function ActivityTab() {
  const [dates, setDates] = useState([]);
  const [apps, setApps] = useState([]);
  const [activities, setActivities] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedApp, setSelectedApp] = useState('');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDates = useCallback(async () => {
    try {
      const data = await api.getActivityDates();
      setDates(data.reverse());
      if (data.length > 0) {
        setSelectedDate(data[data.length - 1]);
      }
    } catch (error) {
      console.error('Failed to load dates:', error);
      message.error('加载日期列表失败');
    }
  }, []);

  const loadApps = useCallback(async (date) => {
    try {
      const data = await api.getActivityApps(date);
      setApps(data);
    } catch (error) {
      console.error('Failed to load apps:', error);
      message.error('加载应用列表失败');
    }
  }, []);

  const loadActivities = useCallback(async (date, app) => {
    try {
      setLoading(true);
      const params = { date, limit: 9999 };
      if (app) params.app = app;
      const data = await api.getActivities(params);
      setActivities(data);
    } catch (error) {
      console.error('Failed to load activities:', error);
      message.error('加载活动记录失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadStats = useCallback(async (date) => {
    try {
      const data = await api.getActivityStats(date);
      setStats(data);
    } catch (error) {
      console.error('Failed to load stats:', error);
      message.error('加载统计数据失败');
    }
  }, []);

  useEffect(() => {
    loadDates();
  }, [loadDates]);

  useEffect(() => {
    if (selectedDate) {
      loadActivities(selectedDate, selectedApp);
      loadApps(selectedDate);
      loadStats(selectedDate);
    }
  }, [selectedDate, selectedApp, loadActivities, loadApps, loadStats]);

  const groupByHour = (activities) => {
    const groups = {};
    activities.forEach(activity => {
      const hour = (activity.time || '00:00:00').substring(0, 2);
      if (!groups[hour]) groups[hour] = [];
      groups[hour].push(activity);
    });
    return groups;
  };

  const isSensitive = (text) => {
    const lowerText = (text || '').toLowerCase();
    return SENSITIVE_KEYWORDS.some(keyword => lowerText.includes(keyword));
  };

  const groupedActivities = groupByHour(activities);

  return (
    <Row gutter={16} style={{ height: 'calc(100vh - 180px)' }}>
      {/* Sidebar */}
      <Col span={5} style={{ display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto' }}>
        {/* Heatmap */}
        <Card title="活动热力图" size="small" styles={{ body: { padding: '8px 12px' } }}>
          <MiniHeatmap onDateSelect={setSelectedDate} selectedDate={selectedDate} />
        </Card>

        {/* Date List */}
        <Card title="日期" size="small" styles={{ body: { padding: '4px 8px', maxHeight: 180, overflow: 'auto' } }}>
          {dates.map(date => (
            <div
              key={date}
              onClick={() => setSelectedDate(date)}
              style={{
                padding: '6px 10px',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: 13,
                marginBottom: 2,
                background: selectedDate === date ? 'rgba(233, 69, 96, 0.1)' : 'transparent',
                borderLeft: selectedDate === date ? '3px solid #e94560' : '3px solid transparent',
                color: selectedDate === date ? '#e94560' : '#8a8f98',
                fontWeight: selectedDate === date ? 500 : 400,
              }}
            >
              {date}
            </div>
          ))}
        </Card>

        {/* App Filter */}
        <Card title="应用过滤" size="small" styles={{ body: { padding: '4px 8px', maxHeight: 240, overflow: 'auto' } }}>
          <div
            onClick={() => setSelectedApp('')}
            style={{
              padding: '6px 10px',
              borderRadius: 6,
              cursor: 'pointer',
              fontSize: 13,
              marginBottom: 2,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: !selectedApp ? 'rgba(233, 69, 96, 0.1)' : 'transparent',
              borderLeft: !selectedApp ? '3px solid #e94560' : '3px solid transparent',
              color: !selectedApp ? '#e94560' : '#8a8f98',
              fontWeight: !selectedApp ? 500 : 400,
            }}
          >
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#8a8f98' }} />
            全部应用
          </div>
          {apps.map(app => (
            <div
              key={app}
              onClick={() => setSelectedApp(app)}
              style={{
                padding: '6px 10px',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: 13,
                marginBottom: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: selectedApp === app ? 'rgba(233, 69, 96, 0.1)' : 'transparent',
                borderLeft: selectedApp === app ? '3px solid #e94560' : '3px solid transparent',
                color: selectedApp === app ? '#e94560' : '#8a8f98',
                fontWeight: selectedApp === app ? 500 : 400,
              }}
            >
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: getAppColor(app) }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{app}</span>
            </div>
          ))}
        </Card>
      </Col>

      {/* Main Content */}
      <Col span={19} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Stats Header */}
        <Card size="small" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0, fontSize: 18 }}>{selectedDate || '选择日期'}</h3>
            {stats && (
              <div style={{ display: 'flex', gap: 24, fontSize: 13 }}>
                <span>
                  <span style={{ color: '#8a8f98' }}>活跃: </span>
                  <span style={{ fontWeight: 600, color: '#00d68f' }}>{formatTimeOfDay(stats.active)}</span>
                </span>
                <span>
                  <span style={{ color: '#8a8f98' }}>离开: </span>
                  <span style={{ fontWeight: 600, color: '#ffaa00' }}>{formatTimeOfDay(stats.afk)}</span>
                </span>
                <span>
                  <span style={{ color: '#8a8f98' }}>锁定: </span>
                  <span style={{ fontWeight: 600, color: '#0095ff' }}>{formatTimeOfDay(stats.lock)}</span>
                </span>
              </div>
            )}
          </div>
        </Card>

        {/* Activities List */}
        <div style={{ flex: 1, overflow: 'auto', paddingRight: 4 }}>
          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 256 }}>
              <Spin size="large" />
            </div>
          ) : Object.keys(groupedActivities).length > 0 ? (
            Object.entries(groupedActivities)
              .sort(([a], [b]) => b.localeCompare(a))
              .map(([hour, hourActivities]) => (
                <div key={hour} style={{ marginBottom: 20 }}>
                  <div style={{
                    fontSize: 15,
                    fontWeight: 600,
                    color: '#8a8f98',
                    marginBottom: 8,
                    position: 'sticky',
                    top: 0,
                    zIndex: 1,
                    background: '#0f1117',
                    padding: '4px 0',
                  }}>
                    <ClockCircleOutlined style={{ marginRight: 6 }} />{hour}:00
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {hourActivities.map(activity => (
                      <Card
                        key={activity.id}
                        size="small"
                        hoverable
                        style={{
                          borderLeft: `3px solid ${getAppColor(activity.app)}`,
                          borderRadius: 8,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 500, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {activity.title}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#8a8f98' }}>
                              <span>{activity.time}</span>
                              <span>·</span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                <div style={{ width: 6, height: 6, borderRadius: '50%', background: getAppColor(activity.app) }} />
                                {activity.app}
                              </span>
                              <span>·</span>
                              <span>{formatDuration(activity.duration)}</span>
                            </div>
                          </div>
                          {activity.duration > 60 && (
                            <Tag color="blue">{formatDuration(activity.duration)}</Tag>
                          )}
                          {isSensitive(activity.title) && (
                            <Tag color="red">敏感</Tag>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              ))
          ) : (
            <div style={{ textAlign: 'center', padding: 64, color: '#8a8f98' }}>
              <ClockCircleOutlined style={{ fontSize: 48, opacity: 0.3, display: 'block', marginBottom: 12 }} />
              暂无活动记录
            </div>
          )}
        </div>
      </Col>
    </Row>
  );
}

export default ActivityTab;
