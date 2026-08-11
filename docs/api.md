# gxtcm-monitor 后端 API

Base URL：`http://127.0.0.1:4100`

所有 JSON API 响应都包含 `X-Request-Id` 响应头。除文件流接口外，未处理异常通常返回：

```json
{ "error": "错误描述信息" }
```

## 接口总览

| 模块 | 方法 | 端点 | 说明 |
|---|---|---|---|
| Health | GET | `/api/health` | 服务、数据库、watcher、数据源和解析器健康状态 |
| Overview | GET | `/api/overview` | 今日概览 |
| Activities | GET | `/api/activities` | 活动记录 |
| Activities | GET | `/api/activities/dates` | 活动日期列表 |
| Activities | GET | `/api/activities/apps` | 应用列表 |
| Activities | GET | `/api/activities/stats` | 活动时长统计 |
| Activities | GET | `/api/activities/hourly` | 24 小时活动次数 |
| Activities | GET | `/api/activities/heatmap` | 按日活动聚合 |
| Assets | GET | `/api/software` | 软件快照 |
| Assets | GET | `/api/peers` | 网络设备快照 |
| Assets | GET | `/api/security` | 安全配置快照 |
| Assets | GET | `/api/resource` | 进程资源数据 |
| Assets | GET | `/api/changes` | 配置变化历史 |
| Screens | GET | `/api/screens` | 屏幕记录列表 |
| Screens | GET | `/api/screens/dates` | 屏幕记录日期汇总 |
| Screens | GET | `/api/screen-file` | 截图/视频文件流 |
| Events | GET | `/api/events` | 文件事件分页查询 |
| Events | GET | `/api/image/:id` | 事件关联图片 |
| Events | GET | `/api/stats` | 文件事件统计 |
| Icons | GET | `/api/app-icon/:appName` | 应用图标 |

---

## Health

### GET /api/health

返回服务运行状态、SQLite 指标、watcher 状态、数据源可用性、缓存和解析器最近运行状态。响应使用 `Cache-Control: no-store`。

**Response 200：**数据库可用，服务状态为 `ok` 或 `degraded`。

**Response 503：**数据库不可用，服务状态为 `error`。

```json
{
  "status": "ok",
  "checkedAt": "2026-08-11T08:00:00.000Z",
  "service": {
    "uptimeSeconds": 3600,
    "nodeVersion": "v24.12.0"
  },
  "database": {
    "ok": true,
    "storage": "file",
    "journalMode": "wal",
    "counts": {
      "events": 120,
      "activities": 85,
      "cacheEntries": 4,
      "changes": 6
    },
    "pageSize": 4096,
    "pageCount": 128,
    "usedPages": 120,
    "freePages": 8,
    "freeRatio": 0.0625,
    "databaseBytes": 524288,
    "walBytes": 0
  },
  "watcher": {
    "status": "running",
    "readyAt": "2026-08-11T07:00:00.000Z",
    "lastEventAt": null,
    "lastEventType": null,
    "lastEventPath": null,
    "lastErrorAt": null,
    "lastError": null
  },
  "sources": {
    "root": {
      "type": "directory",
      "relativePath": ".",
      "exists": true,
      "readable": true,
      "modifiedAt": "2026-08-11T07:00:00.000Z",
      "sizeBytes": null
    }
  },
  "caches": {
    "software": {
      "available": true,
      "updatedAt": "2026-08-11T07:59:00.000Z",
      "itemCount": 120
    }
  },
  "parsers": {
    "software": {
      "name": "software",
      "status": "success",
      "lastSuccessAt": "2026-08-11T07:59:00.000Z",
      "records": 120,
      "changes": 1,
      "error": null
    }
  }
}
```

`status`：

- `ok`：数据库正常，watcher 未报错且配置根目录存在
- `degraded`：数据库正常，但 watcher 报错或配置根目录不存在
- `error`：数据库不可用

---

## Overview

### GET /api/overview

返回本地日期“今天”的活动、屏幕、设备和软件摘要。

```json
{
  "todayActivityCount": 12,
  "activeTime": 7200,
  "afkTime": 1800,
  "lockTime": 600,
  "screenCount": 3,
  "deviceCount": 5,
  "appCount": 42,
  "topApps": [
    { "app": "code", "duration": 3600 },
    { "app": "chrome", "duration": 1800 }
  ],
  "alerts": [
    { "type": "warning", "text": "SSH 连接: Terminal - ssh dev", "time": "11:00" }
  ],
  "lastUpdate": "14:30",
  "timeRange": { "start": "08:45", "end": "14:29" }
}
```

