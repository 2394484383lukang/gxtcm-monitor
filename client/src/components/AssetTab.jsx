import { useState, useEffect } from 'react';
import { api } from '../api';

const SUB_TABS = [
  { id: 'software', label: '已安装软件' },
  { id: 'network', label: '网络发现' },
  { id: 'security', label: '安全策略' },
  { id: 'resource', label: '网络资源' },
];

function AssetTab() {
  const [activeSubTab, setActiveSubTab] = useState('software');
  const [software, setSoftware] = useState([]);
  const [peers, setPeers] = useState([]);
  const [security, setSecurity] = useState(null);
  const [resource, setResource] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    loadData();
  }, [activeSubTab]);

  const loadData = async () => {
    try {
      setLoading(true);
      switch (activeSubTab) {
        case 'software':
          const softwareData = await api.getSoftware();
          setSoftware(softwareData);
          break;
        case 'network':
          const peersData = await api.getPeers();
          setPeers(peersData);
          break;
        case 'security':
          const securityData = await api.getSecurity();
          setSecurity(securityData);
          break;
        case 'resource':
          await loadResource();
          break;
      }
    } catch (error) {
      console.error(`Failed to load ${activeSubTab}:`, error);
    } finally {
      setLoading(false);
    }
  };

  const loadResource = async () => {
    const data = await api.getResource();
    setResource(data);
  };

  const filteredSoftware = software.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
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
          {activeSubTab === 'software' && (
            <div className="card">
              {/* Filters */}
              <div className="flex gap-4 mb-6">
                <div className="flex-1">
                  <input
                    type="text"
                    placeholder="搜索软件..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-48"
                >
                  <option value="all">全部</option>
                  <option value="user">用户应用</option>
                  <option value="system">系统应用</option>
                </select>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table>
                  <thead>
                    <tr>
                      <th>软件</th>
                      <th>版本</th>
                      <th>类别</th>
                      <th>路径</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSoftware.map((item, index) => (
                      <tr
                        key={item.unique || index}
                        className="hover:translate-x-[-2px] transition-all hover:border-l-4 hover:border-l-[var(--accent)]"
                      >
                        <td>
                          <div className="flex items-center gap-3">
                            <div
                              className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-semibold"
                              style={{ backgroundColor: getAvatarColor(item.name) }}
                            >
                              {item.name.charAt(0).toUpperCase()}
                            </div>
                            <span className="font-medium">{item.name}</span>
                          </div>
                        </td>
                        <td className="text-[var(--muted)]">{item.version || '-'}</td>
                        <td>
                          {item.isSystem ? (
                            <span className="badge badge-info">系统</span>
                          ) : (
                            <span className="badge badge-success">用户</span>
                          )}
                        </td>
                        <td className="text-[var(--muted)] text-sm font-mono truncate max-w-md">
                          {item.instPath || item.path || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredSoftware.length === 0 && (
                <div className="text-center py-12 text-[var(--muted)]">
                  <p>未找到匹配的软件</p>
                </div>
              )}
            </div>
          )}

          {activeSubTab === 'network' && (
            <div className="space-y-6">
              {/* Stat Cards */}
              <div className="grid grid-cols-3 gap-4">
                <div className="card bg-gradient-to-br from-blue-500/20 to-blue-600/10">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[var(--muted)] text-sm mb-1">发现设备</p>
                      <p className="text-3xl font-bold text-[var(--info)]">{peers.length}</p>
                    </div>
                    <svg className="w-12 h-12 text-[var(--info)] opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>
                <div className="card bg-gradient-to-br from-green-500/20 to-green-600/10">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[var(--muted)] text-sm mb-1">在线设备</p>
                      <p className="text-3xl font-bold text-[var(--success)]">{peers.length}</p>
                    </div>
                    <svg className="w-12 h-12 text-[var(--success)] opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.636 18.364a9 9 0 010-12.728m12.728 0a9 9 0 010 12.728m-9.9-2.829a5 5 0 010-7.07m7.072 0a5 5 0 010 7.07M13 12a1 1 0 11-2 0 1 1 0 012 0z" />
                    </svg>
                  </div>
                </div>
                <div className="card bg-gradient-to-br from-purple-500/20 to-purple-600/10">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[var(--muted)] text-sm mb-1">网络接口</p>
                      <p className="text-3xl font-bold text-[var(--accent2)]">{peers.length}</p>
                    </div>
                    <svg className="w-12 h-12 text-[var(--accent2)] opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Device List */}
              <div className="card">
                <h3 className="text-lg font-semibold mb-4">设备列表</h3>
                <div className="flex flex-wrap gap-3">
                  {peers.map(peer => (
                    <div
                      key={peer.id}
                      className="flex items-center gap-3 px-4 py-3 bg-[var(--bg)] rounded-lg border border-[var(--border)] hover:border-[var(--accent)] transition-all"
                    >
                      <div className="w-3 h-3 rounded-full bg-[var(--success)] animate-pulse" />
                      <div>
                        <p className="font-medium text-[var(--text)]">{peer.ip}</p>
                        <p className="text-sm text-[var(--muted)] font-mono">{peer.mac}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {peers.length === 0 && (
                  <div className="text-center py-12 text-[var(--muted)]">
                    <p>未发现网络设备</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeSubTab === 'security' && security && (
            <div className="space-y-6">
              {/* Weak Passwords */}
              <div className="card">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-[var(--warning)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  弱密码检测
                </h3>
                <pre className="text-sm">{JSON.stringify(security.weakPasswords || {}, null, 2)}</pre>
              </div>

              {/* Anti-Ransomware */}
              <div className="card">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-[var(--success)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  反勒索软件
                </h3>
                <pre className="text-sm">{JSON.stringify(security.antiRansomware || {}, null, 2)}</pre>
              </div>

              {/* App URL Classes */}
              <div className="card">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-[var(--info)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                  应用 URL 类别
                </h3>
                <pre className="text-sm">{JSON.stringify(security.appUrlClasses || {}, null, 2)}</pre>
              </div>

              {/* Custom Appstore */}
              <div className="card">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-[var(--accent2)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                  </svg>
                  自定义应用商店
                </h3>
                <pre className="text-sm">{JSON.stringify(security.customAppstore || {}, null, 2)}</pre>
              </div>

              {/* License Limit */}
              <div className="card">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-[var(--accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  许可证限制
                </h3>
                <pre className="text-sm">{JSON.stringify(security.licLimit || {}, null, 2)}</pre>
              </div>

              {/* White Paths */}
              <div className="card">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-[var(--success)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  白名单路径
                </h3>
                <pre className="text-sm">{JSON.stringify(security.whitePaths || {}, null, 2)}</pre>
              </div>
            </div>
          )}

          {activeSubTab === 'resource' && resource && (
            <div className="space-y-6">
              {/* Stat Cards */}
              <div className="grid grid-cols-3 gap-4">
                <div className="card bg-gradient-to-br from-red-500/20 to-red-600/10">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-[var(--muted)] text-sm">CPU 使用率</p>
                    <svg className="w-6 h-6 text-[var(--accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                    </svg>
                  </div>
                  <p className="text-3xl font-bold text-[var(--accent)] mb-3">{resource.totalCpu.toFixed(1)}%</p>
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.min(resource.totalCpu, 100)}%` }}
                    />
                  </div>
                </div>

                <div className="card bg-gradient-to-br from-blue-500/20 to-blue-600/10">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-[var(--muted)] text-sm">内存使用率</p>
                    <svg className="w-6 h-6 text-[var(--info)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                    </svg>
                  </div>
                  <p className="text-3xl font-bold text-[var(--info)] mb-3">{resource.totalMem.toFixed(1)}%</p>
                  <div className="progress-bar">
                    <div
                      className="progress-fill bg-[var(--info)]"
                      style={{ width: `${Math.min(resource.totalMem, 100)}%` }}
                    />
                  </div>
                </div>

                <div className="card bg-gradient-to-br from-green-500/20 to-green-600/10">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[var(--muted)] text-sm mb-1">网络连接</p>
                      <p className="text-3xl font-bold text-[var(--success)]">{resource.connections?.length || 0}</p>
                    </div>
                    <svg className="w-12 h-12 text-[var(--success)] opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Process Table */}
              <div className="card">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold">进程列表</h3>
                  <span className="badge badge-info">自动刷新 5s</span>
                </div>
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table>
                    <thead className="sticky top-0 bg-[var(--card)]">
                      <tr>
                        <th>PID</th>
                        <th>进程</th>
                        <th>CPU %</th>
                        <th>内存 %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resource.processes?.map(proc => (
                        <tr key={proc.pid}>
                          <td className="font-mono text-[var(--muted)]">{proc.pid}</td>
                          <td className="font-medium truncate max-w-md">{proc.cmd}</td>
                          <td>
                            <div className="flex items-center gap-2">
                              <div className="w-24 progress-bar h-2">
                                <div
                                  className="progress-fill"
                                  style={{ width: `${Math.min(proc.cpu, 100)}%` }}
                                />
                              </div>
                              <span className="text-sm text-[var(--muted)]">{proc.cpu.toFixed(1)}%</span>
                            </div>
                          </td>
                          <td>
                            <div className="flex items-center gap-2">
                              <div className="w-24 progress-bar h-2">
                                <div
                                  className="progress-fill bg-[var(--info)]"
                                  style={{ width: `${Math.min(proc.mem, 100)}%` }}
                                />
                              </div>
                              <span className="text-sm text-[var(--muted)]">{proc.mem.toFixed(1)}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default AssetTab;
