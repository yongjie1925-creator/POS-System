/**
 * 满堂红点餐系统 · 前端逻辑
 * 数据来源：Flask API（/api/*）
 */

'use strict';

// ============================================================
// 1. 全局状态
// ============================================================

var config         = {};
var categories     = [];
var menu           = [];
var tables         = [];
var areas          = [];

var cart            = {};
var currentCat      = '全部';
var isPaid          = false;
var currentArea     = '全部';
var selectedTable   = null;
var selectedPersons = 0;
var currentOrderId  = null;

var editingDishId      = null;
var editingTableOrigId = null;
var editingCatId       = null;

var tagMap = { '招牌':'tag-hot','热销':'tag-hot','辣':'tag-hot','新鲜':'tag-rec','推荐':'tag-rec','':'tag-new' };

// ============================================================
// 2. API 工具
// ============================================================

var adminToken = sessionStorage.getItem('adminToken') || '';

async function api(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (adminToken) opts.headers['X-Admin-Token'] = adminToken;
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  if (res.status === 401) { alert('鉴权失败，请重新输入管理密码'); adminToken = ''; sessionStorage.removeItem('adminToken'); throw new Error('unauthorized'); }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `${method} ${path} → ${res.status}`);
  }
  return res.json();
}
const GET    = p    => api('GET',    p);
const POST   = (p,b)=> api('POST',   p, b);
const PUT    = (p,b)=> api('PUT',    p, b);
const DEL    = p    => api('DELETE', p);

// ============================================================
// 3. 初始化
// ============================================================

async function loadAll() {
  try {
    [config, categories, menu, tables, areas] = await Promise.all([
      GET('/api/config'),
      GET('/api/categories'),
      GET('/api/dishes'),
      GET('/api/tables'),
      GET('/api/areas'),
    ]);
    renderTableGrid();
  } catch(e) {
    alert('无法连接后端，请确认 server.py 已启动\n\n' + e.message);
  }
}

// ============================================================
// 4. 时钟
// ============================================================

function updateClocks() {
  const now = new Date();
  const hm  = now.getHours().toString().padStart(2,'0') + ':' + now.getMinutes().toString().padStart(2,'0');
  const days = ['周日','周一','周二','周三','周四','周五','周六'];
  const ds  = (now.getMonth()+1) + '月' + now.getDate() + '日 ' + days[now.getDay()];
  ['tsClock','orderClock'].forEach(id => { const el = document.getElementById(id); if(el) el.textContent = hm; });
  const d = document.getElementById('tsDate'); if(d) d.textContent = ds;
}

// ============================================================
// 5. 页面导航
// ============================================================

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function goTableSelect() {
  if (Object.keys(cart).length > 0 && !isPaid) {
    if (!confirm('返回选台页将清空当前订单，确认返回？')) return;
  }
  Object.keys(cart).forEach(k => delete cart[k]);
  isPaid = false; currentOrderId = null;
  selectedTable = null; selectedPersons = 0;
  document.getElementById('orderList').innerHTML = '<div class="empty-state"><div class="empty-icon">🍽️</div><div class="empty-text">还没有选择菜品<br>请从左侧菜单添加</div></div>';
  document.getElementById('orderCount').textContent = '0件';
  document.getElementById('sumQty').textContent = '0件';
  document.getElementById('sumSub').textContent = (config.currency||'¥') + '0.00';
  document.getElementById('sumFee').textContent = (config.currency||'¥') + '0.00';
  document.getElementById('sumTotal').textContent = (config.currency||'¥') + '0.00';
  GET('/api/tables').then(d => { tables = d; renderTableGrid(); });
  showPage('pageTableSelect');
}

async function goAdmin() {
  // 如果没有缓存 token，弹窗输入
  if (!adminToken) {
    var token = prompt('请输入管理密码（留空跳过）：');
    if (token !== null) {
      adminToken = token;
      if (token) sessionStorage.setItem('adminToken', token);
    }
  }
  try {
    [menu, tables, categories] = await Promise.all([
      GET('/api/dishes'), GET('/api/tables'), GET('/api/categories')
    ]);
  } catch(e) { return; }
  renderAdminDish(); renderAdminTable(); renderAdminCat();
  showPage('pageAdmin');
}

function closeModal(id) { document.getElementById(id).classList.remove('show'); }

// ============================================================
// 6. 选台页
// ============================================================

