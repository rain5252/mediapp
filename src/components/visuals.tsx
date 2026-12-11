import { Activity, Baby, Bone, Ear, Eye, HeartPulse, Sparkles, Stethoscope, type LucideIcon } from 'lucide-react';
import type { Service } from '../db/types';

const RULES: [RegExp, LucideIcon][] = [
  [/mắt/i, Eye],
  [/da/i, Sparkles],
  [/tai|mũi|họng/i, Ear],
  [/tim/i, HeartPulse],
  [/sản|nhi/i, Baby],
  [/ngoại|xương/i, Bone],
  [/nội/i, Activity],
];

const TONES = ['teal', 'blue', 'violet', 'rose', 'amber', 'green', 'sky'] as const;

/** Pick an icon and colour tone for a service so the list is easy to scan. */
export function serviceVisual(service: Pick<Service, 'id' | 'name'> | undefined) {
  const Icon = RULES.find(([re]) => service && re.test(service.name))?.[1] ?? Stethoscope;
  const tone = TONES[(service?.id ?? 0) % TONES.length];
  return { Icon, tone };
}

export function ServiceIcon({
  service,
  size = 48,
  img,
}: {
  service: Pick<Service, 'id' | 'name'> | undefined;
  size?: number;
  img?: string | null;
}) {
  if (img) return <img src={img} alt="" className="svc-icon" style={{ width: size, height: size }} />;
  const { Icon, tone } = serviceVisual(service);
  return (
    <span className={`svc-icon tone-${tone}`} style={{ width: size, height: size }} aria-hidden>
      <Icon size={size * 0.5} />
    </span>
  );
}

/** "Khám tai mũi họng" -> "Tai mũi họng" */
export function shortServiceName(name: string) {
  const s = name.replace(/^Khám\s+/i, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
