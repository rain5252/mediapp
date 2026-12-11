import {
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  Clock,
  DoorOpen,
  FileText,
  MapPin,
  Search,
  Stethoscope,
  Trash2,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { Avatar, Empty, PageHeader, Stepper } from '../components/ui';
import { ServiceIcon, shortServiceName } from '../components/visuals';
import {
  byId,
  cartItemProblem,
  currentUser,
  doctorInfo,
  fileOfUser,
  formatDate,
  formatMoney,
  greeting,
  isSlotPast,
  nextAppointment,
  nowTime,
  orderDoctorInfo,
  takenSlots,
  todayIso,
  uid,
  upcomingDays,
  weekdayOf,
  type DoctorInfo,
} from '../db/queries';
import { getDb, nextId, updateDb, useDb } from '../db/store';

/* ------------------------------------------------------------------ Home */

export function HomePage() {
  const db = useDb();
  const user = currentUser(db)!;
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const file = fileOfUser(db, user.id);
  const next = user.role === 'User' ? nextAppointment(db, file?.id) : undefined;
  const nextInfo = next && orderDoctorInfo(db, next);

  // Patient home (doctors and admins have their own home pages).
  const quick: { to: string; label: string; desc: string; Icon: LucideIcon; tone: string }[] = [
    { to: '/doctors', label: 'Đặt lịch khám', desc: 'Chọn bác sĩ & giờ khám', Icon: CalendarPlus, tone: 'teal' },
    { to: '/orders', label: 'Lịch của tôi', desc: 'Xem các lịch đã đặt', Icon: CalendarDays, tone: 'blue' },
    { to: '/account/file', label: 'Hồ sơ bệnh án', desc: 'Thông tin sức khoẻ', Icon: FileText, tone: 'violet' },
  ];

  return (
    <div className="page">
      <section className="hero">
        <p className="hero-hi">
          {greeting()}, {user.fullName.split(' ').slice(-1)[0]} 👋
        </p>
        <h1>Bạn cần khám gì hôm nay?</h1>
        <form
          className="hero-search"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(`/doctors${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
          }}
        >
          <Search size={20} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm bác sĩ, chuyên khoa…"
            aria-label="Tìm bác sĩ, chuyên khoa"
          />
          <button className="btn btn-primary" type="submit">
            Tìm
          </button>
        </form>
      </section>

      {user.role === 'User' && !file && (
        <Link to="/account/file" className="callout">
          <span className="callout-icon">
            <FileText size={22} />
          </span>
          <div className="grow">
            <strong>Hoàn thiện hồ sơ bệnh án</strong>
            <p>Bạn cần có hồ sơ bệnh án trước khi đặt lịch khám.</p>
          </div>
          <ChevronRight size={20} />
        </Link>
      )}

      {next && nextInfo && (
        <Link to="/orders" className="card next-appt">
          <div className="next-appt-date">
            <span>{weekdayOf(next.startDate)}</span>
            <strong>{next.startDate.slice(8)}</strong>
            <span>Th{Number(next.startDate.slice(5, 7))}</span>
          </div>
          <div className="grow">
            <span className="eyebrow">Lịch khám sắp tới</span>
            <h3>{nextInfo.account?.fullName}</h3>
            <p className="muted">
              {nextInfo.service?.name} · Phòng {nextInfo.room?.name}
            </p>
            <p className="next-appt-time">
              <Clock size={16} /> {next.startTime}
            </p>
          </div>
          <ChevronRight size={20} className="muted" />
        </Link>
      )}

      <div className="quick-grid">
        {quick.map(({ to, label, desc, Icon, tone }) => (
          <Link key={to} to={to} className="card quick-card">
            <span className={`svc-icon tone-${tone}`}>
              <Icon size={22} />
            </span>
            <div>
              <strong>{label}</strong>
              <span className="muted small">{desc}</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="section-head">
        <h2>Chuyên khoa</h2>
        <Link to="/doctors" className="see-all">
          Xem tất cả <ChevronRight size={16} />
        </Link>
      </div>
      <div className="specialty-grid">
        {db.services.map((s) => (
          <Link key={s.id} to={`/doctors?service=${s.id}`} className="specialty">
            <ServiceIcon service={s} img={s.img} size={56} />
            <span>{shortServiceName(s.name)}</span>
          </Link>
        ))}
      </div>

      <div className="section-head">
        <h2>Bác sĩ nổi bật</h2>
        <Link to="/doctors" className="see-all">
          Xem tất cả <ChevronRight size={16} />
        </Link>
      </div>
      <div className="doctor-strip">
        {db.doctors.map((d) => {
          const info = doctorInfo(db, d);
          return (
            <Link key={d.id} to={`/doctors?doctor=${d.id}`} className="card doctor-mini">
              <Avatar src={info.account?.img} name={info.account?.fullName} size={64} />
              <strong>{info.account?.fullName}</strong>
              <span className="muted small">{info.service?.name}</span>
              <span className="pill">{d.description}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- Doctor list */

export function DoctorListPage() {
  const db = useDb();
  const user = currentUser(db)!;
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const serviceFilter = Number(params.get('service')) || 0;
  const doctorFilter = Number(params.get('doctor')) || 0;
  const q = params.get('q') ?? '';
  const updateParams = (next: { q?: string; service?: number }) => {
    const p = new URLSearchParams();
    if (next.q) p.set('q', next.q);
    if (next.service) p.set('service', String(next.service));
    setParams(p, { replace: true });
  };
  const setQ = (v: string) => updateParams({ q: v, service: serviceFilter });

  const list = useMemo(
    () =>
      db.doctors
        .map((d) => doctorInfo(db, d))
        .filter((i) => !serviceFilter || i.doctor.serviceId === serviceFilter)
        .filter((i) => !doctorFilter || i.doctor.id === doctorFilter)
        .filter((i) => {
          const s = q.trim().toLowerCase();
          return !s || `${i.account?.fullName} ${i.service?.name} ${i.doctor.description}`.toLowerCase().includes(s);
        }),
    [db, serviceFilter, doctorFilter, q],
  );

  const book = (info: DoctorInfo) => {
    if (user.role !== 'User') {
      toast('Chỉ tài khoản bệnh nhân mới đặt lịch được', 'info');
      return;
    }
    if (!fileOfUser(db, user.id)) {
      toast('Vui lòng tạo hồ sơ bệnh án trước khi đặt lịch', 'info');
      navigate('/account/file', { state: { returnTo: `/book/${info.doctor.id}` } });
      return;
    }
    navigate(`/book/${info.doctor.id}`);
  };

  const pickService = (id: number) => updateParams({ q, service: id });

  return (
    <div className="page">
      {user.role === 'User' && <Stepper current={1} />}
      <PageHeader title="Chọn bác sĩ" subtitle={`${list.length} bác sĩ phù hợp`} back />
      <div className="search-box">
        <Search size={18} />
        <input
          type="search"
          placeholder="Tìm theo tên bác sĩ, chuyên khoa…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Tìm bác sĩ"
        />
      </div>
      <div className="chip-row" role="tablist" aria-label="Lọc theo chuyên khoa">
        <button className={`chip${!serviceFilter && !doctorFilter ? ' active' : ''}`} onClick={() => pickService(0)}>
          Tất cả
        </button>
        {db.services.map((s) => (
          <button key={s.id} className={`chip${serviceFilter === s.id ? ' active' : ''}`} onClick={() => pickService(s.id)}>
            {shortServiceName(s.name)}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <Empty
          icon={Search}
          title="Không tìm thấy bác sĩ"
          action={
            <button
              className="btn btn-outline"
              onClick={() => setParams({})}
            >
              Xoá bộ lọc
            </button>
          }
        >
          Thử tìm với từ khoá khác hoặc chọn chuyên khoa khác.
        </Empty>
      ) : (
        <div className="stack">
          {list.map((info) => (
            <article key={info.doctor.id} className="card doctor-card">
              <div className="doctor-head">
                <Avatar src={info.account?.img} name={info.account?.fullName} size={76} />
                <div className="grow">
                  <span className="pill">{info.doctor.description}</span>
                  <h3>{info.account?.fullName}</h3>
                  <p className="doctor-specialty">{info.service?.name}</p>
                  <div className="meta">
                    <span>
                      <DoorOpen size={15} /> Phòng {info.room?.name}
                    </span>
                    <span>
                      <MapPin size={15} /> {info.room?.location}
                    </span>
                    <span>
                      <Clock size={15} /> {info.timeWork?.session}
                    </span>
                  </div>
                </div>
              </div>
              <div className="doctor-foot">
                <div>
                  <span className="muted small">Giá khám</span>
                  <div className="price price-lg">{formatMoney(info.service?.price ?? 0)}</div>
                </div>
                <div className="doctor-foot-right">
                  <span className="muted small">{info.slots.length} khung giờ/ngày</span>
                  <button className="btn btn-primary" onClick={() => book(info)}>
                    <CalendarPlus size={18} /> Đặt lịch
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------------------- Pick a time */

export function BookPage() {
  const db = useDb();
  const user = currentUser(db)!;
  const navigate = useNavigate();
  const toast = useToast();
  const { doctorId } = useParams();
  const doctor = byId(db.doctors, Number(doctorId));
  const days = useMemo(() => upcomingDays(14), []);
  // Start on today, or tomorrow if every slot today has already passed.
  const [date, setDate] = useState(() => {
    const slots = db.timeWorkDetails.filter((t) => t.timeWorkId === doctor?.timeWorkId);
    return slots.some((s) => !isSlotPast(days[0].iso, s.time)) ? days[0].iso : days[1].iso;
  });
  const [slot, setSlot] = useState('');

  if (!doctor) return <Navigate to="/doctors" replace />;
  if (!fileOfUser(db, user.id)) return <Navigate to="/account/file" replace />;
  const info = doctorInfo(db, doctor);
  const booked = takenSlots(db, doctor.id, date);
  const past = new Set(info.slots.filter((s) => isSlotPast(date, s.time)).map((s) => s.time));
  // The patient cannot be in two rooms at once: block times they already booked or hold in the cart.
  const fileId = fileOfUser(db, user.id)?.id;
  const mine = new Set([
    ...db.orderDoctors.filter((o) => o.fileId === fileId && o.startDate === date).map((o) => o.startTime),
    ...db.cart.filter((c) => c.startDate === date).map((c) => c.startTime),
  ]);
  const taken = new Set([...booked, ...past, ...mine]);
  const freeCount = info.slots.filter((s) => !taken.has(s.time)).length;
  const customDate = !days.some((d) => d.iso === date);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!slot) {
      toast('Vui lòng chọn giờ khám', 'error');
      return;
    }
    if (taken.has(slot)) {
      toast('Giờ khám này không còn trống, vui lòng chọn giờ khác', 'error');
      return;
    }
    updateDb((d) => {
      d.cart.push({
        key: uid(),
        doctorId: doctor.id,
        startDate: date,
        startTime: slot,
        total: info.service?.price ?? 0,
      });
    });
    navigate('/cart');
  };

  return (
    <form className="page has-sticky" onSubmit={submit}>
      <Stepper current={2} />
      <PageHeader title="Chọn thời gian khám" back />

      <div className="card doctor-summary">
        <Avatar src={info.account?.img} name={info.account?.fullName} size={60} />
        <div className="grow">
          <h3>{info.account?.fullName}</h3>
          <p className="doctor-specialty">{info.service?.name}</p>
          <div className="meta">
            <span>
              <DoorOpen size={15} /> Phòng {info.room?.name} · {info.room?.location}
            </span>
            <span>
              <Stethoscope size={15} /> {info.category?.name}
            </span>
          </div>
        </div>
      </div>

      <section className="card">
        <h3 className="card-title">
          <CalendarDays size={18} /> Chọn ngày
        </h3>
        <div className="day-row">
          {days.map((d) => (
            <button
              type="button"
              key={d.iso}
              className={`day-chip${date === d.iso ? ' active' : ''}`}
              onClick={() => {
                setDate(d.iso);
                setSlot('');
              }}
            >
              <span className="day-wd">{d.weekday}</span>
              <span className="day-num">{d.day}</span>
              <span className="day-m">Th{d.month}</span>
            </button>
          ))}
        </div>
        <label className="other-date">
          <span className="muted small">Hoặc chọn ngày khác:</span>
          <input
            type="date"
            min={todayIso()}
            value={customDate ? date : ''}
            onChange={(e) => {
              if (e.target.value) {
                setDate(e.target.value);
                setSlot('');
              }
            }}
          />
        </label>
      </section>

      <section className="card">
        <h3 className="card-title">
          <Clock size={18} /> Chọn giờ · {info.timeWork?.session}
          <span className={`tag ${freeCount ? 'tag-ok' : 'tag-muted'}`}>
            {freeCount ? `Còn ${freeCount} giờ trống` : 'Đã kín lịch'}
          </span>
        </h3>
        <div className="slot-grid">
          {info.slots.map((s) => {
            const isTaken = taken.has(s.time);
            return (
              <button
                type="button"
                key={s.id}
                disabled={isTaken}
                className={`slot-btn${slot === s.time ? ' active' : ''}`}
                onClick={() => setSlot(s.time)}
              >
                {s.time}
                {isTaken && <small>{past.has(s.time) ? 'Đã qua' : mine.has(s.time) && !booked.has(s.time) ? 'Trùng lịch của bạn' : 'Đã đặt'}</small>}
              </button>
            );
          })}
        </div>
      </section>

      <div className="sticky-bar">
        <div className="grow">
          <span className="muted small">
            {slot ? `${weekdayOf(date)}, ${formatDate(date)} · ${slot}` : 'Chưa chọn giờ khám'}
          </span>
          <div className="price price-lg">{formatMoney(info.service?.price ?? 0)}</div>
        </div>
        <button className="btn btn-primary btn-lg" type="submit" disabled={!slot}>
          Tiếp tục
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------- Confirm */

export function CartPage() {
  const db = useDb();
  const user = currentUser(db)!;
  const navigate = useNavigate();
  const toast = useToast();
  const total = db.cart.reduce((s, c) => s + c.total, 0);
  const file = fileOfUser(db, user.id);
  const problems = new Map(db.cart.map((c) => [c.key, cartItemProblem(db, c)]));
  const invalidCount = [...problems.values()].filter(Boolean).length;

  const confirmOrder = () => {
    if (!file || db.cart.length === 0) return;
    // Re-check against the latest data (another tab/user may have booked meanwhile).
    const latest = getDb();
    if (latest.cart.some((c) => cartItemProblem(latest, c))) {
      toast('Có lượt khám không còn hợp lệ, vui lòng xoá hoặc chọn lại', 'error');
      return;
    }
    updateDb((d) => {
      const orderId = nextId(d, 'orders');
      d.orders.push({ id: orderId, fileId: file.id, orderDate: todayIso(), orderTime: nowTime() });
      for (const c of d.cart) {
        const odId = nextId(d, 'orderDoctors');
        d.orderDoctors.push({
          id: odId,
          fileId: file.id,
          doctorId: c.doctorId,
          startDate: c.startDate,
          startTime: c.startTime,
          total: c.total,
        });
        d.orderDetails.push({ orderId, orderDoctorId: odId });
      }
      d.cart = [];
    });
    toast('Đặt lịch khám thành công!');
    navigate('/orders');
  };

  if (db.cart.length === 0) {
    return (
      <div className="page">
        <PageHeader title="Xác nhận lịch khám" back />
        <Empty
          icon={CalendarPlus}
          title="Chưa có lượt khám nào"
          action={
            <Link to="/doctors" className="btn btn-primary">
              Chọn bác sĩ
            </Link>
          }
        >
          Hãy chọn bác sĩ và thời gian khám phù hợp với bạn.
        </Empty>
      </div>
    );
  }

  return (
    <div className="page has-sticky">
      <Stepper current={3} />
      <PageHeader title="Xác nhận lịch khám" subtitle="Kiểm tra lại thông tin trước khi xác nhận" back />

      <section className="card patient-card">
        <span className="svc-icon tone-blue">
          <UserRound size={22} />
        </span>
        <div className="grow">
          <span className="muted small">Bệnh nhân</span>
          <strong>{user.fullName}</strong>
          <span className="muted small">
            {user.phone} · BHYT: {file?.bhyt}
          </span>
        </div>
      </section>

      <div className="stack">
        {db.cart.map((c) => {
          const info = orderDoctorInfo(db, c);
          const problem = problems.get(c.key);
          return (
            <div key={c.key} className={`card appt-card${problem ? ' appt-invalid' : ''}`}>
              <Avatar src={info?.account?.img} name={info?.account?.fullName} size={52} />
              <div className="grow">
                <h3>{info?.account?.fullName ?? 'Bác sĩ đã bị xoá'}</h3>
                {info && (
                  <p className="muted small">
                    {info.service?.name} · Phòng {info.room?.name}
                  </p>
                )}
                <div className="appt-when">
                  <span>
                    <CalendarDays size={15} /> {weekdayOf(c.startDate)}, {formatDate(c.startDate)}
                  </span>
                  <span>
                    <Clock size={15} /> {c.startTime}
                  </span>
                </div>
                {problem && <span className="tag tag-danger">{problem} – vui lòng xoá và chọn lại</span>}
              </div>
              <div className="appt-side">
                <span className="price">{formatMoney(c.total)}</span>
                <button
                  className="icon-btn danger"
                  aria-label="Xoá lượt khám"
                  onClick={() => updateDb((d) => void (d.cart = d.cart.filter((x) => x.key !== c.key)))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Link to="/doctors" className="add-more">
        <CalendarPlus size={18} /> Đặt thêm lượt khám khác
      </Link>

      <div className="sticky-bar">
        <div className="grow">
          <span className={`small ${invalidCount ? 'danger' : 'muted'}`}>
            {invalidCount
              ? `${invalidCount} lượt khám không hợp lệ`
              : `Tổng cộng (${db.cart.length} lượt khám)`}
          </span>
          <div className="price price-lg">{formatMoney(total)}</div>
        </div>
        <button className="btn btn-primary btn-lg" onClick={confirmOrder} disabled={invalidCount > 0}>
          Xác nhận đặt lịch
        </button>
      </div>
    </div>
  );
}
