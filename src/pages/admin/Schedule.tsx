import { ArrowLeftRight, CalendarRange, Clock, DoorOpen, Phone, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useConfirm, useToast } from '../../components/Toast';
import { Avatar, Empty, Field, Modal, PageHeader } from '../../components/ui';
import { cancelAppointment, freeSlotsFor, moveAppointment, moveProblem } from '../../db/actions';
import {
  byId,
  doctorInfo,
  formatDate,
  formatMoney,
  isSlotPast,
  patientOf,
  todayIso,
  upcomingDays,
  weekdayOf,
} from '../../db/queries';
import { getDb, updateDb, useDb } from '../../db/store';
import type { OrderDoctor } from '../../db/types';

/**
 * Admin coordination board: every doctor's slots for one day, with the booked patient in each.
 * From here the admin can move an appointment to another doctor / date / time, or cancel it.
 */
export function SchedulePage() {
  const db = useDb();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const days = useMemo(() => upcomingDays(14), []);
  const date = params.get('date') ?? todayIso();
  const doctorFilter = Number(params.get('doctor')) || 0;
  const [moving, setMoving] = useState<OrderDoctor | null>(null);

  const setParam = (key: string, value: string) => {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    setParams(p, { replace: true });
  };

  const doctors = db.doctors.filter((d) => !doctorFilter || d.id === doctorFilter);
  const dayAppts = db.orderDoctors.filter((o) => o.startDate === date);
  const totalSlots = db.doctors.reduce((s, d) => s + doctorInfo(db, d).slots.length, 0);
  const orphan = dayAppts.filter((o) => !byId(db.doctors, o.doctorId));

  const cancel = async (appt: OrderDoctor) => {
    const p = patientOf(db, appt.fileId);
    const ok = await confirm({
      title: 'Huỷ lượt khám?',
      message: `Lượt khám của ${p?.fullName ?? 'bệnh nhân'} lúc ${appt.startTime}, ${formatDate(appt.startDate)} sẽ bị huỷ.`,
      confirmText: 'Huỷ lượt khám',
      danger: true,
    });
    if (!ok) return;
    updateDb((d) => cancelAppointment(d, appt.id));
    toast('Đã huỷ lượt khám', 'info');
  };

  return (
    <div className="page">
      <PageHeader
        title="Điều phối lịch khám"
        subtitle={`${weekdayOf(date)}, ${formatDate(date)} · ${dayAppts.length}/${totalSlots} khung giờ đã có bệnh nhân`}
      />

      <div className="card schedule-toolbar">
        <div className="day-row">
          {days.map((d) => (
            <button
              type="button"
              key={d.iso}
              className={`day-chip${date === d.iso ? ' active' : ''}`}
              onClick={() => setParam('date', d.iso)}
            >
              <span className="day-wd">{d.weekday}</span>
              <span className="day-num">{d.day}</span>
              <span className="day-m">Th{d.month}</span>
            </button>
          ))}
        </div>
        <div className="schedule-filters">
          <label className="other-date">
            <span className="muted small">Ngày khác:</span>
            <input type="date" value={date} onChange={(e) => e.target.value && setParam('date', e.target.value)} />
          </label>
          <label className="other-date">
            <span className="muted small">Bác sĩ:</span>
            <select value={doctorFilter} onChange={(e) => setParam('doctor', e.target.value === '0' ? '' : e.target.value)}>
              <option value={0}>Tất cả bác sĩ</option>
              {db.doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {doctorInfo(db, d).account?.fullName}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {doctors.length === 0 ? (
        <Empty icon={CalendarRange} title="Chưa có bác sĩ nào" />
      ) : (
        <div className="board">
          {doctors.map((d) => {
            const info = doctorInfo(db, d);
            const appts = dayAppts.filter((o) => o.doctorId === d.id);
            return (
              <section key={d.id} className="card board-col" data-doctor={d.id}>
                <header className="board-head">
                  <Avatar src={info.account?.img} name={info.account?.fullName} size={40} />
                  <div className="grow">
                    <strong>{info.account?.fullName}</strong>
                    <span className="muted small">
                      {info.service?.name} · <DoorOpen size={12} /> {info.room?.name}
                    </span>
                  </div>
                  <span className={`tag ${appts.length >= info.slots.length ? 'tag-danger' : 'tag-ok'}`}>
                    {appts.length}/{info.slots.length}
                  </span>
                </header>
                <ul className="board-slots">
                  {info.slots.map((s) => {
                    const appt = appts.find((o) => o.startTime === s.time);
                    const past = isSlotPast(date, s.time);
                    const p = appt && patientOf(db, appt.fileId);
                    return (
                      <li key={s.id} className={`board-slot${appt ? ' booked' : ''}${past ? ' past' : ''}`}>
                        <div className="board-slot-top">
                          <span className="board-time">
                            <Clock size={13} /> {s.time}
                          </span>
                          {appt && !past && (
                            <div className="actions">
                              <button
                                className="icon-btn"
                                title="Chuyển bác sĩ / đổi giờ"
                                aria-label="Điều phối"
                                onClick={() => setMoving(appt)}
                              >
                                <ArrowLeftRight size={15} />
                              </button>
                              <button className="icon-btn danger" title="Huỷ lượt khám" aria-label="Huỷ lượt khám" onClick={() => cancel(appt)}>
                                <X size={15} />
                              </button>
                            </div>
                          )}
                        </div>
                        {appt ? (
                          <div className="board-appt">
                            <strong>{p?.fullName ?? 'Bệnh nhân'}</strong>
                            <span className="muted small">
                              <Phone size={11} /> {p?.phone}
                            </span>
                          </div>
                        ) : (
                          <span className="muted small">{past ? 'Đã qua' : 'Trống'}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {orphan.length > 0 && (
        <div className="callout callout-warn">
          <div className="grow">
            <strong>{orphan.length} lượt khám có bác sĩ không còn trong hệ thống</strong>
            <ul className="mini-list">
              {orphan.map((o) => (
                <li key={o.id}>
                  <span className="grow">
                    {patientOf(db, o.fileId)?.fullName} · {o.startTime}
                  </span>
                  <button className="btn btn-outline btn-sm" onClick={() => setMoving(o)}>
                    Chuyển bác sĩ
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {moving && <MoveModal appt={moving} onClose={() => setMoving(null)} />}
    </div>
  );
}

function MoveModal({ appt, onClose }: { appt: OrderDoctor; onClose: () => void }) {
  const db = useDb();
  const toast = useToast();
  const current = byId(db.doctors, appt.doctorId);
  const patient = patientOf(db, appt.fileId);
  const [doctorId, setDoctorId] = useState(appt.doctorId && current ? appt.doctorId : (db.doctors[0]?.id ?? 0));
  const [date, setDate] = useState(appt.startDate < todayIso() ? todayIso() : appt.startDate);
  const [slot, setSlot] = useState(appt.doctorId === doctorId && appt.startDate === date ? appt.startTime : '');

  const target = byId(db.doctors, doctorId);
  const targetInfo = target && doctorInfo(db, target);
  const free = freeSlotsFor(db, doctorId, date, appt.id);
  // Doctors with the same speciality are listed first: they are the natural replacement.
  const sorted = [...db.doctors].sort(
    (a, b) => Number(b.serviceId === current?.serviceId) - Number(a.serviceId === current?.serviceId),
  );
  const newPrice = targetInfo?.service?.price ?? appt.total;
  const unchanged = doctorId === appt.doctorId && date === appt.startDate && slot === appt.startTime;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = moveProblem(getDb(), appt, doctorId, date, slot);
    if (problem) {
      toast(problem, 'error');
      return;
    }
    updateDb((d) => moveAppointment(d, appt.id, doctorId, date, slot));
    toast(`Đã chuyển lượt khám của ${patient?.fullName ?? 'bệnh nhân'}`);
    onClose();
  };

  return (
    <Modal title="Điều phối lượt khám" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="move-from">
          <Avatar src={patient?.img} name={patient?.fullName} size={40} />
          <div className="grow">
            <strong>{patient?.fullName}</strong>
            <span className="muted small">
              Hiện tại: {current ? doctorInfo(db, current).account?.fullName : 'bác sĩ đã bị xoá'} · {appt.startTime},{' '}
              {formatDate(appt.startDate)}
            </span>
          </div>
        </div>
        <div className="grid-2">
          <Field label="Chuyển sang bác sĩ">
            <select
              value={doctorId}
              onChange={(e) => {
                setDoctorId(Number(e.target.value));
                setSlot('');
              }}
            >
              {sorted.map((d) => {
                const i = doctorInfo(db, d);
                return (
                  <option key={d.id} value={d.id}>
                    {i.account?.fullName} – {i.service?.name}
                    {d.serviceId === current?.serviceId ? ' (cùng chuyên khoa)' : ''}
                  </option>
                );
              })}
            </select>
          </Field>
          <Field label="Ngày khám">
            <input
              type="date"
              min={todayIso()}
              value={date}
              onChange={(e) => {
                if (e.target.value) {
                  setDate(e.target.value);
                  setSlot('');
                }
              }}
              required
            />
          </Field>
        </div>
        <div className="field">
          <span className="field-label">
            Giờ trống · {targetInfo?.timeWork?.session} · Phòng {targetInfo?.room?.name}
          </span>
          {free.length === 0 ? (
            <p className="muted small">Bác sĩ này không còn giờ trống trong ngày đã chọn.</p>
          ) : (
            <div className="slot-grid">
              {free.map((t) => (
                <button type="button" key={t} className={`slot-btn${slot === t ? ' active' : ''}`} onClick={() => setSlot(t)}>
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
        {newPrice !== appt.total && (
          <div className="alert alert-warn">
            Chuyên khoa khác: giá lượt khám đổi từ {formatMoney(appt.total)} thành {formatMoney(newPrice)}.
          </div>
        )}
        <div className="row-end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Đóng
          </button>
          <button className="btn btn-primary" type="submit" disabled={!slot || unchanged}>
            Xác nhận điều phối
          </button>
        </div>
      </form>
    </Modal>
  );
}
