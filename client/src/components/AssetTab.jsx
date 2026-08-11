import { useCallback, useMemo, useState } from 'react';
import { Tabs, Card, Row, Col, Statistic, Table, Tag, Input, Select, Alert, Button, Space, Empty, Pagination, message } from 'antd';
import { WifiOutlined, SafetyCertificateOutlined, CloudServerOutlined, AppstoreOutlined, HeartOutlined, HistoryOutlined, ReloadOutlined } from '@ant-design/icons';
import { api } from '../api';
import useApiRequest from '../hooks/useApiRequest';
import AppIcon from './AppIcon';

const RESOURCE_REFRESH_INTERVAL = 5000;
const SUB_TABS = [
  { id: 'software', label: '已安装软件', icon: <AppstoreOutlined /> },
  { id: 'network', label: '网络发现', icon: <WifiOutlined /> },
  { id: 'security', label: '安全策略', icon: <SafetyCertificateOutlined /> },
  { id: 'resource', label: '网络资源', icon: <CloudServerOutlined /> },
  { id: 'health', label: '系统健康', icon: <HeartOutlined /> },
  { id: 'changes', label: '变化历史', icon: <HistoryOutlined /> },
];
const changeTypeLabels = { installed: '安装', removed: '移除', updated: '更新', appeared: '出现', disappeared: '消失', changed: '变更' };
const categoryLabels = { software: '软件', peer: '设备', security: '安全' };

