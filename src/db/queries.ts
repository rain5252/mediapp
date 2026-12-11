import type { Account, CartItem, DbState, Doctor, OrderDoctor } from './types';

export const byId = <T extends { id: number }>(list: T[], id: number) => list.find((r) => r.id === id);

export function currentUser(db: DbState): Account | undefined {
  return db.sessionUserId == null ? undefined : byId(db.accounts, db.sessionUserId);
}

export function fileOfUser(db: DbState, userId: number) {
  return db.files.find((f) => f.userId === userId);
}

export function doctorOfUser(db: DbState, userId: number) {
  return db.doctors.find((d) => d.userId === userId);
}

/** Patient account behind a medical file. */
export function patientOf(db: DbState, fileId: number) {
  const file = byId(db.files, fileId);
  return file ? byId(db.accounts, file.userId) : undefined;
}

export const byStart = (a: Pick<OrderDoctor, 'startDate' | 'startTime'>, b: Pick<OrderDoctor, 'startDate' | 'startTime'>) =>
  a.startDate.localeCompare(b.startDate) || a.startTime.localeCompare(b.startTime, undefined, { numeric: true });

export function doctorInfo(db: DbState, d: Doctor) {
  const account = byId(db.accounts, d.userId);
  const room = byId(db.rooms, d.roomId);
  const service = byId(db.services, d.serviceId);
  const category = service ? byId(db.categories, service.categoryId) : undefined;
  const timeWork = byId(db.timeWorks, d.timeWorkId);
  const slots = db.timeWorkDetails.filter((t) => t.timeWorkId === d.timeWorkId);
  return { doctor: d, account, room, service, category, timeWork, slots };
}

export type DoctorInfo = ReturnType<typeof doctorInfo>;

export function orderDoctorInfo(db: DbState, od: Pick<OrderDoctor, 'doctorId'>) {
  const d = byId(db.doctors, od.doctorId);
  return d ? doctorInfo(db, d) : undefined;
}

/** Slots already taken for a doctor on a given date (confirmed bookings + current cart). */
export function takenSlots(db: DbState, doctorId: number, date: string): Set<string> {
  const taken = new Set<string>();
  for (const od of db.orderDoctors) if (od.doctorId === doctorId && od.startDate === date) taken.add(od.startTime);
  for (const c of db.cart) if (c.doctorId === doctorId && c.startDate === date) taken.add(c.startTime);
  return taken;
}

/** An appointment that has not started yet (a slot earlier today counts as finished). */
export const isUpcoming = (o: Pick<OrderDoctor, 'startDate' | 'startTime'>) => !isSlotPast(o.startDate, o.startTime);

/** True when a slot like "7:00-8:00" on `date` has already started. */
export function isSlotPast(date: string, slot: string, now = new Date()) {
  const today = todayIso();
  if (date !== today) return date < today;
  const [h, m] = slot.split('-')[0].split(':').map(Number);
  return h * 60 + (m || 0) <= now.getHours() * 60 + now.getMinutes();
}

/**
 * Why a cart item can no longer be booked, or null if it is still valid.
 * Checked again at confirmation time because the cart can sit for a while
 * (slot time passes, someone else books it, admin edits/deletes the doctor).
 */
export function cartItemProblem(db: DbState, c: CartItem): string | null {
  const d = byId(db.doctors, c.doctorId);
  if (!d) return 'Bác sĩ không còn trong hệ thống';
  if (isSlotPast(c.startDate, c.startTime)) return 'Đã quá giờ khám';
  if (!db.timeWorkDetails.some((t) => t.timeWorkId === d.timeWorkId && t.time === c.startTime))
    return 'Bác sĩ đã đổi lịch làm việc';
  if (db.orderDoctors.some((o) => o.doctorId === c.doctorId && o.startDate === c.startDate && o.startTime === c.startTime))
    return 'Giờ này vừa có người khác đặt';
  return null;
}

/** crypto.randomUUID only exists in secure contexts (https / localhost), not when opened via a LAN IP. */
export function uid() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export const formatMoney = (n: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(n);

export function formatDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

export function todayIso() {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** The next `n` days starting today, for the date chips in the booking screen. */
export function upcomingDays(n: number) {
  const base = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    return {
      iso: toIso(d),
      weekday: i === 0 ? 'Hôm nay' : i === 1 ? 'Ngày mai' : WEEKDAYS[d.getDay()],
      day: d.getDate(),
      month: d.getMonth() + 1,
    };
  });
}

export function weekdayOf(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  const names = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  return names[new Date(y, m - 1, d).getDay()];
}

/** Earliest upcoming appointment for a medical file. */
export function nextAppointment(db: DbState, fileId: number | undefined) {
  if (fileId == null) return undefined;
  return db.orderDoctors
    .filter((o) => o.fileId === fileId && isUpcoming(o))
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) || a.startTime.localeCompare(b.startTime, undefined, { numeric: true }),
    )[0];
}

export function greeting() {
  const h = new Date().getHours();
  return h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
}

export function nowTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
