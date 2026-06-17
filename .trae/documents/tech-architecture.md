## 1. 架构设计

```mermaid
graph TB
    subgraph "前端层"
        A["React SPA<br/>TailwindCSS + Zustand"]
    end
    subgraph "后端层"
        B["Express.js API Server"]
        C["工位排期模块"]
        D["自动分配模块"]
        E["并行叫号模块"]
        F["负载均衡模块"]
    end
    subgraph "数据层"
        G["SQLite Database"]
        H["内存状态<br/>(窗口负载/叫号队列)"]
    end
    A -->|HTTP/REST| B
    B --> C
    B --> D
    B --> E
    B --> F
    C --> G
    D --> G
    E --> H
    F --> H
    F --> G
```

## 2. 技术说明
- 前端：React@18 + TailwindCSS@3 + Vite + Zustand
- 初始化工具：vite-init
- 后端：Express@4 + TypeScript (ESM)
- 数据库：SQLite (better-sqlite3)，内存状态管理叫号队列和窗口负载
- 模板选择：react-express-ts

## 3. 路由定义
| 路由 | 用途 |
|------|------|
| / | 仪表盘首页 - 今日概览、工位甘特图、前台负载图 |
| /appointments | 预约管理 - 新建预约、预约列表、分配结果 |
| /stations | 工位管理 - 工位CRUD、排期时间线 |
| /calling | 叫号管理 - 多窗口面板、负载均衡、跨窗口调剂 |
| /packages | 套餐管理 - 服务套餐CRUD |

## 4. API定义

### 4.1 工位管理
| 方法 | 路径 | 描述 | 请求体 | 响应 |
|------|------|------|--------|------|
| GET | /api/stations | 获取所有工位 | - | Station[] |
| POST | /api/stations | 创建工位 | CreateStationDTO | Station |
| PUT | /api/stations/:id | 更新工位 | UpdateStationDTO | Station |
| DELETE | /api/stations/:id | 删除工位 | - | { success: boolean } |
| GET | /api/stations/:id/schedule | 获取工位排期 | ?date=YYYY-MM-DD | ScheduleSlot[] |

### 4.2 预约管理
| 方法 | 路径 | 描述 | 请求体 | 响应 |
|------|------|------|--------|------|
| GET | /api/appointments | 获取预约列表 | ?status=&date= | Appointment[] |
| POST | /api/appointments | 创建预约(触发自动分配) | CreateAppointmentDTO | Appointment & AllocationResult |
| PUT | /api/appointments/:id | 更新预约 | UpdateAppointmentDTO | Appointment |
| PUT | /api/appointments/:id/assign | 手动调整工位分配 | { stationId } | Appointment |
| DELETE | /api/appointments/:id | 取消预约 | - | { success: boolean } |

### 4.3 自动分配
| 方法 | 路径 | 描述 | 请求体 | 响应 |
|------|------|------|--------|------|
| POST | /api/allocation/find-best | 查找最优工位 | { date, startTime, duration, stationType? } | AllocationResult |

### 4.4 叫号管理
| 方法 | 路径 | 描述 | 请求体 | 响应 |
|------|------|------|--------|------|
| GET | /api/calling/windows | 获取所有窗口状态 | - | WindowStatus[] |
| POST | /api/calling/checkin | 客人签到(触发负载均衡) | { appointmentId } | CheckinResult |
| POST | /api/calling/call-next | 叫下一位 | { windowId } | QueueEntry |
| POST | /api/calling/transfer | 跨窗口调剂 | { entryId, fromWindowId, toWindowId } | QueueEntry |
| GET | /api/calling/load-balance | 获取负载均衡建议 | - | LoadBalanceInfo |

### 4.5 套餐管理
| 方法 | 路径 | 描述 | 请求体 | 响应 |
|------|------|------|--------|------|
| GET | /api/packages | 获取所有套餐 | - | ServicePackage[] |
| POST | /api/packages | 创建套餐 | CreatePackageDTO | ServicePackage |
| PUT | /api/packages/:id | 更新套餐 | UpdatePackageDTO | ServicePackage |
| DELETE | /api/packages/:id | 删除套餐 | - | { success: boolean } |

### 4.6 仪表盘
| 方法 | 路径 | 描述 | 请求体 | 响应 |
|------|------|------|--------|------|
| GET | /api/dashboard/overview | 今日概览数据 | - | DashboardOverview |
| GET | /api/dashboard/station-timeline | 工位时间线 | ?date= | StationTimeline[] |
| GET | /api/dashboard/window-load | 前台窗口负载 | - | WindowLoad[] |

## 5. TypeScript类型定义

