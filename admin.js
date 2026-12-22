(() => {
'use strict';
const { db, esc, money, STATUSES } = Store;
const S = db.settings;
const app = document.getElementById('app');
const AUTH = 'online_shop_static_admin';
let filter = '', flash = null, fails = 0, lockUntil = 0;

const isAuth = () => { try { return sessionStorage.getItem(AUTH) === '1'; } catch (e) { return false; } };
const setAuth = v => { try { v ? sessionStorage.setItem(AUTH, '1') : sessionStorage.removeItem(AUTH); } catch (e) {} };
const say = (msg, type = 'success') => { flash = [type, msg]; };

/* ---------- Login ---------- */
function renderLogin(err = '') {
    document.body.className = 'login-page d-flex align-items-center justify-content-center vh-100';
    app.innerHTML = `<div class="card login-card p-4 shadow-sm">
        <h4 class="text-center fw-bold mb-3">ចូលគ្រប់គ្រងហាង</h4>
        ${err ? `<div class="alert alert-danger py-2">${esc(err)}</div>` : ''}
        <form id="loginForm"><input type="password" id="pw" class="form-control mb-3" placeholder="ពាក្យសម្ងាត់" required autofocus>
        <button class="btn btn-dark w-100 fw-bold">ចូលប្រើប្រាស់</button>
        <a href="index.html" class="btn btn-link w-100 mt-2 text-muted">ត្រឡប់ទៅទំព័រហាង</a></form></div>`;
    document.getElementById('loginForm').addEventListener('submit', e => {
        e.preventDefault();
        if (lockUntil > Date.now()) return renderLogin('ព្យាយាមច្រើនពេក។ សូមរង់ចាំ ៥ នាទី។');
        if (document.getElementById('pw').value === S.admin_password) { setAuth(true); fails = 0; render(); return; }
        if (++fails >= 5) { lockUntil = Date.now() + 300000; fails = 0; }
        renderLogin('ពាក្យសម្ងាត់មិនត្រឹមត្រូវ!');
    });
}

/* ---------- Dashboard ---------- */
function render() {
    if (!isAuth()) return renderLogin();
    document.body.className = '';
    const paid = ['Confirmed', 'Shipped', 'Completed'];
    const today = new Date().toLocaleDateString('sv-SE');
    const revenue = db.orders.filter(o => paid.includes(o.status));
    const sum = a => a.reduce((s, o) => s + o.total_usd, 0);
    const pending = db.orders.filter(o => o.status === 'Pending').length;
    const low = db.products.filter(p => p.is_active && p.stock <= 3).length;
    const orders = (filter ? db.orders.filter(o => o.status === filter) : db.orders).slice(0, 200);

    app.innerHTML = `
    <nav class="navbar navbar-dark bg-dark"><div class="container">
        <span class="navbar-brand fw-bold"><i class="fas fa-gauge-high me-2"></i>Admin Dashboard</span>
        <div><a href="index.html" class="btn btn-outline-light btn-sm me-2">មើលហាង</a><button class="btn btn-danger btn-sm" data-act="logout">ចាកចេញ</button></div>
    </div></nav>
    <div class="container my-4">
        ${flash ? `<div class="alert alert-${flash[0]} py-2 alert-dismissible fade show">${esc(flash[1])}<button type="button" class="btn-close" data-bs-dismiss="alert"></button></div>` : ''}
        <div class="alert alert-warning small py-2"><i class="fas fa-triangle-exclamation me-1"></i>កំណែ Static៖ ទិន្នន័យរក្សាទុកក្នុង Browser នេះតែប៉ុណ្ណោះ (localStorage)។ ទិន្នន័យមិនចែករំលែករវាងឧបករណ៍ទេ។ សូមប្រើប៊ូតុង Backup ជាប្រចាំ។
            <button class="btn btn-sm btn-outline-dark ms-2" data-act="backup">Backup</button>
            <label class="btn btn-sm btn-outline-dark ms-1 mb-0">Restore<input type="file" id="restoreFile" accept=".json" hidden></label></div>
        <div class="row g-3 mb-4">
            <div class="col-6 col-md-3"><div class="card stat shadow-sm p-3"><div class="text-muted small">ការកុម្ម៉ង់ទាំងអស់</div><div class="num">${db.orders.length}</div></div></div>
            <div class="col-6 col-md-3"><div class="card stat shadow-sm p-3"><div class="text-muted small">រង់ចាំពិនិត្យ</div><div class="num text-warning">${pending}</div></div></div>
            <div class="col-6 col-md-3"><div class="card stat shadow-sm p-3"><div class="text-muted small">ចំណូលសរុប / ថ្ងៃនេះ</div><div class="num text-success">${money(sum(revenue))} <small class="fs-6 text-muted">/ ${money(sum(revenue.filter(o => o.created_at.startsWith(today))))}</small></div></div></div>
            <div class="col-6 col-md-3"><div class="card stat shadow-sm p-3"><div class="text-muted small">ទំនិញជិតអស់ស្តុក (≤3)</div><div class="num text-danger">${low}</div></div></div>
        </div>
        <div class="row g-4">
            <div class="col-lg-5">${settingsCard()}${categoriesCard()}${couponsCard()}</div>
            <div class="col-lg-7">${productsCard()}</div>
        </div>
        ${ordersCard(orders)}
    </div>`;
    flash = null;
}

const settingsCard = () => `<div class="card shadow-sm mb-3"><div class="card-header bg-dark text-white fw-bold">ការកំណត់ហាង, QR &amp; ថ្លៃដឹកជញ្ជូន</div><div class="card-body">
<form data-form="settings">
  <div class="row g-2 mb-2">
    <div class="col-7"><label class="form-label small fw-bold">ឈ្មោះហាង</label><input name="shop_name" class="form-control form-control-sm" value="${esc(S.shop_name)}" required></div>
    <div class="col-5"><label class="form-label small fw-bold">ទូរស័ព្ទហាង</label><input name="shop_phone" class="form-control form-control-sm" value="${esc(S.shop_phone)}" required></div></div>
  <div class="mb-2"><label class="form-label small fw-bold">ប្រភេទ QR</label><select name="qr_mode" class="form-select form-select-sm">
    <option value="dynamic" ${S.qr_mode === 'dynamic' ? 'selected' : ''}>Dynamic KHQR (ស្វ័យប្រវត្តិ)</option>
    <option value="image" ${S.qr_mode === 'image' ? 'selected' : ''}>រូបភាព QR ផ្ទាល់ខ្លួន</option></select></div>
  <div class="row g-2 mb-2">
    <div class="col-6"><label class="form-label small fw-bold">Bakong ID</label><input name="bakong_id" class="form-control form-control-sm" value="${esc(S.bakong_id)}" required></div>
    <div class="col-6"><label class="form-label small fw-bold">ឈ្មោះក្នុង KHQR (EN ≤25)</label><input name="khqr_name" maxlength="25" class="form-control form-control-sm" value="${esc(S.khqr_name)}" required></div></div>
  <div class="mb-2"><label class="form-label small fw-bold">ទីក្រុង (EN)</label><input name="merchant_city" class="form-control form-control-sm" value="${esc(S.merchant_city)}" required></div>
  <div class="mb-2"><label class="form-label small fw-bold">Upload រូប QR ផ្ទាល់ខ្លួន</label><input type="file" name="qr_image" class="form-control form-control-sm" accept="image/*">
    ${S.qr_image ? `<small class="text-muted">មានរូបរួចហើយ <img src="${esc(S.qr_image)}" class="thumb-40 rounded"></small>` : ''}</div>
  <div class="row g-2 mb-2">
    <div class="col-3"><label class="form-label small fw-bold">អត្រា ៛</label><input type="number" name="exchange_rate" min="1" class="form-control form-control-sm" value="${S.exchange_rate}"></div>
    <div class="col-3"><label class="form-label small fw-bold">ភ្នំពេញ $</label><input type="number" step="0.01" name="delivery_pp" class="form-control form-control-sm" value="${S.delivery_pp}"></div>
    <div class="col-3"><label class="form-label small fw-bold">ខេត្ត $</label><input type="number" step="0.01" name="delivery_province" class="form-control form-control-sm" value="${S.delivery_province}"></div>
    <div class="col-3"><label class="form-label small fw-bold" title="0 = បិទ">ដឹកឥតគិតថ្លៃ ≥ $</label><input type="number" step="0.01" name="free_delivery_over" class="form-control form-control-sm" value="${S.free_delivery_over}"></div></div>
  <div class="mb-3"><label class="form-label small fw-bold">ពាក្យសម្ងាត់ Admin</label><input name="admin_password" class="form-control form-control-sm" value="${esc(S.admin_password)}" required minlength="4"></div>
  <button class="btn btn-dark w-100 btn-sm fw-bold">រក្សាទុកការកំណត់</button>
</form></div></div>`;

const categoriesCard = () => `<div class="card shadow-sm mb-3"><div class="card-header fw-bold bg-info">ប្រភេទទំនិញ</div><div class="card-body">
<form data-form="add_category" class="input-group input-group-sm mb-2"><input name="name" class="form-control" placeholder="ឈ្មោះប្រភេទថ្មី..." required><button class="btn btn-dark">បន្ថែម</button></form>
<div class="d-flex flex-wrap gap-1">${db.categories.map(c => `<span class="badge bg-light text-dark border">${esc(c.name)} <button class="btn btn-sm p-0 ms-1 text-danger border-0 lh-1" data-act="del_category" data-id="${c.id}">×</button></span>`).join('')}</div></div></div>`;

const couponsCard = () => `<div class="card shadow-sm"><div class="card-header fw-bold bg-warning">កូដបញ្ចុះតម្លៃ</div><div class="card-body">
<form data-form="add_coupon" class="row g-2 mb-2">
  <div class="col-6"><input name="code" class="form-control form-control-sm" placeholder="SALE20" required></div>
  <div class="col-3"><input type="number" name="pct" class="form-control form-control-sm" placeholder="%" min="1" max="100" required></div>
  <div class="col-3"><button class="btn btn-dark btn-sm w-100">បង្កើត</button></div></form>
${db.coupons.map(c => `<div class="d-flex justify-content-between align-items-center border-bottom py-1 small">
  <span class="${c.is_active ? '' : 'text-decoration-line-through text-muted'}"><strong>${esc(c.code)}</strong> (−${c.discount_percent}%)</span>
  <span class="d-flex gap-1"><button class="btn btn-outline-secondary btn-sm py-0" data-act="toggle_coupon" data-id="${c.id}">${c.is_active ? 'បិទ' : 'បើក'}</button>
  <button class="btn btn-outline-danger btn-sm py-0" data-act="del_coupon" data-id="${c.id}">លុប</button></span></div>`).join('')}</div></div>`;

const productsCard = () => `<div class="card shadow-sm"><div class="card-header bg-success text-white fw-bold">ទំនិញ</div><div class="card-body">
<form data-form="add_product" class="row g-2 mb-3">
  <div class="col-md-4"><select name="category_id" class="form-select form-select-sm"><option value="">-- ប្រភេទ --</option>${db.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
  <div class="col-md-4"><input name="name" class="form-control form-control-sm" placeholder="ឈ្មោះទំនិញ" required></div>
  <div class="col-md-2"><input type="number" step="0.01" min="0" name="price" class="form-control form-control-sm" placeholder="តម្លៃ $" required></div>
  <div class="col-md-2"><input type="number" min="0" name="stock" class="form-control form-control-sm" value="10" required></div>
  <div class="col-12"><input name="description" class="form-control form-control-sm" placeholder="ការពិពណ៌នាខ្លី (មិនចាំបាច់)"></div>
  <div class="col-md-8"><input type="file" name="image" class="form-control form-control-sm" accept="image/*" required></div>
  <div class="col-md-4"><button class="btn btn-success btn-sm w-100 fw-bold">បន្ថែមទំនិញ</button></div></form>
<div class="table-responsive table-scroll-products"><table class="table table-sm align-middle">
<thead class="table-light"><tr><th>រូប</th><th>ឈ្មោះ</th><th>តម្លៃ $</th><th>ស្តុក</th><th>បង្ហាញ</th><th></th></tr></thead><tbody>
${db.products.map(p => { const c = db.categories.find(x => x.id === p.category_id); return `<tr class="${p.stock <= 3 ? 'table-danger' : ''}" data-pid="${p.id}">
  <td><img src="${esc(p.image)}" class="rounded thumb-40" alt=""></td>
  <td>${esc(p.name)}<br><small class="text-muted">${esc(c ? c.name : '-')}</small></td>
  <td><input type="number" step="0.01" min="0" class="form-control form-control-sm f-price" value="${p.price}"></td>
  <td><input type="number" min="0" class="form-control form-control-sm f-stock" value="${p.stock}"></td>
  <td><input type="checkbox" class="form-check-input f-active" ${p.is_active ? 'checked' : ''}></td>
  <td class="text-nowrap"><button class="btn btn-outline-success btn-sm" data-act="save_product" data-id="${p.id}"><i class="fas fa-floppy-disk"></i></button>
  <button class="btn btn-outline-danger btn-sm" data-act="del_product" data-id="${p.id}"><i class="fas fa-trash"></i></button></td></tr>`; }).join('')}
</tbody></table></div></div></div>`;

const ordersCard = orders => `<div class="card shadow-sm mt-4">
<div class="card-header bg-dark text-white d-flex flex-wrap justify-content-between align-items-center gap-2"><span class="fw-bold">ប្រវត្តិការកុម្ម៉ង់ &amp; វិក្កយបត្រដឹកជញ្ជូន</span>
<div class="btn-group btn-group-sm"><button data-act="filter" data-v="" class="btn btn-${filter === '' ? 'light' : 'outline-light'}">ទាំងអស់</button>
${Object.entries(STATUSES).map(([k, v]) => `<button data-act="filter" data-v="${k}" class="btn btn-${filter === k ? 'light' : 'outline-light'}">${v[0]}</button>`).join('')}</div></div>
<div class="card-body table-responsive"><table class="table table-bordered align-middle small">
<thead class="table-light"><tr><th>កូដ</th><th>អតិថិជន &amp; ទីតាំង</th><th>ទំនិញ</th><th>ប្រាក់</th><th>Slip</th><th>ស្ថានភាព</th></tr></thead><tbody>
${orders.length ? orders.map(o => `<tr>
 <td><strong>${esc(o.order_code)}</strong><br><span class="text-muted">${esc(o.created_at)}</span></td>
 <td><strong>${esc(o.customer_name)}</strong> (${esc(o.customer_phone)})<br><span class="badge bg-info text-dark">${o.delivery_zone === 'Phnom Penh' ? 'ភ្នំពេញ' : 'ខេត្ត'}</span> ${esc(o.customer_address)}</td>
 <td>${o.items.map(i => `• ${esc(i.name)} (x${+i.qty})<br>`).join('')}</td>
 <td>ទំនិញ៖ ${money(o.subtotal_usd)}<br>បញ្ចុះ៖ −${money(o.discount_usd)}${o.coupon_code ? ` (${esc(o.coupon_code)})` : ''}<br>ដឹក៖ +${money(o.delivery_usd)}<br><strong class="text-success">សរុប៖ ${money(o.total_usd)}</strong></td>
 <td>${o.slip_image ? `<a href="${esc(o.slip_image)}" target="_blank"><img src="${esc(o.slip_image)}" class="rounded border thumb-50" alt="slip"></a>` : ''}</td>
 <td style="min-width:170px"><span class="badge bg-${STATUSES[o.status][1]} mb-1">${STATUSES[o.status][0]}</span>
 ${o.status !== 'Cancelled' ? `<div class="d-flex gap-1 mb-1"><select class="form-select form-select-sm f-status">${Object.entries(STATUSES).map(([k, v]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>
 <button class="btn btn-dark btn-sm" data-act="set_status" data-id="${o.id}">OK</button></div>` : ''}
 <button class="btn btn-outline-dark btn-sm w-100" data-act="print" data-id="${o.id}"><i class="fas fa-print"></i> Print Label</button></td></tr>`).join('')
 : '<tr><td colspan="6" class="text-center text-muted py-4">មិនមានការកុម្ម៉ង់</td></tr>'}
</tbody></table></div></div>`;

/* ---------- Forms ---------- */
async function onSubmit(e) {
    const f = e.target.closest('form[data-form]'); if (!f) return;
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    try {
        switch (f.dataset.form) {
        case 'settings': {
            const file = f.elements.qr_image.files[0];
            if (file) S.qr_image = await Store.imageToDataURL(file, 600, 0.9);
            Object.assign(S, {
                shop_name: d.shop_name.trim(), shop_phone: d.shop_phone.trim(), qr_mode: d.qr_mode === 'image' ? 'image' : 'dynamic',
                bakong_id: d.bakong_id.trim(), khqr_name: d.khqr_name.trim().slice(0, 25), merchant_city: d.merchant_city.trim(),
                exchange_rate: Math.max(parseInt(d.exchange_rate) || 1, 1), delivery_pp: Math.max(+d.delivery_pp || 0, 0),
                delivery_province: Math.max(+d.delivery_province || 0, 0), free_delivery_over: Math.max(+d.free_delivery_over || 0, 0),
                admin_password: d.admin_password,
            });
            Store.save(); say('បានរក្សាទុកការកំណត់'); break; }
        case 'add_category':
            if (d.name.trim() && !db.categories.some(c => c.name === d.name.trim())) db.categories.push({ id: Store.nextId('category'), name: d.name.trim() });
            Store.save(); say('បានបន្ថែមប្រភេទ'); break;
        case 'add_coupon': {
            const code = d.code.trim().toUpperCase(), pct = parseInt(d.pct);
            if (!code || pct < 1 || pct > 100) { say('កូដ ឬភាគរយមិនត្រឹមត្រូវ', 'danger'); break; }
            if (!db.coupons.some(c => c.code === code)) db.coupons.push({ id: Store.nextId('coupon'), code, discount_percent: pct, is_active: 1 });
            Store.save(); say('បានបង្កើតកូដ'); break; }
        case 'add_product': {
            const image = await Store.imageToDataURL(f.elements.image.files[0]);
            db.products.unshift({ id: Store.nextId('product'), category_id: d.category_id ? +d.category_id : null, name: d.name.trim(),
                description: d.description.trim(), price: Math.max(+d.price || 0, 0), stock: Math.max(parseInt(d.stock) || 0, 0), image, is_active: 1 });
            if (Store.save()) say('បានបន្ថែមទំនិញ'); break; }
        }
    } catch (err) { say('រូបភាពមិនត្រឹមត្រូវ (JPG/PNG/WEBP ≤ 5MB)', 'danger'); }
    render();
}

/* ---------- Buttons ---------- */
function printLabel(o) {
    const items = o.items.map(i => `<div>- ${esc(i.name)} (x${+i.qty})</div>`).join('');
    const paid = ['Confirmed', 'Shipped', 'Completed'].includes(o.status);
    const w = window.open('', '', 'width=450,height=650');
    if (!w) { alert('សូមអនុញ្ញាត Pop-up ដើម្បីបោះពុម្ព'); return; }
    w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Label ${esc(o.order_code)}</title>
    <link href="https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;600;700&display=swap" rel="stylesheet">
    <style>body{font-family:'Kantumruy Pro',sans-serif;padding:15px;color:#000}.box{border:2px solid #000;padding:15px;max-width:380px;margin:0 auto}
    .hd{text-align:center;border-bottom:2px dashed #000;padding-bottom:10px;margin-bottom:10px}.sec{margin-bottom:10px;border-bottom:1px solid #ccc;padding-bottom:8px;font-size:14px}
    .tot{font-size:16px;font-weight:bold;text-align:right}</style></head>
    <body onload="setTimeout(()=>{window.print();window.close()},400)"><div class="box">
    <div class="hd"><h3 style="margin:0">${esc(S.shop_name)}</h3><div>Tel: ${esc(S.shop_phone)}</div><div style="margin-top:5px;font-weight:bold">លេខកុម្ម៉ង់: ${esc(o.order_code)}</div></div>
    <div class="sec"><strong>អ្នកទទួល:</strong><br>ឈ្មោះ: ${esc(o.customer_name)}<br>ទូរស័ព្ទ: <strong>${esc(o.customer_phone)}</strong><br>
    តំបន់: ${o.delivery_zone === 'Phnom Penh' ? 'ភ្នំពេញ' : 'ខេត្ត'}<br>ទីតាំង: ${esc(o.customer_address)}</div>
    <div class="sec"><strong>ទំនិញ:</strong>${items}</div>
    <div class="tot">សរុប: ${money(o.total_usd)} (${Math.round(o.total_usd * S.exchange_rate).toLocaleString()} ៛)<br>
    <span style="font-size:12px">${paid ? 'បង់ប្រាក់រួច (PAID)' : 'មិនទាន់បញ្ជាក់ប្រាក់'}</span></div></div></body></html>`);
    w.document.close();
}

function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const id = +b.dataset.id;
    switch (b.dataset.act) {
    case 'logout': setAuth(false); return renderLogin();
    case 'filter': filter = b.dataset.v; break;
    case 'del_category': if (!confirm('លុបប្រភេទនេះ?')) return;
        db.categories = db.categories.filter(c => c.id !== id); db.products.forEach(p => { if (p.category_id === id) p.category_id = null; });
        Store.save(); say('បានលុបប្រភេទ'); break;
    case 'toggle_coupon': { const c = db.coupons.find(x => x.id === id); c.is_active = 1 - c.is_active; Store.save(); break; }
    case 'del_coupon': if (!confirm('លុបកូដនេះ?')) return; db.coupons = db.coupons.filter(c => c.id !== id); Store.save(); say('បានលុបកូដ'); break;
    case 'save_product': { const tr = b.closest('tr'), p = db.products.find(x => x.id === id);
        p.price = Math.max(+tr.querySelector('.f-price').value || 0, 0); p.stock = Math.max(parseInt(tr.querySelector('.f-stock').value) || 0, 0);
        p.is_active = tr.querySelector('.f-active').checked ? 1 : 0; Store.save(); say('បានកែប្រែទំនិញ'); break; }
    case 'del_product': if (!confirm('លុបទំនិញនេះ?')) return; db.products = db.products.filter(p => p.id !== id); Store.save(); say('បានលុបទំនិញ'); break;
    case 'set_status': { const st = b.closest('td').querySelector('.f-status').value;
        if (st === 'Cancelled' && !confirm('លុបចោលការកុម្ម៉ង់ ហើយត្រឡប់ស្តុកវិញ?')) return;
        const ok = Store.setStatus(id, st);
        say(ok ? 'បានផ្លាស់ប្តូរស្ថានភាព' : 'មិនអាចផ្លាស់ប្តូរស្ថានភាពនេះបានទេ', ok ? 'success' : 'danger'); break; }
    case 'print': return printLabel(db.orders.find(o => o.id === id));
    case 'backup': { const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }));
        a.download = 'shop-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); return; }
    }
    render();
}

document.addEventListener('submit', onSubmit);
document.addEventListener('click', onClick);
document.addEventListener('change', e => {
    if (e.target.id !== 'restoreFile' || !e.target.files[0]) return;
    const fr = new FileReader();
    fr.onload = () => {
        try { const d = JSON.parse(fr.result); if (!d.settings || !d.products) throw 0;
            localStorage.setItem('online_shop_static_v1', JSON.stringify(d)); location.reload(); }
        catch (x) { alert('ឯកសារ Backup មិនត្រឹមត្រូវ'); }
    };
    fr.readAsText(e.target.files[0]);
});
render();
})();
