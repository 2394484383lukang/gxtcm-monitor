# gxtcm-monitor 后端 API 接口文档

Base URL: `http://localhost:4100`

---

## 概览

| 模块 | 端点 | 方法 | 说明 |
|------|------|------|------|
| Overview | `/api/overview` | GET | 今日概览数据 |
| Activities | `/api/activities` | GET | 查询活动记录 |
| Activities | `/api/activities/dates` | GET | 获取所有活动日期 |
| Activities | `/api/activities/apps` | GET | 获取应用列表 |
| Activities | `/api/activities/stats` | GET | 活动时间统计 |
| Events | `/api/events` | GET | 分页查询文件事件 |
| Events | `/api/image/:id` | GET | 获取事件关联图片 |
| Events | `/api/stats` | GET | 事件统计 |
| Assets | `/api/software` | GET | 已安装软件列表 |
| Assets | `/api/peers` | GET | 网络设备列表 |
| Assets | `/api/security` | GET | 安全扫描结果 |
| Assets | `/api/resource` | GET | 进程资源使用 |
| Screens | `/api/screens` | GET | 屏幕录制列表 |
| Screens | `/api/screens/dates` | GET | 屏幕录制日期汇总 |
| Screens | `/api/screen-file` | GET | 获取屏幕录制文件 |

---

## Overview

### GET /api/overview

获取今日概览数据，包括活动统计、设备数量、告警信息等。

**Query Parameters:** 无

**Response 200:**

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
    { "type": "warning", "text": "SSH 连接: Terminal - ssh dev", "time": "11:00", "icon": "red" },
    { "type": "info", "text": "局域网发现 5 台设备", "time": "", "icon": "orange" }
  ],
  "lastUpdate": "14:30"
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| todayActivityCount | number | 今日活动记录数 |
| activeTime | number | 活跃时长（秒） |
| afkTime | number | 离开时长（秒） |
| lockTime | number | 锁屏时长（秒） |
| screenCount | number | 今日屏幕录制数 |
| deviceCount | number | 局域网设备数 |
| appCount | number | 已安装应用数 |
| topApps | array | 使用时长 TOP5 应用，按 duration 降序 |
| topApps[].app | string | 应用名 |
| topApps[].duration | number | 使用时长（秒） |
| alerts | array | 告警列表（最多 10 条） |
| alerts[].type | string | 告警类型：`warning` / `info` |
| alerts[].text | string | 告警描述 |
| alerts[].time | string | 告警时间 |
| alerts[].icon | string | 图标颜色：`red` / `blue` / `orange` / `green` |
| lastUpdate | string | 最后更新时间 |

**Error 500:**

```json
{ "error": "错误信息" }
```

---

## Activities

### GET /api/activities

查询活动记录，支持按日期和应用筛选。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| date | string | 否 | 日期筛选，格式 `YYYY-MM-DD` |
| app | string | 否 | 应用名筛选（小写） |

**Response 200:**

