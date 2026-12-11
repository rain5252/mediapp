import { CircleCheck, CircleX, Info, TriangleAlert } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

type Kind = 'success' | 'error' | 'info';
interface ToastMsg {
  id: number;
  text: string;
  kind: Kind;
}

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  danger?: boolean;
}

const ToastContext = createContext<(text: string, kind?: Kind) => void>(() => {});
const ConfirmContext = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);

const ICONS = { success: CircleCheck, error: CircleX, info: Info };
let counter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastMsg[]>([]);
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);

  const show = useCallback((text: string, kind: Kind = 'success') => {
    const id = ++counter;
    setItems((prev) => [...prev.slice(-2), { id, text, kind }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3000);
  }, []);

  const confirm = useCallback(
    (o: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...o, resolve })),
    [],
  );

  const close = (v: boolean) => {
    pending?.resolve(v);
    setPending(null);
  };

  return (
    <ToastContext.Provider value={show}>
      <ConfirmContext.Provider value={confirm}>
        {children}
        <div className="toasts" role="status" aria-live="polite">
          {items.map((t) => {
            const Icon = ICONS[t.kind];
            return (
              <div key={t.id} className={`toast toast-${t.kind}`}>
                <Icon size={18} />
                {t.text}
              </div>
            );
          })}
        </div>
        {pending && <ConfirmDialog {...pending} onClose={close} />}
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}

function ConfirmDialog({
  title,
  message,
  confirmText = 'Đồng ý',
  danger,
  onClose,
}: ConfirmOptions & { onClose: (v: boolean) => void }) {
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}>
      <div className="modal confirm" role="alertdialog" aria-modal="true" aria-label={title}>
        <div className={`confirm-icon${danger ? ' is-danger' : ''}`}>
          {danger ? <TriangleAlert size={26} /> : <Info size={26} />}
        </div>
        <h2>{title}</h2>
        {message && <p className="muted">{message}</p>}
        <div className="confirm-actions">
          <button className="btn btn-ghost" onClick={() => onClose(false)}>
            Huỷ
          </button>
          <button ref={okRef} className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => onClose(true)}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export const useToast = () => useContext(ToastContext);
export const useConfirm = () => useContext(ConfirmContext);
