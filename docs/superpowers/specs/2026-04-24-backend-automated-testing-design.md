# 后端自动化测试方案

## 概述

为 gxtcm-monitor 后端添加全面的自动化测试覆盖。项目后端基于 Express 5 + better-sqlite3，包含约 15 个 REST API 端点、6 个数据解析器、以及数据库 CRUD 操作，目前没有任何测试基础设施。

## 测试框架选型

- **Jest** — 测试框架（与前端保持一致）
- **supertest** — HTTP 请求测试
- **内存 SQLite (:memory:)** — 测试数据库，真实 SQL 行为，自动清理

## 测试架构：分层测试

按模块分两层独立测试：

### 单元测试（`__tests__/unit/`）

纯逻辑测试，无 I/O 依赖，覆盖解析器和工具函数。

每个解析器测试 3 种场景：
- 正常数据解析
- 空数据处理
- 异常/损坏数据不抛错

### 集成测试（`__tests__/integration/`）

涉及真实 I/O（数据库、HTTP），覆盖数据库操作和 API 路由。

- 数据库测试：`beforeAll` 创建内存 DB + 建表，`afterAll` 关闭
- API 测试：用 supertest 发请求，注入内存 DB 替代生产数据库
- 每个测试文件独立创建 DB，测试间完全隔离

## 目录结构

```
src/
├── __tests__/
│   ├── unit/
│   │   ├── parsers/
│   │   │   ├── activity.test.js
│   │   │   ├── software.test.js
│   │   │   ├── network.test.js
│   │   │   ├── security.test.js
│   │   │   ├── screen.test.js
│   │   │   └── resource.test.js
│   │   └── utils.test.js
│   ├── integration/
│   │   ├── db.test.js
│   │   └── api/
│   │       ├── overview.test.js
│   │       ├── activities.test.js
│   │       ├── screens.test.js
│   │       ├── events.test.js
│   │       └── assets.test.js
│   └── helpers/
│       ├── setupDb.js
│       └── fixtures/
│           ├── activities.json
│           ├── events.json
│           └── software.json
```

## 代码改造

### server.js — 工厂函数 + 依赖注入

```js
function createApp({ db } = {}) {
  const database = db || new Database('/data/monitor.db');
  const app = express();
  // 路由定义...
  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(port);
}

module.exports = { createApp };
```

改造要点：
- 导出 `createApp` 工厂函数，接受可选 `db` 参数
- 默认行为不变（直接运行时使用生产数据库路径）
- 测试时注入内存 DB

### db.js — 导出初始化函数

```js
function initDb(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS events (...)`);
  db.exec(`CREATE TABLE IF NOT EXISTS activities (...)`);
  db.exec(`CREATE TABLE IF NOT EXISTS scan_cache (...)`);
}
```

改造要点：
- 建表逻辑提取为独立函数
- 测试时对内存 DB 调用 `initDb()` 即可完成初始化

## 测试策略

### API 测试模式

```js
let app, db;

beforeAll(() => {
  db = createMemoryDb();
  seedTestData(db);
  app = createApp({ db });
});

describe('GET /api/xxx', () => {
  it('正常请求返回 200 + 正确数据', async () => { ... });
  it('缺少参数返回 400', async () => { ... });
  it('无数据返回空结果', async () => { ... });
});
```

### 数据库测试模式

```js
let db;

beforeAll(() => {
  db = createMemoryDb();
});

afterAll(() => {
  db.close();
});

describe('表名 CRUD', () => {
  it('插入并查询', () => { ... });
  it('按条件筛选', () => { ... });
  it('去重/约束逻辑', () => { ... });
});
```

## 测试覆盖范围

| 优先级 | 模块 | 测试类型 | 预估用例数 |
|--------|------|----------|-----------|
| P0 | API 路由（15 个端点） | 集成 | ~30 |
| P0 | 数据库 CRUD | 集成 | ~15 |
| P1 | 6 个解析器 | 单元 | ~18 |
| P2 | 边界/异常场景 | 两者 | ~10 |

总计约 **73 个测试用例**。

## package.json 脚本

```json
{
  "scripts": {
    "test": "jest",
    "test:unit": "jest __tests__/unit",
    "test:integration": "jest __tests__/integration",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage"
  }
}
```

## 不做的事

- 不测试第三方库行为（better-sqlite3、chokidar）
- 不测试 watcher.js（依赖真实文件系统事件）
- 不引入 CI/CD 配置（后续单独添加）
- 不设覆盖率硬指标（先保证关键路径覆盖，逐步提升）

## 新增依赖

```
jest       — 测试框架（devDependencies）
supertest  — HTTP 请求测试（devDependencies）
```
