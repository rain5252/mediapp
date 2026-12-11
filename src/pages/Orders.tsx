import { Bell, CalendarClock, CalendarDays, CalendarPlus, ChevronRight, Clock, DoorOpen, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useConfirm, useToast } from '../components/Toast';
import { Avatar, Empty, PageHeader } from '../components/ui';
import {
  byId,
  currentUser,
  fileOfUser,
  formatDate,
  formatMoney,
  isSlotPast,
  isUpcoming,
  orderDoctorInfo,
  todayIso,
  weekdayOf,
} from '../db/queries';
import { cancelAppointment } from '../db/actions';
import { updateDb, useDb } from '../db/store';
import type { DbState, Order, OrderDoctor } from '../db/types';

function itemsOfOrder(db: DbState, orderId: number): OrderDoctor[] {
  return db.orderDetails
    .filter((d) => d.orderId === orderId)
    .map((d) => byId(db.orderDoctors, d.orderDoctorId))
    .filter((x): x is OrderDoctor => !!x);
}

function patientOf(db: DbState, fileId: number) {
  const file = byId(db.files, fileId);
  return file ? byId(db.accounts, file.userId) : undefined;
}

const byStart = (a: OrderDoctor, b: OrderDoctor) =>
  a.startDate.localeCompare(b.startDate) || a.startTime.localeCompare(b.startTime, undefined, { numeric: true });

function Tabs<T extends string>({
  value,
  onChange,
  tabs,
}: {
  value: T;
  onChange: (v: T) => void;
  tabs: { id: T; label: string; count: number }[];
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          className={value === t.id ? 'active' : ''}
          onClick={() => onChange(t.id)}
        >
          {t.label} <span className="tab-count">{t.count}</span>
        </button>
      ))}
    </div>
  );
}

function ApptCard({ appt, who }: { appt: OrderDoctor; who: 'doctor' | 'patient' }) {
  const db = useDb();
  const confirm = useConfirm();
  const toast = useToast();
  // Patients may cancel appointments that have not started yet.
  const canCancel = who === 'doctor' && !isSlotPast(appt.startDate, appt.startTime);
  const cancel = async () => {
    const ok = await confirm({
      title: 'Huỷ lịch khám?',
      message: `Lịch khám lúc ${appt.startTime}, ${formatDate(appt.startDate)} sẽ bị huỷ và giờ này sẽ được mở cho người khác.`,
      confirmText: 'Huỷ lịch',
      danger: true,
    });
    if (!ok) return;
    updateDb((d) => cancelAppointment(d, appt.id));
    toast('Đã huỷ lịch khám', 'info');
  };
  const info = orderDoctorInfo(db, appt);
  const patient = patientOf(db, appt.fileId);
  const today = todayIso();
  const status = !isUpcoming(appt) ? 'past' : appt.startDate === today ? 'today' : 'upcoming';
  const person = who === 'doctor' ? info?.account : patient;
  return (
    <article className={`card appt-card appt-${status}`}>
      <div className="appt-date">
        <span>{weekdayOf(appt.startDate)}</span>
        <strong>{appt.startDate.slice(8)}</strong>
        <span>
          Th{Number(appt.startDate.slice(5, 7))}/{appt.startDate.slice(0, 4)}
        </span>
      </div>
      <div className="grow">
        <div className="appt-top">
          <Avatar src={person?.img} name={person?.fullName} size={28} />
          <strong>{person?.fullName ?? 'Không còn tồn tại'}</strong>
          <span className={`tag ${status === 'past' ? 'tag-muted' : status === 'today' ? 'tag-warn' : 'tag-ok'}`}>
            {status === 'past' ? 'Đã qua' : status === 'today' ? 'Hôm nay' : 'Sắp tới'}
          </span>
        </div>
        <p className="muted small">{info?.service?.name}</p>
        <div className="appt-when">
          <span>
            <Clock size={15} /> {appt.startTime}
          </span>
          <span>
            <DoorOpen size={15} /> Phòng {info?.room?.name} · {info?.room?.location}
          </span>
        </div>
      </div>
      <div className="appt-side">
        <span className="price">{formatMoney(appt.total)}</span>
        {canCancel && (
          <button className="btn btn-ghost btn-sm danger" onClick={cancel}>
            <X size={15} /> Huỷ lịch
          </button>
        )}
      </div>
    </article>
  );
}

export function OrdersPage() {
  const db = useDb();
  const user = currentUser(db)!;
  if (user.role === 'Admin') return <AdminOrders />;

  return <MyAppointments />;
}