所有时长字段单位均为秒；无活动时 `timeRange` 为 `null`。

---

## Activities

### GET /api/activities

查询活动记录。

| Query | 类型 | 默认值 | 限制/说明 |
|---|---|---|---|
| `date` | string | - | `YYYY-MM-DD` |
| `app` | string | - | 精确应用名 |
| `limit` | integer | `9999` | `1..10000` |

```json
[
  {
    "id": 1,
    "date": "2026-08-11",
    "time": "09:00",
    "app": "code",
    "title": "Visual Studio Code",
    "duration": 3600,
    "state": 0,
    "parsed_at": "2026-08-11 09:01:00"
  }
]
```

`state`：`0`/`1` 为活跃，`2` 为 AFK，`3` 为锁屏。

### GET /api/activities/dates

返回去重后的日期字符串数组，按日期降序排列。

```json
["2026-08-11", "2026-08-10"]
```

### GET /api/activities/apps

| Query | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `date` | string | - | 可选日期筛选 |

返回应用名数组，按字母升序排列。

```json
["chrome", "code", "terminal"]
```

### GET /api/activities/stats

| Query | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `date` | string | - | 建议传入 `YYYY-MM-DD`；不传时统计全部记录 |

```json
{
  "active": 7200,
  "afk": 1800,
  "lock": 600,
  "activeTime": 7200,
  "afkTime": 1800,
  "lockTime": 600,
  "appTimes": {
    "code": 3600,
    "chrome": 1800
  },
  "totalCount": 12
}
```

### GET /api/activities/hourly

返回完整的 24 个小时桶，适合直接绘制小时柱状图。

| Query | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `date` | string | 本地今天 | `YYYY-MM-DD` |

```json
[
  { "hour": 0, "count": 0 },
  { "hour": 1, "count": 0 },
  { "hour": 9, "count": 12 },
  { "hour": 23, "count": 0 }
]
```

数组实际始终包含 `hour` 0 到 23 的 24 项；`count` 为该小时的活动记录数。

### GET /api/activities/heatmap

在 SQLite 中单次聚合每日活动，避免客户端逐日请求。

| Query | 类型 | 默认值 | 限制 |
|---|---|---|---|
| `days` | integer | `90` | `1..365` |

```json
[
  {
    "date": "2026-08-11",
    "count": 42,
    "active": 7200,
    "afk": 1800,
    "lock": 600
  }
]
```

结果按日期降序排列；`days` 限制返回的有数据日期数量，时长单位为秒。

---

## Assets

### GET /api/software

返回最近一次软件扫描快照；没有快照时返回 `[]`。

```json
[
  {
    "name": "Visual Studio Code",
    "bundleId": "com.microsoft.VSCode",
    "version": "1.90.0",
    "instPath": "/Applications/Visual Studio Code.app",
    "iconFile": "Code.icns",
    "isSystem": false,
    "unique": "vscode"
  }
]
```

### GET /api/peers

返回最近一次局域网设备快照；没有快照时返回 `[]`。

```json
[
  {
    "id": "device1",
    "ip": "192.168.1.100",
    "mac": "AA:BB:CC:DD:EE:FF"
  }
]
```

### GET /api/security

返回最近一次安全配置快照；没有快照时返回 `[]`。

```json
{
  "weakPasswords": "No weak passwords found",
  "antiRansomware": "Enabled",
  "appUrlClasses": null,
  "customAppstore": null,
  "licLimit": "100",
  "whitePaths": ["/Users", "/tmp"]
}
```

### GET /api/resource

异步采集 gxtcm 相关进程与 TCP 连接。结果默认缓存 4 秒，并发请求共享同一次采集。

```json
{
  "processes": [
    {
      "pid": 1234,
      "cpu": 2.5,
      "mem": 1.8,
      "cmd": "/usr/local/bin/gxtcm"
    }
  ],
  "totalCpu": 2.5,
  "totalMem": 1.8,
  "connections": ["192.168.1.1:8080"],
  "collectedAt": "2026-08-11T07:30:00.000Z"
}
```

CPU 和内存字段为百分比。

### GET /api/changes

分页查询软件、设备和安全配置变化历史。

| Query | 类型 | 默认值 | 限制/说明 |
|---|---|---|---|
| `page` | integer | `1` | `1..1000000` |
| `limit` | integer | `50` | `1..200` |
| `category` | string | - | `software`、`peer` 或 `security` |

