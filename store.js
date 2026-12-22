/* ស្រទាប់ទិន្នន័យ (ជំនួស MySQL) — រក្សាទុកក្នុង localStorage */
const Store = (() => {
'use strict';
const KEY = 'online_shop_static_v1';
const STATUSES = {
    Pending:   ['រង់ចាំពិនិត្យ', 'warning'],
    Confirmed: ['បានបញ្ជាក់ប្រាក់', 'primary'],
    Shipped:   ['កំពុងដឹកជញ្ជូន', 'info'],
    Completed: ['បានទទួលរួច', 'success'],
    Cancelled: ['បានលុបចោល', 'secondary'],
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Number(n).toFixed(2);

function svgImg(label, color) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${color}"/><text x="200" y="165" font-size="34" text-anchor="middle" fill="#fff" font-family="sans-serif">${label}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function seed() {
    return {
        seq: { product: 4, category: 4, coupon: 1, order: 0 },
        settings: {
            shop_name: 'ហាងលក់ទំនិញខ្មែរ', shop_phone: '012 345 678',
            qr_mode: 'dynamic', bakong_id: 'yourname@aba', khqr_name: 'KHMER SHOP', merchant_city: 'Phnom Penh',
            qr_image: '', exchange_rate: 4100, delivery_pp: 1.5, delivery_province: 2.5, free_delivery_over: 0,
            admin_password: '123456',
        },
        categories: [
            { id: 1, name: 'គ្រឿងអេឡិចត្រូនិក' }, { id: 2, name: 'សម្លៀកបំពាក់' },
            { id: 3, name: 'គ្រឿងសម្អាង' }, { id: 4, name: 'សម្ភារៈប្រើប្រាស់' },
        ],
        coupons: [{ id: 1, code: 'WELCOME10', discount_percent: 10, is_active: 1 }],
        products: [
            { id: 1, category_id: 1, name: 'កាសស្តាប់ Bluetooth', description: 'សំឡេងច្បាស់ ថ្មប្រើបាន ២០ម៉ោង', price: 12.5, stock: 15, image: svgImg('Headphones', '#0f766e'), is_active: 1 },
            { id: 2, category_id: 2, name: 'អាវយឺតកប្បាស', description: 'ទន់ ស្រួលពាក់ ច្រើនពណ៌', price: 6, stock: 30, image: svgImg('T-Shirt', '#b45309'), is_active: 1 },
            { id: 3, category_id: 3, name: 'ឡេលាបមុខ', description: 'ថែរក្សាស្បែកប្រចាំថ្ងៃ', price: 9.9, stock: 8, image: svgImg('Lotion', '#be185d'), is_active: 1 },
            { id: 4, category_id: 4, name: 'ដបទឹកអ៊ីសូឡង់', description: 'រក្សាកម្តៅ ១២ម៉ោង', price: 7.25, stock: 20, image: svgImg('Bottle', '#1d4ed8'), is_active: 1 },
        ],
        orders: [],
    };
}

let db;
function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || !db.settings) { db = seed(); save(); }
    return db;
}
function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
    catch (e) { alert('ទំហំផ្ទុកក្នុង Browser ពេញ! សូមលុបទំនិញ ឬរូបភាពចាស់ៗ។'); return false; }
}
const nextId = k => ++db.seq[k];

/* បង្រួមរូបភាព → data URL (សន្សំទំហំ localStorage) */
function imageToDataURL(file, max = 700, quality = 0.8) {
    return new Promise((resolve, reject) => {
        if (!file || !/^image\/(jpeg|png|webp|gif)$/.test(file.type) || file.size > 5 * 1024 * 1024) return reject(new Error('bad image'));
        const fr = new FileReader();
        fr.onerror = reject;
        fr.onload = () => {
            const img = new Image();
            img.onerror = reject;
            img.onload = () => {
                const r = Math.min(1, max / Math.max(img.width, img.height));
                const c = document.createElement('canvas');
                c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                resolve(c.toDataURL('image/jpeg', quality));
            };
            img.src = fr.result;
        };
        fr.readAsDataURL(file);
    });
}

/* គណនាតម្លៃ (ប្រើទាំង Shop និងពេលដាក់ការកុម្ម៉ង់) */
function calcTotals(sub, couponPercent, zone) {
    const s = db.settings;
    const disc = +(sub * couponPercent / 100).toFixed(2);
    const after = sub - disc;
    let deliv = zone === 'Phnom Penh' ? s.delivery_pp : s.delivery_province;
    if (s.free_delivery_over > 0 && after >= s.free_delivery_over) deliv = 0;
    return { sub, disc, deliv, total: +Math.max(after + deliv, 0).toFixed(2) };
}
const findCoupon = code => db.coupons.find(c => c.code === String(code).trim().toUpperCase() && c.is_active) || null;

function placeOrder({ name, phone, zone, address, couponCode, cart, slip }) {
    if (!name || !phone || !address || !Object.keys(cart).length) return { error: 'សូមបំពេញព័ត៌មានឱ្យបានគ្រប់គ្រាន់!' };
    if (!/^[0-9+\s-]{8,20}$/.test(phone)) return { error: 'លេខទូរស័ព្ទមិនត្រឹមត្រូវ!' };
    const items = []; let sub = 0;
    for (const [id, qty] of Object.entries(cart)) {              // ពិនិត្យទាំងអស់មុនកាត់ស្តុក
        const p = db.products.find(x => x.id == id && x.is_active);
        if (!p) return { error: 'មានទំនិញក្នុងកន្ត្រកលែងមានលក់ហើយ។' };
        if (p.stock < qty) return { error: `ទំនិញ «${p.name}» សល់ត្រឹម ${p.stock} ប៉ុណ្ណោះ។` };
        items.push({ id: p.id, name: p.name, price: p.price, qty }); sub += p.price * qty;
    }
    const c = couponCode ? findCoupon(couponCode) : null;
    const t = calcTotals(sub, c ? c.discount_percent : 0, zone);
    let code; do { code = 'OD' + Array.from(crypto.getRandomValues(new Uint8Array(3)), b => b.toString(16).padStart(2, '0')).join('').toUpperCase(); }
    while (db.orders.some(o => o.order_code === code));
    items.forEach(i => { db.products.find(p => p.id === i.id).stock -= i.qty; });
    db.orders.unshift({
        id: nextId('order'), order_code: code, customer_name: name, customer_phone: phone, delivery_zone: zone,
        customer_address: address, items, subtotal_usd: +sub.toFixed(2), discount_usd: t.disc, delivery_usd: t.deliv,
        total_usd: t.total, coupon_code: c ? c.code : null, slip_image: slip, status: 'Pending', created_at: new Date().toLocaleString('sv-SE'),
    });
    if (!save()) { // rollback
        const o = db.orders.shift();
        o.items.forEach(i => { db.products.find(p => p.id === i.id).stock += i.qty; });
        return { error: 'រក្សាទុកមិនបាន (ទំហំពេញ)។' };
    }
    return { code };
}

function setStatus(id, status) {
    const o = db.orders.find(x => x.id === id);
    if (!o || !STATUSES[status] || o.status === 'Cancelled' || o.status === status) return false;
    if (status === 'Cancelled') o.items.forEach(i => { const p = db.products.find(x => x.id === i.id); if (p) p.stock += i.qty; });
    o.status = status; return save();
}

load();
return { get db() { return db; }, save, nextId, STATUSES, esc, money, imageToDataURL, calcTotals, findCoupon, placeOrder, setStatus };
})();
