import { CalendarCheck, CalendarDays, ChevronRight, Clock, DoorOpen, Phone, Stethoscope, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar, Empty } from '../components/ui';
import {
  byStart,
  currentUser,
  doctorInfo,
  doctorOfUser,
  formatDate,
  greeting,
  isSlotPast,
  patientOf,
  todayIso,
  upcomingDays,
  weekdayOf,
} from '../db/queries';
import { useDb } from '../db/store';

/** Doctor home: today's timeline of the doctor's own shift, plus the coming days at a glance. */
export function DoctorHome() {
  const db = useDb();
  const user = currentUser(db)!;
  const doctor = doctorOfUser(db, user.id);
  const today = todayIso();

  if (!doctor) {
    return (
      <div className="page">
        <Empty icon={Stethoscope} title="Tài khoản chưa được gán hồ sơ bác sĩ">
          Vui lòng liên hệ quản trị viên để được phân công phòng khám và ca làm việc.
        </Empty>
      </div>
    );
  }

  const info = doctorInfo(db, doctor);
  const mine = db.orderDoctors.filter((o) => o.doctorId === doctor.id);
  const todays = mine.filter((o) => o.startDate === today);
  const upcoming = mine.filter((o) => o.startDate > today).sort(byStart);
  const patients = new Set(mine.map((o) => o.fileId)).size;
  const week = upcomingDays(7).map((d) => ({ ...d, count: mine.filter((o) => o.startDate === d.iso).length }));
  const maxWeek = Math.max(1, ...week.map((d) => d.count), info.slots.length);
  const nextUp = todays.filter((o) => !isSlotPast(today, o.startTime)).sort(byStart)[0];

  return (
    <div className="page">
      <section className="hero hero-doctor">
        <p className="hero-hi">
          {greeting()}, {user.fullName}
        </p>
        <h1>
          Hôm nay bạn có {todays.length} lượt khám
        </h1>
        <div className="hero-meta">
          <span>
            <Stethoscope size={16} /> {info.service?.name}
          </span>
          <span>
            <DoorOpen size={16} /> Phòng {info.room?.name} · {info.room?.location}
          </span>
          <span>
            <Clock size={16} /> {info.timeWork?.session}
          </span>
        </div>
      </section>

      <div className="stat-grid">
        <div className="card stat">
          <span className="muted small">Lượt khám hôm nay</span>
          <strong>
            {todays.length}/{info.slots.length}
          </strong>
        </div>
        <div className="card stat">
          <span className="muted small">Sắp tới (các ngày sau)</span>
          <strong>{upcoming.length}</strong>
        </div>
        <div className="card stat">
          <span className="muted small">Bệnh nhân đã đặt</span>
          <strong>{patients}</strong>
        </div>
      </div>

      <div className="doctor-grid">
        <section className="card">
          <h3 className="card-title">
            <CalendarCheck size={18} /> Lịch hôm nay · {weekdayOf(today)} {formatDate(today)}
            {nextUp && <span className="tag tag-warn">Tiếp theo: {nextUp.startTime}</span>}
          </h3>
          <ol className="timeline">
            {info.slots.map((s) => {
              const appt = todays.find((o) => o.startTime === s.time);
              const patient = appt && patientOf(db, appt.fileId);
              const past = isSlotPast(today, s.time);
              return (
                <li key={s.id} className={`tl-item${appt ? ' tl-booked' : ''}${past ? ' tl-past' : ''}`}>
                  <span className="tl-time">{s.time}</span>
                  {appt ? (
                    <div className="tl-body">
                      <Avatar src={patient?.img} name={patient?.fullName} size={32} />
                      <div className="grow">
                        <strong>{patient?.fullName ?? 'Bệnh nhân'}</strong>
                        <span className="muted small">
                          <Phone size={12} /> {patient?.phone}
                        </span>
                      </div>
                      <span className={`tag ${past ? 'tag-muted' : 'tag-ok'}`}>{past ? 'Đã qua' : 'Đã đặt'}</span>
                    </div>
                  ) : (
                    <span className="tl-free">{past ? '—' : 'Trống'}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <div className="stack">
          <section className="card">
            <h3 className="card-title">
              <CalendarDays size={18} /> 7 ngày tới
            </h3>
            <div className="week-bars">
              {week.map((d) => (
                <div key={d.iso} className="week-bar" title={`${d.count} lượt khám`}>
                  <span className="week-count">{d.count || ''}</span>
                  <span className="week-fill" style={{ height: `${(d.count / maxWeek) * 100}%` }} />
                  <span className="week-label">{d.weekday === 'Hôm nay' ? 'Nay' : d.weekday === 'Ngày mai' ? 'Mai' : d.weekday}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <h3 className="card-title">
              <Users size={18} /> Bệnh nhân sắp tới
            </h3>
            {upcoming.length === 0 ? (
              <p className="muted small">Chưa có lịch khám nào trong những ngày tới.</p>
            ) : (
              <ul className="mini-list">
                {upcoming.slice(0, 5).map((o) => {
                  const p = patientOf(db, o.fileId);
                  return (
                    <li key={o.id}>
                      <Avatar src={p?.img} name={p?.fullName} size={30} />
                      <span className="grow">
                        <strong>{p?.fullName}</strong>
                        <span className="muted small">
                          {weekdayOf(o.startDate)} {formatDate(o.startDate)} · {o.startTime}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <Link to="/orders" className="see-all">
              Xem toàn bộ lịch <ChevronRight size={16} />
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
