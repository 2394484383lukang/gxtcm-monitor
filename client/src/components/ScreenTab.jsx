import { useMemo, useState } from 'react';
import { Tabs, Card, Row, Col, DatePicker, Empty, Modal, Image, Tag, Pagination, Spin } from 'antd';
import { CameraOutlined, FileTextOutlined, PlayCircleOutlined, FileAddOutlined, FileExcelOutlined, FileSyncOutlined } from '@ant-design/icons';
import { api } from '../api';
import useApiRequest from '../hooks/useApiRequest';

const EVENT_LABELS = { add: '新增', change: '修改', unlink: '删除', addDir: '新增目录', unlinkDir: '删除目录' };
const EVENT_COLORS = { add: 'green', change: 'blue', unlink: 'red', addDir: 'green', unlinkDir: 'red' };
const EVENT_ICONS = { add: <FileAddOutlined />, change: <FileSyncOutlined />, unlink: <FileExcelOutlined />, addDir: <FileAddOutlined />, unlinkDir: <FileExcelOutlined /> };

function ScreenTab() {
  const [activeSubTab, setActiveSubTab] = useState('screens');
  const [selectedDate, setSelectedDate] = useState('');
  const [page, setPage] = useState(1);
  const [videoModal, setVideoModal] = useState({ open: false, url: '', title: '' });
  const datesRequest = useApiRequest(({ signal }) => api.getScreenDates({ signal }), { initialData: [] });
  const dates = useMemo(() => datesRequest.data || [], [datesRequest.data]);
  const effectiveDate = selectedDate || dates[0]?.date || '';
  const screensRequest = useApiRequest(({ signal }) => api.getScreens(effectiveDate, { signal }), { enabled: activeSubTab === 'screens' && Boolean(effectiveDate), initialData: [], requestKey: effectiveDate });
  const eventsRequest = useApiRequest(({ signal }) => api.getEvents({ page, limit: 50 }, { signal }), { enabled: activeSubTab === 'files', initialData: { rows: [], total: 0, totalPages: 0 }, requestKey: page });
  const screens = screensRequest.data || [];
  const events = eventsRequest.data?.rows || [];
  const dateOptions = useMemo(() => dates.map(item => ({ value: item.date, label: `${item.date} (${item.count})` })), [dates]);
  const renderScreens = () => {
    if (screensRequest.loading && !screens.length) return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spin size="large" /></div>;
    const images = screens.filter(screen => screen.jpg);
    const videos = screens.filter(screen => screen.mp4);
    return <div><Card size="small" title="日期" extra={<DatePicker value={effectiveDate ? undefined : null} onChange={(_, value) => setSelectedDate(value || '')} placeholder={effectiveDate || '选择日期'} />} style={{ marginBottom: 12 }}><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{dateOptions.map(option => <Tag key={option.value} color={option.value === effectiveDate ? 'red' : 'default'} style={{ cursor: 'pointer' }} onClick={() => setSelectedDate(option.value)}>{option.label}</Tag>)}</div></Card><Row gutter={[12, 12]}>{images.map(screen => <Col xs={24} sm={12} md={8} key={`${screen.path}-jpg`}><Card size="small" hoverable cover={<Image preview src={api.getScreenFile(screen.jpg)} style={{ height: 160, objectFit: 'cover' }} />}><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{screen.time}</span><span style={{ color: '#8a8f98', fontSize: 12 }}>{Math.round((screen.jpgSize || 0) / 1024)} KB</span></div></Card></Col>)}</Row>{videos.length > 0 && <Card size="small" title="录像" style={{ marginTop: 16 }}><Row gutter={[12, 12]}>{videos.map(screen => <Col xs={24} sm={12} key={`${screen.path}-mp4`}><Card size="small" hoverable onClick={() => setVideoModal({ open: true, url: api.getScreenFile(screen.mp4), title: `录像 - ${screen.time}` })}><div style={{ display: 'flex', alignItems: 'center', gap: 16 }}><PlayCircleOutlined style={{ fontSize: 32, color: '#e94560' }} /><div><div>{screen.time}</div><div style={{ color: '#8a8f98', fontSize: 12 }}>{Math.round((screen.mp4Size || 0) / 1024 / 1024 * 10) / 10} MB</div></div></div></Card></Col>)}</Row></Card>}{!screens.length && <Empty description="该日期暂无截图" style={{ padding: 64 }} />}</div>;
  };
  const renderEvents = () => <Card title="文件变更事件" size="small" extra={<span style={{ color: '#8a8f98', fontSize: 13 }}>共 {eventsRequest.data?.total || 0} 条</span>}><Row gutter={[12, 12]}>{events.map(event => { const type = event.event_type || 'change'; const filePath = event.file_path || ''; return <Col xs={24} md={12} key={event.id}><Card size="small"><div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}><span style={{ fontSize: 18, color: type === 'unlink' ? '#e94560' : '#0095ff' }}>{EVENT_ICONS[type] || <FileTextOutlined />}</span><div style={{ minWidth: 0 }}><div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={filePath}>{filePath.split('/').pop() || '未知文件'}</div><div style={{ fontSize: 11, color: '#8a8f98', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={filePath}>{filePath}</div><div style={{ marginTop: 4, fontSize: 12 }}><Tag color={EVENT_COLORS[type] || 'default'}>{EVENT_LABELS[type] || type}</Tag>{event.timestamp && new Date(event.timestamp).toLocaleString('zh-CN')}</div></div></div></Card></Col>; })}</Row>{!events.length && <Empty description="暂无文件变更记录" style={{ padding: 64 }} />}<Pagination current={page} pageSize={50} total={eventsRequest.data?.total || 0} showSizeChanger={false} onChange={setPage} style={{ marginTop: 16, textAlign: 'right' }} /></Card>;
  ;
  return <div><Tabs activeKey={activeSubTab} onChange={setActiveSubTab} items={[{ key: 'screens', label: <span><CameraOutlined /> 截图录像</span> }, { key: 'files', label: <span><FileTextOutlined /> 文件事件</span> }]} style={{ marginBottom: 16 }} />{activeSubTab === 'screens' ? renderScreens() : renderEvents()}<Modal open={videoModal.open} title={videoModal.title} footer={null} destroyOnHidden width={800} onCancel={() => setVideoModal({ open: false, url: '', title: '' })}><video src={videoModal.url} controls autoPlay style={{ width: '100%', maxHeight: '70vh' }} /></Modal></div>;
}

export default ScreenTab;
