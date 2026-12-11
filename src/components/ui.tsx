import { ArrowLeft, Camera, Check, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Avatar({ src, name, size = 56 }: { src: string | null | undefined; name?: string; size?: number }) {
  const words = (name ?? '').split(' ').filter(Boolean);
  const initials = words
    .slice(-2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  // Stable pastel colour per name.
  const hue = [...(name ?? '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 170);
  return src ? (
    <img className="avatar" src={src} alt={name ?? ''} style={{ width: size, height: size }} />
  ) : (
    <div
      className="avatar avatar-fallback"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `hsl(${hue} 60% 92%)`,
        color: `hsl(${hue} 45% 32%)`,
      }}
      aria-hidden
    >
      {initials || '?'}
    </div>
  );
}

/** Resize a picked image to a small data URL so it fits comfortably in localStorage. */
function fileToDataUrl(file: File, max = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Ảnh không hợp lệ'));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function ImagePicker({
  value,
  onChange,
  label = 'Chọn ảnh',
  name,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  label?: string;
  name?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="image-picker">
      <button type="button" className="image-picker-btn" onClick={() => ref.current?.click()} aria-label={label}>
        <Avatar src={value} name={name} size={92} />
        <span className="image-picker-cam">
          <Camera size={16} />
        </span>
      </button>
      <div className="image-picker-links">
        <button type="button" className="link-btn" onClick={() => ref.current?.click()}>
          {label}
        </button>
        {value && (
          <button type="button" className="link-btn danger" onClick={() => onChange(null)}>
            Xoá ảnh
          </button>
        )}
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) onChange(await fileToDataUrl(f));
          e.target.value = '';
        }}
      />
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  back,
  action,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  action?: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <div className="page-header">
      {back && (
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Quay lại">
          <ArrowLeft size={18} />
        </button>
      )}
      <div className="grow">
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {action && <div className="page-header-action">{action}</div>}
    </div>
  );
}

export function Empty({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon size={30} />
      </span>
      <h3>{title}</h3>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

const STEPS = ['Chọn bác sĩ', 'Chọn thời gian', 'Xác nhận'];

export function Stepper({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="stepper" aria-label="Các bước đặt lịch">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const state = n < current ? 'done' : n === current ? 'current' : 'todo';
        return (
          <li key={s} className={`step step-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="step-dot">{state === 'done' ? <Check size={14} strokeWidth={3} /> : n}</span>
            <span className="step-label">{s}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Spread onto required text inputs so values made only of spaces are rejected by the browser. */
export const notBlank = { pattern: String.raw`.*\S.*`, title: 'Vui lòng nhập nội dung, không chỉ dấu cách' } as const;