```json
{
  "rows": [
    {
      "id": 1,
      "timestamp": "2026-08-11T08:00:00.000Z",
      "category": "software",
      "change_type": "updated",
      "item_key": "com.example.app",
      "summary": "Example 已变更",
      "before": { "version": "1.0" },
      "after": { "version": "2.0" }
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 50,
  "totalPages": 1
}
```

变化类型：

- 软件：`installed`、`removed`、`updated`
- 设备：`appeared`、`disappeared`、`changed`
- 安全配置：`changed`

首次成功解析只建立基线快照，不会把已有项目全部记录成“新增”。从第二次成功解析开始，变化历史与新快照在同一个 SQLite 事务中提交。

---

## Screens

### GET /api/screens

| Query | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `date` | string | - | 可选 `YYYY-MM-DD` 筛选 |

```json
[
  {
    "date": "2026-08-11",
    "sessionId": "20260811090000",
    "time": "09:00:00",
    "jpg": "/usr/local/.gxtcm/largefile/cacheableData/2026-08-11/screen_record/20260811090000/thumb.jpg",
    "mp4": "/usr/local/.gxtcm/largefile/cacheableData/2026-08-11/screen_record/20260811090000/video.mp4",
    "jpgSize": 50000,
    "mp4Size": 2000000,
    "path": "/usr/local/.gxtcm/largefile/cacheableData/2026-08-11/screen_record/20260811090000"
  }
]
```

结果按 session 倒序排列。

### GET /api/screens/dates

```json
[
  { "date": "2026-08-11", "count": 5 },
  { "date": "2026-08-10", "count": 3 }
]
```

结果按日期降序排列。

### GET /api/screen-file

| Query | 类型 | 必填 | 说明 |
|---|---|---|---|
| `path` | string | 是 | 必须解析到配置的 `GXTCM_ROOT/largefile` 内 |

支持 `.png`、`.jpg`、`.jpeg`、`.gif`、`.mp4` 和 `.mov`。响应使用 `Cache-Control: private, max-age=3600`，并支持单段 HTTP Range：

- `200`：完整文件
- `206`：合法 Range 的部分内容
- `403`：路径缺失、路径穿越或 symlink 逃逸
- `404`：文件不存在
- `415`：不支持的文件类型
- `416`：Range 格式错误或超出文件范围；包含 `Content-Range: bytes */<size>`

---

## Events

### GET /api/events

| Query | 类型 | 默认值 | 限制/说明 |
|---|---|---|---|
| `page` | integer | `1` | `1..1000000` |
| `limit` | integer | `50` | `1..200` |
| `type` | string | - | `add`、`change`、`unlink`、`addDir`、`unlinkDir` |
| `search` | string | - | 文件相对路径模糊查询 |
| `dateFrom` | string | - | ISO 8601 起始时间 |
| `dateTo` | string | - | ISO 8601 结束时间 |

```json
{
  "rows": [
    {
      "id": 1,
      "timestamp": "2026-08-11T09:00:00.000Z",
      "event_type": "add",
      "file_path": "logs/app.log",
      "file_size": 1024,
      "file_ext": ".log",
      "is_image": 0,
      "content_hash": "abc123"
    }
  ],
  "total": 100,
  "page": 1,
  "limit": 50,
  "totalPages": 2
}
```

### GET /api/image/:id

读取 `is_image=1` 的事件关联图片。服务会基于 watcher 根目录解析真实路径，阻止路径穿越和 symlink 逃逸。

- `200`：图片流；支持 PNG、JPEG、GIF、BMP、ICNS
- `403`：路径逃逸
- `404`：事件不存在、不是图片或文件已删除
- `415`：不支持的图片类型

响应使用 `Cache-Control: private, max-age=3600`。

### GET /api/stats

```json
{
  "total": 120,
  "byType": [
    { "event_type": "change", "count": 70 },
    { "event_type": "add", "count": 50 }
  ],
  "byDate": [
    { "date": "2026-08-11", "count": 20 }
  ]
}
```

`byDate` 最多返回最近 30 个有事件的日期。

---

## Icons

### GET /api/app-icon/:appName

返回应用 PNG 图标。服务会从软件快照和 macOS 应用目录构建映射，必要时使用 `sips` 转换；找不到图标时返回带应用首字母的 SVG fallback。

响应使用 `Cache-Control: public, max-age=86400`。软件快照成功更新后，内存映射会自动失效并在后续请求时重建。
