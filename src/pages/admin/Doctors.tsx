import { CalendarDays, Clock, Copy, DoorOpen, KeyRound, Pencil, Search, Sparkles, Stethoscope, Trash2, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useConfirm, useToast } from '../../components/Toast';
import { Avatar, Empty, Field, ImagePicker, Modal, notBlank, PageHeader } from '../../components/ui';
import { generatePassword } from '../../db/actions';
import { byId, doctorInfo, formatDate, isUpcoming } from '../../db/queries';
import { getDb, nextId, updateDb, useDb } from '../../db/store';
import type { Doctor, Gender } from '../../db/types';
import { GenderRadio } from '../Auth';

interface DoctorForm {
  fullName: string;
  phone: string;
  userName: string;
  passWord: string;
  gender: Gender;
  img: string | null;
  birthday: string;
  description: string;
  roomId: number;
  serviceId: number;
  timeWorkId: number;
}

export function DoctorsPage() {
  const db = useDb();
  const toast = useToast();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  // The dashboard shortcut opens the "create account" form directly (?new=1).
  const [editing, setEditing] = useState<Doctor | 'new' | null>(params.get('new') ? 'new' : null);
  const [issued, setIssued] = useState<Credentials | null>(null);
  const [q, setQ] = useState('');

  const closeEditor = () => {
    setEditing(null);
    if (params.get('new')) setParams({}, { replace: true });
  };

  const resetPassword = async (d: Doctor) => {
    const acc = byId(db.accounts, d.userId);
    if (!acc) return;
    const ok = await confirm({
      title: 'Đặt lại mật khẩu?',
      message: `Mật khẩu hiện tại của ${acc.fullName} sẽ không dùng được nữa. Hệ thống sẽ tạo mật khẩu mới.`,
      confirmText: 'Đặt lại',
    });
    if (!ok) return;
    const passWord = generatePassword();
    updateDb((s) => void (s.accounts.find((a) => a.id === acc.id)!.passWord = passWord));
    setIssued({ fullName: acc.fullName, userName: acc.userName, passWord, reset: true });
  };

  const shown = db.doctors.filter((d) => {
    const info = doctorInfo(db, d);
    const s = q.trim().toLowerCase();
    return !s || `${info.account?.fullName} ${info.account?.userName} ${info.service?.name}`.toLowerCase().includes(s);
  });

  const remove = async (d: Doctor) => {
    const info = doctorInfo(db, d);
    if (db.orderDoctors.some((o) => o.doctorId === d.id)) {
      toast('Bác sĩ đã có lịch khám, không thể xoá', 'error');
      return;
    }
    if (
      !(await confirm({
        title: 'Xoá bác sĩ?',
        message: `${info.account?.fullName} và tài khoản đăng nhập của bác sĩ sẽ bị xoá.`,
        confirmText: 'Xoá',
        danger: true,
      }))
    )
      return;
    updateDb((s) => {
      s.doctors = s.doctors.filter((x) => x.id !== d.id);
      s.accounts = s.accounts.filter((a) => a.id !== d.userId);
    });
    toast('Xoá thành công');
  };

  return (
    <div className="page">
      <PageHeader
        title="Bác sĩ & tài khoản"
        subtitle={`${db.doctors.length} bác sĩ · tạo tài khoản, phân công phòng và ca làm việc`}
        action={
          <button className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>
            <UserPlus size={16} /> Thêm bác sĩ
          </button>
        }
      />
      <div className="search-box">
        <Search size={18} />
        <input
          type="search"
          placeholder="Tìm theo tên, tên đăng nhập, chuyên khoa…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Tìm bác sĩ"
        />
      </div>
      {db.doctors.length === 0 && <Empty icon={Stethoscope} title="Chưa có bác sĩ" />}
      <div className="stack">
        {shown.map((d) => {
          const info = doctorInfo(db, d);
          const upcoming = db.orderDoctors.filter((o) => o.doctorId === d.id && isUpcoming(o)).length;
          return (
            <div key={d.id} className="card admin-row">
              <Avatar src={info.account?.img} name={info.account?.fullName} size={56} />
              <div className="grow">
                <strong>{info.account?.fullName}</strong>
                <span className="muted small"> · @{info.account?.userName}</span>
                <div className="doctor-specialty">{info.service?.name}</div>
                <div className="meta">
                  <span>
                    <DoorOpen size={14} /> Phòng {info.room?.name}
                  </span>
                  <span>
                    <Clock size={14} /> {info.timeWork?.session}
                  </span>
                  <span>
                    {d.description} · Sinh {formatDate(d.birthday)}
                  </span>
                  <span>
                    <CalendarDays size={14} /> {upcoming} lượt khám sắp tới
                  </span>
                </div>
              </div>
              <div className="actions">
                <button
                  className="icon-btn"
                  onClick={() => resetPassword(d)}
                  aria-label="Đặt lại mật khẩu"
                  title="Đặt lại mật khẩu"
                >
                  <KeyRound size={16} />
                </button>
                <button className="icon-btn" onClick={() => setEditing(d)} aria-label="Sửa" title="Sửa">
                  <Pencil size={16} />
                </button>
                <button className="icon-btn danger" onClick={() => remove(d)} aria-label="Xoá" title="Xoá">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {editing && (
        <DoctorModal doctor={editing === 'new' ? null : editing} onClose={closeEditor} onCreated={setIssued} />
      )}
      {issued && <CredentialsModal cred={issued} onClose={() => setIssued(null)} />}
    </div>
  );
}

interface Credentials {
  fullName: string;
  userName: string;
  passWord: string;
  reset?: boolean;
}

/** Shown once after creating an account or resetting a password so the admin can hand it over. */
function CredentialsModal({ cred, onClose }: { cred: Credentials; onClose: () => void }) {
  const toast = useToast();
  const text = `Tài khoản MediCare của ${cred.fullName}\nTên đăng nhập: ${cred.userName}\nMật khẩu: ${cred.passWord}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Đã sao chép thông tin đăng nhập');
    } catch {
      toast('Trình duyệt không cho sao chép, vui lòng ghi lại thủ công', 'info');
    }
  };
  return (
    <Modal title={cred.reset ? 'Đã đặt lại mật khẩu' : 'Đã tạo tài khoản bác sĩ'} onClose={onClose}>
      <div className="form">
        <p className="muted">
          Gửi thông tin dưới đây cho <b>{cred.fullName}</b>. Mật khẩu chỉ hiển thị một lần; bác sĩ đăng nhập bằng tài khoản
          này sẽ vào thẳng cổng bác sĩ.
        </p>
        <dl className="cred-box">
          <dt>Tên đăng nhập</dt>
          <dd>{cred.userName}</dd>
          <dt>Mật khẩu</dt>
          <dd className="cred-pass">{cred.passWord}</dd>
        </dl>
        <div className="row-end">
          <button type="button" className="btn btn-outline" onClick={copy}>
            <Copy size={16} /> Sao chép
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Xong
          </button>
        </div>
      </div>
    </Modal>
  );
}

function DoctorModal({
  doctor,
  onClose,
  onCreated,
}: {
  doctor: Doctor | null;
  onClose: () => void;
  onCreated: (c: Credentials) => void;
}) {
  const db = useDb();
  const toast = useToast();
  const acc = doctor ? byId(db.accounts, doctor.userId) : undefined;
  const [f, setF] = useState<DoctorForm>({
    fullName: acc?.fullName ?? '',
    phone: acc?.phone ?? '',
    userName: acc?.userName ?? '',
    passWord: '',
    gender: acc?.gender ?? 'Nam',
    img: acc?.img ?? null,
    birthday: doctor?.birthday ?? '',
    description: doctor?.description ?? '',
    roomId: doctor?.roomId ?? db.rooms[0]?.id ?? 0,
    serviceId: doctor?.serviceId ?? db.services[0]?.id ?? 0,
    timeWorkId: doctor?.timeWorkId ?? db.timeWorks[0]?.id ?? 0,
  });
  const set =
    <K extends keyof DoctorForm>(k: K, num = false) =>
    (e: { target: { value: string } }) =>
      setF({ ...f, [k]: num ? Number(e.target.value) : e.target.value });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!f.roomId || !f.serviceId || !f.timeWorkId) {
      toast('Cần có phòng, dịch vụ và ca làm việc trước khi thêm bác sĩ', 'error');
      return;
    }
    const uname = f.userName.trim();
    if (getDb().accounts.some((a) => a.id !== acc?.id && a.userName.toLowerCase() === uname.toLowerCase())) {
      toast('Tên đăng nhập đã tồn tại', 'error');
      return;
    }
    updateDb((d) => {
      const doctorFields = {
        birthday: f.birthday,
        description: f.description.trim(),
        roomId: f.roomId,
        serviceId: f.serviceId,
        timeWorkId: f.timeWorkId,
      };
      const accFields = { fullName: f.fullName.trim(), phone: f.phone.trim(), gender: f.gender, img: f.img, userName: uname };
      if (doctor) {
        Object.assign(d.accounts.find((a) => a.id === doctor.userId)!, accFields, f.passWord ? { passWord: f.passWord } : {});
        Object.assign(d.doctors.find((x) => x.id === doctor.id)!, doctorFields);
      } else {
        const userId = nextId(d, 'accounts');
        d.accounts.push({ id: userId, role: 'Doctor', passWord: f.passWord, ...accFields });
        d.doctors.push({ id: nextId(d, 'doctors'), userId, ...doctorFields });
      }
    });
    toast(doctor ? 'Cập nhật bác sĩ thành công' : 'Thêm bác sĩ thành công');
    onClose();
    if (!doctor) onCreated({ fullName: f.fullName.trim(), userName: uname, passWord: f.passWord });
  };

  return (
    <Modal title={doctor ? 'Sửa bác sĩ' : 'Tạo tài khoản bác sĩ'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <ImagePicker value={f.img} onChange={(img) => setF({ ...f, img })} name={f.fullName} />
        <div className="grid-2">
          <Field label="Họ và tên">
            <input value={f.fullName} onChange={set('fullName')} required {...notBlank} />
          </Field>
          <Field label="Số điện thoại">
            <input type="tel" value={f.phone} onChange={set('phone')} required />
          </Field>
          <Field label="Tên đăng nhập">
            <input value={f.userName} onChange={set('userName')} required {...notBlank} />
          </Field>
          <Field label={doctor ? 'Mật khẩu mới (để trống nếu giữ nguyên)' : 'Mật khẩu'}>
            <div className="input-wrap">
              <input
                type="text"
                value={f.passWord}
                onChange={set('passWord')}
                required={!doctor}
                minLength={4}
                autoComplete="new-password"
                spellCheck={false}
              />
              <button
                type="button"
                className="input-addon"
                title="Tạo mật khẩu ngẫu nhiên"
                aria-label="Tạo mật khẩu ngẫu nhiên"
                onClick={() => setF({ ...f, passWord: generatePassword() })}
              >
                <Sparkles size={17} />
              </button>
            </div>
          </Field>
          <Field label="Ngày sinh">
            <input type="date" value={f.birthday} onChange={set('birthday')} required />
          </Field>
          <Field label="Mô tả (học vị, chức vụ)">
            <input value={f.description} onChange={set('description')} />
          </Field>
          <Field label="Phòng khám">
            <select value={f.roomId} onChange={set('roomId', true)}>
              {db.rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} – {r.location}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Dịch vụ khám">
            <select value={f.serviceId} onChange={set('serviceId', true)}>
              {db.services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Ca làm việc">
            <select value={f.timeWorkId} onChange={set('timeWorkId', true)}>
              {db.timeWorks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.session}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <GenderRadio value={f.gender} onChange={(gender) => setF({ ...f, gender })} />
        <div className="row-end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Huỷ
          </button>
          <button className="btn btn-primary" type="submit">
            Lưu
          </button>
        </div>
      </form>
    </Modal>
  );
}
