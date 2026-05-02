# 满堂红点餐系统

中餐厅桌面端点餐管理系统，前后端完整实现。

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | HTML5 + CSS3 + 原生 JavaScript |
| 后端 | Python 3.8+ / Flask |
| 数据库 | SQLite（内置，无需安装） |

---

## 目录结构

```
mantanghong/
├── frontend/
│   ├── index.html       # 页面结构
│   ├── style.css        # 样式
│   └── app.js           # 前端逻辑（调用 /api/* 接口）
├── backend/
│   ├── schema.sql       # 数据库建表脚本（首次启动自动执行）
│   ├── db.py            # 数据库操作层
│   └── server.py        # Flask API 服务 + 静态文件托管
└── README.md
```

---

## 快速启动

### 1. 安装依赖

```bash
pip install flask
```

### 2. 启动服务

```bash
cd backend
python server.py
```

首次启动会自动创建 `restaurant.db` 并写入初始数据（菜品、桌台、配置等）。

### 3. 打开浏览器

```
http://localhost:5000
```

---

## API 接口一览

### 系统配置
| 方法 | 路径 | 说明 |
|------|------|------|
| GET  | /api/config | 获取所有配置 |
| PUT  | /api/config | 批量更新配置 |

### 分类
| 方法 | 路径 | 说明 |
|------|------|------|
| GET    | /api/categories | 获取所有分类 |
| POST   | /api/categories | 新增分类 |
| PUT    | /api/categories/:id | 编辑分类 |
| DELETE | /api/categories/:id | 删除分类 |

### 菜品
| 方法 | 路径 | 说明 |
|------|------|------|
| GET    | /api/dishes | 获取菜品列表（?available=1 只看上架）|
| POST   | /api/dishes | 新增菜品 |
| PUT    | /api/dishes/:id | 编辑菜品 |
| POST   | /api/dishes/:id/toggle | 上架/下架切换 |
| DELETE | /api/dishes/:id | 删除菜品 |

### 桌台
| 方法 | 路径 | 说明 |
|------|------|------|
| GET    | /api/tables | 获取所有桌台及状态 |
| POST   | /api/tables | 新增桌台 |
| PUT    | /api/tables/:id | 编辑桌台 |
| POST   | /api/tables/:id/reset | 重置为空闲 |
| DELETE | /api/tables/:id | 删除桌台 |

### 订单
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/orders | 开台，创建订单 |
| POST | /api/orders/:id/items | 提交点餐明细 |
| GET  | /api/orders/:id | 查看订单详情 |
| POST | /api/orders/:id/pay | 结账支付 |

### 营业统计
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/stats/today | 今日营收概览 |
| GET | /api/stats/dishes | 菜品销量排行 |
| GET | /api/stats/revenue | 近 N 天每日营收 |

---

## 数据库说明

数据库文件位于 `backend/restaurant.db`，SQLite 格式，可用以下工具查看：
- [DB Browser for SQLite](https://sqlitebrowser.org/)（推荐，免费图形界面）
- 命令行：`sqlite3 backend/restaurant.db`

### 核心表结构

```
config          系统配置（键值对）
category        菜品分类
dish            菜品（含成本价）
area            桌台区域
dining_table    桌台
order           订单主表
order_item      订单明细（价格快照）
```

### 内置视图

```
v_today_summary   今日营业概览
v_dish_ranking    菜品销量排行
v_table_status    桌台实时状态（含区域、当前订单信息）
```

---

## 后续扩展建议

| 需求 | 建议方案 |
|------|----------|
| 多设备同时使用 | 将服务部署到局域网服务器，各收银台访问同一 IP |
| 数据备份 | 定期复制 `restaurant.db` 文件即可 |
| 换用 MySQL | 修改 `db.py` 中的连接方式，SQL 语法基本兼容 |
| 用户权限 | 在 `server.py` 加 Flask-Login 或 JWT 鉴权 |
| 厨房打印 | 在 `pay_order` 后调用打印机 SDK |