```json
[
  {
    "id": 1,
    "date": "2026-04-24",
    "time": "09:00",
    "app": "code",
    "title": "Visual Studio Code",
    "duration": 3600,
    "state": 0,
    "parsed_at": "2026-04-24T09:00:00Z"
  }
]
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | number | 记录 ID |
| date | string | 日期 `YYYY-MM-DD` |
| time | string | 时间 `HH:mm` |
| app | string | 应用名（小写） |
| title | string | 窗口标题 |
| duration | number | 持续时长（秒） |
| state | number | 状态：`0`=活跃, `1`=活跃, `2`=AFK, `3`=锁屏 |
| parsed_at | string | 解析时间 |

---

### GET /api/activities/dates

获取所有有活动记录的日期。

**Query Parameters:** 无

**Response 200:**

```json
["2026-04-24", "2026-04-23", "2026-04-22"]
```

按日期降序排列。

---

### GET /api/activities/apps

获取应用列表，支持按日期筛选。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| date | string | 否 | 日期筛选，不传则返回所有应用 |

**Response 200:**

```json
["chrome", "code", "finder", "terminal"]
```

按应用名字母升序排列。

---

### GET /api/activities/stats

获取活动时间统计。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| date | string | 是 | 日期 `YYYY-MM-DD` |

**Response 200:**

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
    "chrome": 1800,
    "terminal": 600
  },
  "totalCount": 12
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| active / activeTime | number | 活跃时长（秒） |
| afk / afkTime | number | 离开时长（秒） |
| lock / lockTime | number | 锁屏时长（秒） |
| appTimes | object | 各应用使用时长（秒），key 为应用名 |
| totalCount | number | 活动记录总数 |

---

## Events

### GET /api/events

分页查询文件系统事件。

**Query Parameters:**

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| page | number | 否 | 1 | 页码 |
| limit | number | 否 | 50 | 每页数量 |
| type | string | 否 | - | 事件类型筛选：`add` / `change` / `unlink` / `addDir` / `unlinkDir` |
| search | string | 否 | - | 文件路径关键词搜索 |
| dateFrom | string | 否 | - | 起始时间（ISO 格式） |
| dateTo | string | 否 | - | 结束时间（ISO 格式） |

**Response 200:**

```json
{
  "rows": [
    {
      "id": 1,
      "timestamp": "2026-04-24T09:00:00Z",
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

| 字段 | 类型 | 说明 |
|------|------|------|
| rows | array | 事件记录列表，按 ID 降序 |
| total | number | 符合条件的总记录数 |
| page | number | 当前页码 |
| limit | number | 每页数量 |
| totalPages | number | 总页数 |

---

### GET /api/image/:id

获取事件关联的图片文件。

**Path Parameters:**

| 参数 | 类型 | 说明 |
|------|------|------|
| id | number | 事件 ID |

**Response:**

- **200**: 返回图片二进制流，Content-Type 根据文件扩展名自动设置（支持 `.png`, `.jpg`, `.jpeg`, `.gif`, `.bmp`, `.icns`）
- **404**: `Not found` — 事件不存在或非图片事件
- **404**: `File deleted` — 图片文件已删除
- **403**: `Forbidden` — 路径不合法

---

### GET /api/stats

获取事件统计汇总。

**Query Parameters:** 无

**Response 200:**

```json
{
  "total": 1500,
  "byType": [
    { "event_type": "add", "count": 800 },
    { "event_type": "change", "count": 500 },
    { "event_type": "unlink", "count": 200 }
  ],
  "byDate": [
    { "date": "2026-04-24", "count": 100 },
    { "date": "2026-04-23", "count": 85 }
  ]
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| total | number | 事件总数 |
| byType | array | 按事件类型统计，按数量降序 |
| byDate | array | 最近 30 天按日期统计，按日期降序 |

---

## Assets

### GET /api/software

获取已安装软件列表。

**Response 200:**

```json
[
  {
    "name": "Visual Studio Code",
    "bundleId": "com.microsoft.VSCode",
    "version": "1.90.0",
    "instPath": "/Applications/VSCode.app",
    "iconFile": "vscode.png",
    "isSystem": false,
    "unique": "vscode"
  }
]
```

| 字段 | 类型 | 说明 |
|------|------|------|
| name | string | 应用名 |
| bundleId | string | Bundle ID |
| version | string | 版本号 |
| instPath | string | 安装路径 |
| iconFile | string | 图标文件名 |
| isSystem | boolean | 是否为系统应用（安装路径以 `/System` 开头） |
| unique | string | 唯一标识 |

---

### GET /api/peers

获取局域网发现的网络设备列表。

**Response 200:**

```json
[
  { "id": "device1", "ip": "192.168.1.100", "mac": "AA:BB:CC:DD:EE:FF" },
  { "id": "device2", "ip": "192.168.1.101", "mac": "11:22:33:44:55:66" }
]
```

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string | 设备 ID |
| ip | string | IP 地址 |
| mac | string | MAC 地址 |

---

### GET /api/security

获取安全扫描结果。

**Response 200:**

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

| 字段 | 类型 | 说明 |
|------|------|------|
| weakPasswords | string \| null | 弱密码扫描结果 |
| antiRansomware | string \| null | 勒索病毒防护状态 |
| appUrlClasses | object \| null | 应用 URL 分类 |
| customAppstore | object \| null | 自定义应用商店 |
| licLimit | string \| null | 许可证限制 |
| whitePaths | array \| null | 白名单路径 |

---

### GET /api/resource

获取 gxtcm 相关进程的资源使用情况。

**Response 200:**

```json
{
  "processes": [
    { "pid": 1234, "cpu": 2.5, "mem": 1.8, "cmd": "/usr/local/bin/gxtcm" }
  ],
  "totalCpu": 2.5,
  "totalMem": 1.8,
  "connections": ["192.168.1.1:8080", "192.168.1.2:443"]
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| processes | array | 进程列表 |
| processes[].pid | number | 进程 ID |
| processes[].cpu | number | CPU 使用率（%） |
| processes[].mem | number | 内存使用率（%） |
| processes[].cmd | string | 命令路径 |
| totalCpu | number | 总 CPU 使用率 |
| totalMem | number | 总内存使用率 |
| connections | array | TCP 连接地址列表 |

---

## Screens

### GET /api/screens

获取屏幕录制列表。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| date | string | 否 | 日期筛选 `YYYY-MM-DD` |

**Response 200:**

```json
[
  {
    "date": "2026-04-24",
    "sessionId": "20260424090000",
    "time": "09:00:00",
    "jpg": "/usr/local/.gxtcm/largefile/cacheableData/2026-04-24/screen_record/20260424090000/thumb.jpg",
    "mp4": "/usr/local/.gxtcm/largefile/cacheableData/2026-04-24/screen_record/20260424090000/video.mp4",
    "jpgSize": 50000,
    "mp4Size": 2000000,
    "path": "/usr/local/.gxtcm/largefile/cacheableData/2026-04-24/screen_record/20260424090000"
  }
]
```

| 字段 | 类型 | 说明 |
|------|------|------|
| date | string | 日期 |
| sessionId | string | 会话 ID（时间戳格式） |
| time | string | 录制时间 `HH:mm:ss` |
| jpg | string \| null | 缩略图路径 |
| mp4 | string \| null | 视频文件路径 |
| jpgSize | number | 缩略图大小（字节） |
| mp4Size | number | 视频大小（字节） |
| path | string | 录制目录路径 |

---

### GET /api/screens/dates

获取屏幕录制按日期分组统计。

**Query Parameters:** 无

**Response 200:**

```json
[
  { "date": "2026-04-24", "count": 5 },
  { "date": "2026-04-23", "count": 3 }
]
```

按日期降序排列。

---

### GET /api/screen-file

获取屏幕录制文件（图片/视频流）。

**Query Parameters:**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| path | string | 是 | 文件路径，必须在 `/usr/local/.gxtcm/largefile/` 下 |

**Response:**

- **200**: 返回文件流，Content-Type 根据扩展名自动设置（支持 `.png`, `.jpg`, `.jpeg`, `.gif`, `.mp4`, `.mov`）
- **403**: `Forbidden` — 路径缺失或不在白名单目录下
- **404**: `File not found` — 文件不存在

**Response Headers:**

| Header | 说明 |
|--------|------|
| Content-Type | MIME 类型 |
| Content-Length | 文件大小 |
| Cache-Control | `public, max-age=3600` |

---

## 通用错误响应

所有接口在发生异常时返回：

```json
{ "error": "错误描述信息" }
```

HTTP 状态码为 `500`。
