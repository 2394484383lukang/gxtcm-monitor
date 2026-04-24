import { useState, useEffect, useCallback } from 'react';
import { Tabs, Card, Row, Col, Image, Spin, Modal, message } from 'antd';
import {
  CameraOutlined,
  FileTextOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import { api } from '../api';

const SUB_TABS = [
  { id: 'screenshot', label: '截屏录像', icon: <CameraOutlined /> },
  { id: 'files', label: '文件变更', icon: <FileTextOutlined /> },
];

const EVENT_ICONS = {
  create: <span style={{ color: '#00d68f', fontSize: 18 }}>+</span>,
  modify: <span style={{ color: '#ffaa00', fontSize: 16 }}>✎</span>,
  delete: <span style={{ color: '#e94560', fontSize: 16 }}>✕</span>,
  access: <span style={{ color: '#0095ff', fontSize: 16 }}>◉</span>,
};

const EVENT_COLORS = {
  create: 'green',
  modify: 'orange',
  delete: 'red',
  access: 'blue',
};

function ScreenTab() {
  const [activeSubTab, setActiveSubTab] = useState('screenshot');
  const [dates, setDates] = useState([]);
  const [screens, setScreens] = useState([]);
  const [events, setEvents] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedType, setSelectedType] = useState('image'); // 'image' | 'video'
  const [loading, setLoading] = useState(true);
  const [videoModal, setVideoModal] = useState({ open: false, url: '', title: '' });

  const loadScreenDates = useCallback(async () => {
    try {
      const data = await api.getScreenDates();
      const reversed = [...data].reverse();
      setDates(reversed);
      if (reversed.length > 0) {
        setSelectedDate(reversed[0].date);
      }
    } catch (error) {
      console.error('Failed to load screen dates:', error);
      message.error('加载截屏日期失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadScreens = useCallback(async (date) => {
    try {
      setLoading(true);
      const data = await api.getScreens(date);
      setScreens(data);
    } catch (error) {
      console.error('Failed to load screens:', error);
      message.error('加载截屏数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEvents = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.getEvents({ limit: 100 });
      setEvents(data.rows || []);
    } catch (error) {
      console.error('Failed to load events:', error);
      message.error('加载文件变更记录失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeSubTab === 'screenshot') {
      loadScreenDates();
    } else {
      loadEvents();
    }
  }, [activeSubTab, loadScreenDates, loadEvents]);

  useEffect(() => {
    if (selectedDate && activeSubTab === 'screenshot') {
      loadScreens(selectedDate);
    }
  }, [selectedDate, activeSubTab, loadScreens]);

  const formatFileSize = (bytes) => {
    if (!bytes || bytes < 1024) return `${bytes || 0} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const tabItems = SUB_TABS.map(tab => ({
    key: tab.id,
    label: <span>{tab.icon} {tab.label}</span>,
    children: null,
  }));

  const renderContent = () => {
    if (loading) {
      return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400 }}>
          <Spin size="large" />
        </div>
      );
    }

    if (activeSubTab === 'screenshot') {
      const images = screens.filter(s => s.jpg).reverse();
      const videos = screens.filter(s => s.mp4).reverse();

      return (
        <Row gutter={16}>
          {/* Sidebar - Dates */}
          <Col span={5}>
            <Card title="日期" size="small" style={{ marginBottom: 0 }} styles={{ body: { padding: '4px 8px', maxHeight: 'calc(100vh - 280px)', overflow: 'auto' } }}>
              {dates.map(item => {
                const isActive = selectedDate === item.date;
                return (
                  <div key={item.date}>
                    <div
                      onClick={() => {
                        if (selectedDate === item.date) return;
                        setSelectedDate(item.date);
                        setSelectedType('image');
                      }}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        fontSize: 13,
                        marginBottom: 2,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: isActive ? 'rgba(233, 69, 96, 0.1)' : 'transparent',
                        borderLeft: isActive ? '3px solid #e94560' : '3px solid transparent',
                        color: isActive ? '#e94560' : '#8a8f98',
                        fontWeight: isActive ? 500 : 400,
                        transition: 'all 0.15s',
                      }}
                    >
                      <span>{item.date}</span>
                      <span style={{ fontSize: 11, opacity: 0.6 }}>{item.count}</span>
                    </div>
                    {isActive && (
                      <div style={{ paddingLeft: 16 }}>
                        {[
                          { key: 'image', label: '截图' },
                          { key: 'video', label: '录像' },
                        ].map(sub => (
                          <div
                            key={sub.key}
                            onClick={() => setSelectedType(sub.key)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: 4,
                              cursor: 'pointer',
                              fontSize: 12,
                              marginBottom: 1,
                              color: selectedType === sub.key ? '#e94560' : '#8a8f98',
                              background: selectedType === sub.key ? 'rgba(233, 69, 96, 0.08)' : 'transparent',
                              fontWeight: selectedType === sub.key ? 500 : 400,
                              transition: 'all 0.15s',
                            }}
                          >
                            {sub.label}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </Card>
          </Col>

          {/* Main Content */}
          <Col span={19}>
            <Card
              title={selectedDate || '选择日期'}
              extra={<span style={{ color: '#8a8f98', fontSize: 13 }}>共 {selectedType === 'image' ? images.length : videos.length} 个{selectedType === 'image' ? '截图' : '录像'}</span>}
              size="small"
              style={{ marginBottom: 16 }}
            />

            {/* Image Grid */}
            {selectedType === 'image' && images.length > 0 && (
              <Row gutter={[12, 12]}>
                {images.map(screen => (
                  <Col span={6} key={screen.path}>
                    <Card
                      size="small"
                      hoverable
                      styles={{ body: { padding: 0 } }}
                      cover={
                        <Image
                          src={api.getScreenFile(screen.jpg)}
                          alt={`Screenshot at ${screen.time}`}
                          style={{ height: 120, objectFit: 'cover', display: 'block' }}
                          loading="lazy"
                          preview={{
                            mask: '点击查看',
                          }}
                        />
                      }
                    >
                      <div style={{ padding: '6px 10px', fontSize: 12, color: '#8a8f98' }}>{screen.time}</div>
                    </Card>
                  </Col>
                ))}
              </Row>
            )}

            {/* Videos */}
            {selectedType === 'video' && videos.length > 0 && (
              <Row gutter={[12, 12]}>
                {videos.map(screen => (
                  <Col span={12} key={screen.path}>
                    <Card
                      size="small"
                      hoverable
                      onClick={() => setVideoModal({
                        open: true,
                        url: api.getScreenFile(screen.mp4),
                        title: `录像 - ${screen.time}`,
                      })}
                      style={{ cursor: 'pointer' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <div
                          style={{
                            width: 52,
                            height: 52,
                            borderRadius: 8,
                            background: '#0f1117',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <PlayCircleOutlined style={{ fontSize: 28, color: '#e94560' }} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 500 }}>{screen.time}</div>
                          <div style={{ fontSize: 12, color: '#8a8f98', marginTop: 4 }}>
                            大小: {formatFileSize(screen.mp4Size || 0)}
                          </div>
                        </div>
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
            )}

            {screens.length === 0 && (
              <div style={{ textAlign: 'center', padding: 64, color: '#8a8f98' }}>
                <CameraOutlined style={{ fontSize: 48, opacity: 0.3, display: 'block', marginBottom: 12 }} />
                该日期暂无截图
              </div>
            )}
          </Col>
        </Row>
      );
    }

    // Files tab
    return (
      <div>
        <Card
          title="文件变更事件"
          extra={<span style={{ color: '#8a8f98', fontSize: 13 }}>共 {events.length} 条记录</span>}
          size="small"
        >
          <Row gutter={[12, 12]}>
            {events.map(event => {
              const evtType = event.event_type || event.type;
              const evtPath = event.file_path || event.path || '';
              const fileName = evtPath.split('/').pop();
              return (
                <Col span={12} key={event.id}>
                  <Card size="small" hoverable style={{ borderRadius: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                      <div style={{ marginTop: 2 }}>
                        {EVENT_ICONS[evtType] || EVENT_ICONS.access}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 500, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={evtPath}>
                          {fileName || '未知文件'}
                        </div>
                        <div style={{ fontSize: 11, color: '#555', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={evtPath}>
                          {evtPath || '无路径'}
                        </div>
                        <div style={{ fontSize: 12, color: '#8a8f98', display: 'flex', gap: 8 }}>
                          <span>{evtType || '未知'}</span>
                          <span>·</span>
                          <span>{new Date(event.timestamp || event.date).toLocaleString('zh-CN')}</span>
                        </div>
                      </div>
                    </div>
                  </Card>
                </Col>
              );
            })}
          </Row>
          {events.length === 0 && (
            <div style={{ textAlign: 'center', padding: 64, color: '#8a8f98' }}>
              <FileTextOutlined style={{ fontSize: 48, opacity: 0.3, display: 'block', marginBottom: 12 }} />
              暂无文件变更记录
            </div>
          )}
        </Card>
      </div>
    );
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

      <Modal
        open={videoModal.open}
        title={videoModal.title}
        footer={null}
        destroyOnHidden
        width={800}
        onCancel={() => setVideoModal({ open: false, url: '', title: '' })}
      >
        <video
          src={videoModal.url}
          controls
          autoPlay
          style={{ width: '100%', maxHeight: '70vh' }}
        />
      </Modal>
    </div>
  );
}

export default ScreenTab;