function getDiningTime(opened_at) {
  if (!opened_at) return '';
  const m = Math.floor((Date.now() - new Date(opened_at).getTime()) / 60000);
  return m < 60 ? m + '分钟' : Math.floor(m/60) + '小时' + (m%60) + '分';
}

function buildAreaTabs() {
  const names = ['全部', ...areas.map(a => a.name)];
  document.getElementById('areaTabs').innerHTML = names.map((a,i) =>
    `<div class="area-tab${i===0?' active':''}" onclick="switchArea(this,'${a}')">${a==='全部'?'全部区域':a}</div>`
  ).join('');
}

function renderTableGrid() {
  buildAreaTabs();
  const filtered = currentArea === '全部' ? tables : tables.filter(t => t.area === currentArea);
  const sl = { empty:'空闲', dining:'用餐中', waiting:'待结账' };
  const cur = config.currency || '¥';
  document.getElementById('tableGrid').innerHTML = filtered.map(t => {
    const extra = t.status !== 'empty'
      ? `<div class="tc-extra">👤${t.persons}人 · ⏱${getDiningTime(t.opened_at)}<br>服务员：${t.staff||'—'}<br><span class="tc-amount">${cur}${(t.current_amount||0).toFixed(2)}</span></div>`
      : '';
    const click = t.status === 'empty' ? `onclick="openTableDialog('${t.id}')"` : '';
    const bc = t.status==='empty'?'badge-green':t.status==='dining'?'badge-gold':'badge-red';
    return `<div class="table-card ${t.status}" ${click}>
      <div class="tc-icon">${t.icon}</div>
      <div class="tc-num">${t.id}号</div>
      <div class="tc-seats">🪑 ${t.seats}人桌 · ${t.area}</div>
      <span class="badge ${bc}">${sl[t.status]}</span>
      ${extra}
    </div>`;
  }).join('');
}

