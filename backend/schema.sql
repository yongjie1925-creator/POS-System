-- =====================================================
-- 满堂红点餐系统 · 数据库设计
-- 数据库: SQLite
-- =====================================================

PRAGMA foreign_keys = ON;

-- -----------------------------------------------------
-- 1. 系统配置表
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS config (
    key     TEXT PRIMARY KEY,   -- 配置项键名
    value   TEXT NOT NULL,      -- 配置项值
    remark  TEXT                -- 备注说明
);

INSERT INTO config VALUES ('restaurant_name', '满堂红',        '餐厅名称');
INSERT INTO config VALUES ('service_fee_rate','0.10',          '服务费比例');
INSERT INTO config VALUES ('currency',        '¥',            '货币符号');
INSERT INTO config VALUES ('address',         '北京市东城区东长安街1号', '地址');
INSERT INTO config VALUES ('phone',           '010-88888888', '联系电话');
INSERT INTO config VALUES ('business_hours',  '10:00-22:00',  '营业时间');
INSERT INTO config VALUES ('prepay_mode',     '1',            '先支付模式 1=开启');
INSERT INTO config VALUES ('auto_print',      '1',            '自动打印账单 1=开启');

-- -----------------------------------------------------
-- 2. 菜品分类表
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS category (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL UNIQUE,  -- 分类名称
    icon       TEXT    NOT NULL,         -- Emoji 图标
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

INSERT INTO category (name, icon, sort_order) VALUES ('招牌', '⭐', 1);
INSERT INTO category (name, icon, sort_order) VALUES ('热菜', '🔥', 2);
INSERT INTO category (name, icon, sort_order) VALUES ('汤',   '🥘', 3);
INSERT INTO category (name, icon, sort_order) VALUES ('点心', '🥟', 4);
INSERT INTO category (name, icon, sort_order) VALUES ('主食', '🍚', 5);
INSERT INTO category (name, icon, sort_order) VALUES ('饮品', '🍵', 6);

-- -----------------------------------------------------
-- 3. 菜品表
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS dish (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,           -- 菜品名称
    category_id INTEGER NOT NULL,           -- 所属分类
    price       REAL    NOT NULL,           -- 售价（元）
    cost        REAL    DEFAULT 0,          -- 成本价（元，用于利润统计）
    emoji       TEXT    NOT NULL DEFAULT '🍽️',
    description TEXT,                       -- 菜品描述
    tag         TEXT    DEFAULT '',         -- 标签：招牌/热销/新鲜/推荐/辣
    is_available INTEGER NOT NULL DEFAULT 1, -- 1=上架 0=下架
    created_at  TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
    FOREIGN KEY (category_id) REFERENCES category(id)
);

INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('北京烤鸭',   1, 198, '🦆', '经典挂炉烤制，皮脆肉嫩', '招牌');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('宫保鸡丁',   1, 58,  '🍗', '花生米香脆，辣而不燥',   '热销');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('东坡肉',     1, 88,  '🥩', '入口即化，肥而不腻',     '招牌');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('麻婆豆腐',   2, 38,  '🍲', '麻辣鲜香，豆腐嫩滑',     '辣');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('鱼香肉丝',   2, 45,  '🥢', '酸甜适口，开胃下饭',     '');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('干煸四季豆', 2, 36,  '🫑', '炒至焦香，蒜香浓郁',     '');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('清炒时蔬',   2, 28,  '🥬', '当日新鲜蔬菜',           '新鲜');
INSERT INTO dish (name, category_id, price, emoji, description, tag, is_available) VALUES ('回锅肉', 2, 52, '🥓', '川味经典，香辣下饭', '', 0);
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('佛跳墙',     3, 168, '🏺', '食材丰富，汤汁浓醇',     '招牌');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('西湖牛肉羹', 3, 48,  '🥣', '滑嫩细腻，清淡鲜美',     '');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('番茄蛋花汤', 3, 22,  '🍅', '酸甜可口，营养丰富',     '');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('小笼包',     4, 38,  '🥟', '薄皮大馅，蟹黄鲜美',     '热销');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('虾饺',       4, 42,  '🦐', '水晶皮透明，虾肉饱满',   '');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('叉烧酥',     4, 32,  '🥐', '酥皮层叠，叉烧香甜',     '');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('扬州炒饭',   5, 35,  '🍳', '蛋炒金黄，粒粒分明',     '');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('葱油拌面',   5, 28,  '🍜', '葱香四溢，清爽适口',     '推荐');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('铁观音',     6, 28,  '🍵', '清香型乌龙茶',           '');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('普洱茶',     6, 32,  '🫖', '陈年普洱，甘醇厚重',     '');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('鲜榨橙汁',   6, 25,  '🍊', '每日新鲜现榨',           '新鲜');
INSERT INTO dish (name, category_id, price, emoji, description, tag) VALUES ('杨枝甘露',   6, 35,  '🥭', '芒果椰浆，清甜解腻',     '热销');

-- -----------------------------------------------------
-- 4. 区域表
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS area (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL UNIQUE,  -- 区域名称
    sort_order INTEGER NOT NULL DEFAULT 0
);

INSERT INTO area (name, sort_order) VALUES ('大厅', 1);
INSERT INTO area (name, sort_order) VALUES ('包厢', 2);
INSERT INTO area (name, sort_order) VALUES ('露台', 3);

-- -----------------------------------------------------
-- 5. 桌台表
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS dining_table (
    id         TEXT    PRIMARY KEY,     -- 桌台编号，如 01, A1, T1
    area_id    INTEGER NOT NULL,        -- 所属区域
    seats      INTEGER NOT NULL,        -- 座位数
    icon       TEXT    NOT NULL DEFAULT '🪑',
    status     TEXT    NOT NULL DEFAULT 'empty'
                       CHECK(status IN ('empty','dining','waiting')),
    created_at TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
    FOREIGN KEY (area_id) REFERENCES area(id)
);

INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('01', 1, 4,  '🪑');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('02', 1, 4,  '🪑');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('03', 1, 6,  '🪑');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('04', 1, 2,  '🪑');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('05', 1, 4,  '🪑');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('06', 1, 8,  '🪑');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('07', 1, 4,  '🪑');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('08', 1, 6,  '🪑');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('A1', 2, 10, '🏮');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('A2', 2, 8,  '🏮');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('A3', 2, 12, '🏮');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('B1', 2, 6,  '🏮');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('B2', 2, 8,  '🏮');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('T1', 3, 2,  '🌿');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('T2', 3, 4,  '🌿');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('T3', 3, 4,  '🌿');
INSERT INTO dining_table (id, area_id, seats, icon) VALUES ('T4', 3, 2,  '🌿');

-- -----------------------------------------------------
-- 6. 订单表
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS "order" (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no      TEXT    NOT NULL UNIQUE,  -- 订单号，如 MTH20240101001
    table_id      TEXT    NOT NULL,         -- 桌台编号
    persons       INTEGER NOT NULL,         -- 用餐人数
    staff         TEXT,                     -- 服务员姓名
    remark        TEXT,                     -- 备注
    subtotal      REAL    NOT NULL DEFAULT 0, -- 菜品小计
    service_fee   REAL    NOT NULL DEFAULT 0, -- 服务费
    total         REAL    NOT NULL DEFAULT 0, -- 合计
    status        TEXT    NOT NULL DEFAULT 'unpaid'
                          CHECK(status IN ('unpaid','paid','cancelled')),
    pay_method    TEXT,                     -- 支付方式
    opened_at     TEXT    NOT NULL DEFAULT (datetime('now','localtime')), -- 开台时间
    paid_at       TEXT,                     -- 支付时间
    FOREIGN KEY (table_id) REFERENCES dining_table(id)
);

-- -----------------------------------------------------
-- 7. 订单明细表
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS order_item (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id   INTEGER NOT NULL,
    dish_id    INTEGER NOT NULL,
    dish_name  TEXT    NOT NULL,   -- 冗余存储，防止菜品改价后历史订单受影响
    unit_price REAL    NOT NULL,   -- 下单时的单价（快照）
    quantity   INTEGER NOT NULL DEFAULT 1,
    subtotal   REAL    NOT NULL,   -- unit_price × quantity
    FOREIGN KEY (order_id) REFERENCES "order"(id),
    FOREIGN KEY (dish_id)  REFERENCES dish(id)
);

-- -----------------------------------------------------
-- 8. 常用查询视图
-- -----------------------------------------------------

-- 今日营业概览
CREATE VIEW IF NOT EXISTS v_today_summary AS
SELECT
    COUNT(*)                          AS order_count,     -- 订单数
    COALESCE(SUM(total), 0)           AS total_revenue,   -- 总营收
    COALESCE(SUM(service_fee), 0)     AS total_service_fee,
    COALESCE(AVG(total), 0)           AS avg_order_value, -- 客单价
    COALESCE(SUM(persons), 0)         AS total_persons    -- 总用餐人数
FROM "order"
WHERE status = 'paid'
  AND date(paid_at) = date('now', 'localtime');

-- 菜品销量排行
CREATE VIEW IF NOT EXISTS v_dish_ranking AS
SELECT
    d.name,
    d.emoji,
    c.name          AS category,
    SUM(oi.quantity) AS total_qty,
    SUM(oi.subtotal) AS total_revenue
FROM order_item oi
JOIN dish d ON oi.dish_id = d.id
JOIN category c ON d.category_id = c.id
JOIN "order" o ON oi.order_id = o.id
WHERE o.status = 'paid'
GROUP BY d.id
ORDER BY total_qty DESC;

-- 桌台当前状态（含区域名）
CREATE VIEW IF NOT EXISTS v_table_status AS
SELECT
    t.id,
    t.seats,
    t.icon,
    t.status,
    a.name AS area,
    o.id          AS order_id,
    o.persons,
    o.staff,
    o.opened_at,
    o.total       AS current_amount
FROM dining_table t
JOIN area a ON t.area_id = a.id
LEFT JOIN "order" o ON o.table_id = t.id
                    AND o.status = 'unpaid'
ORDER BY a.sort_order, t.id;
