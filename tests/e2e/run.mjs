import { chromium } from 'playwright-core';
import fs from 'node:fs';
// Chạy: npm run dev (cửa sổ khác), sau đó npm run test:e2e
// Biến môi trường: BASE_URL (mặc định http://localhost:5173), BROWSER (msedge | chrome)
const OUT = process.argv[2] ?? 'tests/e2e/screenshots';
fs.mkdirSync(OUT, { recursive: true });
const base = process.env.BASE_URL ?? 'http://localhost:5173';
const b = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge' });
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};
const tryCheck = async (name, fn) => {
  try {
    const r = await fn();
    check(name, r === true || r === undefined, typeof r === 'string' ? r : r === false ? 'false' : '');
  } catch (e) {
    check(name, false, e.message.split('\n')[0]);
  }
};

async function newPage(opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, ...opts });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && p.errors.push(m.text()));
  p.on('dialog', (d) => {
    p.errors.push('native dialog: ' + d.message());
    d.dismiss();
  });
  p.setDefaultTimeout(5000);
  p.setDefaultNavigationTimeout(15000);
  return p;
}
const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('mediapp.db')));
const mutate = async (p, fn) => {
  await p.evaluate((src) => {
    const d = JSON.parse(localStorage.getItem('mediapp.db'));
    new Function('d', src)(d);
    localStorage.setItem('mediapp.db', JSON.stringify(d));
  }, fn);
  await p.reload();
};
const fresh = async (p) => {
  await p.goto(base + '/login');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
};
async function login(p, u, pw) {
  await p.goto(base + '/login');
  await p.locator('form input').nth(0).fill(u);
  await p.locator('form input').nth(1).fill(pw);
  await p.click('form button[type=submit]');
}
const logoutRaw = (p) => mutate(p, 'd.sessionUserId = null; d.cart = [];');
async function register(p, name, user, pw = '1234', phone = '0912345678') {
  await p.goto(base + '/register');
  const i = p.locator('form input');
  await i.nth(0).fill(name);
  await i.nth(1).fill(phone);
  await i.nth(2).fill(user);
  await i.nth(3).fill(pw);
  await p.click('form button[type=submit]');
}
async function createFile(p) {
  await p.goto(base + '/account/file');
  await p.click('text=Tạo hồ sơ ngay');
  const f = p.locator('form input:not([disabled])');
  await f.nth(0).fill('2000-05-05');
  await f.nth(1).fill('012345678901');
  await f.nth(3).fill('Sinh viên');
  await f.nth(4).fill('a@example.com');
  await f.nth(5).fill('Hà Nội');
  await p.click('button:has-text("Tạo hồ sơ")');
  await p.waitForTimeout(200);
}
const toastText = (p) => p.locator('.toast').last().innerText({ timeout: 3000 });
const iso = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const dmy = (s) => s.split('-').reverse().join('/');

/* ======================= AUTH ======================= */
const p = await newPage();
await fresh(p);
await tryCheck('Chưa đăng nhập → chuyển về /login', async () => {
  await p.goto(base + '/orders');
  await p.waitForURL('**/login');
});
await tryCheck('Sai mật khẩu → báo lỗi trong form', async () => {
  await login(p, 'Admin', 'sai');
  return (await p.locator('.alert-error').innerText()).includes('không đúng');
});
await tryCheck('Tên đăng nhập không phân biệt hoa thường', async () => {
  await login(p, 'admin', 'Admin');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'));
  return (await db(p)).sessionUserId === 3;
});
await tryCheck('Đã đăng nhập vào /login → về trang chủ', async () => {
  await p.goto(base + '/login');
  await p.waitForURL(base + '/');
});
await logoutRaw(p);
await tryCheck('Đăng nhập xong quay lại trang đang mở dở', async () => {
  await p.goto(base + '/notify');
  await p.waitForURL('**/login');
  await p.locator('form input').nth(0).fill('Admin');
  await p.locator('form input').nth(1).fill('Admin');
  await p.click('form button[type=submit]');
  await p.waitForURL('**/notify');
});
await logoutRaw(p);
await tryCheck('Đăng ký tài khoản mới', async () => {
  await register(p, 'Nguyễn Văn An', 'an');
  await p.waitForURL('**/login');
});
await tryCheck('Đăng ký trùng tên đăng nhập bị chặn', async () => {
  await register(p, 'X', 'AN');
  await p.waitForSelector('.alert-error');
  return p.url().includes('/register');
});
await tryCheck('Đăng ký: mật khẩu < 4 ký tự bị chặn', async () => {
  await register(p, 'Y', 'yyy', '12');
  await p.waitForTimeout(300);
  return !(await db(p)).accounts.some((a) => a.userName === 'yyy');
});
await tryCheck('Đăng ký: họ tên toàn dấu cách bị chặn', async () => {
  await register(p, '    ', 'spaceuser');
  await p.waitForTimeout(300);
  const has = (await db(p)).accounts.find((a) => a.userName === 'spaceuser');
  return has ? `đã tạo tài khoản với họ tên rỗng "${has.fullName}"` : true;
});
await tryCheck('Nút dùng thử nhanh đăng nhập ngay', async () => {
  await p.goto(base + '/login');
  await p.click('.demo-btn:has-text("Bác sĩ")');
  await p.waitForSelector('.hero');
  return (await db(p)).sessionUserId === 1000;
});
await logoutRaw(p);

