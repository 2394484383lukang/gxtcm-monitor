import { useCallback, useMemo, useState } from 'react';
import { Card, Row, Col, Tag, Spin, message } from 'antd';
import { ClockCircleOutlined } from '@ant-design/icons';
import { api } from '../api';
import useApiRequest from '../hooks/useApiRequest';
import { getAppColor, formatDuration, formatTimeOfDay } from '../constants';
import MiniHeatmap from './charts/MiniHeatmap';
import AppIcon from './AppIcon';

const SENSITIVE_KEYWORDS = ['ssh', 'password', 'remote', 'root@', 'sudo', 'passwd'];

function ActivityTab() {
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedApp, setSelectedApp] = useState('');
  const showError = useCallback(text => () => message.error(text), []);
  const datesRequest = useApiRequest(({ signal }) => api.getActivityDates({ signal }), { initialData: [], onError: showError('加载日期列表失败') });
  const dates = datesRequest.data || [];
  const effectiveDate = selectedDate || dates[0] || '';
  const appsRequest = useApiRequest(({ signal }) => api.getActivityApps(effectiveDate, { signal }), { enabled: Boolean(effectiveDate), initialData: [], requestKey: effectiveDate, onError: showError('加载应用列表失败') });
  const activitiesRequest = useApiRequest(({ signal }) => api.getActivities({ date: effectiveDate, app: selectedApp, limit: 10000 }, { signal }), { enabled: Boolean(effectiveDate), initialData: [], requestKey: `${effectiveDate}|${selectedApp}`, onError: showError('加载活动记录失败') });
  const statsRequest = useApiRequest(({ signal }) => api.getActivityStats(effectiveDate, { signal }), { enabled: Boolean(effectiveDate), initialData: null, requestKey: effectiveDate, onError: showError('加载统计数据失败') });
  const activities = useMemo(() => activitiesRequest.data || [], [activitiesRequest.data]);
  const apps = appsRequest.data || [];
  const groupedActivities = useMemo(() => activities.reduce((groups, activity) => {
    const hour = (activity.time || '00:00:00').substring(0, 2);
    (groups[hour] ||= []).push(activity);
    return groups;
  }, {}), [activities]);
  const isSensitive = text => SENSITIVE_KEYWORDS.some(keyword => (text || '').toLowerCase().includes(keyword));
  const selectDate = date => { setSelectedDate(date); setSelectedApp(''); };

  return (
    <Row gutter={[16, 16]} style={{ minHeight: 'calc(100vh - 180px)' }}>
      <Col xs={24} lg={6} xl={5} style={{ display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto' }}>
        <Card title="活动热力图" size="small" styles={{ body: { padding: '8px 12px' } }}><MiniHeatmap onDateSelect={selectDate} selectedDate={effectiveDate} /></Card>
        <Card title="日期" size="small" styles={{ body: { padding: '4px 8px', maxHeight: 180, overflow: 'auto' } }}>
          {dates.map(date => <div key={date} onClick={() => selectDate(date)} style={{ padding: '6px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 13, marginBottom: 2, background: effectiveDate === date ? 'rgba(233, 69, 96, 0.1)' : 'transparent', borderLeft: effectiveDate === date ? '3px solid #e94560' : '3px solid transparent', color: effectiveDate === date ? '#e94560' : '#8a8f98', fontWeight: effectiveDate === date ? 500 : 400 }}>{date}</div>)}
        </Card>
        <Card title="应用过滤" size="small" styles={{ body: { padding: '4px 8px', maxHeight: 240, overflow: 'auto' } }}>
          <div onClick={() => setSelectedApp('')} style={{ padding: '6px 10px', cursor: 'pointer', fontSize: 13, color: !selectedApp ? '#e94560' : '#8a8f98' }}>全部应用</div>
          {apps.map(app => <div key={app} onClick={() => setSelectedApp(app)} style={{ padding: '6px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, background: selectedApp === app ? 'rgba(233, 69, 96, 0.1)' : 'transparent', borderLeft: selectedApp === app ? '3px solid #e94560' : '3px solid transparent', color: selectedApp === app ? '#e94560' : '#8a8f98' }}><AppIcon name={app} size={16} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{app}</span></div>)}
        </Card>
      </Col>
      <Col xs={24} lg={18} xl={19} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Card size="small" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0, fontSize: 18 }}>{effectiveDate || '选择日期'}</h3>
            {statsRequest.data && <div style={{ display: 'flex', gap: 24, fontSize: 13 }}><span><span style={{ color: '#8a8f98' }}>活跃: </span><b style={{ color: '#00d68f' }}>{formatTimeOfDay(statsRequest.data.active)}</b></span><span><span style={{ color: '#8a8f98' }}>离开: </span><b style={{ color: '#ffaa00' }}>{formatTimeOfDay(statsRequest.data.afk)}</b></span><span><span style={{ color: '#8a8f98' }}>锁定: </span><b style={{ color: '#0095ff' }}>{formatTimeOfDay(statsRequest.data.lock)}</b></span></div>}
          </div>
        </Card>
        <div style={{ flex: 1, overflow: 'auto', paddingRight: 4 }}>
          {activitiesRequest.loading ? <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 256 }}><Spin size="large" /></div> : Object.keys(groupedActivities).length > 0 ? Object.entries(groupedActivities).sort(([a], [b]) => a.localeCompare(b)).map(([hour, hourActivities]) => <div key={hour} style={{ marginBottom: 20 }}><div style={{ fontSize: 15, fontWeight: 600, color: '#8a8f98', marginBottom: 8, position: 'sticky', top: 0, zIndex: 1, background: '#0f1117', padding: '4px 0' }}><ClockCircleOutlined style={{ marginRight: 6 }} />{hour}:00</div><div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{hourActivities.map(activity => <Card key={activity.id} size="small" hoverable style={{ borderLeft: `3px solid ${getAppColor(activity.app)}`, borderRadius: 8 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}><div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 500, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activity.title}</div><div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#8a8f98' }}><span>{activity.time}</span><span>·</span><span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><AppIcon name={activity.app} size={14} />{activity.app}</span><span>·</span><span>{formatDuration(activity.duration)}</span></div></div>{activity.duration > 60 && <Tag color="blue">{formatDuration(activity.duration)}</Tag>}{isSensitive(activity.title) && <Tag color="red">敏感</Tag>}</div></Card>)}</div></div>) : <div style={{ textAlign: 'center', padding: 64, color: '#8a8f98' }}><ClockCircleOutlined style={{ fontSize: 48, opacity: 0.3, display: 'block', marginBottom: 12 }} />暂无活动记录</div>}
        </div>
      </Col>
    </Row>
  );
}

export default ActivityTab;
