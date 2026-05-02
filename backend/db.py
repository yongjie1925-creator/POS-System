"""
满堂红点餐系统 · 数据库操作层
Database Access Layer

依赖: Python 3.8+, 标准库 sqlite3（无需额外安装）
用法:
    from db import Database
    db = Database()
    dishes = db.get_all_dishes()
"""

import sqlite3
import os
import random
from datetime import datetime
from typing import Any

DB_PATH = os.path.join(os.path.dirname(__file__), 'restaurant.db')
SCHEMA_PATH = os.path.join(os.path.dirname(__file__), 'schema.sql')


class Database:
    def __init__(self, db_path: str = DB_PATH):
        self.db_path = db_path
        self._init_db()

    # --------------------------------------------------
    # 内部工具
    # --------------------------------------------------
    def _connect(self):
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row          # 结果以字典形式访问
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    def _init_db(self):
        """首次运行时建表并写入初始数据"""
        if not os.path.exists(self.db_path):
            with open(SCHEMA_PATH, 'r', encoding='utf-8') as f:
                sql = f.read()
            conn = self._connect()
            conn.executescript(sql)
            conn.commit()
            conn.close()
            print(f"[DB] 数据库已初始化：{self.db_path}")

    def _query(self, sql: str, params: tuple = ()) -> list[dict]:
        conn = self._connect()
        rows = conn.execute(sql, params).fetchall()
        conn.close()
        return [dict(r) for r in rows]

    def _execute(self, sql: str, params: tuple = ()) -> int:
        """执行写操作，返回 lastrowid"""
        conn = self._connect()
        cur = conn.execute(sql, params)
        conn.commit()
        last_id = cur.lastrowid
        conn.close()
        return last_id

    # --------------------------------------------------
    # 系统配置
    # --------------------------------------------------
    def get_config(self) -> dict:
        """返回所有配置项，格式：{ key: value }"""
        rows = self._query("SELECT key, value FROM config")
        return {r['key']: r['value'] for r in rows}

    def set_config(self, key: str, value: str):
        self._execute(
            "INSERT INTO config(key,value) VALUES(?,?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (key, value)
        )

    # --------------------------------------------------
    # 分类
    # --------------------------------------------------
    def get_all_categories(self) -> list[dict]:
        return self._query("SELECT * FROM category ORDER BY sort_order")

    def add_category(self, name: str, icon: str, sort_order: int) -> int:
        return self._execute(
            "INSERT INTO category(name,icon,sort_order) VALUES(?,?,?)",
            (name, icon, sort_order)
        )

    def update_category(self, cat_id: int, name: str, icon: str, sort_order: int):
        self._execute(
            "UPDATE category SET name=?,icon=?,sort_order=? WHERE id=?",
            (name, icon, sort_order, cat_id)
        )

    def delete_category(self, cat_id: int):
        row = self._query("SELECT COUNT(*) AS cnt FROM dish WHERE category_id=?", (cat_id,))
        if row and row[0]['cnt'] > 0:
            raise ValueError(f"该分类下还有{row[0]['cnt']}道菜品，无法删除")
        self._execute("DELETE FROM category WHERE id=?", (cat_id,))

    # --------------------------------------------------
    # 菜品
    # --------------------------------------------------
    def get_all_dishes(self) -> list[dict]:
        return self._query("""
            SELECT d.*, c.name AS category_name, c.icon AS category_icon
            FROM dish d
            JOIN category c ON d.category_id = c.id
            ORDER BY c.sort_order, d.id
        """)

    def get_available_dishes(self) -> list[dict]:
        return self._query("""
            SELECT d.*, c.name AS category_name
            FROM dish d
            JOIN category c ON d.category_id = c.id
            WHERE d.is_available = 1
            ORDER BY c.sort_order, d.id
        """)

    def add_dish(self, name: str, category_id: int, price: float,
                 emoji: str = '🍽️', description: str = '',
                 tag: str = '', cost: float = 0) -> int:
        return self._execute(
            "INSERT INTO dish(name,category_id,price,emoji,description,tag,cost) "
            "VALUES(?,?,?,?,?,?,?)",
            (name, category_id, price, emoji, description, tag, cost)
        )

    def update_dish(self, dish_id: int, **kwargs):
        allowed = {'name', 'category_id', 'price', 'emoji',
                   'description', 'tag', 'cost', 'is_available'}
        fields = {k: v for k, v in kwargs.items() if k in allowed}
        if not fields:
            return
        sets = ', '.join(f"{k}=?" for k in fields)
        self._execute(
            f"UPDATE dish SET {sets} WHERE id=?",
            (*fields.values(), dish_id)
        )

    def toggle_dish(self, dish_id: int):
        self._execute(
            "UPDATE dish SET is_available = 1 - is_available WHERE id=?",
            (dish_id,)
        )

    def delete_dish(self, dish_id: int):
        self._execute("DELETE FROM dish WHERE id=?", (dish_id,))

    # --------------------------------------------------
    # 区域
    # --------------------------------------------------
    def get_all_areas(self) -> list[dict]:
        return self._query("SELECT * FROM area ORDER BY sort_order")

    # --------------------------------------------------
    # 桌台
    # --------------------------------------------------
    def get_all_tables(self) -> list[dict]:
        return self._query("""
            SELECT * FROM v_table_status
        """)

    def add_table(self, table_id: str, area_id: int, seats: int, icon: str = '🪑'):
        self._execute(
            "INSERT INTO dining_table(id,area_id,seats,icon) VALUES(?,?,?,?)",
            (table_id, area_id, seats, icon)
        )

    def update_table(self, table_id: str, area_id: int, seats: int, icon: str):
        self._execute(
            "UPDATE dining_table SET area_id=?,seats=?,icon=? WHERE id=?",
            (area_id, seats, icon, table_id)
        )

    def set_table_status(self, table_id: str, status: str):
        self._execute(
            "UPDATE dining_table SET status=? WHERE id=?",
            (status, table_id)
        )

    def delete_table(self, table_id: str):
        self._execute("DELETE FROM dining_table WHERE id=?", (table_id,))

    # --------------------------------------------------
    # 订单
    # --------------------------------------------------
    def _gen_order_no(self) -> str:
        now = datetime.now().strftime('%Y%m%d%H%M%S')
        suffix = str(random.randint(1000, 9999))
        return f"MTH{now}{suffix}"

    def create_order(self, table_id: str, persons: int,
                     staff: str = '', remark: str = '') -> int:
        """开台，创建订单，返回 order_id"""
        order_no = self._gen_order_no()
        order_id = self._execute(
            "INSERT INTO \"order\"(order_no,table_id,persons,staff,remark) "
            "VALUES(?,?,?,?,?)",
            (order_no, table_id, persons, staff, remark)
        )
        self.set_table_status(table_id, 'dining')
        return order_id

    def add_order_items(self, order_id: int, items: list[dict]):
        """
        items 格式：[{ dish_id, dish_name, unit_price, quantity }, ...]
        """
        conn = self._connect()
        for item in items:
            subtotal = item['unit_price'] * item['quantity']
            conn.execute(
                "INSERT INTO order_item(order_id,dish_id,dish_name,unit_price,quantity,subtotal) "
                "VALUES(?,?,?,?,?,?)",
                (order_id, item['dish_id'], item['dish_name'],
                 item['unit_price'], item['quantity'], subtotal)
            )
        conn.commit()
        conn.close()

    def get_order(self, order_id: int) -> dict | None:
        rows = self._query('SELECT * FROM "order" WHERE id=?', (order_id,))
        return rows[0] if rows else None

    def get_order_items(self, order_id: int) -> list[dict]:
        return self._query(
            "SELECT * FROM order_item WHERE order_id=?", (order_id,)
        )

    def pay_order(self, order_id: int, subtotal: float,
                  service_fee: float, total: float, pay_method: str):
        """结账，更新订单状态，并将桌台置为待结账"""
        conn = self._connect()
        now = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        conn.execute(
            'UPDATE "order" SET status=?,subtotal=?,service_fee=?,total=?,'
            'pay_method=?,paid_at=? WHERE id=?',
            ('paid', subtotal, service_fee, total, pay_method, now, order_id)
        )
        # 获取桌台 id 并更新状态
        row = conn.execute(
            'SELECT table_id FROM "order" WHERE id=?', (order_id,)
        ).fetchone()
        if row:
            conn.execute(
                "UPDATE dining_table SET status='waiting' WHERE id=?",
                (row['table_id'],)
            )
        conn.commit()
        conn.close()

    def reset_table(self, table_id: str):
        """桌台结账完毕，重置为空闲"""
        self.set_table_status(table_id, 'empty')

    # --------------------------------------------------
    # 营业统计
    # --------------------------------------------------
    def today_summary(self) -> dict:
        rows = self._query("SELECT * FROM v_today_summary")
        return rows[0] if rows else {}

    def dish_ranking(self, limit: int = 10) -> list[dict]:
        return self._query(
            "SELECT * FROM v_dish_ranking LIMIT ?", (limit,)
        )

    def revenue_by_day(self, days: int = 30) -> list[dict]:
        """最近 N 天每日营收"""
        return self._query("""
            SELECT date(paid_at) AS day,
                   COUNT(*)      AS order_count,
                   SUM(total)    AS revenue
            FROM "order"
            WHERE status = 'paid'
              AND paid_at >= date('now', ?, 'localtime')
            GROUP BY day
            ORDER BY day
        """, (f'-{days} days',))