function AssetTab() {
  const [activeSubTab, setActiveSubTab] = useState('software');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [changeCategory, setChangeCategory] = useState('');
  const [changePage, setChangePage] = useState(1);
  const error = useCallback(label => () => message.error(`加载${label}失败`), []);
  const softwareRequest = useApiRequest(({ signal }) => api.getSoftware({ signal }), { enabled: activeSubTab === 'software', initialData: [], onError: error('软件') });
  const peersRequest = useApiRequest(({ signal }) => api.getPeers({ signal }), { enabled: activeSubTab === 'network', initialData: [], onError: error('网络设备') });
  const securityRequest = useApiRequest(({ signal }) => api.getSecurity({ signal }), { enabled: activeSubTab === 'security', initialData: null, onError: error('安全策略') });
  const resourceRequest = useApiRequest(({ signal }) => api.getResource({ signal }), { enabled: activeSubTab === 'resource', initialData: null, pollMs: RESOURCE_REFRESH_INTERVAL, onError: error('网络资源') });
  const healthRequest = useApiRequest(({ signal }) => api.getHealth({ signal }), { enabled: activeSubTab === 'health', initialData: null, pollMs: 30000, onError: error('系统健康') });
  const changesRequest = useApiRequest(({ signal }) => api.getChanges({ page: changePage, limit: 50, category: changeCategory }, { signal }), { enabled: activeSubTab === 'changes', initialData: { rows: [], total: 0, page: 1, limit: 50, totalPages: 0 }, requestKey: `${changePage}|${changeCategory}`, onError: error('变化历史') });
  const software = useMemo(() => softwareRequest.data || [], [softwareRequest.data]);
  const peers = peersRequest.data || [];
  const filteredSoftware = useMemo(() => software.filter(item => {
    const search = searchTerm.toLowerCase();
    return (!search || (item.name || '').toLowerCase().includes(search) || (item.bundleId || '').toLowerCase().includes(search)) && (categoryFilter === 'all' || (categoryFilter === 'system' ? item.isSystem : !item.isSystem));
  }), [software, searchTerm, categoryFilter]);
  const loading = [softwareRequest, peersRequest, securityRequest, resourceRequest, healthRequest, changesRequest].some(request => request.loading && request.enabled !== false);
  const softwareColumns = [
    { title: '软件', dataIndex: 'name', key: 'name', render: text => <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><AppIcon name={text} size={32} style={{ borderRadius: 8 }} /><span style={{ fontWeight: 500 }}>{text || '-'}</span></div> },
    { title: '版本', dataIndex: 'version', key: 'version', width: 150, render: value => <span style={{ color: '#8a8f98' }}>{value || '-'}</span> },
    { title: '类别', dataIndex: 'isSystem', key: 'category', width: 100, render: value => value ? <Tag color="blue">系统</Tag> : <Tag color="green">用户</Tag> },
    { title: '路径', dataIndex: 'instPath', key: 'path', ellipsis: true, render: value => <span style={{ color: '#8a8f98', fontFamily: 'monospace', fontSize: 12 }}>{value || '-'}</span> },
  ];
  const peerColumns = [
    { title: '设备 ID', dataIndex: 'id', key: 'id', ellipsis: true },
    { title: 'IP 地址', dataIndex: 'ip', key: 'ip', render: value => <Tag color="blue">{value || '-'}</Tag> },
    { title: 'MAC 地址', dataIndex: 'mac', key: 'mac', render: value => <span style={{ fontFamily: 'monospace', color: '#8a8f98' }}>{value || '-'}</span> },
  ];
  const renderHealth = () => {
    const report = healthRequest.data;
    if (!report) return <Empty description="暂无健康数据" />;
    const statusType = report.status === 'ok' ? 'success' : report.status === 'error' ? 'error' : 'warning';
    return <Space direction="vertical" size={16} style={{ width: '100%' }}><Alert type={statusType} showIcon message={`服务状态：${report.status}`} description={`检查时间：${new Date(report.checkedAt).toLocaleString('zh-CN')} · 运行 ${report.service.uptimeSeconds}s`} /><Row gutter={[12, 12]}>{[['数据库', report.database?.ok ? '正常' : '异常'], ['Watcher', report.watcher?.status || '未知'], ['活动记录', report.database?.counts?.activities ?? 0], ['变更记录', report.database?.counts?.changes ?? 0]].map(([title, value]) => <Col xs={12} lg={6} key={title}><Card size="small"><Statistic title={title} value={value} /></Card></Col>)}</Row><Card size="small" title="数据源与解析器"><pre style={{ margin: 0, maxHeight: 260, overflow: 'auto', color: '#8a8f98', fontSize: 12 }}>{JSON.stringify({ sources: report.sources, parsers: report.parsers }, null, 2)}</pre></Card></Space>;
  };
  const renderChanges = () => {
    const rows = changesRequest.data?.rows || [];
    const columns = [
      { title: '时间', dataIndex: 'timestamp', key: 'timestamp', width: 190, render: value => new Date(value).toLocaleString('zh-CN') },
      { title: '类别', dataIndex: 'category', key: 'category', width: 90, render: value => <Tag>{categoryLabels[value] || value}</Tag> },
      { title: '动作', dataIndex: 'change_type', key: 'change_type', width: 90, render: value => <Tag color={value === 'removed' || value === 'disappeared' ? 'red' : value === 'updated' || value === 'changed' ? 'orange' : 'green'}>{changeTypeLabels[value] || value}</Tag> },
      { title: '说明', dataIndex: 'summary', key: 'summary' },
      { title: '对象', dataIndex: 'item_key', key: 'item_key', ellipsis: true, render: value => <span style={{ fontFamily: 'monospace', color: '#8a8f98' }}>{value || '-'}</span> },
    ];
    return <Space direction="vertical" size={12} style={{ width: '100%' }}><div style={{ display: 'flex', gap: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}><Select value={changeCategory} onChange={value => { setChangeCategory(value); setChangePage(1); }} options={[{ value: '', label: '全部类别' }, { value: 'software', label: '软件' }, { value: 'peer', label: '设备' }, { value: 'security', label: '安全' }]} style={{ width: 140 }} /><Button icon={<ReloadOutlined />} onClick={() => changesRequest.refresh({ silent: false })}>刷新</Button></div><Table size="small" rowKey="id" columns={columns} dataSource={rows} pagination={false} locale={{ emptyText: '暂无变化记录' }} scroll={{ x: 760 }} expandable={{ expandedRowRender: row => <Row gutter={[12, 12]}><Col xs={24} md={12}><Card size="small" title="变更前"><pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{JSON.stringify(row.before, null, 2) || '无'}</pre></Card></Col><Col xs={24} md={12}><Card size="small" title="变更后"><pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{JSON.stringify(row.after, null, 2) || '无'}</pre></Card></Col></Row> }} /><Pagination current={changesRequest.data?.page || changePage} pageSize={changesRequest.data?.limit || 50} total={changesRequest.data?.total || 0} showSizeChanger={false} hideOnSinglePage onChange={setChangePage} /></Space>;
  };
  const renderContent = () => {
    if (loading && activeSubTab !== 'software') return <Card loading style={{ minHeight: 220 }} />;
    if (activeSubTab === 'software') return <Card size="small"><div style={{ display: 'flex', gap: 12, marginBottom: 16 }}><Input.Search placeholder="搜索软件名称或 Bundle ID" allowClear value={searchTerm} onChange={event => setSearchTerm(event.target.value)} style={{ maxWidth: 340 }} /><Select value={categoryFilter} onChange={setCategoryFilter} options={[{ value: 'all', label: '全部类别' }, { value: 'system', label: '系统软件' }, { value: 'user', label: '用户软件' }]} style={{ width: 140 }} /></div><Table size="small" rowKey={(row, index) => row.bundleId || row.instPath || `${row.name}-${index}`} columns={softwareColumns} dataSource={filteredSoftware} pagination={{ pageSize: 12, showSizeChanger: false }} /></Card>;
    if (activeSubTab === 'network') return <Card size="small"><Row gutter={16} style={{ marginBottom: 16 }}><Col span={8}><Statistic title="设备总数" value={peers.length} /></Col><Col span={8}><Statistic title="IP 数" value={new Set(peers.map(peer => peer.ip)).size} /></Col><Col span={8}><Statistic title="MAC 数" value={new Set(peers.map(peer => peer.mac)).size} /></Col></Row><Table size="small" rowKey={(row, index) => row.id || row.mac || index} columns={peerColumns} dataSource={peers} pagination={{ pageSize: 12, showSizeChanger: false }} /></Card>;
    if (activeSubTab === 'security') return <Card size="small" title="当前安全策略"><pre style={{ margin: 0, color: '#8a8f98', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{JSON.stringify(securityRequest.data, null, 2) || '暂无数据'}</pre></Card>;
    if (activeSubTab === 'resource') { const data = resourceRequest.data; return <Card size="small" title="实时资源" extra={<Button icon={<ReloadOutlined />} onClick={() => resourceRequest.refresh({ silent: false })}>刷新</Button>}><Row gutter={[16, 16]}><Col xs={24} sm={8}><Statistic title="CPU" value={data?.totalCpu ?? 0} precision={1} suffix="%" /></Col><Col xs={24} sm={8}><Statistic title="内存" value={data?.totalMem ?? 0} precision={1} suffix="%" /></Col><Col xs={24} sm={8}><Statistic title="进程" value={data?.processes?.length ?? 0} /></Col></Row><pre style={{ marginTop: 16, color: '#8a8f98', maxHeight: 320, overflow: 'auto' }}>{JSON.stringify(data, null, 2)}</pre></Card>; }
    if (activeSubTab === 'health') return renderHealth();
    return renderChanges();
  };
  const tabItems = SUB_TABS.map(tab => ({ key: tab.id, label: <span>{tab.icon} {tab.label}</span> }));
  return <div><Tabs activeKey={activeSubTab} onChange={setActiveSubTab} items={tabItems} style={{ marginBottom: 16 }} />{renderContent()}</div>;
}

export default AssetTab;
