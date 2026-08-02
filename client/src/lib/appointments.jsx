// Appointment status display helpers, shared across role dashboards.
export const STATUSES = ['pending', 'booked', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show', 'rejected'];

export const STATUS_LABEL = {
  pending: 'Pending',
  booked: 'Confirmed',
  checked_in: 'Checked in',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No show',
  rejected: 'Rejected',
};

export const STATUS_STYLE = {
  pending: 'bg-orange-100 text-orange-700',
  booked: 'bg-blue-100 text-blue-700',
  checked_in: 'bg-amber-100 text-amber-700',
  in_progress: 'bg-purple-100 text-purple-700',
  completed: 'bg-green-100 text-green-700',
  cancelled: 'bg-slate-200 text-slate-600',
  no_show: 'bg-red-100 text-red-700',
  rejected: 'bg-red-100 text-red-700',
};

export function StatusBadge({ status }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[status] || 'bg-slate-100'}`}>
      {STATUS_LABEL[status] || status}
    </span>
  );
}

export const fmtTime = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
export const todayISO = () => new Date().toISOString().slice(0, 10);