function switchArea(el, area) {
  document.querySelectorAll('.area-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  currentArea = area;
  renderTableGrid();
}

// ============================================================
// 7. 开台
// ============================================================

function openTableDialog(tableId) {
  selectedTable = tables.find(t => t.id === tableId);
  selectedPersons = 0;
  document.getElementById('otmNum').textContent   = tableId + '号桌';
  document.getElementById('otmSeats').textContent = selectedTable.seats + '人桌 · ' + selectedTable.area;
  let html = '';
  for (let i = 1; i <= selectedTable.seats; i++)
    html += `<button class="person-btn" onclick="selectPersons(this,${i})">${i}</button>`;
  document.getElementById('personSelector').innerHTML = html;
  document.getElementById('openTableModal').classList.add('show');
}

function selectPersons(el, n) {
  selectedPersons = n;
  document.querySelectorAll('.person-btn').forEach(b => b.classList.remove('selected'));
  el.classList.add('selected');
}

async function confirmOpenTable() {
  if (!selectedPersons) { alert('请选择用餐人数'); return; }
  const staff  = document.getElementById('staffInput').value.trim() || '未指定';
  const remark = document.getElementById('openRemark').value.trim();
  try {
    const res = await POST('/api/orders', { table_id: selectedTable.id, persons: selectedPersons, staff, remark });
    currentOrderId = res.order_id;
    closeModal('openTableModal');
    document.getElementById('hdrTableNum').textContent = selectedTable.id;
    document.getElementById('hdrArea').textContent     = selectedTable.area;
    document.getElementById('hdrPersons').textContent  = selectedPersons + '人';
    document.getElementById('hdrStaff').textContent    = staff;
    currentCat = '全部';
    renderCatNav(); renderMenu(); renderOrderPanel();
    showPage('pageOrder');
  } catch(e) { alert('开台失败：' + e.message); }
}

// ============================================================
// 8. 点餐 — 分类
// ============================================================

function renderCatNav() {
  const sorted = [...categories].sort((a,b) => a.sort_order - b.sort_order);
  let html = `<div class="cat-item active" onclick="filterCat(this,'全部')"><div class="cat-icon">🍽️</div><div class="cat-label">全部</div></div>`;
  sorted.forEach(c => {
    html += `<div class="cat-item" onclick="filterCat(this,'${c.name}')"><div class="cat-icon">${c.icon}</div><div class="cat-label">${c.name}</div></div>`;
  });
  document.getElementById('catNav').innerHTML = html;
}

function filterCat(el, cat) {
  document.querySelectorAll('.cat-item').forEach(i => i.classList.remove('active'));
  el.classList.add('active');
  currentCat = cat;
  document.getElementById('menuTitleText').textContent = cat === '全部' ? '全部菜品' : cat;
  renderMenu();
}

// ============================================================
// 9. 点餐 — 菜单
// ============================================================

function renderMenu() {
  const grid  = document.getElementById('menuGrid');
  const items = currentCat === '全部' ? menu : menu.filter(d => d.category_name === currentCat);
  if (!items.length) {
    grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">🔍</div><div class="empty-text">该分类暂无菜品</div></div>';
    return;
  }
  let html = '';
  if (currentCat === '全部') {
    [...categories].sort((a,b) => a.sort_order - b.sort_order).forEach(c => {
      const dishes = menu.filter(d => d.category_name === c.name);
      if (!dishes.length) return;
      html += `<div class="section-divider"><div class="sd-line"></div><div class="sd-text">— ${c.name} —</div><div class="sd-line"></div></div>`;
      dishes.forEach(d => html += dishCard(d));
    });
  } else { items.forEach(d => html += dishCard(d)); }
  grid.innerHTML = html;
}

function dishCard(d) {
  const qty     = cart[d.id] || 0;
  const tagCls  = tagMap[d.tag] || '';
  const tagH    = d.tag ? `<div class="dish-tag ${tagCls}">${d.tag}</div>` : '';
  const unavail = !d.is_available ? 'unavail' : '';
  const sold    = !d.is_available ? '<div style="position:absolute;inset:0;background:rgba(255,255,255,.6);display:flex;align-items:center;justify-content:center;font-size:13px;color:var(--gray);z-index:2">已售罄</div>' : '';
  const qtyCtrl = qty > 0
    ? `<div class="qty-control"><button class="qty-btn" onclick="changeQty(${d.id},-1,event)">−</button><span class="qty-num">${qty}</span><button class="qty-btn" onclick="changeQty(${d.id},1,event)" style="background:var(--red);color:#fff;border-color:var(--red)">+</button></div>`
    : `<button class="add-btn" onclick="changeQty(${d.id},1,event)">+</button>`;
  return `<div class="dish-card ${qty>0?'in-cart':''} ${unavail}" id="card-${d.id}">
    <div class="dish-img">${tagH}${d.emoji}${sold}</div>
    <div class="dish-info">
      <div class="dish-name">${d.name}</div>
      <div class="dish-desc">${d.description||''}</div>
      <div class="dish-footer"><div class="dish-price"><span>¥</span>${d.price}</div>${qtyCtrl}</div>
    </div>
  </div>`;
}

// ============================================================
// 10. 购物车
// ============================================================

function changeQty(id, delta, e) {
  if (e) e.stopPropagation();
  if (isPaid) return;
  cart[id] = Math.max(0, (cart[id]||0) + delta);
  if (cart[id] === 0) delete cart[id];
  renderMenu(); renderOrderPanel();
}

function clearOrder() {
  if (isPaid) return;
  Object.keys(cart).forEach(k => delete cart[k]);
  renderMenu(); renderOrderPanel();
}

function calcTotals() {
  const rate = parseFloat(config.service_fee_rate) || 0.1;
  const cur  = config.currency || '¥';
  const ids  = Object.keys(cart);
  const sub  = ids.reduce((s,id) => { const d = menu.find(m => m.id == id); return s + (d ? d.price * cart[id] : 0); }, 0);
  const fee  = sub * rate;
  return { sub, fee, total: sub+fee, qty: ids.reduce((s,id) => s+cart[id], 0), cur, rate };
}

function renderOrderPanel() {
  const { sub, fee, total, qty, cur, rate } = calcTotals();
  const ids = Object.keys(cart);
  document.getElementById('orderCount').textContent  = qty + '件';
  document.getElementById('sumQty').textContent      = qty + '件';
  document.getElementById('sumSub').textContent      = cur + sub.toFixed(2);
  document.getElementById('sumFeeLabel').textContent = `服务费 (${Math.round(rate*100)}%)`;
  document.getElementById('sumFee').textContent      = cur + fee.toFixed(2);
  document.getElementById('sumTotal').textContent    = cur + total.toFixed(2);
  document.getElementById('payBtn').disabled         = ids.length === 0 || isPaid;
  const list = document.getElementById('orderList');
  if (!ids.length) { list.innerHTML = '<div class="empty-state"><div class="empty-icon">🍽️</div><div class="empty-text">还没有选择菜品<br>请从左侧菜单添加</div></div>'; return; }
  list.innerHTML = ids.map(id => {
    const d = menu.find(m => m.id == id);
    return `<div class="order-item"><div class="oi-icon">${d.emoji}</div><div class="oi-info"><div class="oi-name">${d.name}</div><div class="oi-price">${cur}${(d.price*cart[id]).toFixed(2)}</div></div><div class="oi-qty"><button class="oqb" onclick="changeQty(${d.id},-1,event)">−</button><span class="oqn">${cart[id]}</span><button class="oqb" onclick="changeQty(${d.id},1,event)">+</button></div></div>`;
  }).join('');
}

// ============================================================
// 11. 支付
// ============================================================

function openPayModal() {
  if (isPaid) return;
  document.getElementById('payTotalDisplay').textContent = calcTotals().total.toFixed(2);
  document.getElementById('payModal').classList.add('show');
}

function selectPayMethod(el) {
  document.querySelectorAll('.pay-method').forEach(m => m.classList.remove('selected'));
  el.classList.add('selected');
}

async function confirmPayment() {
  const { sub, fee, total } = calcTotals();
  const method = document.querySelector('.pay-method.selected .pm-name')?.textContent || '未知';
  const items  = Object.keys(cart).map(id => {
    const d = menu.find(m => m.id == id);
    return { dish_id: d.id, dish_name: d.name, unit_price: d.price, quantity: cart[id] };
  });
  try {
    await POST(`/api/orders/${currentOrderId}/items`, { items });
    await POST(`/api/orders/${currentOrderId}/pay`, { subtotal: sub, service_fee: fee, total, pay_method: method });
    closeModal('payModal');
    isPaid = true;
    setTimeout(() => document.getElementById('successModal').classList.add('show'), 300);
  } catch(e) { alert('支付失败：' + e.message); }
}

// ============================================================
// 12. 账单
// ============================================================

function showBill() {
  const { sub, fee, total, cur, rate } = calcTotals();
  const now = new Date();
  const ts  = now.getFullYear() + '/' + (now.getMonth()+1).toString().padStart(2,'0') + '/' + now.getDate().toString().padStart(2,'0')
            + ' ' + now.getHours().toString().padStart(2,'0') + ':' + now.getMinutes().toString().padStart(2,'0');
  const orderNo = currentOrderId ? 'MTH' + String(currentOrderId).padStart(8,'0') : '—';
  const rows = Object.keys(cart).map(id => {
    const d = menu.find(m => m.id == id);
    return `<tr><td>${d.name}</td><td style="color:var(--gray)">${cur}${d.price}</td><td style="text-align:center">${cart[id]}</td><td>${cur}${(d.price*cart[id]).toFixed(2)}</td></tr>`;
  }).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--gray);padding:16px 0">暂无菜品</td></tr>';
  const paidBadge = isPaid ? `<div class="bill-paid">✅ 已支付 · ${cur}${total.toFixed(2)}</div>` : '';
  document.getElementById('billContent').innerHTML = `
    <div class="bill-hdr"><div class="bill-logo">${config.restaurant_name||'满堂红'}</div>
    <div class="bill-meta">桌号：${selectedTable?selectedTable.id:'--'} | 订单号：${orderNo}<br>时间：${ts}</div></div>
    <table class="bill-table"><thead><tr><th>菜品</th><th>单价</th><th style="text-align:center">数量</th><th>小计</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="bill-sub"><span>菜品小计</span><span>${cur}${sub.toFixed(2)}</span></div>
    <div class="bill-sub"><span>服务费 (${Math.round(rate*100)}%)</span><span>${cur}${fee.toFixed(2)}</span></div>
    <div class="bill-total"><span>合计</span><span>${cur}${total.toFixed(2)}</span></div>${paidBadge}`;
  document.getElementById('billModal').classList.add('show');
}

