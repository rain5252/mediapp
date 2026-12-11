import {
  CalendarDays,
  ChevronRight,
  Clock,
  DoorOpen,
  FileText,
  Layers,
  LogOut,
  Pencil,
  Pill,
  RotateCcw,
  Stethoscope,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useConfirm, useToast } from '../components/Toast';
import { Avatar, Field, ImagePicker, notBlank, PageHeader } from '../components/ui';
import { currentUser, fileOfUser } from '../db/queries';
import { getDb, resetDb, updateDb, useDb } from '../db/store';

const ROLE_LABEL = { Admin: 'Quản trị viên', Doctor: 'Bác sĩ', User: 'Bệnh nhân' } as const;

const ADMIN_LINKS: { to: string; label: string; Icon: LucideIcon; tone: string }[] = [
  { to: '/admin/doctors', label: 'Quản lí bác sĩ', Icon: Stethoscope, tone: 'teal' },
  { to: '/admin/services', label: 'Quản lí dịch vụ khám', Icon: Pill, tone: 'rose' },
  { to: '/admin/categories', label: 'Quản lí loại khám', Icon: Layers, tone: 'violet' },
  { to: '/admin/rooms', label: 'Quản lí phòng khám', Icon: DoorOpen, tone: 'blue' },
  { to: '/admin/time-works', label: 'Quản lí ca làm việc', Icon: Clock, tone: 'amber' },
  { to: '/admin/time-work-details', label: 'Quản lí giờ làm việc', Icon: Timer, tone: 'green' },
];

function MenuItem({ to, label, Icon, tone, desc }: { to: string; label: string; Icon: LucideIcon; tone: string; desc?: string }) {
  return (
    <Link to={to} className="menu-item">
      <span className={`svc-icon tone-${tone}`} style={{ width: 40, height: 40 }}>
        <Icon size={20} />
      </span>
      <span className="grow">
        <strong>{label}</strong>
        {desc && <span className="muted small menu-desc">{desc}</span>}
      </span>
      <ChevronRight size={18} className="muted" />
    </Link>
  );
}

export function AccountPage() {
  const db = useDb();
  const user = currentUser(db)!;
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const hasFile = !!fileOfUser(db, user.id);

  const logout = async () => {
    if (!(await confirm({ title: 'Đăng xuất?', message: 'Bạn sẽ cần đăng nhập lại để tiếp tục.', confirmText: 'Đăng xuất' })))
      return;
    updateDb((d) => {
      d.sessionUserId = null;
      d.cart = [];
    });
    navigate('/login');
  };

  return (
    <div className="page">
      <section className="profile-hero">
        <Avatar src={user.img} name={user.fullName} size={84} />
        <div className="grow">
          <h1>{user.fullName}</h1>
          <p>
            @{user.userName} · {user.phone}
          </p>
          <span className="role-badge">{ROLE_LABEL[user.role]}</span>
        </div>
        <Link to="/account/profile" className="btn btn-light btn-sm">
          <Pencil size={15} /> Sửa
        </Link>
      </section>

      {user.role === 'User' && (
        <div className="menu-list">
          <MenuItem
            to="/account/file"
            label="Hồ sơ bệnh án"
            Icon={FileText}
            tone="violet"
            desc={hasFile ? 'Đã có hồ sơ' : 'Chưa có hồ sơ – cần tạo để đặt lịch'}
          />
          <MenuItem to="/orders" label="Lịch khám của tôi" Icon={CalendarDays} tone="teal" />
        </div>
      )}
      {user.role === 'Doctor' && (
        <div className="menu-list">
          <MenuItem to="/orders" label="Lịch khám bệnh nhân" Icon={CalendarDays} tone="teal" />
        </div>
      )}
      {user.role === 'Admin' && (
        <>
          <h2 className="section-title">Quản trị hệ thống</h2>
          <div className="menu-list">
            {ADMIN_LINKS.map((l) => (
              <MenuItem key={l.to} {...l} />
            ))}
          </div>
        </>
      )}

      <div className="menu-list">
        <button className="menu-item" onClick={logout}>
          <span className="svc-icon tone-rose" style={{ width: 40, height: 40 }}>
            <LogOut size={20} />
          </span>
          <strong className="grow danger">Đăng xuất</strong>
        </button>
        {user.role === 'Admin' && (
          <button
            className="menu-item"
            onClick={async () => {
              const ok = await confirm({
                title: 'Khôi phục dữ liệu mẫu?',
                message: 'Toàn bộ dữ liệu hiện tại (tài khoản, lịch khám…) sẽ bị xoá và không thể hoàn tác.',
                confirmText: 'Khôi phục',
                danger: true,
              });
              if (ok) {
                resetDb();
                toast('Đã khôi phục dữ liệu mẫu', 'info');
                navigate('/login');
              }
            }}
          >
            <span className="svc-icon tone-amber" style={{ width: 40, height: 40 }}>
              <RotateCcw size={20} />
            </span>
            <span className="grow">
              <strong>Khôi phục dữ liệu mẫu</strong>
              <span className="muted small menu-desc">Dành cho mục đích demo</span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

export function ProfilePage() {
  const db = useDb();
  const user = currentUser(db)!;
  const toast = useToast();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user.fullName);
  const [userName, setUserName] = useState(user.userName);
  const [img, setImg] = useState(user.img);
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const uname = userName.trim();
    if (getDb().accounts.some((a) => a.id !== user.id && a.userName.toLowerCase() === uname.toLowerCase())) {
      setError('Tên đăng nhập đã có người dùng');
      return;
    }
    updateDb((d) => {
      const a = d.accounts.find((x) => x.id === user.id)!;
      a.fullName = fullName.trim();
      a.userName = uname;
      a.img = img;
    });
    toast('Đã lưu thông tin cá nhân');
    navigate('/account');
  };

  return (
    <div className="page narrow">
      <PageHeader title="Thông tin cá nhân" back />
      <form className="card form" onSubmit={submit}>
        <ImagePicker value={img} onChange={setImg} name={fullName} label="Đổi ảnh đại diện" />
        {error && <div className="alert alert-error">{error}</div>}
        <Field label="Họ và tên">
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} required {...notBlank} />
        </Field>
        <Field label="Tên đăng nhập">
          <input
            value={userName}
            onChange={(e) => {
              setUserName(e.target.value);
              setError('');
            }}
            required
            {...notBlank}
          />
        </Field>
        <div className="grid-2">
          <Field label="Số điện thoại">
            <input value={user.phone} disabled />
          </Field>
          <Field label="Giới tính">
            <input value={user.gender} disabled />
          </Field>
        </div>
        <button className="btn btn-primary btn-lg" type="submit">
          Lưu thay đổi
        </button>
      </form>
    </div>
  );
}
