import { Inbox, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useConfirm, useToast } from '../../components/Toast';
import { Empty, Field, Modal, notBlank, PageHeader } from '../../components/ui';
import { isUpcoming } from '../../db/queries';
import { nextId, updateDb, useDb } from '../../db/store';
import type { DbState } from '../../db/types';

type SimpleTable = 'rooms' | 'categories' | 'timeWorks' | 'timeWorkDetails';
type Row = { id: number } & Record<string, string | number>;

export interface CrudField {
  key: string;
  label: string;
  /** If set, render a <select> of numeric ids. */
  options?: (db: DbState) => { value: number; label: string }[];
  /** Extra HTML validation for text inputs (defaults to "not blank"). */
  pattern?: string;
  title?: string;
  placeholder?: string;
  /** Return an error message if the (trimmed) value is invalid. */
  validate?: (value: string) => string | null;
}

interface Props {
  title: string;
  entity: string;
  table: SimpleTable;
  fields: CrudField[];
  /** Return a reason string if the row is referenced elsewhere and must not be deleted. */
  inUse: (db: DbState, row: Row) => string | null;
  groupBy?: string;
}

export function SimpleCrud({ title, entity, table, fields, inUse, groupBy }: Props) {
  const db = useDb();
  const toast = useToast();
  const confirm = useConfirm();
  const rows = db[table] as unknown as Row[];
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});

  const open = (row: Row | 'new') => {
    const init: Record<string, string> = {};
    for (const f of fields) {
      init[f.key] =
        row === 'new' ? (f.options ? String(f.options(db)[0]?.value ?? '') : '') : String(row[f.key] ?? '');
    }
    setForm(init);
    setEditing(row);
  };

  const label = (f: CrudField, row: Row) =>
    f.options ? (f.options(db).find((o) => o.value === row[f.key])?.label ?? '—') : String(row[f.key]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const values: Record<string, string | number> = {};
    for (const f of fields) {
      values[f.key] = f.options ? Number(form[f.key]) : form[f.key].trim();
      const err = f.validate?.(String(values[f.key]));
      if (err) {
        toast(err, 'error');
        return;
      }
    }
    updateDb((d) => {
      const list = d[table] as unknown as Row[];
      if (editing === 'new') list.push({ id: nextId(d, table), ...values });
      else Object.assign(list.find((r) => r.id === (editing as Row).id)!, values);
    });
    toast(editing === 'new' ? `Thêm ${entity} thành công` : `Cập nhật ${entity} thành công`);
    setEditing(null);
  };

  const remove = async (row: Row) => {
    const reason = inUse(db, row);
    if (reason) {
      toast(reason, 'error');
      return;
    }
    if (
      !(await confirm({
        title: `Xoá ${entity}?`,
        message: `“${label(fields[0], row)}” sẽ bị xoá vĩnh viễn.`,
        confirmText: 'Xoá',
        danger: true,
      }))
    )
      return;
    updateDb((d) => {
      (d[table] as unknown) = (d[table] as unknown as Row[]).filter((r) => r.id !== row.id);
    });
    toast(`Xoá ${entity} thành công`);
  };

  const sorted = groupBy ? [...rows].sort((a, b) => Number(a[groupBy]) - Number(b[groupBy]) || a.id - b.id) : rows;

  return (
    <div className="page">
      <PageHeader
        title={title}
        back
        action={
          <button className="btn btn-primary btn-sm" onClick={() => open('new')}>
            <Plus size={16} /> Thêm
          </button>
        }
      />
      {rows.length === 0 ? (
        <Empty icon={Inbox} title="Chưa có dữ liệu" />
      ) : (
        <div className="table-wrap card">
          <table>
            <thead>
              <tr>
                <th>#</th>
                {fields.map((f) => (
                  <th key={f.key}>{f.label}</th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.id}>
                  <td className="muted">{r.id}</td>
                  {fields.map((f) => (
                    <td key={f.key}>{label(f, r)}</td>
                  ))}
                  <td className="actions">
                    <button className="icon-btn" onClick={() => open(r)} aria-label="Sửa" title="Sửa">
                      <Pencil size={16} />
                    </button>
                    <button className="icon-btn danger" onClick={() => remove(r)} aria-label="Xoá" title="Xoá">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={editing === 'new' ? `Thêm ${entity}` : `Sửa ${entity}`} onClose={() => setEditing(null)}>
          <form className="form" onSubmit={submit}>
            {fields.map((f) => (
              <Field key={f.key} label={f.label}>
                {f.options ? (
                  <select value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} required>
                    {f.options(db).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={form[f.key]}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    required
                    pattern={f.pattern ?? notBlank.pattern}
                    title={f.title ?? notBlank.title}
                    placeholder={f.placeholder}
                  />
                )}
              </Field>
            ))}
            <div className="row-end">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                Huỷ
              </button>
              <button className="btn btn-primary" type="submit">
                Lưu
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export const RoomsPage = () => (
  <SimpleCrud
    title="Quản lí phòng khám"
    entity="phòng khám"
    table="rooms"
    fields={[
      { key: 'name', label: 'Tên phòng' },
      { key: 'location', label: 'Vị trí' },
    ]}
    inUse={(db, r) => (db.doctors.some((d) => d.roomId === r.id) ? 'Phòng đang được bác sĩ sử dụng' : null)}
  />
);

export const CategoriesPage = () => (
  <SimpleCrud
    title="Quản lí loại khám"
    entity="loại khám"
    table="categories"
    fields={[{ key: 'name', label: 'Tên loại khám' }]}
    inUse={(db, r) => (db.services.some((s) => s.categoryId === r.id) ? 'Loại khám đang có dịch vụ sử dụng' : null)}
  />
);

export const TimeWorksPage = () => (
  <SimpleCrud
    title="Quản lí ca làm việc"
    entity="ca làm việc"
    table="timeWorks"
    fields={[{ key: 'session', label: 'Tên ca' }]}
    inUse={(db, r) =>
      db.doctors.some((d) => d.timeWorkId === r.id)
        ? 'Ca làm việc đang được bác sĩ sử dụng'
        : db.timeWorkDetails.some((t) => t.timeWorkId === r.id)
          ? 'Hãy xoá các giờ làm việc thuộc ca này trước'
          : null
    }
  />
);

export const TimeWorkDetailsPage = () => (
  <SimpleCrud
    title="Quản lí giờ làm việc"
    entity="giờ làm việc"
    table="timeWorkDetails"
    groupBy="timeWorkId"
    fields={[
      {
        key: 'timeWorkId',
        label: 'Ca làm việc',
        options: (db) => db.timeWorks.map((t) => ({ value: t.id, label: t.session })),
      },
      {
        key: 'time',
        label: 'Khung giờ',
        placeholder: 'VD: 7:00-8:00',
        pattern: '\\d{1,2}:\\d{2}-\\d{1,2}:\\d{2}',
        title: 'Định dạng giờ bắt đầu-giờ kết thúc, VD 7:00-8:00',
        validate: (v) => {
          const [a, b] = v.split('-').map((t) => {
            const [h, m] = t.trim().split(':').map(Number);
            return h * 60 + m;
          });
          if (v.split(/[-:]/).some((x, i) => i % 2 === 1 && Number(x) > 59)) return 'Phút phải từ 00 đến 59';
          if (!(a >= 0 && b <= 24 * 60)) return 'Giờ không hợp lệ (0:00 – 24:00)';
          return a < b ? null : 'Giờ bắt đầu phải trước giờ kết thúc';
        },
      },
    ]}
    inUse={(db, r) => {
      const doctorIds = db.doctors.filter((d) => d.timeWorkId === r.timeWorkId).map((d) => d.id);
      return db.orderDoctors.some((o) => doctorIds.includes(o.doctorId) && o.startTime === r.time && isUpcoming(o))
        ? 'Khung giờ này đang có lịch khám chưa diễn ra, không thể xoá'
        : null;
    }}
  />
);