// ============================================================
// 13. 管理后台
// ============================================================

function switchAdmin(el, section) {
  document.querySelectorAll('.admin-nav-item').forEach(i => i.classList.remove('active'));
  el.classList.add('active');
  document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
  document.getElementById(section).classList.add('active');
}

// 菜品
function renderAdminDish() {
  const tagBadge = t => t ? `<span class="badge ${tagMap[t]||'badge-gray'}">${t}</span>` : '<span style="color:var(--gray);font-size:11px">—</span>';
  document.getElementById('dishTable').innerHTML =
    `<thead><tr><th>图标</th><th>菜品名称</th><th>分类</th><th>价格</th><th>标签</th><th>状态</th><th>操作</th></tr></thead>
    <tbody>${menu.map(d=>`<tr>
      <td class="tbl-emoji">${d.emoji}</td><td class="tbl-name">${d.name}</td><td>${d.category_name}</td>
      <td>${config.currency||'¥'}${d.price}</td><td>${tagBadge(d.tag)}</td>
      <td><span class="badge ${d.is_available?'badge-green':'badge-gray'}">${d.is_available?'上架':'下架'}</span></td>
      <td><div class="tbl-actions">
        <button class="act-btn act-edit" onclick="openDishModal(${d.id})">编辑</button>
        <button class="act-btn act-toggle ${d.is_available?'':'off'}" onclick="adminToggleDish(${d.id})">${d.is_available?'下架':'上架'}</button>
        <button class="act-btn act-del" onclick="adminDeleteDish(${d.id})">删除</button>
      </div></td>
    </tr>`).join('')}</tbody>`;
}

