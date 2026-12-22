(() => {
'use strict';
const { db, esc, money } = Store;
const S = db.settings;
const CART_KEY = 'online_shop_static_cart';
const $ = id => document.getElementById(id);

let cart = {}, coupon = { code: '', percent: 0 }, selectedCat = 'all', checkoutModal, doneModal;
const product = id => db.products.find(p => p.id == id);
const visible = () => db.products.filter(p => p.is_active && p.stock > 0);

/* ---------- ទំព័រ ---------- */
function renderStatic() {
    document.title = S.shop_name;
    $('shopName').textContent = S.shop_name;
    $('footInfo').innerHTML = `${esc(S.shop_name)} · <i class="fas fa-phone"></i> ${esc(S.shop_phone)}`;
    $('qrShop').textContent = S.shop_name;
    $('deliveryZone').innerHTML = `<option value="Phnom Penh">ភ្នំពេញ (+${money(S.delivery_pp)})</option><option value="Province">តាមខេត្ត (+${money(S.delivery_province)})</option>`;
    $('catBar').innerHTML = `<button class="btn btn-sm rounded-pill px-3 cat-btn active" data-cat="all">ទាំងអស់</button>` +
        db.categories.map(c => `<button class="btn btn-sm rounded-pill px-3 cat-btn" data-cat="${c.id}">${esc(c.name)}</button>`).join('');
}
function renderProducts() {
    const kw = $('searchInput').value.toLowerCase().trim();
    const list = visible().filter(p => (selectedCat === 'all' || String(p.category_id) === selectedCat) && p.name.toLowerCase().includes(kw));
    $('productGrid').innerHTML = list.map(p => {
        const cat = db.categories.find(c => c.id === p.category_id);
        return `<div class="col-6 col-md-4 col-lg-3"><div class="card product-card h-100 shadow-sm">
            <img src="${esc(p.image)}" class="product-img" alt="${esc(p.name)}" loading="lazy">
            <div class="card-body d-flex flex-column">
                <span class="badge bg-light text-secondary border align-self-start mb-1">${esc(cat ? cat.name : 'ទូទៅ')}</span>
                <h6 class="fw-bold mb-1">${esc(p.name)}</h6>
                ${p.description ? `<div class="desc mb-2">${esc(p.description)}</div>` : ''}
                <div class="d-flex justify-content-between align-items-center mb-3 mt-auto">
                    <span class="text-brand fw-bold fs-5">${money(p.price)}</span>
                    <span class="badge bg-light text-dark border">សល់៖ ${p.stock}</span></div>
                <button class="btn btn-brand w-100 fw-bold js-add" data-id="${p.id}"><i class="fas fa-cart-plus me-1"></i> ដាក់ចូលកន្ត្រក</button>
            </div></div></div>`;
    }).join('');
    $('noResult').classList.toggle('d-none', list.length > 0);
}

/* ---------- កន្ត្រក ---------- */
function loadCart() {
    try {
        const saved = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
        for (const [id, q] of Object.entries(saved)) { const p = product(id); if (p && p.is_active) cart[id] = Math.min(parseInt(q) || 0, p.stock); }
    } catch (e) {}
    cart = Object.fromEntries(Object.entries(cart).filter(([, q]) => q > 0));
}
const saveCart = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} };
const subtotal = () => Object.entries(cart).reduce((s, [id, q]) => s + product(id).price * q, 0);

function changeQty(id, d) {
    const p = product(id); if (!p) return;
    const q = (cart[id] || 0) + d;
    if (q > p.stock) { alert('អស់ស្តុកត្រឹមចំនួននេះហើយ!'); return; }
    if (q <= 0) delete cart[id]; else cart[id] = q;
    saveCart(); renderCart();
}
function renderCart() {
    const e = Object.entries(cart);
    $('cartCount').textContent = e.reduce((s, [, q]) => s + q, 0);
    $('cartSubtotal').textContent = money(subtotal());
    $('checkoutBtn').disabled = !e.length;
    $('cartItems').innerHTML = e.length ? e.map(([id, q]) => `
        <div class="d-flex justify-content-between align-items-center border-bottom py-2">
            <div><div class="fw-bold small">${esc(product(id).name)}</div><div class="text-brand small">${money(product(id).price)} × ${q}</div></div>
            <div class="btn-group btn-group-sm">
                <button class="btn btn-outline-secondary" data-qty="-1" data-id="${id}">−</button>
                <button class="btn btn-outline-secondary" disabled>${q}</button>
                <button class="btn btn-outline-secondary" data-qty="1" data-id="${id}">+</button></div>
        </div>`).join('') : '<p class="text-center text-muted my-5">កន្ត្រកទទេ</p>';
}

