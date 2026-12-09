const STATUS_STYLES = {
  // Green
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  SIGNED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  NORMAL: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  // Blue
  SCHEDULED: 'bg-blue-50 text-blue-700 border-blue-200',
  CONFIRMED: 'bg-blue-50 text-blue-700 border-blue-200',
  ROUTINE: 'bg-blue-50 text-blue-700 border-blue-200',
  // Amber
  CHECKED_IN: 'bg-amber-50 text-amber-700 border-amber-200',
  PROCESSING: 'bg-amber-50 text-amber-700 border-amber-200',
  SAMPLE_COLLECTED: 'bg-amber-50 text-amber-700 border-amber-200',
  REQUESTED: 'bg-amber-50 text-amber-700 border-amber-200',
  DRAFT: 'bg-amber-50 text-amber-700 border-amber-200',
  URGENT: 'bg-amber-50 text-amber-700 border-amber-200',
  HIGH: 'bg-amber-50 text-amber-700 border-amber-200',
  LOW: 'bg-amber-50 text-amber-700 border-amber-200',
  // Purple
  IN_PROGRESS: 'bg-purple-50 text-purple-700 border-purple-200',
  // Red
  CANCELLED: 'bg-red-50 text-red-700 border-red-200',
  CRITICAL: 'bg-red-50 text-red-700 border-red-200',
  STAT: 'bg-red-50 text-red-700 border-red-200',
  SEVERE: 'bg-red-50 text-red-700 border-red-200',
  // Gray
  NO_SHOW: 'bg-slate-100 text-slate-600 border-slate-200',
  ARCHIVED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style}`}
    >
      {String(status || '').replace(/_/g, ' ')}
    </span>
  );
}
