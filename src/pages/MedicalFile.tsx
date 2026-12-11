import { Briefcase, CreditCard, FileText, Globe, Mail, MapPin, Pencil, Phone, ShieldCheck, UserRound, Cake } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { Avatar, Empty, Field, notBlank, PageHeader } from '../components/ui';
import { currentUser, fileOfUser, formatDate, todayIso } from '../db/queries';
import { nextId, updateDb, useDb } from '../db/store';
import type { MedicalFile } from '../db/types';

type FileForm = Omit<MedicalFile, 'id' | 'userId'>;

const EMPTY: FileForm = { birthday: '', cccd: '', country: 'Việt Nam', bhyt: 'Không', job: '', email: '', address: '' };

export function MedicalFilePage() {
  const db = useDb();
  const user = currentUser(db)!;
  const file = fileOfUser(db, user.id);
  const toast = useToast();
  const navigate = useNavigate();
  const returnTo = (useLocation().state as { returnTo?: string } | null)?.returnTo;
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<FileForm>(EMPTY);

  const startEdit = () => {
    setForm(file ? { ...file } : EMPTY);
    setEditing(true);
  };

  const set = (k: keyof FileForm) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    updateDb((d) => {
      const existing = d.files.find((f) => f.userId === user.id);
      if (existing) Object.assign(existing, form);
      else d.files.push({ id: nextId(d, 'files'), userId: user.id, ...form });
    });
    setEditing(false);
    if (!file && returnTo) {
      toast('Đã tạo hồ sơ. Tiếp tục đặt lịch nhé!');
      navigate(returnTo, { replace: true });
    } else {
      toast(file ? 'Đã cập nhật hồ sơ bệnh án' : 'Đã tạo hồ sơ bệnh án');
    }
  };

  if (editing) {
    return (
      <div className="page narrow">
        <PageHeader
          title={file ? 'Sửa hồ sơ bệnh án' : 'Tạo hồ sơ bệnh án'}
          subtitle="Thông tin giúp bác sĩ chuẩn bị tốt hơn cho buổi khám"
        />
        <form className="card form" onSubmit={submit}>
          <div className="grid-2">
            <Field label="Họ và tên">
              <input value={user.fullName} disabled />
            </Field>
            <Field label="Số điện thoại">
              <input value={user.phone} disabled />
            </Field>
            <Field label="Ngày sinh">
              <input type="date" max={todayIso()} value={form.birthday} onChange={set('birthday')} required />
            </Field>
            <Field label="Số CCCD" hint="9–12 chữ số">
              <input
                inputMode="numeric"
                value={form.cccd}
                onChange={set('cccd')}
                pattern="[0-9]{9,12}"
                title="9–12 chữ số"
                required
              />
            </Field>
            <Field label="Quốc tịch">
              <input value={form.country} onChange={set('country')} required {...notBlank} />
            </Field>
            <Field label="Nghề nghiệp">
              <input value={form.job} onChange={set('job')} placeholder="VD: Nhân viên văn phòng" required {...notBlank} />
            </Field>
            <Field label="Email">
              <input type="email" value={form.email} onChange={set('email')} placeholder="ban@example.com" required />
            </Field>
            <Field label="Địa chỉ">
              <input value={form.address} onChange={set('address')} placeholder="Số nhà, đường, quận/huyện…" required {...notBlank} />
            </Field>
          </div>
          <div className="field">
            <span className="field-label">Bạn có bảo hiểm y tế không?</span>
            <div className="segmented" role="radiogroup">
              {(['Có', 'Không'] as const).map((v) => (
                <button
                  type="button"
                  role="radio"
                  aria-checked={form.bhyt === v}
                  key={v}
                  className={form.bhyt === v ? 'active' : ''}
                  onClick={() => setForm({ ...form, bhyt: v })}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div className="row-end">
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>
              Huỷ
            </button>
            <button className="btn btn-primary" type="submit">
              {file ? 'Lưu thay đổi' : 'Tạo hồ sơ'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="page narrow">
      <PageHeader
        title="Hồ sơ bệnh án"
        back
        action={
          file && (
            <button className="btn btn-outline btn-sm" onClick={startEdit}>
              <Pencil size={15} /> Sửa
            </button>
          )
        }
      />
      {!file ? (
        <Empty
          icon={FileText}
          title="Bạn chưa có hồ sơ bệnh án"
          action={
            <button className="btn btn-primary btn-lg" onClick={startEdit}>
              Tạo hồ sơ ngay
            </button>
          }
        >
          Hồ sơ bệnh án là bắt buộc trước khi đặt lịch khám. Chỉ mất khoảng 1 phút.
        </Empty>
      ) : (
        <div className="card">
          <div className="file-head">
            <Avatar src={user.img} name={user.fullName} size={64} />
            <div>
              <h2>{user.fullName}</h2>
              <span className={`tag ${file.bhyt === 'Có' ? 'tag-ok' : 'tag-muted'}`}>
                <ShieldCheck size={13} /> {file.bhyt === 'Có' ? 'Có BHYT' : 'Không có BHYT'}
              </span>
            </div>
          </div>
          <div className="info-grid">
            <Info icon={<Phone size={18} />} k="Số điện thoại" v={user.phone} />
            <Info icon={<UserRound size={18} />} k="Giới tính" v={user.gender} />
            <Info icon={<Cake size={18} />} k="Ngày sinh" v={formatDate(file.birthday)} />
            <Info icon={<CreditCard size={18} />} k="Số CCCD" v={file.cccd} />
            <Info icon={<Globe size={18} />} k="Quốc tịch" v={file.country} />
            <Info icon={<Briefcase size={18} />} k="Nghề nghiệp" v={file.job} />
            <Info icon={<Mail size={18} />} k="Email" v={file.email} />
            <Info icon={<MapPin size={18} />} k="Địa chỉ" v={file.address} />
          </div>
        </div>
      )}
    </div>
  );
}

function Info({ icon, k, v }: { icon: ReactNode; k: string; v: string }) {
  return (
    <div className="info-item">
      <span className="info-icon">{icon}</span>
      <div>
        <span className="muted small">{k}</span>
        <div className="info-value">{v || '—'}</div>
      </div>
    </div>
  );
}