async function openDishModal(id) {
  editingDishId = id || null;
  const d = id ? menu.find(m => m.id === id) : null;
  document.getElementById('dishModalTitle').textContent = d ? '编辑菜品' : '新增菜品';
  document.getElementById('editDishName').value  = d ? d.name        : '';
  document.getElementById('editDishPrice').value = d ? d.price       : '';
  document.getElementById('editDishDesc').value  = d ? d.description : '';
  document.getElementById('editDishEmoji').value = d ? d.emoji       : '';
  document.getElementById('editDishTag').value   = d ? d.tag         : '';
  document.getElementById('editDishAvail').value = d ? (d.is_available?'1':'0') : '1';
  document.getElementById('editDishCat').innerHTML = categories.sort((a,b)=>a.sort_order-b.sort_order).map(c =>
    `<option value="${c.id}" ${d&&d.category_id===c.id?'selected':''}>${c.name}</option>`).join('');
  document.getElementById('dishModal').classList.add('show');
}

async function saveDish() {
  const name = document.getElementById('editDishName').value.trim();
  const price = parseFloat(document.getElementById('editDishPrice').value);
  if (!name || isNaN(price)) { alert('请填写菜品名称和价格'); return; }
  const body = { name, price, category_id: parseInt(document.getElementById('editDishCat').value),
    tag: document.getElementById('editDishTag').value, emoji: document.getElementById('editDishEmoji').value||'🍽️',
    description: document.getElementById('editDishDesc').value, is_available: parseInt(document.getElementById('editDishAvail').value) };
  try {
    if (editingDishId) await PUT(`/api/dishes/${editingDishId}`, body);
    else               await POST('/api/dishes', body);
    menu = await GET('/api/dishes');
    closeModal('dishModal'); renderAdminDish();
  } catch(e) { alert('保存失败：' + e.message); }
}

async function adminToggleDish(id) { await POST(`/api/dishes/${id}/toggle`); menu = await GET('/api/dishes'); renderAdminDish(); }
async function adminDeleteDish(id) { if(!confirm('确认删除？')) return; await DEL(`/api/dishes/${id}`); menu = await GET('/api/dishes'); renderAdminDish(); }

// 桌台
function renderAdminTable() {
  const sl = { empty:'空闲', dining:'用餐中', waiting:'待结账' };
  const sb = s => `<span class="badge ${s==='empty'?'badge-green':s==='dining'?'badge-gold':'badge-red'}">${sl[s]}</span>`;
  document.getElementById('tableTable').innerHTML =
    `<thead><tr><th>图标</th><th>桌台编号</th><th>区域</th><th>座位数</th><th>状态</th><th>操作</th></tr></thead>
    <tbody>${tables.map(t=>`<tr>
      <td class="tbl-emoji">${t.icon}</td><td class="tbl-name">${t.id}号桌</td><td>${t.area}</td><td>${t.seats}人</td>
      <td>${sb(t.status)}</td>
      <td><div class="tbl-actions">
        <button class="act-btn act-edit" onclick="openTableModal('${t.id}')">编辑</button>
        ${t.status!=='empty'?`<button class="act-btn act-toggle" onclick="adminResetTable('${t.id}')">重置空闲</button>`:''}
        <button class="act-btn act-del" onclick="adminDeleteTable('${t.id}')">删除</button>
      </div></td>
    </tr>`).join('')}</tbody>`;
}

function openTableModal(id) {
  editingTableOrigId = id || null;
  const t = id ? tables.find(tb => tb.id === id) : null;
  document.getElementById('tableModalTitle').textContent = t ? '编辑桌台' : '新增桌台';
  document.getElementById('editTableId').value    = t ? t.id    : '';
  document.getElementById('editTableArea').value  = t ? t.area  : '';
  document.getElementById('editTableSeats').value = t ? t.seats : '';
  document.getElementById('editTableIcon').value  = t ? t.icon  : '🪑';
  document.getElementById('tableModal').classList.add('show');
}

