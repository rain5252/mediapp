import {
  Bell,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  ClipboardList,
  Clock,
  DoorOpen,
  House,
  Layers,
  LayoutDashboard,
  LogOut,
  Pill,
  Plus,
  Stethoscope,
  Timer,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useEffect } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { currentUser, doctorOfUser, fileOfUser, isUpcoming, nextAppointment, todayIso } from '../db/queries';
import { updateDb, useDb } from '../db/store';
import type { Account, Role } from '../db/types';
import { useConfirm } from './Toast';
import { Avatar } from './ui';

interface NavEntry {
  to: string;
  label: string;
  Icon: LucideIcon;
  end?: boolean;
  badge?: number;
  dot?: boolean;
}

const ROLE_THEME: Record<Role, string> = { User: 'patient', Doctor: 'doctor', Admin: 'admin' };

/** Picks the shell for the signed-in role: each role gets its own navigation and colour theme. */
export function Layout() {
  const db = useDb();
  const user = currentUser(db)!;
  // Theme lives on <html> so modals, toasts and confirm dialogs pick it up too.
  useEffect(() => {
    document.documentElement.dataset.role = ROLE_THEME[user.role];
    return () => void delete document.documentElement.dataset.role;
  }, [user.role]);
  if (user.role === 'Admin') return <AdminLayout user={user} />;
  return <TopbarLayout user={user} />;
}

function useLogout() {
  const navigate = useNavigate();
  const confirm = useConfirm();
  return async () => {
    if (!(await confirm({ title: 'Đăng xuất?', message: 'Bạn sẽ cần đăng nhập lại để tiếp tục.', confirmText: 'Đăng xuất' })))
      return;
    updateDb((d) => {
      d.sessionUserId = null;
      d.cart = [];
    });
    navigate('/login');
  };
}

function Brand({ subtitle }: { subtitle: string }) {
  return (
    <Link to="/" className="brand">
      <span className="brand-logo">
        <Plus size={20} strokeWidth={3} />
      </span>
      <span className="brand-name">
        MediCare<small>{subtitle}</small>
      </span>
    </Link>
  );
}

function NavItems({ items, className }: { items: NavEntry[]; className: string }) {
  return (
    <>
      {items.map(({ to, label, Icon, end, badge, dot }) => (
        <NavLink key={to} to={to} end={end} className={className}>
          <span className="nav-icon">
            <Icon size={20} />
            {!!badge && <span className="badge">{badge}</span>}
            {!badge && dot && <span className="dot" />}
          </span>
          <span>{label}</span>
        </NavLink>
      ))}
    </>
  );
}

/* ------------------------------------------------ Patient & doctor shell */

function TopbarLayout({ user }: { user: Account }) {
  const db = useDb();
  const isDoctor = user.role === 'Doctor';
  const doctorId = doctorOfUser(db, user.id)?.id;
  const hasUpcoming = isDoctor
    ? db.orderDoctors.some((o) => isUpcoming(o) && o.doctorId === doctorId)
    : !!nextAppointment(db, fileOfUser(db, user.id)?.id);

  const nav: NavEntry[] = isDoctor
    ? [
        { to: '/', label: 'Hôm nay', Icon: House, end: true },
        { to: '/orders', label: 'Lịch làm việc', Icon: CalendarDays },
        { to: '/notify', label: 'Thông báo', Icon: Bell, dot: hasUpcoming },
        { to: '/account', label: 'Cá nhân', Icon: UserRound },
      ]
    : [
        { to: '/', label: 'Trang chủ', Icon: House, end: true },
        { to: '/doctors', label: 'Đặt lịch', Icon: CalendarPlus },
        { to: '/orders', label: 'Lịch khám', Icon: CalendarDays, badge: db.cart.length },
        { to: '/notify', label: 'Thông báo', Icon: Bell, dot: hasUpcoming },
        { to: '/account', label: 'Cá nhân', Icon: UserRound },
      ];

  return (
    <div className={`app-shell shell-${isDoctor ? 'doctor' : 'patient'}`}>
      <header className="topbar">
        <Brand subtitle={isDoctor ? 'Cổng bác sĩ' : 'Đặt lịch khám online'} />
        <nav className="nav" aria-label="Điều hướng chính">
          <NavItems items={nav} className="nav-item" />
        </nav>
        <Link to="/account" className="topbar-user">
          <Avatar src={user.img} name={user.fullName} size={34} />
          <span>
            {user.fullName}
            {isDoctor && <small className="topbar-role">Bác sĩ</small>}
          </span>
        </Link>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}

/* ----------------------------------------------------------- Admin shell */

function AdminLayout({ user }: { user: Account }) {
  const db = useDb();
  const logout = useLogout();
  const todayCount = db.orderDoctors.filter((o) => o.startDate === todayIso()).length;

  const groups: { title: string; items: NavEntry[] }[] = [
    {
      title: 'Vận hành',
      items: [
        { to: '/', label: 'Tổng quan', Icon: LayoutDashboard, end: true },
        { to: '/admin/schedule', label: 'Điều phối lịch khám', Icon: CalendarRange, badge: todayCount },
        { to: '/orders', label: 'Đơn đặt lịch', Icon: ClipboardList },
      ],
    },
    {
      title: 'Nhân sự',
      items: [{ to: '/admin/doctors', label: 'Bác sĩ & tài khoản', Icon: Stethoscope }],
    },
    {
      title: 'Danh mục',
      items: [
        { to: '/admin/services', label: 'Dịch vụ khám', Icon: Pill },
        { to: '/admin/categories', label: 'Loại khám', Icon: Layers },
        { to: '/admin/rooms', label: 'Phòng khám', Icon: DoorOpen },
        { to: '/admin/time-works', label: 'Ca làm việc', Icon: Clock },
        { to: '/admin/time-work-details', label: 'Giờ làm việc', Icon: Timer },
      ],
    },
  ];

  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <Brand subtitle="Quản trị phòng khám" />
        <nav className="side-nav" aria-label="Điều hướng quản trị">
          {groups.map((g) => (
            <div key={g.title} className="side-group">
              <span className="side-title">{g.title}</span>
              <NavItems items={g.items} className="side-item" />
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <NavLink to="/account" className="side-user">
            <Avatar src={user.img} name={user.fullName} size={36} />
            <span className="grow">
              <strong>{user.fullName}</strong>
              <small>Quản trị viên</small>
            </span>
          </NavLink>
          <button className="side-item side-logout" onClick={logout}>
            <span className="nav-icon">
              <LogOut size={20} />
            </span>
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>
      <main className="admin-content">
        <Outlet />
      </main>
    </div>
  );
}

/* ---------------------------------------------------------------- Guards */

export function RequireAuth() {
  const db = useDb();
  const location = useLocation();
  if (!currentUser(db)) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export function RequireRole({ roles }: { roles: Role[] }) {
  const db = useDb();
  const user = currentUser(db);
  if (!user || !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}