/* ======================= ROLE GUARDS ======================= */
await login(p, 'an', '1234');
await p.waitForSelector('.hero');
await tryCheck('Bệnh nhân vào /admin/doctors → bị chặn', async () => {
  await p.goto(base + '/admin/doctors');
  await p.waitForURL(base + '/');
});
await logoutRaw(p);
await login(p, 'Admin', 'Admin');
await p.waitForSelector('.admin-shell');
await tryCheck('Admin vào /cart, /book/1 → bị chặn', async () => {
  await p.goto(base + '/cart');
  await p.waitForURL(base + '/');
  await p.goto(base + '/book/1');
  await p.waitForURL(base + '/');
});
await tryCheck('Admin vào /doctors (trang đặt lịch) → về trang tổng quan', async () => {
  await p.goto(base + '/doctors');
  await p.waitForURL(base + '/');
  return (await p.locator('.sidebar').count()) === 1;
});
await logoutRaw(p);

/* ======================= PATIENT ======================= */
await login(p, 'an', '1234');
await p.waitForSelector('.hero');
await tryCheck('Trang chủ nhắc tạo hồ sơ khi chưa có', () => p.locator('.callout:has-text("Hoàn thiện hồ sơ")').isVisible());
await tryCheck('Tìm kiếm từ trang chủ → lọc bác sĩ', async () => {
  await p.fill('.hero-search input', 'Diệu');
  await p.click('.hero-search button');
  await p.waitForURL('**/doctors?q=*');
  await p.waitForSelector('.doctor-card');
  const n = await p.locator('.doctor-card').count();
  return n === 1 || `${n} kết quả`;
});
await tryCheck('Lọc theo chuyên khoa (chip)', async () => {
  await p.goto(base + '/doctors');
  await p.click('.chip:has-text("Mắt")');
  const n = await p.locator('.doctor-card').count();
  return n === 1 || `${n} kết quả`;
});
await tryCheck('Không có kết quả → trạng thái rỗng + Xoá bộ lọc', async () => {
  await p.fill('.search-box input', 'zzzz');
  await p.waitForSelector('.empty');
  await p.click('text=Xoá bộ lọc');
  await p.waitForTimeout(300);
  return (await p.locator('.doctor-card').count()) === 4;
});
await tryCheck('Đang ở /doctors, tìm lại từ trang chủ → ô tìm kiếm cập nhật', async () => {
  await p.goto(base + '/doctors?q=Vinh');
  await p.evaluate(() => {
    history.pushState({}, '', '/doctors?q=Minh');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await p.waitForTimeout(200);
  const v = await p.locator('.search-box input').inputValue();
  return v === 'Minh' || `ô tìm kiếm vẫn là "${v}"`;
});
await tryCheck('Click bác sĩ ở trang chủ → chỉ hiện bác sĩ đó', async () => {
  await p.goto(base + '/');
  await p.locator('.doctor-mini').nth(2).click();
  return (await p.locator('.doctor-card').count()) === 1;
});
await tryCheck('Đặt lịch khi chưa có hồ sơ → sang tạo hồ sơ', async () => {
  await p.goto(base + '/doctors');
  await p.locator('.doctor-card button:has-text("Đặt lịch")').first().click();
  await p.waitForURL('**/account/file');
});
await tryCheck('CCCD sai định dạng bị chặn', async () => {
  await p.click('text=Tạo hồ sơ ngay');
  const f = p.locator('form input:not([disabled])');
  await f.nth(0).fill('2000-05-05');
  await f.nth(1).fill('abc');
  await f.nth(3).fill('SV');
  await f.nth(4).fill('a@b.co');
  await f.nth(5).fill('HN');
  await p.click('button:has-text("Tạo hồ sơ")');
  await p.waitForTimeout(300);
  return (await db(p)).files.length === 0;
});
await tryCheck('Tạo hồ sơ xong → quay lại bước chọn giờ', async () => {
  await p.locator('form input:not([disabled])').nth(1).fill('012345678901');
  await p.click('button:has-text("Tạo hồ sơ")');
  await p.waitForURL('**/book/1');
});
await tryCheck('Nút Tiếp tục bị khoá khi chưa chọn giờ', () => p.locator('button:has-text("Tiếp tục")').isDisabled());
await tryCheck('Giờ đã qua hôm nay bị khoá đúng', async () => {
  await p.locator('.day-chip').nth(0).click();
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const btns = p.locator('.slot-btn');
  const n = await btns.count();
  const bad = [];
  for (let i = 0; i < n; i++) {
    const t = (await btns.nth(i).innerText()).split('\n')[0];
    const [h, m] = t.split('-')[0].split(':').map(Number);
    if (h * 60 + m <= mins !== (await btns.nth(i).isDisabled())) bad.push(t);
  }
  return bad.length === 0 || 'sai: ' + bad.join(',');
});
await tryCheck('Chọn ngày khác bằng ô lịch', async () => {
  await p.fill('.other-date input', iso(20));
  await p.locator('.slot-btn:not([disabled])').first().click();
  return (await p.locator('.sticky-bar').innerText()).includes(dmy(iso(20)));
});
await tryCheck('Thêm vào giỏ → trang xác nhận', async () => {
  await p.click('button:has-text("Tiếp tục")');
  await p.waitForURL('**/cart');
  return (await p.locator('.appt-card').count()) === 1;
});
await tryCheck('Giờ đã nằm trong giỏ bị khoá khi đặt lại', async () => {
  await p.goto(base + '/book/1');
  await p.fill('.other-date input', iso(20));
  return p.locator('.slot-btn').first().isDisabled();
});
await tryCheck('Badge giỏ trên thanh điều hướng', async () => (await p.locator('.nav .badge').innerText()) === '1');
await tryCheck('Thêm lượt thứ 2, xoá 1 lượt trong giỏ', async () => {
  await p.goto(base + '/book/3');
  await p.locator('.day-chip').nth(3).click();
  await p.locator('.slot-btn:not([disabled])').first().click();
  await p.click('button:has-text("Tiếp tục")');
  await p.waitForURL('**/cart');
  const before = await p.locator('.appt-card').count();
  await p.locator('.appt-card button[aria-label="Xoá lượt khám"]').last().click();
  return (before === 2 && (await p.locator('.appt-card').count()) === 1) || `trước=${before}`;
});
await tryCheck('Tổng tiền đúng', async () => (await p.locator('.sticky-bar').innerText()).includes('200.000'));
await tryCheck('Xác nhận đặt lịch → lưu đơn + chi tiết', async () => {
  await p.click('button:has-text("Xác nhận đặt lịch")');
  await p.waitForURL('**/orders');
  const d = await db(p);
  return d.orders.length === 1 && d.orderDoctors.length === 1 && d.orderDetails.length === 1 && d.cart.length === 0;
});
await tryCheck('Lịch khám: tab Sắp tới / Đã khám đúng', async () => {
  await mutate(
    p,
    "d.orderDoctors.push({id:99,fileId:d.files[0].id,doctorId:2,startDate:'2025-01-02',startTime:'7:00-8:00',total:100000}); d.orderDetails.push({orderId:1,orderDoctorId:99});",
  );
  const up = await p.locator('.appt-card').count();
  await p.click('.tabs button:has-text("Đã khám")');
  const past = await p.locator('.appt-card').count();
  return (up === 1 && past === 1) || `sắp tới=${up}, đã khám=${past}`;
});
await tryCheck('Bệnh nhân huỷ được lịch khám sắp tới', async () => {
  await p.goto(base + '/orders');
  const btn = p.locator('.appt-card button:has-text("Huỷ lịch")');
  if (!(await btn.count())) return 'không có nút huỷ';
  // add a 2nd upcoming appointment to cancel, keep the original one
  await mutate(p, `d.orderDoctors.push({id:98,fileId:d.files[0].id,doctorId:4,startDate:'${iso(9)}',startTime:'7:00-8:00',total:400000}); d.orders.push({id:50,fileId:d.files[0].id,orderDate:'${iso(0)}',orderTime:'10:00'}); d.orderDetails.push({orderId:50,orderDoctorId:98});`);
  await p.locator('.appt-card:has-text("Bác sĩ Diệu") button:has-text("Huỷ lịch")').click();
  await p.click('.modal.confirm .btn-danger');
  await p.waitForTimeout(200);
  const d = await db(p);
  const gone = !d.orderDoctors.some((o) => o.id === 98) && !d.orderDetails.some((o) => o.orderDoctorId === 98) && !d.orders.some((o) => o.id === 50);
  const pastHasNoBtn = await (async () => { await p.click('.tabs button:has-text("Đã khám")'); return (await p.locator('.appt-card button:has-text("Huỷ lịch")').count()) === 0; })();
  return (gone && pastHasNoBtn) || `gone=${gone} pastHasNoBtn=${pastHasNoBtn}`;
});
await tryCheck('Thông báo chỉ hiện lịch sắp tới', async () => {
  await p.goto(base + '/notify');
  return (await p.locator('.notify-item').count()) === 1;
});
await tryCheck('Trang chủ hiện thẻ Lịch khám sắp tới', async () => {
  await p.goto(base + '/');
  return p.locator('.next-appt').isVisible();
});
await tryCheck('Xem/sửa hồ sơ bệnh án', async () => {
  await p.goto(base + '/account/file');
  await p.click('button:has-text("Sửa")');
  await p.locator('form input:not([disabled])').nth(3).fill('Kỹ sư');
  await p.click('button:has-text("Lưu thay đổi")');
  return (await p.locator('.info-grid').innerText()).includes('Kỹ sư');
});
await tryCheck('Sửa thông tin cá nhân + ảnh đại diện', async () => {
  await p.goto(base + '/account/profile');
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mP8z8Dwn4GBgYGJAQoAAAz/AQNbz3ZsAAAAAElFTkSuQmCC',
    'base64',
  );
  await p.setInputFiles('input[type=file]', { name: 'a.png', mimeType: 'image/png', buffer: png });
  await p.waitForSelector('.image-picker img');
  await p.locator('form input:not([disabled]):not([type=file])').nth(0).fill('Nguyễn Văn Bình');
  await p.click('button:has-text("Lưu thay đổi")');
  await p.waitForURL('**/account');
  const me = (await db(p)).accounts.find((a) => a.userName === 'an');
  return (me.fullName === 'Nguyễn Văn Bình' && me.img?.startsWith('data:image')) || JSON.stringify({ n: me.fullName, img: !!me.img });
});
await tryCheck('Sửa tên đăng nhập trùng bị chặn', async () => {
  await p.goto(base + '/account/profile');
  await p.locator('form input:not([disabled]):not([type=file])').nth(1).fill('admin');
  await p.click('button:has-text("Lưu thay đổi")');
  return p.locator('.alert-error').isVisible();
});
await tryCheck('Đăng xuất: bấm Huỷ thì vẫn ở lại', async () => {
  await p.goto(base + '/account');
  await p.click('.menu-item:has-text("Đăng xuất")');
  await p.click('.modal.confirm button:has-text("Huỷ")');
  return (await db(p)).sessionUserId != null;
});
await tryCheck('Dữ liệu giữ nguyên sau khi tải lại trang', async () => {
  await p.reload();
  return (await db(p)).orders.length === 1 && p.url().includes('/account');
});

/* ---- data-integrity edge cases ---- */
await tryCheck('Giỏ có lượt khám đã quá giờ → bị đánh dấu, không đặt được', async () => {
  await mutate(p, `d.cart=[{key:'old',doctorId:2,startDate:'2025-06-01',startTime:'7:00-8:00',total:100000}]`);
  await p.goto(base + '/cart');
  const flagged = await p.locator('.appt-invalid .tag-danger').count();
  const disabled = await p.locator('button:has-text("Xác nhận đặt lịch")').isDisabled();
  await p.evaluate(() => document.querySelector('.sticky-bar .btn')?.removeAttribute('disabled'));
  await p.locator('button:has-text("Xác nhận đặt lịch")').click();
  await p.waitForTimeout(300);
  const d = await db(p);
  const booked = d.orderDoctors.some((o) => o.startDate === '2025-06-01');
  return (flagged === 1 && disabled && !booked) || `flagged=${flagged} disabled=${disabled} booked=${booked}`;
});
await mutate(p, "d.cart=[]; d.orderDoctors=d.orderDoctors.filter(o=>o.startDate!=='2025-06-01');");
await tryCheck('Hai người cùng giữ 1 giờ → người xác nhận sau bị chặn', async () => {
  await mutate(p, `d.cart=[{key:'x',doctorId:2,startDate:'${iso(25)}',startTime:'7:00-8:00',total:100000}]; d.orderDoctors.push({id:500,fileId:999,doctorId:2,startDate:'${iso(25)}',startTime:'7:00-8:00',total:100000});`);
  await p.goto(base + '/cart');
  const flagged = await p.locator('.appt-invalid .tag-danger').count();
  const disabled = await p.locator('button:has-text("Xác nhận đặt lịch")').isDisabled();
  await p.evaluate(() => document.querySelector('.sticky-bar .btn')?.removeAttribute('disabled'));
  await p.locator('button:has-text("Xác nhận đặt lịch")').click();
  await p.waitForTimeout(300);
  const d = await db(p);
  const booked = d.orderDoctors.filter((o) => o.doctorId === 2 && o.startDate === iso(25)).length > 1;
  return (flagged === 1 && disabled && !booked) || `flagged=${flagged} disabled=${disabled} booked=${booked}`;
});
await mutate(p, `d.cart=[]; d.orderDoctors=d.orderDoctors.filter(o=>o.startDate!=='${iso(25)}');`);
await tryCheck('Giỏ chứa bác sĩ đã bị admin xoá → bị đánh dấu, không đặt được', async () => {
  await mutate(p, `d.cart=[{key:'g',doctorId:777,startDate:'${iso(5)}',startTime:'7:00-8:00',total:1}]`);
  await p.goto(base + '/cart');
  const flagged = await p.locator('.appt-invalid .tag-danger').count();
  const disabled = await p.locator('button:has-text("Xác nhận đặt lịch")').isDisabled();
  await p.evaluate(() => document.querySelector('.sticky-bar .btn')?.removeAttribute('disabled'));
  await p.locator('button:has-text("Xác nhận đặt lịch")').click();
  await p.waitForTimeout(300);
  const d = await db(p);
  const booked = d.orderDoctors.some((o) => o.doctorId === 777);
  return (flagged === 1 && disabled && !booked) || `flagged=${flagged} disabled=${disabled} booked=${booked}`;
});
await mutate(p, 'd.cart=[]; d.orderDoctors=d.orderDoctors.filter(o=>o.doctorId!==777);');
check('Bệnh nhân: không có lỗi console', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));

