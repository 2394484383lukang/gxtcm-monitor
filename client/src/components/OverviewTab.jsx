import { useCallback } from 'react';
import { Card, Col, Row, Statistic, Spin, Alert as AntAlert } from 'antd';
import { ThunderboltOutlined, ClockCircleOutlined, CameraOutlined, WifiOutlined, WarningOutlined, InfoCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { api } from '../api';
import useApiRequest from '../hooks/useApiRequest';
import HourlyBarChart from './charts/HourlyBarChart';
import AppDonutChart from './charts/AppDonutChart';

const STAT_COLORS = { red: '#e94560', green: '#00d68f', blue: '#0095ff', orange: '#ffaa00' };
function AlertItem({ alert }) {
  const iconMap = { warning: <WarningOutlined />, error: <CloseCircleOutlined />, info: <InfoCircleOutlined />, success: <WarningOutlined style={{ color: '#00d68f' }} /> };
  return <AntAlert type={alert.type || 'info'} icon={iconMap[alert.type] || iconMap.info} showIcon title={alert.text} description={alert.time} style={{ borderRadius: 8 }} />;
}
function OverviewTab({ overview, loading }) {
  const onError = useCallback(() => {}, []);
  const hourlyRequest = useApiRequest(({ signal }) => api.getActivityHourly('', { signal }), { enabled: !loading, initialData: [], onError });
  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400 }}><Spin size="large" /></div>;
  const activeSeconds = overview?.activeTime || 0;
  const activeDisplay = activeSeconds >= 3600 ? `${Math.floor(activeSeconds / 3600)}h ${Math.floor((activeSeconds % 3600) / 60)}m` : `${Math.floor(activeSeconds / 60)}m`;
  const stats = [
    { title: '今日活动', value: overview?.todayActivityCount || 0, suffix: '次', color: 'red', icon: <ThunderboltOutlined /> },
    { title: '活跃时长', value: activeDisplay, color: 'green', icon: <ClockCircleOutlined /> },
    { title: '屏幕截取', value: overview?.screenCount || 0, suffix: '次', color: 'blue', icon: <CameraOutlined /> },
    { title: '发现设备', value: overview?.deviceCount || 0, suffix: '台', color: 'orange', icon: <WifiOutlined /> },
  ];
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>{overview?.timeRange && <div style={{ color: '#8a8f98', fontSize: 12 }}>数据范围：{overview.timeRange.start} ~ {overview.timeRange.end}</div>}<Row gutter={[16, 16]}>{stats.map(stat => <Col xs={24} sm={12} lg={6} key={stat.title}><Card size="small" style={{ borderLeft: `3px solid ${STAT_COLORS[stat.color]}`, borderRadius: 8 }} styles={{ body: { padding: '16px 20px' } }}><Statistic title={stat.title} value={stat.value} suffix={stat.suffix} prefix={<span style={{ color: STAT_COLORS[stat.color], marginRight: 4, fontSize: 18 }}>{stat.icon}</span>} styles={{ content: { fontWeight: 700, fontSize: 24 } }} /></Card></Col>)}</Row><Row gutter={[16, 16]}><Col xs={24} lg={12}><Card title="24小时活动分布" size="small" styles={{ header: { fontSize: 13, fontWeight: 600, color: '#8a8f98', borderBottom: '1px solid #2a2e3d' }, body: { padding: '12px 16px 8px' } }}><HourlyBarChart data={hourlyRequest.data || []} /></Card></Col><Col xs={24} lg={12}><Card title="应用使用时长" size="small" styles={{ header: { fontSize: 13, fontWeight: 600, color: '#8a8f98', borderBottom: '1px solid #2a2e3d' }, body: { padding: '12px 16px 8px' } }}><AppDonutChart data={overview?.topApps || []} /></Card></Col></Row>{overview?.alerts?.length > 0 && <Card title="最近告警" size="small"><Row gutter={[12, 12]}>{overview.alerts.slice(0, 8).map((alert, index) => <Col xs={24} lg={12} key={`${alert.text}-${index}`}><AlertItem alert={alert} /></Col>)}</Row></Card>}</div>;
}
export default OverviewTab;
