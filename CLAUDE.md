# gxtcm-monitor

macOS 终端行为监控系统。后端采集文件系统事件、用户活动、屏幕录制、软件/网络/安全数据，前端仪表盘展示。

## 项目结构

```
src/                      # 后端（Express 5 + better-sqlite3）
├── index.js              # 入口：初始化 DB → 运行解析器 → 启动文件监控 → 启动服务器
├── server.js             # Express 路由，15 个 REST API 端点
├── db.js                 # SQLite 数据库操作（events/activities/scan_cache 三张表）
├── watcher.js            # chokidar 文件监控，触发解析器
└── parsers/              # 数据解析模块
    ├── activity.js       # 用户活动（从 JSON 文件解析）
    ├── software.js       # 已安装软件
    ├── network.js        # 局域网设备
    ├── security.js       # 安全扫描
    ├── screen.js         # 屏幕录制
    └── resource.js       # 进程资源（ps/lsof）

client/                   # 前端（React 19 + Ant Design 6 + Vite 8）
├── src/
│   ├── App.jsx           # 主布局 + Tab 切换
│   ├── components/       # OverviewTab / ActivityTab / AssetTab / ScreenTab
│   ├── api.js            # API 调用封装
│   └── constants.js      # 常量定义
└── index.html

docs/
├── api.md                # 后端 API 接口文档（15 个端点）
└── superpowers/          # 设计文档和实施计划

src/__tests__/            # 后端测试（Jest + supertest）
├── helpers/              # setupDb.js（内存 DB）+ fixtures（JSON 测试数据）
├── unit/parsers/         # 解析器单元测试
└── integration/          # 数据库集成测试 + API 集成测试
```

## 技术栈

- **后端**: Node.js 22, Express 5, better-sqlite3 (WAL mode)
- **前端**: React 19, Ant Design 6, ECharts 6, Vite 8
- **测试**: Jest 30, supertest（内存 SQLite 注入，无 mock）
- **代码规范**: ESLint 10, husky + lint-staged（pre-commit 自动检查）

## 常用命令

```bash
# 启动后端
npm start                 # node src/index.js，端口 4100

# 前端开发
cd client && npm run dev  # Vite dev server
cd client && npm run build

# 代码检查
npm run lint              # ESLint 检查 src/
npm run lint:fix          # ESLint 自动修复

# 测试
npm test                  # 运行全部测试（57 个用例）
npm run test:unit         # 仅单元测试（解析器）
npm run test:integration  # 仅集成测试（数据库 + API）
npm run test:coverage     # 覆盖率报告
```

## 架构要点

### 数据流

文件监控（watcher）→ 解析器（parsers）→ SQLite（db.js）← API（server.js）← 前端

### 数据库

- 位置: `data/monitor.db`（可通过 `DB_PATH` 环境变量覆盖）
- 三张表: `events`（文件事件）、`activities`（用户活动）、`scan_cache`（扫描缓存）
- WAL 模式，有索引

### 依赖注入

`db.init()` 接受可选的 `database` 参数。不传则创建文件数据库，传入则使用外部实例（测试用内存 DB）。

### 测试策略

- 测试调用 `init(memoryDb)` 设置模块级 db 变量，`createServer()` 自动使用内存 DB
- 不需要改动 server.js
- 不使用 jest.mock，所有测试使用真实 SQL 和 HTTP 请求

## 编码规范

- 后端 CommonJS (`require/module.exports`)，前端 ESM (`import/export`)
- 解析器提取纯数据处理函数（如 `parseActivityData`、`categorizeApps`）供单元测试
- API 路由用 try/catch 包裹，错误返回 `{ error: message }` + 500
- 文件服务端点做路径白名单校验（必须在 `/usr/local/.gxtcm/` 下）
- 活动状态: `0/1` = 活跃, `2` = AFK, `3` = 锁屏
- 提交前自动运行 lint-staged，只检查暂存的 `src/**/*.js` 文件

## Git 规范

- pre-commit hook: `lint-staged` 自动 eslint --fix
- 不跟踪: `node_modules/`, `data/`, `coverage/`, `public/assets/`, `*.log`
