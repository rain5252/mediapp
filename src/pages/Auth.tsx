import { CalendarCheck, ClipboardList, Eye, EyeOff, Plus, ShieldCheck, Stethoscope } from 'lucide-react';
import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { Field, notBlank } from '../components/ui';
import { currentUser } from '../db/queries';
import { getDb, nextId, updateDb, useDb } from '../db/store';
import type { Gender } from '../db/types';

const DEMO = [
  { label: 'Quản trị viên', u: 'Admin', p: 'Admin' },
  { label: 'Bác sĩ', u: 'DrVinh', p: 'Doctor' },
];

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <div className="brand brand-light">
          <span className="brand-logo">
            <Plus size={20} strokeWidth={3} />
          </span>
          <span className="brand-name">MediCare</span>
        </div>
        <h2>Chăm sóc sức khoẻ, bắt đầu từ một lịch hẹn.</h2>
        <ul className="auth-features">
          <li>
            <Stethoscope size={20} /> Đội ngũ bác sĩ nhiều chuyên khoa
          </li>
          <li>
            <CalendarCheck size={20} /> Chọn ngày giờ khám chỉ trong vài bước
          </li>
          <li>
            <ClipboardList size={20} /> Theo dõi lịch sử khám dễ dàng
          </li>
          <li>
            <ShieldCheck size={20} /> Hồ sơ bệnh án lưu an toàn
          </li>
        </ul>
      </aside>
      <div className="auth-main">{children}</div>
    </div>
  );
}

function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="input-wrap">
      <input {...props} type={show ? 'text' : 'password'} />
      <button
        type="button"
        className="input-addon"
        onClick={() => setShow(!show)}
        aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

export function LoginPage() {
  const db = useDb();
  const location = useLocation();
  const toast = useToast();
  const [userName, setUserName] = useState('');
  const [passWord, setPassWord] = useState('');
  const [error, setError] = useState('');

  const from = (location.state as { from?: string } | null)?.from;
  // After a successful login the store update re-renders this page; redirect from here so the
  // user lands back on the page they originally asked for.
  if (currentUser(db)) return <Navigate to={from && from !== '/login' ? from : '/'} replace />;

  const login = (u: string, p: string) => {
    const acc = getDb().accounts.find((a) => a.userName.toLowerCase() === u.trim().toLowerCase() && a.passWord === p);
    if (!acc) {
      setError('Tên đăng nhập hoặc mật khẩu không đúng');
      return;
    }
    updateDb((d) => {
      d.sessionUserId = acc.id;
      d.cart = [];
    });
    toast(`Chào mừng ${acc.fullName}!`);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login(userName, passWord);
  };

  return (
    <AuthShell>
      <form className="auth-card" onSubmit={submit}>
        <h1>Đăng nhập</h1>
        <p className="muted">Chào mừng bạn quay lại 👋</p>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <Field label="Tên đăng nhập">
          <input
            value={userName}
            onChange={(e) => {
              setUserName(e.target.value);
              setError('');
            }}
            autoComplete="username"
            placeholder="Nhập tên đăng nhập"
            required
          />
        </Field>
        <Field label="Mật khẩu">
          <PasswordInput
            value={passWord}
            onChange={(e) => {
              setPassWord(e.target.value);
              setError('');
            }}
            autoComplete="current-password"
            placeholder="Nhập mật khẩu"
            required
          />
        </Field>
        <button className="btn btn-primary btn-block btn-lg" type="submit">
          Đăng nhập
        </button>
        <p className="auth-switch">
          Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link>
        </p>
        <div className="demo">
          <span className="demo-title">Dùng thử nhanh</span>
          <div className="demo-list">
            {DEMO.map((d) => (
              <button type="button" key={d.u} className="demo-btn" onClick={() => login(d.u, d.p)}>
                <strong>{d.label}</strong>
                <span>
                  {d.u} / {d.p}
                </span>
              </button>
            ))}
          </div>
        </div>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ fullName: '', phone: '', userName: '', passWord: '', gender: 'Nam' as Gender });
  const [error, setError] = useState('');
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm({ ...form, [k]: e.target.value });
    setError('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const userName = form.userName.trim();
    if (getDb().accounts.some((a) => a.userName.toLowerCase() === userName.toLowerCase())) {
      setError('Tên đăng nhập đã có người dùng, vui lòng chọn tên khác');
      return;
    }
    updateDb((d) => {
      d.accounts.push({
        id: nextId(d, 'accounts'),
        userName,
        passWord: form.passWord,
        phone: form.phone.trim(),
        fullName: form.fullName.trim(),
        gender: form.gender,
        role: 'User',
        img: null,
      });
    });
    toast('Đăng ký thành công! Mời bạn đăng nhập');
    navigate('/login');
  };

  return (
    <AuthShell>
      <form className="auth-card" onSubmit={submit}>
        <h1>Tạo tài khoản</h1>
        <p className="muted">Chỉ mất chưa đến 1 phút</p>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <Field label="Họ và tên">
          <input value={form.fullName} onChange={set('fullName')} placeholder="VD: Nguyễn Văn A" required {...notBlank} />
        </Field>
        <Field label="Số điện thoại">
          <input
            type="tel"
            value={form.phone}
            onChange={set('phone')}
            pattern="[0-9+ ]{6,15}"
            placeholder="VD: 0912 345 678"
            required
          />
        </Field>
        <Field label="Tên đăng nhập">
          <input value={form.userName} onChange={set('userName')} autoComplete="username" required {...notBlank} />
        </Field>
        <Field label="Mật khẩu" hint="Tối thiểu 4 ký tự">
          <PasswordInput
            value={form.passWord}
            onChange={set('passWord')}
            autoComplete="new-password"
            minLength={4}
            required
          />
        </Field>
        <GenderRadio value={form.gender} onChange={(g) => setForm({ ...form, gender: g })} />
        <button className="btn btn-primary btn-block btn-lg" type="submit">
          Đăng ký
        </button>
        <p className="auth-switch">
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function GenderRadio({ value, onChange }: { value: Gender; onChange: (g: Gender) => void }) {
  return (
    <div className="field">
      <span className="field-label">Giới tính</span>
      <div className="segmented" role="radiogroup" aria-label="Giới tính">
        {(['Nam', 'Nữ'] as Gender[]).map((g) => (
          <button
            type="button"
            key={g}
            role="radio"
            aria-checked={value === g}
            className={value === g ? 'active' : ''}
            onClick={() => onChange(g)}
          >
            {g}
          </button>
        ))}
      </div>
    </div>
  );
}
