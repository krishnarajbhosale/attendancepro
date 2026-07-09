export const STATUS_META = {
  present:    { label: 'Present',    short: 'P',  classes: 'bg-green-50 text-success' },
  absent:     { label: 'Absent',     short: 'A',  classes: 'bg-red-50 text-brand-red' },
  half_day:   { label: 'Half Day',   short: 'H',  classes: 'bg-amber-50 text-warning' },
  leave:      { label: 'Leave',      short: 'L',  classes: 'bg-slate-100 text-ink-muted' },
  holiday:    { label: 'Holiday',    short: 'HO', classes: 'bg-slate-100 text-ink-muted' },
  weekly_off: { label: 'Weekly Off', short: 'W',  classes: 'bg-slate-100 text-ink-muted' },
};

export const getStatusMeta = (status) =>
  STATUS_META[status] || { label: status || '-', short: '-', classes: 'bg-slate-100 text-ink-muted' };