/* ---------- KHQR ---------- */
function crc16(s) {
    let crc = 0xFFFF;
    for (let i = 0; i < s.length; i++) { crc ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF; }
    return crc.toString(16).toUpperCase().padStart(4, '0');
}
const tlv = (t, v) => t + String(v.length).padStart(2, '0') + v;
function buildKHQR(a) {
    const p = tlv('00', '01') + tlv('01', '12') + tlv('29', tlv('00', S.bakong_id)) + tlv('52', '5999') + tlv('53', '840')
        + tlv('54', a.toFixed(2)) + tlv('58', 'KH') + tlv('59', S.khqr_name.substring(0, 25)) + tlv('60', S.merchant_city) + '6304';
    return p + crc16(p);
}
function recalc() {
    const t = Store.calcTotals(subtotal(), coupon.percent, $('deliveryZone').value);
    $('sumSub').textContent = money(t.sub);
    $('sumDisc').textContent = '-' + money(t.disc);
    $('sumDeliv').textContent = t.deliv === 0 ? 'ឥតគិតថ្លៃ' : '+' + money(t.deliv);
    $('sumTotal').textContent = money(t.total);
    $('qrAmountUSD').textContent = money(t.total);
    $('qrAmountKHR').textContent = Math.round(t.total * S.exchange_rate).toLocaleString() + ' ៛';
    const box = $('qrBox'); box.innerHTML = '';
    if (S.qr_mode === 'dynamic') {
        const q = document.createElement('div'); q.id = 'qrcode'; box.appendChild(q);
        new QRCode(q, { text: buildKHQR(t.total), width: 170, height: 170, correctLevel: QRCode.CorrectLevel.M });
        box.insertAdjacentHTML('beforeend', '<span class="badge bg-info text-dark">Dynamic KHQR</span>');
    } else if (S.qr_image) {
        box.innerHTML = `<img src="${esc(S.qr_image)}" class="img-fluid rounded my-2 qr-custom-img" alt="QR"><div class="small text-muted">សូមវេរប្រាក់តាម QR នេះ តាមចំនួនសរុបខាងលើ</div>`;
    } else box.innerHTML = '<div class="alert alert-warning small mb-0">មិនទាន់មានរូបភាព QR Code</div>';
}

/* ---------- សកម្មភាព ---------- */
function applyCoupon() {
    const c = Store.findCoupon($('couponInput').value), m = $('couponMsg');
    if (c) { coupon = { code: c.code, percent: c.discount_percent }; m.className = 'text-success fw-bold d-block mt-1'; m.textContent = `ជោគជ័យ! បញ្ចុះតម្លៃ ${c.discount_percent}%`; }
    else { coupon = { code: '', percent: 0 }; m.className = 'text-danger d-block mt-1'; m.textContent = 'កូដបញ្ចុះតម្លៃមិនត្រឹមត្រូវ!'; }
    recalc();
}
async function submitOrder(ev) {
    ev.preventDefault();
    const btn = $('submitOrderBtn'); btn.disabled = true; btn.textContent = 'កំពុងបញ្ជូន...';
    const reset = () => { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check-circle me-1"></i> បញ្ជាក់ការកុម្ម៉ង់'; };
    let slip;
    try { slip = await Store.imageToDataURL($('slipImage').files[0], 800, 0.7); }
    catch (e) { alert('សូមភ្ជាប់រូប Slip (JPG/PNG/WEBP ទំហំមិនលើស 5MB)!'); return reset(); }
    const r = Store.placeOrder({
        name: $('custName').value.trim(), phone: $('custPhone').value.trim(), zone: $('deliveryZone').value,
        address: $('custAddress').value.trim(), couponCode: coupon.code, cart, slip,
    });
    if (r.error) { alert(r.error); renderProducts(); return reset(); }
    cart = {}; saveCart(); renderCart(); renderProducts();
    checkoutModal.hide(); $('doneCode').textContent = r.code; doneModal.show();
}
function trackOrder() {
    const code = $('trackCode').value.trim().toUpperCase(), phone = $('trackPhone').value.trim();
    const o = db.orders.find(x => x.order_code === code && x.customer_phone === phone);
    $('trackResult').innerHTML = o ? `<div class="border rounded p-2">
        <div class="d-flex justify-content-between"><strong>${esc(o.order_code)}</strong><span class="badge bg-${Store.STATUSES[o.status][1]}">${Store.STATUSES[o.status][0]}</span></div>
        <div class="text-muted mb-1">${esc(o.created_at)}</div>
        ${o.items.map(i => `<div>• ${esc(i.name)} (x${+i.qty})</div>`).join('')}
        <div class="fw-bold mt-1">សរុប៖ ${money(o.total_usd)}</div></div>`
        : '<div class="alert alert-danger py-2">រកមិនឃើញការកុម្ម៉ង់។ សូមពិនិត្យលេខកូដ និងលេខទូរស័ព្ទ។</div>';
}

/* ---------- Events ---------- */
document.addEventListener('click', e => {
    const a = e.target.closest('.js-add'); if (a) changeQty(a.dataset.id, 1);
    const c = e.target.closest('.cat-btn');
    if (c) { selectedCat = c.dataset.cat; document.querySelectorAll('.cat-btn').forEach(x => x.classList.toggle('active', x === c)); renderProducts(); }
});
$('cartItems').addEventListener('click', e => { const b = e.target.closest('[data-qty]'); if (b) changeQty(b.dataset.id, +b.dataset.qty); });
$('searchInput').addEventListener('input', renderProducts);
$('deliveryZone').addEventListener('change', recalc);
$('checkoutBtn').addEventListener('click', () => { bootstrap.Offcanvas.getInstance($('cartOffcanvas'))?.hide(); recalc(); checkoutModal.show(); });
$('applyCouponBtn').addEventListener('click', applyCoupon);
$('orderForm').addEventListener('submit', submitOrder);
$('trackBtn').addEventListener('click', trackOrder);
$('doneCloseBtn').addEventListener('click', () => location.reload());

checkoutModal = new bootstrap.Modal($('checkoutModal'));
doneModal = new bootstrap.Modal($('doneModal'));
renderStatic(); loadCart(); renderCart(); renderProducts();
})();
