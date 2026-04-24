import { useEffect, useState, useCallback } from 'react';
import { Card, Col, Row, Statistic, Tag, Spin, Alert as AntAlert } from 'antd';
import {
  ThunderboltOutlined,
  ClockCircleOutlined,
  CameraOutlined,
  WifiOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { api } from '../api';
import HourlyBarChart from './charts/HourlyBarChart';
import AppDonutChart from './charts/AppDonutChart';

const STAT_COLORS = {
  red: '#e94560',
  green: '#00d68f',
  blue: '#0095ff',
  orange: '#ffaa00',
};

function AlertItem({ alert }) {
  const typeMap = { warning: 'warning', error: 'error', info: 'info', success: 'success' };
  const iconMap = {
    warning: <WarningOutlined />,
    error: <CloseCircleOutlined />,
    info: <InfoCircleOutlined />,
    success: <WarningOutlined style={{ color: '#00d68f' }} />,
  };

  return (
    <AntAlert
      type={typeMap[alert.type] || 'info'}
      icon={iconMap[alert.type] || iconMap.info}
      showIcon
      title={alert.text}
      description={alert.time}
      style={{ borderRadius: 8 }}
    />
  );
}

function OverviewTab({ overview, loading, onRefresh }) {
  const [hourlyData, setHourlyData] = useState([]);

  const loadHourlyData = useCallback(async () => {
    try {
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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
  }, []);

  useEffect(() => {
    if (!loading) {
      loadHourlyData();
    }
  }, [loading, loadHourlyData]);

  const formatActiveTime = (seconds) => {
    if (!seconds) return { num: 0, suffix: 'm' };
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return { num: parseFloat(`${hours}.${minutes.toString().padStart(2, '0')}`), suffix: `h ${minutes}m`, isString: true };
    }
    return { num: minutes, suffix: 'm' };
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400 }}>
        <Spin size="large" />
      </div>
    );
  }

  const activeTimeDisplay = formatActiveTime(overview?.activeTime || 0);

  const stats = [
    {
      title: '今日活动',
      value: overview?.todayActivityCount || 0,
      suffix: '次',
      color: 'red',
      icon: <ThunderboltOutlined />,
    },
    {
      title: '活跃时长',
      value: activeTimeDisplay.isString ? `${Math.floor((overview?.activeTime || 0) / 3600)}h ${Math.floor(((overview?.activeTime || 0) % 3600) / 60)}m` : activeTimeDisplay.num,
      suffix: activeTimeDisplay.isString ? undefined : 'm',
      color: 'green',
      icon: <ClockCircleOutlined />,
      isString: activeTimeDisplay.isString,
    },
    {
      title: '屏幕截取',
      value: overview?.screenCount || 0,
      suffix: '次',
      color: 'blue',
      icon: <CameraOutlined />,
    },
    {
      title: '发现设备',
      value: overview?.deviceCount || 0,
      suffix: '台',
      color: 'orange',
      icon: <WifiOutlined />,
    },
  ];

  const timeRangeText = overview?.timeRange
    ? `${overview.timeRange.start} ~ ${overview.timeRange.end}`
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Time Range */}
      {timeRangeText && (
        <div style={{ color: '#8a8f98', fontSize: 12 }}>
          数据范围：{timeRangeText}
        </div>
      )}
      {/* Stat Cards */}
      <Row gutter={16}>
        {stats.map((stat) => (
          <Col span={6} key={stat.title}>
            <Card
              size="small"
              style={{
                borderLeft: `3px solid ${STAT_COLORS[stat.color]}`,
                borderRadius: 8,
              }}
              styles={{ body: { padding: '16px 20px' } }}
            >
              <Statistic
                title={stat.title}
                value={stat.isString ? undefined : stat.value}
                suffix={stat.suffix}
                prefix={
                  <span style={{ color: STAT_COLORS[stat.color], marginRight: 4, fontSize: 18 }}>
                    {stat.icon}
                  </span>
                }
                styles={{ content: { fontWeight: 700, fontSize: 24 } }}
                formatter={stat.isString ? () => <span style={{ fontWeight: 700, fontSize: 24 }}>{stat.value}</span> : undefined}
              />
            </Card>
          </Col>
        ))}
      </Row>

      {/* Charts */}
      <Row gutter={16}>
        <Col span={12}>
          <Card
            title="24小时活动分布"
            size="small"
            styles={{
              header: { fontSize: 13, fontWeight: 600, color: '#8a8f98', borderBottom: '1px solid #2a2e3d' },
              body: { padding: '12px 16px 8px' },
            }}
          >
            <HourlyBarChart data={hourlyData} />
          </Card>
        </Col>
        <Col span={12}>
          <Card
            title="应用使用时长"
            size="small"
            styles={{
              header: { fontSize: 13, fontWeight: 600, color: '#8a8f98', borderBottom: '1px solid #2a2e3d' },
              body: { padding: '12px 16px 8px' },
            }}
          >
            <AppDonutChart data={overview?.topApps || []} />
          </Card>
        </Col>
      </Row>

      {/* Alerts */}
      {overview?.alerts?.length > 0 && (
        <Card
          title="最近告警"
          size="small"
          styles={{
            header: { fontSize: 13, fontWeight: 600, color: '#8a8f98', borderBottom: '1px solid #2a2e3d' },
          }}
        >
          <Row gutter={[12, 12]}>
            {overview.alerts.slice(0, 8).map((alert, index) => (
              <Col span={12} key={index}>
                <AlertItem alert={alert} />
              </Col>
            ))}
          </Row>
        </Card>
      )}
    </div>
  );
}

export default OverviewTab;
