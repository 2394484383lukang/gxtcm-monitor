import { useState, useEffect, useRef, useCallback } from 'react';
import { Tabs, Card, Row, Col, Statistic, Table, Tag, Input, Select, Progress, message } from 'antd';
import {
  DesktopOutlined,
  WifiOutlined,
  SafetyCertificateOutlined,
  CloudServerOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import { api } from '../api';

const SUB_TABS = [
  { id: 'software', label: '已安装软件', icon: <AppstoreOutlined /> },
  { id: 'network', label: '网络发现', icon: <WifiOutlined /> },
  { id: 'security', label: '安全策略', icon: <SafetyCertificateOutlined /> },
  { id: 'resource', label: '网络资源', icon: <CloudServerOutlined /> },
];

const RESOURCE_REFRESH_INTERVAL = 5000;

function AssetTab() {
  const [activeSubTab, setActiveSubTab] = useState('software');
  const [software, setSoftware] = useState([]);
  const [peers, setPeers] = useState([]);
  const [security, setSecurity] = useState(null);
  const [resource, setResource] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const refreshTimerRef = useRef(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      switch (activeSubTab) {
        case 'software': {
          const softwareData = await api.getSoftware();
          setSoftware(softwareData);
          break;
        }
        case 'network': {
          const peersData = await api.getPeers();
          setPeers(peersData);
          break;
        }
        case 'security': {
          const securityData = await api.getSecurity();
          setSecurity(securityData);
          break;
        }
        case 'resource':
          await loadResource();
          break;
      }
    } catch (error) {
      console.error(`Failed to load ${activeSubTab}:`, error);
      message.error(`加载${SUB_TABS.find(t => t.id === activeSubTab)?.label || ''}数据失败`);
    } finally {
      setLoading(false);
    }
  }, [activeSubTab]);

  const loadResource = async () => {
    const data = await api.getResource();
    setResource(data);
  };

  // Auto-refresh for resource tab
  useEffect(() => {
    if (refreshTimerRef.current) {
      clearInterval(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }

    if (activeSubTab === 'resource') {
      refreshTimerRef.current = setInterval(async () => {
        try {
          await loadResource();
        } catch {
          // silent refresh failure
        }
      }, RESOURCE_REFRESH_INTERVAL);
    }

    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current);
      }
    };
  }, [activeSubTab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredSoftware = software.filter(item => {
    const matchesSearch = (item.name || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'all' ||
      (categoryFilter === 'system' && item.isSystem) ||
      (categoryFilter === 'user' && !item.isSystem);
    return matchesSearch && matchesCategory;
  });

  const getAvatarColor = (name) => {
    const colors = ['#e94560', '#6c5ce7', '#00d68f', '#ffaa00', '#0095ff'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  const softwareColumns = [
    {
      title: '软件',
      dataIndex: 'name',
      key: 'name',
      render: (text) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: getAvatarColor(text || ''),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontWeight: 600,
              fontSize: 14,
              flexShrink: 0,
            }}
          >
            {(text || '?').charAt(0).toUpperCase()}
          </div>
          <span style={{ fontWeight: 500 }}>{text}</span>
        </div>
      ),
    },
    {
      title: '版本',
      dataIndex: 'version',
      key: 'version',
      width: 150,
      render: (v) => <span style={{ color: '#8a8f98' }}>{v || '-'}</span>,
    },
    {
      title: '类别',
      dataIndex: 'isSystem',
      key: 'category',
      width: 100,
      render: (isSystem) => isSystem
        ? <Tag color="blue">系统</Tag>
        : <Tag color="green">用户</Tag>,
    },
    {
      title: '路径',
      dataIndex: 'instPath',
      key: 'path',
      ellipsis: true,
      render: (text, record) => (
        <span style={{ color: '#8a8f98', fontFamily: 'monospace', fontSize: 12 }}>
          {text || record.path || '-'}
        </span>
      ),
    },
  ];

  const tabItems = SUB_TABS.map(tab => ({
    key: tab.id,
    label: <span>{tab.icon} {tab.label}</span>,
    children: null,
  }));

  const uniqueIps = new Set(peers.map(p => p.ip)).size;
  const uniqueMacs = new Set(peers.map(p => p.mac)).size;

  const renderContent = () => {
    if (loading) {
      return <Card loading={true} style={{ minHeight: 200 }} />;
    }

    switch (activeSubTab) {
      case 'software':
        return (
          <Card size="small">
            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
              <Input.Search
                placeholder="搜索软件..."
                allowClear
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ flex: 1 }}
              />
              <Select
                value={categoryFilter}
                onChange={setCategoryFilter}
                style={{ width: 140 }}
                options={[
                  { value: 'all', label: '全部' },
                  { value: 'user', label: '用户应用' },
                  { value: 'system', label: '系统应用' },
                ]}
              />
            </div>
            <Table
              dataSource={filteredSoftware}
              columns={softwareColumns}
              rowKey={(r) => r.bundleId || r.name || Math.random().toString(36).slice(2)}
              size="small"
              pagination={{ pageSize: 20, showSizeChanger: false }}
            />
          </Card>
        );

      case 'network':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Row gutter={16}>
              <Col span={8}>
                <Card size="small" style={{ borderLeft: '3px solid #0095ff' }}>
                  <Statistic title="发现设备" value={peers.length} prefix={<DesktopOutlined />} suffix="台" />
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small" style={{ borderLeft: '3px solid #00d68f' }}>
                  <Statistic title="唯一 IP" value={uniqueIps} prefix={<WifiOutlined />} suffix="个" />
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small" style={{ borderLeft: '3px solid #6c5ce7' }}>
                  <Statistic title="唯一 MAC" value={uniqueMacs} prefix={<CloudServerOutlined />} suffix="个" />
                </Card>
              </Col>
            </Row>

            <Card title="设备列表" size="small">
              {peers.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                  {peers.map(peer => (
                    <Card
                      key={peer.id}
                      size="small"
                      style={{ minWidth: 220 }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Tag color="green" style={{ margin: 0 }}>在线</Tag>
                        <div>
                          <div style={{ fontWeight: 500 }}>{peer.ip}</div>
                          <div style={{ fontSize: 12, color: '#8a8f98', fontFamily: 'monospace' }}>{peer.mac}</div>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: 48, color: '#8a8f98' }}>未发现网络设备</div>
              )}
            </Card>
          </div>
        );

      case 'security':
        if (!security) return null;
        const securitySections = [
          { title: '弱密码检测', data: security.weakPasswords, icon: <SafetyCertificateOutlined style={{ color: '#ffaa00' }} /> },
          { title: '反勒索软件', data: security.antiRansomware, icon: <SafetyCertificateOutlined style={{ color: '#00d68f' }} /> },
          { title: '应用 URL 类别', data: security.appUrlClasses, icon: <SafetyCertificateOutlined style={{ color: '#0095ff' }} /> },
          { title: '自定义应用商店', data: security.customAppstore, icon: <SafetyCertificateOutlined style={{ color: '#6c5ce7' }} /> },
          { title: '许可证限制', data: security.licLimit, icon: <SafetyCertificateOutlined style={{ color: '#e94560' }} /> },
          { title: '白名单路径', data: security.whitePaths, icon: <SafetyCertificateOutlined style={{ color: '#00d68f' }} /> },
        ];
        return (
          <Row gutter={[16, 16]}>
            {securitySections.map((section) => (
              <Col span={12} key={section.title}>
                <Card title={<span>{section.icon} {section.title}</span>} size="small">
                  <pre style={{ margin: 0, fontSize: 12, color: '#e4e6eb', background: '#0f1117', padding: 12, borderRadius: 6, overflow: 'auto', maxHeight: 200 }}>
                    {JSON.stringify(section.data || {}, null, 2)}
                  </pre>
                </Card>
              </Col>
            ))}
          </Row>
        );

      case 'resource':
        if (!resource) return null;
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Row gutter={16}>
              <Col span={8}>
                <Card size="small" style={{ borderLeft: '3px solid #e94560' }}>
                  <Statistic
                    title="CPU 使用率"
                    value={resource.totalCpu || 0}
                    precision={1}
                    suffix="%"
                    prefix={<DesktopOutlined style={{ color: '#e94560' }} />}
                  />
                  <Progress percent={Math.min(resource.totalCpu || 0, 100)} showInfo={false} strokeColor="#e94560" size="small" style={{ marginTop: 8 }} />
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small" style={{ borderLeft: '3px solid #0095ff' }}>
                  <Statistic
                    title="内存使用率"
                    value={resource.totalMem || 0}
                    precision={1}
                    suffix="%"
                    prefix={<CloudServerOutlined style={{ color: '#0095ff' }} />}
                  />
                  <Progress percent={Math.min(resource.totalMem || 0, 100)} showInfo={false} strokeColor="#0095ff" size="small" style={{ marginTop: 8 }} />
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small" style={{ borderLeft: '3px solid #00d68f' }}>
                  <Statistic
                    title="网络连接"
                    value={resource.connections?.length || 0}
                    prefix={<WifiOutlined style={{ color: '#00d68f' }} />}
                    suffix="个"
                  />
                </Card>
              </Col>
            </Row>

            <Card
              title="进程列表"
              extra={<Tag color="blue">自动刷新 5s</Tag>}
              size="small"
            >
              <Table
                dataSource={resource.processes || []}
                rowKey="pid"
                size="small"
                pagination={false}
                scroll={{ y: 360 }}
                columns={[
                  { title: 'PID', dataIndex: 'pid', key: 'pid', width: 80, render: (v) => <code>{v}</code> },
                  { title: '进程', dataIndex: 'cmd', key: 'cmd', ellipsis: true },
                  {
                    title: 'CPU %', dataIndex: 'cpu', key: 'cpu', width: 180,
                    render: (v) => (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Progress percent={Math.min(v || 0, 100)} showInfo={false} size="small" style={{ flex: 1, marginBottom: 0 }} />
                        <span style={{ fontSize: 12, color: '#8a8f98', width: 45 }}>{(v || 0).toFixed(1)}%</span>
                      </div>
                    ),
                  },
                  {
                    title: '内存 %', dataIndex: 'mem', key: 'mem', width: 180,
                    render: (v) => (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Progress percent={Math.min(v || 0, 100)} showInfo={false} strokeColor="#0095ff" size="small" style={{ flex: 1, marginBottom: 0 }} />
                        <span style={{ fontSize: 12, color: '#8a8f98', width: 45 }}>{(v || 0).toFixed(1)}%</span>
                      </div>
                    ),
                  },
                ]}
              />
            </Card>
          </div>
        );
    }
  };

  return (
    <div>
      <Tabs
        activeKey={activeSubTab}
        onChange={setActiveSubTab}
        items={tabItems}
        style={{ marginBottom: 16 }}
      />
      {renderContent()}
    </div>
  );
}

export default AssetTab;
