import { AlertCircle, AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import {
  SEVERITY_COLORS,
  SEVERITY_LABELS,
  type HazardSeverity,
} from '../lib/schema';

interface SeverityLabelProps {
  severity: HazardSeverity;
  className?: string;
}

const SEVERITY_ICONS: Record<HazardSeverity, typeof Info> = {
  low: Info,
  moderate: AlertCircle,
  high: AlertTriangle,
  critical: ShieldAlert,
};

export function SeverityLabel({ severity, className = '' }: SeverityLabelProps) {
  const Icon = SEVERITY_ICONS[severity];
  const color = SEVERITY_COLORS[severity];

  return (
    <span
      className={`inline-flex items-center gap-1 font-medium whitespace-nowrap ${className}`}
      style={{ color }}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{SEVERITY_LABELS[severity]}</span>
    </span>
  );
}