function MyAppointments() {
  const db = useDb();
  const user = currentUser(db)!;
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const isDoctor = user.role === 'Doctor';
  const doctorId = db.doctors.find((d) => d.userId === user.id)?.id;
  const fileId = fileOfUser(db, user.id)?.id;
  const mine = db.orderDoctors.filter((o) => (isDoctor ? o.doctorId === doctorId : o.fileId === fileId));
  const upcoming = mine.filter(isUpcoming).sort(byStart);
  const past = mine.filter((o) => !isUpcoming(o)).sort((a, b) => byStart(b, a));
  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <div className="page">
      <PageHeader
        title={isDoctor ? 'Lịch khám bệnh nhân' : 'Lịch khám của tôi'}
        action={
          !isDoctor && (
            <Link to="/doctors" className="btn btn-primary btn-sm">
              <CalendarPlus size={16} /> Đặt lịch
            </Link>
          )
        }
      />
      {db.cart.length > 0 && (
        <Link to="/cart" className="callout callout-warn">
          <span className="callout-icon">
            <CalendarClock size={22} />
          </span>
          <div className="grow">
            <strong>{db.cart.length} lượt khám chưa xác nhận</strong>
            <p>Nhấn để xem lại và xác nhận đặt lịch.</p>
          </div>
          <ChevronRight size={20} />
        </Link>
      )}
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'upcoming', label: 'Sắp tới', count: upcoming.length },
          { id: 'past', label: 'Đã khám', count: past.length },
        ]}
      />
      {list.length === 0 ? (
        <Empty
          icon={CalendarDays}
          title={tab === 'upcoming' ? 'Chưa có lịch khám sắp tới' : 'Chưa có lịch khám nào trước đây'}
          action={
            !isDoctor &&
            tab === 'upcoming' && (
              <Link to="/doctors" className="btn btn-primary">
                Đặt lịch ngay
              </Link>
            )
          }
        >
          {isDoctor ? 'Khi bệnh nhân đặt lịch với bạn, lịch sẽ hiển thị tại đây.' : undefined}
        </Empty>
      ) : (
        <div className="stack">
          {list.map((a) => (
            <ApptCard key={a.id} appt={a} who={isDoctor ? 'patient' : 'doctor'} />
          ))}
        </div>
      )}
    </div>
  );
}

function AdminOrders() {
  const db = useDb();
  const orders = [...db.orders].sort((a, b) => b.id - a.id);
  const revenue = db.orderDoctors.reduce((s, o) => s + o.total, 0);
  return (
    <div className="page">
      <PageHeader title="Tất cả lịch khám" />
      <div className="stat-grid">
        <div className="card stat">
          <span className="muted small">Đơn đặt lịch</span>
          <strong>{db.orders.length}</strong>
        </div>
        <div className="card stat">
          <span className="muted small">Lượt khám sắp tới</span>
          <strong>{db.orderDoctors.filter(isUpcoming).length}</strong>
        </div>
        <div className="card stat">
          <span className="muted small">Tổng doanh thu</span>
          <strong>{formatMoney(revenue)}</strong>
        </div>
      </div>
      {orders.length === 0 ? (
        <Empty icon={CalendarDays} title="Chưa có đơn đặt lịch nào" />
      ) : (
        <div className="stack">
          {orders.map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
        </div>
      )}
    </div>
  );
}

function OrderCard({ order }: { order: Order }) {
  const db = useDb();
  const items = itemsOfOrder(db, order.id);
  const sum = items.reduce((s, i) => s + i.total, 0);
  const patient = patientOf(db, order.fileId);
  return (
    <article className="card order-card">
      <header className="order-head">
        <Avatar src={patient?.img} name={patient?.fullName} size={40} />
        <div className="grow">
          <strong>{patient?.fullName}</strong>
          <div className="muted small">
            Mã đơn #{order.id} · đặt lúc {order.orderTime} {formatDate(order.orderDate)}
          </div>
        </div>
      </header>
      <ul className="order-items">
        {items.map((i) => {
          const info = orderDoctorInfo(db, i);
          return (
            <li key={i.id}>
              <div>
                <strong>{info?.account?.fullName ?? 'Bác sĩ đã bị xoá'}</strong>
                <div className="muted small">
                  {info?.service?.name} · Phòng {info?.room?.name}
                </div>
                <div className="appt-when small">
                  <span>
                    <CalendarDays size={14} /> {formatDate(i.startDate)}
                  </span>
                  <span>
                    <Clock size={14} /> {i.startTime}
                  </span>
                </div>
              </div>
              <span className="price">{formatMoney(i.total)}</span>
            </li>
          );
        })}
      </ul>
      <footer className="order-foot">
        <span>Tổng tiền</span>
        <strong className="price">{formatMoney(sum)}</strong>
      </footer>
    </article>
  );
}

export function NotifyPage() {
  const db = useDb();
  const user = currentUser(db)!;
  const today = todayIso();
  const fileId = fileOfUser(db, user.id)?.id;
  const doctorId = db.doctors.find((d) => d.userId === user.id)?.id;
  const upcoming = db.orderDoctors
    .filter((o) => isUpcoming(o) && (o.fileId === fileId || o.doctorId === doctorId))
    .sort(byStart);

  return (
    <div className="page">
      <PageHeader title="Thông báo" />
      {upcoming.length === 0 ? (
        <Empty icon={Bell} title="Bạn không có thông báo mới">
          Nhắc nhở lịch khám sắp tới sẽ xuất hiện tại đây.
        </Empty>
      ) : (
        <div className="stack">
          {upcoming.map((o) => {
            const info = orderDoctorInfo(db, o);
            const isToday = o.startDate === today;
            return (
              <Link to="/orders" key={o.id} className="card notify-item">
                <span className={`svc-icon ${isToday ? 'tone-amber' : 'tone-teal'}`}>
                  {isToday ? <Clock size={20} /> : <CalendarDays size={20} />}
                </span>
                <div className="grow">
                  <strong>{isToday ? 'Bạn có lịch khám hôm nay' : 'Nhắc lịch khám sắp tới'}</strong>
                  <p className="muted">
                    {o.doctorId === doctorId
                      ? `Bệnh nhân ${patientOf(db, o.fileId)?.fullName}`
                      : `${info?.account?.fullName} – ${info?.service?.name}`}{' '}
                    lúc <b>{o.startTime}</b>, {weekdayOf(o.startDate)} {formatDate(o.startDate)} · Phòng{' '}
                    {info?.room?.name}
                  </p>
                </div>
                <ChevronRight size={18} className="muted" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
