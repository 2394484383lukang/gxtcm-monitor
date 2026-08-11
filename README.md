# gxtcm-monitor

macOS 终端行为监控系统。后端持续采集文件系统事件、用户活动、屏幕录制、软件、局域网设备、安全配置和进程资源数据，并通过 React Web 仪表盘展示。

## 功能概览

- **总览仪表盘** — 今日活动次数、活跃/AFK/锁屏时长、应用使用 Top 5、小时分布和告警
- **活动分析** — 按日期和应用筛选、24 小时聚合、应用占比、最近 90 天活动热力图
- **资产与安全** — 已安装软件、局域网设备、安全配置、实时资源和系统健康状态
- **变化历史** — 记录软件安装/移除/更新、设备出现/消失/变更以及安全配置变化，支持分类筛选、分页和前后快照
- **屏幕记录** — 按日期浏览截图和录屏，视频支持标准 HTTP Range 流式播放
- **文件监控** — 通过 chokidar 记录新增、修改、删除和目录事件，文件哈希使用异步流式计算
- **运行可观测性** — 健康检查、解析器/watcher 状态、结构化请求日志、数据库统计与维护命令

## 技术栈

| 层 | 技术 |
|---|---|
| 后端 | Node.js 22+、Express 5、better-sqlite3（WAL） |
| 前端 | React 19、Ant Design 6、ECharts 6、Vite 8 |
| 测试 | Jest 30、supertest、内存 SQLite |
| 规范 | ESLint 10、husky、lint-staged |

## 项目结构

```text
src/
├── index.js                    # 启动入口：数据库、解析器、watcher、HTTP 服务
├── server.js                   # Express 应用组装
├── config.js                   # 数据源路径配置
├── db.js                       # SQLite schema、查询、事务与聚合
├── db-maintenance.js           # checkpoint、optimize、vacuum
├── health.js                   # 健康报告
├── runtime-status.js           # watcher/解析器运行状态
├── watcher.js                  # 文件监控、流式哈希、截图扫描防抖
├── app-icon-cache.js           # macOS 应用图标映射与转换缓存
├── change-diff.js              # 软件、设备、安全配置差异计算
├── file-utils.js               # 安全路径、分页与 Range 解析
├── middleware/
│   └── request-logger.js       # requestId 与结构化访问日志
├── routes/                     # health / overview / activities / assets / screens / events
└── parsers/                    # activity / software / network / security / screen / resource

client/src/
├── App.jsx                     # 主布局、健康状态、懒加载 Tab
├── api.js                      # 统一 API 请求层
├── hooks/
│   └── useApiRequest.js        # 取消、竞态保护、刷新与非重叠轮询
├── components/                 # Overview / Activity / Asset / Screen
└── components/charts/          # ECharts 模块化图表

src/__tests__/
├── helpers/                    # 内存数据库与 fixtures
├── unit/                       # 差异、解析器、文件安全、数据库维护测试
└── integration/                # 数据库、解析器与 API 集成测试
```

## 快速开始

### 环境要求

- Node.js >= 22
- macOS（应用图标提取使用 `mdls`、`sips`，资源采集使用 `ps`、`lsof`）

### 安装

```bash
git clone <repo-url>
cd gxtcm-monitor
npm install
npm install --prefix client
```

### 启动

```bash
# 生产模式：构建前端后启动后端
npm start

# 开发模式：同时启动后端和 Vite
npm run dev
```

默认访问地址：`http://127.0.0.1:4100`。

## API 接口

| 接口 | 说明 |
|---|---|
| `GET /api/health` | 服务、数据库、watcher、数据源和解析器健康状态 |
| `GET /api/overview` | 今日总览数据 |
| `GET /api/activities?date=&app=&limit=` | 活动记录查询 |
| `GET /api/activities/dates` | 有活动记录的日期列表 |
| `GET /api/activities/apps?date=` | 应用列表 |
| `GET /api/activities/stats?date=` | 活动时长统计 |
| `GET /api/activities/hourly?date=` | 24 小时活动次数聚合 |
| `GET /api/activities/heatmap?days=` | 按日活动热力图聚合 |
| `GET /api/events?page=&limit=&type=&search=` | 文件事件分页查询 |
| `GET /api/image/:id` | 事件关联图片 |
| `GET /api/stats` | 文件事件统计 |
| `GET /api/software` | 已安装软件列表 |
| `GET /api/peers` | 局域网设备列表 |
| `GET /api/security` | 当前安全配置 |
| `GET /api/resource` | gxtcm 相关进程资源数据 |
| `GET /api/changes?page=&limit=&category=` | 软件、设备和安全配置变化历史 |
| `GET /api/screens?date=` | 屏幕截图/录制列表 |
| `GET /api/screens/dates` | 屏幕记录日期汇总 |
| `GET /api/screen-file?path=` | 安全读取截图或流式播放视频 |
| `GET /api/app-icon/:appName` | 应用图标或 SVG fallback |

完整字段和响应示例见 [`docs/api.md`](docs/api.md)。

## 数据库

SQLite 默认位于 `data/monitor.db`，使用 WAL 模式，包含以下数据表：

- `events`：文件系统变更事件
- `activities`：活动记录
- `scan_cache`：软件、设备、安全配置和屏幕扫描快照
- `change_history`：快照之间的差异历史及变更前后 JSON

软件、设备和安全配置在**首次建立快照时不会生成变化事件**；从第二次成功解析开始才与上一快照比较。变化历史与新快照在同一个 SQLite 事务中写入，避免状态不一致。

## 配置

| 环境变量 | 默认值 | 说明 |
|---|---|---|
| `PORT` | `4100` | HTTP 服务端口 |
| `HOST` | `127.0.0.1` | 监听地址；只有明确需要局域网访问时才应改为其他地址 |
| `DB_PATH` | `data/monitor.db` | SQLite 数据库路径 |
| `GXTCM_ROOT` | `/usr/local/.gxtcm` | gxtcm 数据根目录 |
| `WATCH_PATH` | `/usr/local/.gxtcm` | `GXTCM_ROOT` 的兼容别名 |

## 测试与质量检查

```bash
npm test                         # 全部后端测试
npm run test:unit               # 单元测试
npm run test:integration        # 集成测试
npm run test:coverage           # 覆盖率报告
npm run lint                    # 后端 lint
npm run lint --prefix client    # 前端 lint
npm run build --prefix client   # 前端生产构建
```

测试通过 `db.init()` 注入内存 SQLite，不依赖生产数据库。

## 数据维护与安全

- 事件和活动数据默认保留 7 天：启动时清理一次，之后每 24 小时清理
- `npm run db:stats`：查看数据库页、WAL 和各表记录数
- `npm run db:maintain`：执行 WAL checkpoint 和 `PRAGMA optimize`
- `npm run db:maintain -- --vacuum`：明确执行 `VACUUM`
- 文件接口会校验真实路径，阻止路径穿越和 symlink 逃逸
- 分页和聚合参数设置上限，JSON 请求体限制为 100 KB
- 请求日志只记录 URL path，不记录可能包含本机绝对路径的 query string
- 应用图标 PNG 缓存位于 `data/icons/`，软件快照更新后会自动失效映射
