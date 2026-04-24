# gxtcm-monitor

macOS 终端行为监控系统。后端采集文件系统事件、用户活动、屏幕录制、软件/网络/安全数据，前端仪表盘展示。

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

## 常用命令

```bash
npm start                    # 构建前端 + 启动后端，端口 4100
cd client && npm run dev     # 前端开发（热更新）
npm test                     # 全部测试
npm run lint                 # ESLint 检查
npm run lint:fix             # ESLint 自动修复
```

## 架构

**数据流**: watcher → parsers → SQLite ← server API ← React 前端

**数据库**: `data/monitor.db`（`DB_PATH` 可覆盖），三表 + 索引，WAL 模式。数据保留 7 天，启动时清理一次，之后每 24 小时自动清理（`db.cleanOld()`）。

**依赖注入**: `db.init(database?)` 不传用文件 DB，传入内存 DB 用于测试。测试不使用 jest.mock。

## 编码规范

### 通用

- 后端 CommonJS，前端 ESM
- 解析器导出纯函数供单元测试
- API 路由 try/catch，错误返回 `{ error }` + 500
- 文件服务路径白名单校验（`/usr/local/.gxtcm/` 下）
- 活动状态码: `0/1` 活跃, `2` AFK, `3` 锁屏
- lint-staged 仅检查暂存的 `src/**/*.js`

### 前端

- **共享常量**: 放 `constants.js`，避免跨组件重复（`APP_COLORS`、`formatDuration` 等）
- **Ant Design 6**: Alert 用 `title` 不用 `message`；用 `styles={{ body, content }}` 不用 `bodyStyle`/`valueStyle`；`rowKey` 函数不传 index 参数；Modal 用 `destroyOnHidden` 不用 `destroyOnClose`
- **空值防护**: 渲染数据加 `|| 0`、`?.`、`|| ''`（尤其 `.toFixed()`、`.substring()`、`.split()` 调用）
- **数据库字段名**: 前端访问后端返回的数据库字段需用 snake_case（`event_type`、`file_path`、`file_size`），不要假设 camelCase
- **错误反馈**: API 失败调用 `message.error()`，不要只 `console.error`
- **数据刷新**: Tab 切换通过 refreshKey remount 子组件；资源 Tab `setInterval` 5s 刷新
- **本地日期**: 获取当天日期必须用本地时间格式化（`getFullYear/getMonth/getDate`），禁止用 `toISOString().split('T')[0]`（返回 UTC 日期，与数据库本地日期不一致）
