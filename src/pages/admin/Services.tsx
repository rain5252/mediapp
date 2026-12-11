import { Pencil, Pill, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useConfirm, useToast } from '../../components/Toast';
import { Empty, Field, ImagePicker, Modal, notBlank, PageHeader } from '../../components/ui';
import { ServiceIcon } from '../../components/visuals';
import { byId, formatMoney } from '../../db/queries';
import { nextId, updateDb, useDb } from '../../db/store';
import type { Service } from '../../db/types';

export function ServicesPage() {
  const db = useDb();
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<Service | 'new' | null>(null);

  const remove = async (s: Service) => {
    if (db.doctors.some((d) => d.serviceId === s.id)) {
      toast('Dịch vụ đang có bác sĩ phụ trách, không thể xoá', 'error');
      return;
    }
    if (
      !(await confirm({
        title: 'Xoá dịch vụ khám?',
        message: `“${s.name}” sẽ bị xoá vĩnh viễn.`,
        confirmText: 'Xoá',
        danger: true,
      }))
    )
      return;
    updateDb((d) => void (d.services = d.services.filter((x) => x.id !== s.id)));
    toast('Xoá thành công dịch vụ khám');
  };

  return (
    <div className="page">
      <PageHeader
        title="Quản lí dịch vụ khám"
        back
        action={
          <button className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>
            <Plus size={16} /> Thêm dịch vụ
          </button>
        }
      />
      {db.services.length === 0 && <Empty icon={Pill} title="Chưa có dịch vụ" />}
      <div className="stack">
        {db.services.map((s) => (
          <div key={s.id} className="card admin-row">
            <ServiceIcon service={s} img={s.img} size={56} />
            <div className="grow">
              <strong>{s.name}</strong>
              <div className="muted small">{byId(db.categories, s.categoryId)?.name}</div>
              <div className="price">{formatMoney(s.price)}</div>
            </div>
            <div className="actions">
              <button className="icon-btn" onClick={() => setEditing(s)} aria-label="Sửa" title="Sửa">
                <Pencil size={16} />
              </button>
              <button className="icon-btn danger" onClick={() => remove(s)} aria-label="Xoá" title="Xoá">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
      {editing && <ServiceModal service={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ServiceModal({ service, onClose }: { service: Service | null; onClose: () => void }) {
  const db = useDb();
  const toast = useToast();
  const [name, setName] = useState(service?.name ?? '');
  const [price, setPrice] = useState(service ? String(service.price) : '');
  const [categoryId, setCategoryId] = useState(service?.categoryId ?? db.categories[0]?.id ?? 0);
  const [img, setImg] = useState(service?.img ?? null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!categoryId) {
      toast('Cần tạo loại khám trước', 'error');
      return;
    }
    const values = { name: name.trim(), price: Number(price), categoryId, img };
    updateDb((d) => {
      if (service) Object.assign(d.services.find((s) => s.id === service.id)!, values);
      else d.services.push({ id: nextId(d, 'services'), ...values });
    });
    toast(service ? 'Cập nhật dịch vụ khám thành công' : 'Thêm dịch vụ khám thành công');
    onClose();
  };

  return (
    <Modal title={service ? 'Sửa dịch vụ khám' : 'Thêm dịch vụ khám'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <ImagePicker value={img} onChange={setImg} name={name} />
        <Field label="Tên dịch vụ">
          <input value={name} onChange={(e) => setName(e.target.value)} required {...notBlank} />
        </Field>
        <Field label="Giá khám (VNĐ)">
          <input type="number" min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} required />
        </Field>
        <Field label="Loại khám">
          <select value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))}>
            {db.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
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
