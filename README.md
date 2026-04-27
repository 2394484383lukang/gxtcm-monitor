# gxtcm-monitor

macOS 终端行为监控系统。后端采集文件系统事件、用户活动、屏幕录制、软件/网络/安全数据，通过 Web 仪表盘实时展示。

## 功能概览

- **总览仪表盘** — 今日活跃时长、AFK/锁屏统计、应用使用 Top5、系统告警
- **活动记录** — 按日期/应用筛选，小时柱状图、应用环形图、活动热力图
- **资产管理** — 已安装软件列表、局域网设备发现
- **屏幕录制** — 按日期浏览截图/录屏，支持视频流播放
- **实时资源** — CPU/内存/磁盘/网络实时监控，5s 自动刷新
- **文件监控** — 通过 chokidar 监控指定目录文件变更事件

## 技术栈

| 层 | 技术 |
|---|------|
| 后端 | Node.js 22, Express 5, better-sqlite3 (WAL) |
| 前端 | React 19, Ant Design 6, ECharts 6, Vite 8 |
| 测试 | Jest 30, supertest（内存 SQLite，无 mock） |
| 规范 | ESLint 10, husky + lint-staged |

## 项目结构

```
src/                        # 后端
├── index.js                # 入口：init DB → 解析器 → 文件监控 → 服务器
├── server.js               # Express 路由（15 个 REST API）
├── db.js                   # SQLite（events / activities / scan_cache）
├── watcher.js              # chokidar 文件监控
└── parsers/                # 数据解析（activity / software / network / security / screen / resource）

client/src/                 # 前端
├── App.jsx                 # 主布局 + Tab 切换
├── api.js                  # API 调用封装
├── constants.js            # 共享常量和工具函数
├── components/             # Overview / Activity / Asset / Screen
└── components/charts/      # HourlyBarChart / AppDonutChart / MiniHeatmap

src/__tests__/              # 后端测试
├── helpers/                # 内存 DB setup + fixtures
├── unit/parsers/           # 解析器单元测试
└── integration/            # DB + API 集成测试
```

## 快速开始

### 环境要求

- Node.js >= 22
- macOS（使用了 `sips`、`mdls` 等系统工具）

### 安装

```bash
git clone <repo-url> && cd gxtcm-monitor
npm install
cd client && npm install && cd ..
```

### 启动

```bash
# 生产模式：构建前端 + 启动后端
npm start

# 开发模式：前后端分别启动
cd client && npm run dev   # 前端热更新
npm run dev                # 后端（另一个终端）
```

启动后访问 http://localhost:4100

## API 接口

| 接口 | 说明 |
|------|------|
| `GET /api/overview` | 今日总览数据 |
| `GET /api/activities?date=&app=` | 活动记录查询 |
| `GET /api/activities/dates` | 有记录的日期列表 |
| `GET /api/activities/apps?date=` | 当日应用列表 |
| `GET /api/activities/stats?date=` | 活动统计数据 |
| `GET /api/events?page=&limit=&type=&search=` | 文件事件分页查询 |
| `GET /api/software` | 已安装软件列表 |
| `GET /api/peers` | 局域网设备列表 |
| `GET /api/security` | 安全扫描结果 |
| `GET /api/screens?date=` | 屏幕截图/录制列表 |
| `GET /api/screens/dates` | 有录屏的日期列表 |
| `GET /api/resource` | 实时资源使用数据 |
| `GET /api/app-icon/:appName` | 应用图标（自动提取 .icns） |
| `GET /api/image/:id` | 事件关联图片 |
| `GET /api/stats` | 数据库统计 |

## 测试

```bash
npm test                   # 全部测试
npm run test:unit          # 单元测试
npm run test:integration   # 集成测试
npm run test:coverage      # 覆盖率报告
```

测试使用内存 SQLite，通过依赖注入传入 `db.init()`，不使用 jest.mock。

## 配置

| 环境变量 | 默认值 | 说明 |
|----------|--------|------|
| `PORT` | `4100` | 服务端口 |
| `DB_PATH` | `data/monitor.db` | SQLite 数据库路径 |

## 数据管理

- 数据保留 **7 天**，启动时清理一次，之后每 24 小时自动清理
- 数据库使用 WAL 模式，支持并发读写
- 应用图标缓存于 `data/icons/`
