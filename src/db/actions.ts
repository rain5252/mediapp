import { byId, isSlotPast } from './queries';
import type { DbState, OrderDoctor } from './types';

/** Remove one appointment; drop its order when nothing is left in it. Call inside updateDb. */
export function cancelAppointment(d: DbState, appointmentId: number) {
  const detail = d.orderDetails.find((x) => x.orderDoctorId === appointmentId);
  d.orderDoctors = d.orderDoctors.filter((x) => x.id !== appointmentId);
  d.orderDetails = d.orderDetails.filter((x) => x.orderDoctorId !== appointmentId);
  if (detail && !d.orderDetails.some((x) => x.orderId === detail.orderId))
    d.orders = d.orders.filter((o) => o.id !== detail.orderId);
}

/**
 * Slots of a doctor on a date that are still free, ignoring `exceptId`
 * (the appointment being moved may keep its own slot).
 */
export function freeSlotsFor(db: DbState, doctorId: number, date: string, exceptId?: number) {
  const doctor = byId(db.doctors, doctorId);
  if (!doctor) return [];
  const taken = new Set(
    db.orderDoctors
      .filter((o) => o.id !== exceptId && o.doctorId === doctorId && o.startDate === date)
      .map((o) => o.startTime),
  );
  for (const c of db.cart) if (c.doctorId === doctorId && c.startDate === date) taken.add(c.startTime);
  return db.timeWorkDetails
    .filter((t) => t.timeWorkId === doctor.timeWorkId)
    .map((t) => t.time)
    .filter((t) => !taken.has(t) && !isSlotPast(date, t));
}

/** Why an appointment cannot be moved to (doctor, date, slot), or null when it can. */
export function moveProblem(db: DbState, appt: OrderDoctor, doctorId: number, date: string, slot: string) {
  if (!byId(db.doctors, doctorId)) return 'Bác sĩ không còn trong hệ thống';
  if (!slot) return 'Vui lòng chọn giờ khám';
  if (!freeSlotsFor(db, doctorId, date, appt.id).includes(slot)) return 'Giờ này không còn trống';
  return null;
}

/** Move an appointment to another doctor / date / slot; the price follows the new doctor's service. */
export function moveAppointment(d: DbState, appointmentId: number, doctorId: number, date: string, slot: string) {
  const appt = d.orderDoctors.find((o) => o.id === appointmentId);
  const doctor = byId(d.doctors, doctorId);
  if (!appt || !doctor) return;
  appt.doctorId = doctorId;
  appt.startDate = date;
  appt.startTime = slot;
  appt.total = byId(d.services, doctor.serviceId)?.price ?? appt.total;
}

/** Readable random password for new doctor accounts (no look-alike characters). */
export function generatePassword(length = 8) {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (v) => chars[v % chars.length]).join('');
}
