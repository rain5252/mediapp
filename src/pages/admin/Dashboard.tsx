import { CalendarRange, ChevronRight, ClipboardList, Stethoscope, UserPlus, Users, Wallet, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar, PageHeader } from '../../components/ui';
import { byStart, doctorInfo, isUpcoming, formatDate, formatMoney, patientOf, todayIso, weekdayOf } from '../../db/queries';
import { useDb } from '../../db/store';

function Stat({ label, value, Icon, tone }: { label: string; value: string | number; Icon: LucideIcon; tone: string }) {
  return (
    <div className="card stat stat-icon">
      <span className={`svc-icon tone-${tone}`}>
        <Icon size={22} />
      </span>
      <div>
        <span className="muted small">{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

/** Admin home: clinic-wide numbers, today's load per doctor and shortcuts to the main admin jobs. */
export function AdminDashboard() {
  const db = useDb();
  const today = todayIso();
  const todays = db.orderDoctors.filter((o) => o.startDate === today);
  const patients = db.accounts.filter((a) => a.role === 'User').length;
  const revenue = db.orderDoctors.reduce((s, o) => s + o.total, 0);
  const upcoming = db.orderDoctors.filter((o) => isUpcoming(o)).sort(byStart).slice(0, 6);

  return (
    <div className="page">
      <PageHeader title="Tổng quan" subtitle={`${weekdayOf(today)}, ${formatDate(today)}`} />

      <div className="stat-grid stat-grid-4">
        <Stat label="Bác sĩ" value={db.doctors.length} Icon={Stethoscope} tone="teal" />
        <Stat label="Bệnh nhân" value={patients} Icon={Users} tone="blue" />
        <Stat label="Lượt khám hôm nay" value={todays.length} Icon={CalendarRange} tone="amber" />
        <Stat label="Tổng doanh thu" value={formatMoney(revenue)} Icon={Wallet} tone="green" />
      </div>

      <div className="quick-grid">
        <Link to="/admin/doctors?new=1" className="card quick-card">
          <span className="svc-icon tone-violet">
            <UserPlus size={22} />
          </span>
          <div>
            <strong>Tạo tài khoản bác sĩ</strong>
            <span className="muted small">Cấp tên đăng nhập và mật khẩu</span>
          </div>
        </Link>
        <Link to="/admin/schedule" className="card quick-card">
          <span className="svc-icon tone-teal">
            <CalendarRange size={22} />
          </span>
          <div>
            <strong>Điều phối lịch khám</strong>
            <span className="muted small">Chuyển bác sĩ, đổi giờ, huỷ lịch</span>
          </div>
        </Link>
        <Link to="/orders" className="card quick-card">
          <span className="svc-icon tone-blue">
            <ClipboardList size={22} />
          </span>
          <div>
            <strong>Đơn đặt lịch</strong>
            <span className="muted small">{db.orders.length} đơn</span>
          </div>
        </Link>
      </div>

      <div className="dash-grid">
        <section className="card">
          <h3 className="card-title">
            <Stethoscope size={18} /> Công suất hôm nay theo bác sĩ
          </h3>
          <div className="load-list">
            {db.doctors.map((d) => {
              const info = doctorInfo(db, d);
              const booked = todays.filter((o) => o.doctorId === d.id).length;
              const total = info.slots.length || 1;
              const pct = Math.min(100, Math.round((booked / total) * 100));
              return (
                <Link key={d.id} to={`/admin/schedule?doctor=${d.id}`} className="load-row">
                  <Avatar src={info.account?.img} name={info.account?.fullName} size={34} />
                  <div className="grow">
                    <div className="load-head">
                      <strong>{info.account?.fullName}</strong>
                      <span className="muted small">
                        {booked}/{info.slots.length} giờ
                      </span>
                    </div>
                    <div className="load-bar">
                      <span style={{ width: `${pct}%` }} className={pct >= 80 ? 'hot' : ''} />
                    </div>
                    <span className="muted small">
                      {info.service?.name} · Phòng {info.room?.name} · {info.timeWork?.session}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="card">
          <h3 className="card-title">
            <CalendarRange size={18} /> Lượt khám sắp diễn ra
          </h3>
          {upcoming.length === 0 ? (
            <p className="muted small">Chưa có lượt khám nào sắp tới.</p>
          ) : (
            <ul className="mini-list">
              {upcoming.map((o) => {
                const p = patientOf(db, o.fileId);
                const doc = db.doctors.find((d) => d.id === o.doctorId);
                const docName = doc ? doctorInfo(db, doc).account?.fullName : 'Bác sĩ đã bị xoá';
                return (
                  <li key={o.id}>
                    <Avatar src={p?.img} name={p?.fullName} size={30} />
                    <span className="grow">
                      <strong>{p?.fullName}</strong>
                      <span className="muted small">
                        {docName} · {formatDate(o.startDate)} · {o.startTime}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <Link to="/admin/schedule" className="see-all">
            Mở bảng điều phối <ChevronRight size={16} />
          </Link>
        </section>
      </div>
    </div>
  );
}