```typescript
type StationType = "bath" | "grooming" | "full"
type StationStatus = "available" | "occupied" | "maintenance"
type AppointmentStatus = "pending" | "checked_in" | "in_service" | "completed" | "cancelled"

interface Station {
  id: string
  name: string
  type: StationType
  status: StationStatus
  createdAt: string
}

interface ServicePackage {
  id: string
  name: string
  description: string
  duration: number
  price: number
  petType: "dog" | "cat" | "other"
  stationType: StationType
}

interface Appointment {
  id: string
  petName: string
  ownerName: string
  ownerPhone: string
  petType: "dog" | "cat" | "other"
  packageId: string
  stationId: string | null
  date: string
  startTime: string
  endTime: string
  status: AppointmentStatus
  queueNumber: number | null
  assignedWindowId: string | null
  createdAt: string
}

interface AllocationResult {
  stationId: string
  stationName: string
  compactnessScore: number
  reason: string
  alternatives: { stationId: string; score: number }[]
}

interface WindowStatus {
  id: string
  name: string
  currentEntry: QueueEntry | null
  queue: QueueEntry[]
  totalServed: number
}

interface QueueEntry {
  id: string
  appointmentId: string
  queueNumber: number
  petName: string
  ownerName: string
  packageName: string
  status: "waiting" | "calling" | "serving"
  joinedAt: string
}

interface LoadBalanceInfo {
  windows: { windowId: string; name: string; queueLength: number; servingCount: number; loadScore: number }[]
  recommendedWindowId: string
}

interface DashboardOverview {
  totalAppointments: number
  inServiceCount: number
  waitingCount: number
  availableStations: number
}

interface ScheduleSlot {
  appointmentId: string | null
  startTime: string
  endTime: string
  petName: string | null
  packageName: string | null
  status: "free" | "occupied"
}
```

## 6. 核心算法

### 6.1 空闲工位择优分配算法
目标：最小化工位时间碎片，使预约紧凑排列。

```
输入：日期、开始时间、持续时长、工位类型(可选)
1. 筛选该日期所有可用工位(状态=available，类型匹配)
2. 获取每个候选工位当天的排程
3. 对每个候选工位计算紧凑度分数：
   - 找到与新预约时间相邻的前后预约
   - score = 100 - gap_before(分钟) - gap_after(分钟)
   - 前后均有预约时 gap=0，得分最高
4. 按 score 降序排列，返回最优工位及备选
```

### 6.2 负载均衡算法
目标：将新到客人引导至最空闲的前台窗口。

```
输入：各窗口当前状态
1. 对每个窗口计算负载评分：
   - loadScore = queueLength * 3 + servingCount * 1
2. 按 loadScore 升序排列
3. 推荐第一个(最空闲)窗口
4. 如果存在窗口 loadScore 差值 > 阈值(如3)，建议从高负载窗口调剂
```

## 7. 数据模型

### 7.1 ER图

```mermaid
erDiagram
    Station {
        string id PK
        string name
        string type
        string status
        string createdAt
    }
    ServicePackage {
        string id PK
        string name
        string description
        int duration
        real price
        string petType
        string stationType
    }
    Appointment {
        string id PK
        string petName
        string ownerName
        string ownerPhone
        string petType
        string packageId FK
        string stationId FK
        string date
        string startTime
        string endTime
        string status
        int queueNumber
        string assignedWindowId
        string createdAt
    }
    ServiceWindow {
        string id PK
        string name
        int order
    }
    Station ||--o{ Appointment : "has"
    ServicePackage ||--o{ Appointment : "used_in"
    ServiceWindow ||--o{ Appointment : "assigned_to"
```

### 7.2 数据定义语言

```sql
CREATE TABLE stations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('bath', 'grooming', 'full')),
  status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'occupied', 'maintenance')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE service_packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  duration INTEGER NOT NULL,
  price REAL NOT NULL,
  pet_type TEXT NOT NULL CHECK(pet_type IN ('dog', 'cat', 'other')),
  station_type TEXT NOT NULL CHECK(station_type IN ('bath', 'grooming', 'full')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE appointments (
  id TEXT PRIMARY KEY,
  pet_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  owner_phone TEXT NOT NULL,
  pet_type TEXT NOT NULL CHECK(pet_type IN ('dog', 'cat', 'other')),
  package_id TEXT NOT NULL REFERENCES service_packages(id),
  station_id TEXT REFERENCES stations(id),
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'checked_in', 'in_service', 'completed', 'cancelled')),
  queue_number INTEGER,
  assigned_window_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE service_windows (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  window_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_appointments_date ON appointments(date);
CREATE INDEX idx_appointments_station_date ON appointments(station_id, date);
CREATE INDEX idx_appointments_status ON appointments(status);
```

### 7.3 初始数据

```sql
INSERT INTO stations (id, name, type, status) VALUES
  ('s1', '1号洗浴台', 'bath', 'available'),
  ('s2', '2号洗浴台', 'bath', 'available'),
  ('s3', '1号美容台', 'grooming', 'available'),
  ('s4', '2号美容台', 'grooming', 'available'),
  ('s5', '综合服务台', 'full', 'available');

INSERT INTO service_packages (id, name, description, duration, price, pet_type, station_type) VALUES
  ('p1', '基础洗浴', '含洗澡、吹干、梳毛', 60, 128, 'dog', 'bath'),
  ('p2', '精致美容', '含造型修剪、指甲护理', 90, 258, 'dog', 'grooming'),
  ('p3', '全套护理', '含洗浴+美容+SPA', 120, 388, 'dog', 'full'),
  ('p4', '猫咪洗浴', '含洗澡、吹干、梳毛(猫专用)', 45, 108, 'cat', 'bath'),
  ('p5', '猫咪美容', '含修剪+护理', 60, 198, 'cat', 'grooming');

INSERT INTO service_windows (id, name, window_order) VALUES
  ('w1', '前台A', 1),
  ('w2', '前台B', 2),
  ('w3', '前台C', 3);
```