# --------------------------------------------------
# 简单测试入口
# --------------------------------------------------
if __name__ == '__main__':
    db = Database()

    print("\n===== 系统配置 =====")
    for k, v in db.get_config().items():
        print(f"  {k}: {v}")

    print("\n===== 所有分类 =====")
    for c in db.get_all_categories():
        print(f"  {c['icon']} {c['name']}  (排序:{c['sort_order']})")

    print("\n===== 菜品列表（前5条）=====")
    for d in db.get_available_dishes()[:5]:
        print(f"  {d['emoji']} {d['name']}  ¥{d['price']}  [{d['category_name']}]")

    print("\n===== 桌台状态 =====")
    for t in db.get_all_tables():
        print(f"  {t['icon']} {t['id']}号  {t['area']}  {t['seats']}人  状态:{t['status']}")

    print("\n===== 模拟一笔完整订单 =====")
    oid = db.create_order('01', persons=2, staff='小红', remark='少辣')
    print(f"  开台成功，order_id={oid}")

    dishes = db.get_available_dishes()
    items = [
        {'dish_id': dishes[0]['id'], 'dish_name': dishes[0]['name'],
         'unit_price': dishes[0]['price'], 'quantity': 1},
        {'dish_id': dishes[3]['id'], 'dish_name': dishes[3]['name'],
         'unit_price': dishes[3]['price'], 'quantity': 2},
    ]
    db.add_order_items(oid, items)
    print(f"  已添加 {len(items)} 道菜品")

    sub = sum(i['unit_price'] * i['quantity'] for i in items)
    fee = round(sub * 0.1, 2)
    db.pay_order(oid, subtotal=sub, service_fee=fee,
                 total=sub + fee, pay_method='微信支付')
    print(f"  支付成功，小计¥{sub}  服务费¥{fee}  合计¥{sub+fee}")

    print("\n===== 今日营业概览 =====")
    s = db.today_summary()
    print(f"  订单数: {s['order_count']}  总营收: ¥{s['total_revenue']:.2f}  客单价: ¥{s['avg_order_value']:.2f}")

    print("\n===== 菜品销量排行 =====")
    for r in db.dish_ranking(5):
        print(f"  {r['emoji']} {r['name']}  售出{r['total_qty']}份  ¥{r['total_revenue']:.2f}")
