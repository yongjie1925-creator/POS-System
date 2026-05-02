"""
满堂红点餐系统 · Flask API 服务
================================
启动方式：
    pip install flask
    python server.py

环境变量：
    ADMIN_TOKEN  管理后台鉴权密钥（不设置则跳过鉴权）
    FLASK_DEBUG  调试模式，默认 0

默认访问：http://localhost:5000
前端静态文件由 Flask 直接托管，无需单独起服务。
"""

import os
import sys
from functools import wraps

from flask import Flask, jsonify, request, send_from_directory

# 将 backend 目录加入路径，方便导入 db.py
sys.path.insert(0, os.path.dirname(__file__))
from db import Database

# ── 路径配置 ──────────────────────────────────────────
BASE_DIR     = os.path.dirname(os.path.dirname(__file__))   # 项目根目录
FRONTEND_DIR = os.path.join(BASE_DIR, 'frontend')

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path='')
db  = Database()

ADMIN_TOKEN = os.environ.get('ADMIN_TOKEN', '')


# ── 鉴权装饰器 ──────────────────────────────────────
def admin_required(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        if ADMIN_TOKEN:
            token = request.headers.get('X-Admin-Token', '')
            if token != ADMIN_TOKEN:
                return jsonify({'error': 'unauthorized'}), 401
        return f(*args, **kwargs)
    return wrapper


# ════════════════════════════════════════════════════════
# 前端托管
# ════════════════════════════════════════════════════════

@app.route('/')
def index():
    return send_from_directory(FRONTEND_DIR, 'index.html')


# ════════════════════════════════════════════════════════
# 系统配置
# ════════════════════════════════════════════════════════

@app.route('/api/config', methods=['GET'])
def get_config():
    return jsonify(db.get_config())


@app.route('/api/config', methods=['PUT'])
@admin_required
def update_config():
    data = request.json or {}
    for key, value in data.items():
        db.set_config(key, str(value))
    return jsonify({'ok': True})


# ════════════════════════════════════════════════════════
# 分类
# ════════════════════════════════════════════════════════

@app.route('/api/categories', methods=['GET'])
def get_categories():
    return jsonify(db.get_all_categories())


@app.route('/api/categories', methods=['POST'])
@admin_required
def add_category():
    d = request.json
    cat_id = db.add_category(d['name'], d['icon'], d.get('sort_order', 99))
    return jsonify({'ok': True, 'id': cat_id}), 201


@app.route('/api/categories/<int:cat_id>', methods=['PUT'])
@admin_required
def update_category(cat_id):
    d = request.json
    db.update_category(cat_id, d['name'], d['icon'], d.get('sort_order', 99))
    return jsonify({'ok': True})


@app.route('/api/categories/<int:cat_id>', methods=['DELETE'])
@admin_required
def delete_category(cat_id):
    try:
        db.delete_category(cat_id)
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    return jsonify({'ok': True})


# ════════════════════════════════════════════════════════
# 菜品
# ════════════════════════════════════════════════════════

@app.route('/api/dishes', methods=['GET'])
def get_dishes():
    available_only = request.args.get('available') == '1'
    dishes = db.get_available_dishes() if available_only else db.get_all_dishes()
    return jsonify(dishes)


@app.route('/api/dishes', methods=['POST'])
@admin_required
def add_dish():
    d = request.json
    dish_id = db.add_dish(
        name=d['name'], category_id=d['category_id'], price=d['price'],
        emoji=d.get('emoji', '🍽️'), description=d.get('description', ''),
        tag=d.get('tag', ''), cost=d.get('cost', 0)
    )
    return jsonify({'ok': True, 'id': dish_id}), 201


@app.route('/api/dishes/<int:dish_id>', methods=['PUT'])
@admin_required
def update_dish(dish_id):
    db.update_dish(dish_id, **request.json)
    return jsonify({'ok': True})


@app.route('/api/dishes/<int:dish_id>/toggle', methods=['POST'])
@admin_required
def toggle_dish(dish_id):
    db.toggle_dish(dish_id)
    return jsonify({'ok': True})


@app.route('/api/dishes/<int:dish_id>', methods=['DELETE'])
@admin_required
def delete_dish(dish_id):
    db.delete_dish(dish_id)
    return jsonify({'ok': True})


# ════════════════════════════════════════════════════════
# 区域
# ════════════════════════════════════════════════════════

@app.route('/api/areas', methods=['GET'])
def get_areas():
    return jsonify(db.get_all_areas())


# ════════════════════════════════════════════════════════
# 桌台
# ════════════════════════════════════════════════════════

@app.route('/api/tables', methods=['GET'])
def get_tables():
    return jsonify(db.get_all_tables())


@app.route('/api/tables', methods=['POST'])
@admin_required
def add_table():
    d = request.json
    db.add_table(d['id'], d['area_id'], d['seats'], d.get('icon', '🪑'))
    return jsonify({'ok': True}), 201


@app.route('/api/tables/<table_id>', methods=['PUT'])
@admin_required
def update_table(table_id):
    d = request.json
    db.update_table(table_id, d['area_id'], d['seats'], d.get('icon', '🪑'))
    return jsonify({'ok': True})


@app.route('/api/tables/<table_id>/reset', methods=['POST'])
@admin_required
def reset_table(table_id):
    db.reset_table(table_id)
    return jsonify({'ok': True})


@app.route('/api/tables/<table_id>', methods=['DELETE'])
@admin_required
def delete_table(table_id):
    db.delete_table(table_id)
    return jsonify({'ok': True})


# ════════════════════════════════════════════════════════
# 订单
# ════════════════════════════════════════════════════════

@app.route('/api/orders', methods=['POST'])
def create_order():
    """开台，创建订单"""
    d = request.json
    order_id = db.create_order(
        table_id=d['table_id'],
        persons=d['persons'],
        staff=d.get('staff', ''),
        remark=d.get('remark', '')
    )
    return jsonify({'ok': True, 'order_id': order_id}), 201


@app.route('/api/orders/<int:order_id>/items', methods=['POST'])
def add_items(order_id):
    """添加点餐明细"""
    items = request.json.get('items', [])
    db.add_order_items(order_id, items)
    return jsonify({'ok': True})


@app.route('/api/orders/<int:order_id>', methods=['GET'])
def get_order(order_id):
    order = db.get_order(order_id)
    if not order:
        return jsonify({'error': 'not found'}), 404
    order['items'] = db.get_order_items(order_id)
    return jsonify(order)


@app.route('/api/orders/<int:order_id>/pay', methods=['POST'])
def pay_order(order_id):
    """结账"""
    d = request.json
    db.pay_order(
        order_id=order_id,
        subtotal=d['subtotal'],
        service_fee=d['service_fee'],
        total=d['total'],
        pay_method=d['pay_method']
    )
    return jsonify({'ok': True})


# ════════════════════════════════════════════════════════
# 营业统计
# ════════════════════════════════════════════════════════

@app.route('/api/stats/today', methods=['GET'])
def today_stats():
    return jsonify(db.today_summary())


@app.route('/api/stats/dishes', methods=['GET'])
def dish_stats():
    limit = int(request.args.get('limit', 10))
    return jsonify(db.dish_ranking(limit))


@app.route('/api/stats/revenue', methods=['GET'])
def revenue_stats():
    days = int(request.args.get('days', 30))
    return jsonify(db.revenue_by_day(days))


# ════════════════════════════════════════════════════════
# 启动
# ════════════════════════════════════════════════════════

if __name__ == '__main__':
    debug = os.environ.get('FLASK_DEBUG', '0') == '1'
    port  = int(os.environ.get('PORT', 5000))
    print("=" * 48)
    print("  满堂红点餐系统")
    print(f"  http://localhost:{port}")
    if ADMIN_TOKEN:
        print(f"  管理后台鉴权已启用")
    print("=" * 48)
    app.run(host='0.0.0.0', port=port, debug=debug)