async function saveTable() {
  const newId = document.getElementById('editTableId').value.trim();
  const areaName = document.getElementById('editTableArea').value.trim();
  const seats = parseInt(document.getElementById('editTableSeats').value);
  if (!newId || !areaName || isNaN(seats)) { alert('请填写完整桌台信息'); return; }
  const area = areas.find(a => a.name === areaName) || areas[0];
  const body = { id: newId, area_id: area?.id, seats, icon: document.getElementById('editTableIcon').value };
  try {
    if (editingTableOrigId) await PUT(`/api/tables/${editingTableOrigId}`, body);
    else                    await POST('/api/tables', body);
    tables = await GET('/api/tables'); closeModal('tableModal'); renderAdminTable();
  } catch(e) { alert('保存失败：' + e.message); }
}

async function adminResetTable(id) { if(!confirm('确认重置为空闲？')) return; await POST(`/api/tables/${id}/reset`); tables = await GET('/api/tables'); renderAdminTable(); }
async function adminDeleteTable(id) { if(!confirm('确认删除？')) return; await DEL(`/api/tables/${id}`); tables = await GET('/api/tables'); renderAdminTable(); }

// 分类
function renderAdminCat() {
  document.getElementById('catTable').innerHTML =
    `<thead><tr><th>图标</th><th>分类名称</th><th>菜品数量</th><th>排序</th><th>操作</th></tr></thead>
    <tbody>${categories.sort((a,b)=>a.sort_order-b.sort_order).map(c=>`<tr>
      <td class="tbl-emoji">${c.icon}</td><td class="tbl-name">${c.name}</td>
      <td>${menu.filter(d=>d.category_id===c.id).length} 道</td><td>${c.sort_order}</td>
      <td><div class="tbl-actions">
        <button class="act-btn act-edit" onclick="openCatModal(${c.id})">编辑</button>
        <button class="act-btn act-del" onclick="adminDeleteCat(${c.id})">删除</button>
      </div></td>
    </tr>`).join('')}</tbody>`;
}

function openCatModal(id) {
  editingCatId = id || null;
  const c = id ? categories.find(cat => cat.id === id) : null;
  document.getElementById('catModalTitle').textContent = c ? '编辑分类' : '新增分类';
  document.getElementById('editCatName').value  = c ? c.name       : '';
  document.getElementById('editCatIcon').value  = c ? c.icon       : '';
  document.getElementById('editCatOrder').value = c ? c.sort_order : categories.length + 1;
  document.getElementById('catModal').classList.add('show');
}

async function saveCat() {
  const name = document.getElementById('editCatName').value.trim();
  const icon = document.getElementById('editCatIcon').value.trim() || '🍽️';
  const order = parseInt(document.getElementById('editCatOrder').value) || 1;
  if (!name) { alert('请填写分类名称'); return; }
  try {
    if (editingCatId) await PUT(`/api/categories/${editingCatId}`, { name, icon, sort_order: order });
    else              await POST('/api/categories', { name, icon, sort_order: order });
    categories = await GET('/api/categories'); closeModal('catModal'); renderAdminCat();
  } catch(e) { alert('保存失败：' + e.message); }
}

async function adminDeleteCat(id) {
  const count = menu.filter(d => d.category_id === id).length;
  if (count > 0 && !confirm(`该分类下有${count}道菜品，确认删除？`)) return;
  await DEL(`/api/categories/${id}`); categories = await GET('/api/categories'); renderAdminCat();
}

// 系统设置
async function saveSettings() {
  try {
    await PUT('/api/config', {
      restaurant_name:  document.getElementById('cfgName').value.trim(),
      service_fee_rate: (parseFloat(document.getElementById('cfgServiceFee').value)/100).toString(),
      currency:         document.getElementById('cfgCurrency').value,
      address:          document.getElementById('cfgAddr').value.trim(),
      phone:            document.getElementById('cfgPhone').value.trim(),
      business_hours:   document.getElementById('cfgHours').value.trim(),
    });
    config = await GET('/api/config');
    alert('✅ 设置已保存');
  } catch(e) { alert('保存失败：' + e.message); }
}

// ============================================================
// 14. 启动
// ============================================================
updateClocks();
setInterval(updateClocks, 10000);
loadAll();
