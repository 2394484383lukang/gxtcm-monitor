import { useState, useEffect } from 'react';
import { api } from '../api';

const SUB_TABS = [
  { id: 'screenshot', label: '截屏录像' },
  { id: 'files', label: '文件变更' },
];

function ScreenTab() {
  const [activeSubTab, setActiveSubTab] = useState('screenshot');
  const [dates, setDates] = useState([]);
  const [screens, setScreens] = useState([]);
  const [events, setEvents] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [lightboxImage, setLightboxImage] = useState(null);
  const [lightboxVideo, setLightboxVideo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (activeSubTab === 'screenshot') {
      loadScreenDates();
    } else {
      loadEvents();
    }
  }, [activeSubTab]);

  useEffect(() => {
    if (selectedDate && activeSubTab === 'screenshot') {
      loadScreens();
    }
  }, [selectedDate, activeSubTab]);

  const loadScreenDates = async () => {
    try {
      const data = await api.getScreenDates();
      setDates(data.reverse());
      if (data.length > 0) {
        setSelectedDate(data[data.length - 1].date);
      }
    } catch (error) {
      console.error('Failed to load screen dates:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadScreens = async () => {
    try {
      setLoading(true);
      const data = await api.getScreens(selectedDate);
      setScreens(data);
    } catch (error) {
      console.error('Failed to load screens:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadEvents = async () => {
    try {
      setLoading(true);
      const data = await api.getEvents({ limit: 100 });
      setEvents(data.rows || []);
    } catch (error) {
      console.error('Failed to load events:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getEventIcon = (type) => {
    const icons = {
      create: '➕',
      modify: '✏️',
      delete: '🗑️',
      access: '👁️',
      default: '📄',
    };
    return icons[type] || icons.default;
  };

  const getEventColor = (type) => {
    const colors = {
      create: 'text-[var(--success)]',
      modify: 'text-[var(--warning)]',
      delete: 'text-[var(--accent)]',
      access: 'text-[var(--info)]',
    };
    return colors[type] || 'text-[var(--muted)]';
  };

  return (
    <div>
      {/* Sub-Tab Navigation */}
      <div className="tabs mb-6">
        {SUB_TABS.map(tab => (
          <button
            key={tab.id}
            className={`tab ${activeSubTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveSubTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full" />
        </div>
      ) : (
        <>
          {activeSubTab === 'screenshot' && (
            <div className="flex gap-6">
              {/* Sidebar - Date List */}
              <div className="w-64 flex-shrink-0">
                <div className="card overflow-hidden">
                  <h3 className="text-sm font-semibold mb-3 text-[var(--muted)]">日期</h3>
                  <div className="space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto">
                    {dates.map(item => (
                      <button
                        key={item.date}
                        onClick={() => setSelectedDate(item.date)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all flex items-center justify-between ${
                          selectedDate === item.date
                            ? 'bg-[var(--bg)] border-l-4 border-[var(--accent)] text-[var(--text)]'
                            : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]'
                        }`}
                      >
                        <span>{item.date}</span>
                        <span className="text-xs opacity-60">{item.count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Main Content - Screenshots */}
              <div className="flex-1">
                <div className="card mb-6">
                  <h2 className="text-xl font-semibold">{selectedDate || '选择日期'}</h2>
                  <p className="text-[var(--muted)] text-sm mt-1">共 {screens.length} 个截图</p>
                </div>

                {/* Screenshot Grid */}
                <div className="grid grid-cols-4 gap-4 mb-8">
                  {screens.filter(s => s.jpg).map(screen => (
                    <div
                      key={screen.path}
                      className="relative group cursor-pointer rounded-lg overflow-hidden border border-[var(--border)] hover:border-[var(--accent)] transition-all hover:scale-105"
                      onClick={() => setLightboxImage(api.getScreenFile(screen.path))}
                    >
                      <img
                        src={api.getScreenFile(screen.path)}
                        alt={`Screenshot at ${screen.time}`}
                        className="w-full h-32 object-cover"
                        loading="lazy"
                      />
                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <p className="text-white text-xs">{screen.time}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Video List */}
                {screens.filter(s => s.mp4).length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-4">录像</h3>
                    <div className="grid grid-cols-2 gap-4">
                      {screens.filter(s => s.mp4).map(screen => (
                        <div
                          key={screen.path}
                          className="card cursor-pointer hover:border-[var(--accent)] transition-all"
                          onClick={() => setLightboxVideo(api.getScreenFile(screen.path))}
                        >
                          <div className="flex items-center gap-4">
                            <div className="w-16 h-16 rounded-lg bg-[var(--bg)] flex items-center justify-center">
                              <svg className="w-8 h-8 text-[var(--accent)]" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M8 5v14l11-7z" />
                              </svg>
                            </div>
                            <div className="flex-1">
                              <p className="font-medium">{screen.time}</p>
                              <p className="text-sm text-[var(--muted)]">
                                大小: {formatFileSize(screen.mp4Size || 0)}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {screens.length === 0 && (
                  <div className="text-center py-12 text-[var(--muted)]">
                    <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <p>该日期暂无截图</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeSubTab === 'files' && (
            <div>
              <div className="card mb-6">
                <h2 className="text-xl font-semibold">文件变更事件</h2>
                <p className="text-[var(--muted)] text-sm mt-1">共 {events.length} 条记录</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {events.map(event => (
                  <div key={event.id} className="card hover:border-[var(--accent)] transition-all">
                    <div className="flex items-start gap-4">
                      <span className={`text-2xl ${getEventColor(event.type)}`}>
                        {getEventIcon(event.type)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-[var(--text)] truncate mb-2">{event.path || event.message}</p>
                        <div className="flex items-center gap-4 text-sm text-[var(--muted)]">
                          <span className="capitalize">{event.type || '未知类型'}</span>
                          <span>·</span>
                          <span>{new Date(event.timestamp || event.date).toLocaleString('zh-CN')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {events.length === 0 && (
                <div className="text-center py-12 text-[var(--muted)]">
                  <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <p>暂无文件变更记录</p>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-8"
          onClick={() => setLightboxImage(null)}
        >
          <img
            src={lightboxImage}
            alt="Full screen screenshot"
            className="max-w-full max-h-full object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[var(--card)] border border-[var(--border)] flex items-center justify-center hover:bg-[var(--card-hover)] transition-all"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Video Lightbox */}
      {lightboxVideo && (
        <div
          className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-8"
          onClick={() => setLightboxVideo(null)}
        >
          <video
            src={lightboxVideo}
            controls
            autoPlay
            className="max-w-full max-h-full object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            onClick={() => setLightboxVideo(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[var(--card)] border border-[var(--border)] flex items-center justify-center hover:bg-[var(--card-hover)] transition-all"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

export default ScreenTab;