/* ======================= DOCTOR ======================= */
const q = await newPage();
await q.goto(base + '/login');
await q.evaluate((s) => localStorage.setItem('mediapp.db', s), JSON.stringify(await db(p)));
await mutate(q, 'd.sessionUserId = 1000');
await tryCheck('Bác sĩ thấy lịch bệnh nhân đã đặt mình', async () => {
  await q.goto(base + '/orders');
  return (await q.locator('.appt-card').innerText()).includes('Nguyễn Văn Bình');
});
await tryCheck('Bác sĩ thấy thông báo lịch sắp tới', async () => {
  await q.goto(base + '/notify');
  return (await q.locator('.notify-item').count()) === 1;
});
await tryCheck('Chấm đỏ Thông báo của bác sĩ tắt khi chỉ còn lịch đã qua', async () => {
  await mutate(q, "d.orderDoctors = d.orderDoctors.map(o => o.doctorId===1 ? {...o, startDate:'2025-01-01'} : o)");
  await q.goto(base + '/');
  return (await q.locator('.nav .dot').count()) === 0 || 'vẫn hiện chấm đỏ';
});
check('Bác sĩ: không có lỗi console', q.errors.length === 0, q.errors.slice(0, 3).join(' | '));

/* ======================= ADMIN ======================= */
await mutate(p, 'd.sessionUserId = 3');
const fillModal = async (vals) => {
  const m = p.locator('.modal input:not([type=file]):not([disabled])');
  for (const [i, v] of Object.entries(vals)) await m.nth(Number(i)).fill(v);
};
await tryCheck('Admin: thêm bác sĩ mới', async () => {
  await p.goto(base + '/admin/doctors');
  await p.click('button:has-text("Thêm bác sĩ")');
  await fillModal({ 0: 'Bác sĩ Lan', 1: '0901', 2: 'DrLan', 3: 'pass', 4: '1990-02-02', 5: 'CKI' });
  await p.locator('.modal select').nth(1).selectOption({ label: 'Khám sản khoa' });
  await p.click('.modal button[type=submit]');
  await p.waitForSelector('.cred-box');
  const shown = await p.locator('.cred-box').innerText();
  await p.click('.modal button:has-text("Xong")');
  await p.waitForSelector('text=Bác sĩ Lan');
  return ((await db(p)).doctors.length === 5 && shown.includes('DrLan') && shown.includes('pass')) || 'thiếu thông tin đăng nhập';
});
await tryCheck('Admin: thêm bác sĩ trùng tên đăng nhập bị chặn', async () => {
  await p.click('button:has-text("Thêm bác sĩ")');
  await fillModal({ 0: 'A', 1: '1', 2: 'drlan', 3: 'xxxx', 4: '1990-01-01' });
  await p.click('.modal button[type=submit]');
  const t = await toastText(p);
  await p.keyboard.press('Escape');
  return t.includes('tồn tại');
});
await tryCheck('Bác sĩ mới đăng nhập được', async () => {
  const q2 = await newPage();
  await q2.goto(base + '/login');
  await q2.evaluate((s) => localStorage.setItem('mediapp.db', s), JSON.stringify({ ...(await db(p)), sessionUserId: null }));
  await login(q2, 'DrLan', 'pass');
  await q2.waitForSelector('.hero-doctor');
  await q2.context().close();
});
await tryCheck('Admin: sửa bác sĩ — form điền sẵn đúng, đổi ca + mật khẩu', async () => {
  await p.locator('.admin-row:has-text("Bác sĩ Vinh") button[aria-label="Sửa"]').click();
  const sel = p.locator('.modal select');
  const room = await sel.nth(0).inputValue();
  const svc = await sel.nth(1).inputValue();
  const tw = await sel.nth(2).inputValue();
  if (svc !== '2' || room !== '2' || tw !== '2') return `điền sẵn sai: room=${room} svc=${svc} tw=${tw}`;
  await sel.nth(2).selectOption({ label: 'Cả ngày' });
  await p.locator('.modal .input-wrap input').fill('newpass');
  await p.click('.modal button[type=submit]');
  await p.waitForTimeout(300);
  const d = await db(p);
  return d.doctors.find((x) => x.id === 1).timeWorkId === 3 && d.accounts.find((a) => a.id === 1000).passWord === 'newpass';
});
await tryCheck('Admin: xoá bác sĩ có lịch khám bị chặn', async () => {
  await p.locator('.admin-row:has-text("Bác sĩ Minh") button[aria-label="Xoá"]').click();
  return (await toastText(p)).includes('không thể xoá');
});
await tryCheck('Admin: xoá bác sĩ (xác nhận) → xoá cả tài khoản', async () => {
  await p.locator('.admin-row:has-text("Bác sĩ Lan") button[aria-label="Xoá"]').click();
  await p.click('.modal.confirm .btn-danger');
  await p.waitForTimeout(200);
  const d = await db(p);
  return d.doctors.length === 4 && !d.accounts.some((a) => a.userName === 'DrLan');
});
await tryCheck('Admin: thêm dịch vụ giá lẻ (150.500đ)', async () => {
  await p.goto(base + '/admin/services');
  await p.click('button:has-text("Thêm dịch vụ")');
  await p.locator('.modal input:not([type=file])').nth(0).fill('Khám nhi');
  await p.locator('.modal input[type=number]').fill('150500');
  await p.click('.modal button[type=submit]');
  await p.waitForTimeout(300);
  const ok = (await db(p)).services.some((s) => s.name === 'Khám nhi');
  if (!ok) await p.keyboard.press('Escape');
  return ok || 'trình duyệt chặn vì step=1000';
});
await tryCheck('Admin: sửa dịch vụ', async () => {
  await p.goto(base + '/admin/services');
  await p.locator('.admin-row:has-text("Khám mắt") button[aria-label="Sửa"]').click();
  await p.locator('.modal input[type=number]').fill('120000');
  await p.click('.modal button[type=submit]');
  await p.waitForTimeout(200);
  return (await db(p)).services.find((s) => s.id === 1).price === 120000;
});
await tryCheck('Admin: xoá dịch vụ đang dùng bị chặn, dịch vụ trống xoá được', async () => {
  await p.locator('.admin-row:has-text("Khám mắt") button[aria-label="Xoá"]').click();
  const t = await toastText(p);
  await p.locator('.admin-row:has-text("Khám nội khoa") button[aria-label="Xoá"]').click();
  await p.click('.modal.confirm .btn-danger');
  await p.waitForTimeout(200);
  return (t.includes('không thể xoá') && !(await db(p)).services.some((s) => s.id === 5)) || t;
});
for (const [path, name, add, used, unused] of [
  ['/admin/categories', 'loại khám', ['Khám tổng quát'], 'Khám theo ngày', 'Khám tổng quát 2'],
  ['/admin/rooms', 'phòng', ['P999', 'Tầng 9'], 'P101', 'P504'],
  ['/admin/time-works', 'ca làm việc', ['Buổi tối'], 'Buổi sáng', 'Buổi tối 2'],
]) {
  await tryCheck(`Admin: ${name} — thêm/sửa/xoá + chặn xoá mục đang dùng`, async () => {
    await p.goto(base + path);
    const before = await p.locator('tbody tr').count();
    await p.click('button:has-text("Thêm")');
    for (const [i, v] of add.entries()) await p.locator('.modal input').nth(i).fill(v);
    await p.click('.modal button[type=submit]');
    await p.waitForTimeout(150);
    if ((await p.locator('tbody tr').count()) !== before + 1) return 'không thêm được';
    await p.locator(`tr:has-text("${add[0]}") button[aria-label="Sửa"]`).click();
    await p.locator('.modal input').nth(0).fill(add[0] + ' 2');
    await p.click('.modal button[type=submit]');
    await p.waitForTimeout(150);
    if (!(await p.locator(`td:text-is("${add[0]} 2")`).count())) return 'không sửa được';
    await p.locator(`tr:has(td:text-is("${used}")) button[aria-label="Xoá"]`).first().click();
    if (await p.locator('.modal.confirm').count()) {
      await p.click('.modal.confirm button:has-text("Huỷ")');
      return 'cho phép xoá mục đang được dùng';
    }
    await p.locator(`tr:has(td:text-is("${unused}")) button[aria-label="Xoá"]`).first().click();
    await p.click('.modal.confirm .btn-danger');
    await p.waitForTimeout(150);
    return (await p.locator('tbody tr').count()) === before || 'xoá không thành công';
  });
}
await tryCheck('Admin: phòng tên toàn dấu cách bị chặn', async () => {
  await p.goto(base + '/admin/rooms');
  const before = (await db(p)).rooms.length;
  await p.click('button:has-text("Thêm")');
  await p.locator('.modal input').nth(0).fill('   ');
  await p.locator('.modal input').nth(1).fill('   ');
  await p.click('.modal button[type=submit]');
  await p.waitForTimeout(200);
  const after = (await db(p)).rooms.length;
  if (await p.locator('.modal').count()) await p.keyboard.press('Escape');
  return after === before || 'đã lưu phòng có tên rỗng';
});
await tryCheck('Admin: giờ làm việc — thêm theo ca, xoá', async () => {
  await p.goto(base + '/admin/time-work-details');
  const before = (await db(p)).timeWorkDetails.length;
  await p.click('button:has-text("Thêm")');
  await p.locator('.modal select').selectOption({ label: 'Buổi chiều' });
  await p.locator('.modal input').fill('18:00-19:00');
  await p.click('.modal button[type=submit]');
  await p.waitForTimeout(150);
  const row = (await db(p)).timeWorkDetails.find((t) => t.time === '18:00-19:00');
  if (row?.timeWorkId !== 2) return 'sai ca';
  await p.locator('tr:has-text("18:00-19:00") button[aria-label="Xoá"]').click();
  await p.click('.modal.confirm .btn-danger');
  await p.waitForTimeout(150);
  return (await db(p)).timeWorkDetails.length === before;
});
await tryCheck('Admin: giờ làm việc sai định dạng (VD "abc") bị chặn', async () => {
  await p.click('button:has-text("Thêm")');
  await p.locator('.modal input').fill('abc');
  await p.click('.modal button[type=submit]');
  await p.waitForTimeout(150);
  const bad = (await db(p)).timeWorkDetails.some((t) => t.time === 'abc');
  if (await p.locator('.modal').count()) await p.keyboard.press('Escape');
  return !bad || 'đã lưu khung giờ "abc"';
});
await tryCheck('Admin: giờ làm việc bắt đầu sau kết thúc (9:00-8:00) bị chặn', async () => {
  await p.click('button:has-text("Thêm")');
  await p.locator('.modal input').fill('9:00-8:00');
  await p.click('.modal button[type=submit]');
  await p.waitForTimeout(150);
  const bad = (await db(p)).timeWorkDetails.some((t) => t.time === '9:00-8:00');
  if (await p.locator('.modal').count()) await p.keyboard.press('Escape');
  return !bad || 'đã lưu 9:00-8:00';
});
await tryCheck('Admin: đặt lại mật khẩu bác sĩ → hiện mật khẩu mới', async () => {
  await p.goto(base + '/admin/doctors');
  const before = (await db(p)).accounts.find((a) => a.id === 1001).passWord;
  await p.locator('.admin-row:has-text("Bác sĩ Minh") button[aria-label="Đặt lại mật khẩu"]').click();
  await p.click('.modal.confirm .btn-primary');
  const shown = (await p.locator('.cred-pass').innerText()).trim();
  await p.click('.modal button:has-text("Xong")');
  const after = (await db(p)).accounts.find((a) => a.id === 1001).passWord;
  return (after !== before && after === shown) || `mật khẩu ${before} → ${after}, hiển thị ${shown}`;
});
await tryCheck('Admin: tổng quan có công suất theo bác sĩ', async () => {
  await p.goto(base + '/');
  return (await p.locator('.load-row').count()) === (await db(p)).doctors.length;
});
await tryCheck('Admin: điều phối – chuyển lượt khám sang bác sĩ khác', async () => {
  const d0 = await db(p);
  const fileId = d0.files[0].id;
  await mutate(p, `d.orders.push({id:900,fileId:${fileId},orderDate:'${iso(0)}',orderTime:'08:00'});d.orderDoctors.push({id:900,fileId:${fileId},doctorId:3,startDate:'${iso(4)}',startTime:'8:15-9:15',total:300000});d.orderDetails.push({orderId:900,orderDoctorId:900});`);
  await p.goto(base + `/admin/schedule?date=${iso(4)}`);
  await p.locator('[data-doctor="3"] button[aria-label="Điều phối"]').click();
  await p.locator('.modal select').selectOption('2');
  await p.locator('.modal .slot-btn:has-text("9:30-10:30")').click();
  await p.click('.modal button[type=submit]');
  await p.waitForTimeout(200);
  const d1 = await db(p);
  const o = d1.orderDoctors.find((x) => x.id === 900);
  const price = d1.services.find((sv) => sv.id === d1.doctors.find((x) => x.id === 2).serviceId).price;
  return (o.doctorId === 2 && o.startTime === '9:30-10:30' && o.total === price) || JSON.stringify(o);
});
await tryCheck('Admin: điều phối – giờ đã có người không hiện để chọn', async () => {
  await mutate(p, `d.orderDoctors.push({id:901,fileId:d.files[0].id,doctorId:2,startDate:'${iso(4)}',startTime:'7:00-8:00',total:100000});`);
  await p.goto(base + `/admin/schedule?date=${iso(4)}`);
  await p.locator('[data-doctor="2"] .board-slot:has-text("9:30-10:30") button[aria-label="Điều phối"]').click();
  const slots = await p.locator('.modal .slot-btn').allInnerTexts();
  await p.keyboard.press('Escape');
  return (!slots.includes('7:00-8:00') && slots.includes('9:30-10:30')) || slots.join(',');
});
await tryCheck('Admin: điều phối – huỷ lượt khám', async () => {
  await p.locator('[data-doctor="2"] .board-slot:has-text("9:30-10:30") button[aria-label="Huỷ lượt khám"]').click();
  await p.click('.modal.confirm .btn-danger');
  await p.waitForTimeout(200);
  const d = await db(p);
  return (!d.orderDoctors.some((x) => x.id === 900) && !d.orders.some((x) => x.id === 900)) || 'chưa huỷ';
});
await tryCheck('Admin: trang Lịch khám có thống kê + đơn', async () => {
  await p.goto(base + '/orders');
  return (await p.locator('.stat').count()) === 3 && (await p.locator('.order-card').count()) >= 1;
});
await tryCheck('Admin: khôi phục dữ liệu mẫu', async () => {
  await p.goto(base + '/account');
  await p.click('.menu-item:has-text("Khôi phục")');
  await p.click('.modal.confirm .btn-danger');
  await p.waitForURL('**/login');
  const d = await db(p);
  return d.orders.length === 0 && d.accounts.length === 5 && d.services.length === 7;
});
check('Admin: không có lỗi console', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));

/* ======================= LAN / insecure context ======================= */
await tryCheck('Mở qua IP LAN (http, không có crypto.randomUUID) vẫn đặt lịch được', async () => {
  const r = await newPage();
  await r.addInitScript(() => {
    try {
      Object.defineProperty(Crypto.prototype, 'randomUUID', { value: undefined, configurable: true });
    } catch {}
  });
  await r.goto(base + '/login');
  await r.evaluate(() => localStorage.clear());
  await register(r, 'LAN', 'lan');
  await login(r, 'lan', '1234');
  await r.waitForSelector('.hero');
  await createFile(r);
  await r.goto(base + '/book/3');
  await r.locator('.day-chip').nth(2).click();
  await r.locator('.slot-btn:not([disabled])').first().click();
  await r.click('button:has-text("Tiếp tục")');
  await r.waitForURL('**/cart', { timeout: 3000 }).catch(() => {});
  const ok = r.url().includes('/cart');
  const errs = r.errors.join(' | ');
  await r.context().close();
  return ok || 'không sang được bước xác nhận: ' + errs.slice(0, 140);
});

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} PASS`);
console.log('FAILED:\n' + results.filter((r) => !r.ok).map((r) => ` - ${r.name}: ${r.detail}`).join('\n'));
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
