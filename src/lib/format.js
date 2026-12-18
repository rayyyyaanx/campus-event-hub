const IST = 'Asia/Kolkata';
const DAY = 86400000;

export const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { timeZone: IST, day: 'numeric', month: 'short' });

export const fmtLongDate = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { timeZone: IST, weekday: 'short', day: 'numeric', month: 'long' });

export const fmtTime = (iso) =>
  new Date(iso).toLocaleTimeString('en-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit' });

export const fmtDateTime = (iso) => `${fmtLongDate(iso)}, ${fmtTime(iso)}`;

export const fmtShortDateTime = (iso) => `${fmtDate(iso)}, ${fmtTime(iso)}`;

export const sameDay = (a, b) =>
  new Date(a).toLocaleDateString('en-CA', { timeZone: IST }) === new Date(b).toLocaleDateString('en-CA', { timeZone: IST });

/** "Thu, 7 January, 3:30 pm – 7:00 pm" when both ends fall on one day. */
export function fmtRange(startIso, endIso) {
  if (!endIso) return fmtDateTime(startIso);
  if (sameDay(startIso, endIso)) return `${fmtLongDate(startIso)}, ${fmtTime(startIso)} – ${fmtTime(endIso)}`;
  return `${fmtDateTime(startIso)} – ${fmtDateTime(endIso)}`;
}

export const daysUntil = (iso) => Math.ceil((new Date(iso).getTime() - Date.now()) / DAY);

export function deadlineInfo(event) {
  if (!event) return { label: '', tone: 'closed', closed: true };
  if (event.status === 'cancelled') return { label: 'Event cancelled', tone: 'closed', closed: true };
  if (event.isDeadlinePassed) return { label: 'Registration closed', tone: 'closed', closed: true };
  if (event.availability === 'waitlist') {
    return { label: `Full · waitlist open`, tone: 'waitlist', closed: false };
  }
  const days = daysUntil(event.deadline);
  const label = `Closes ${fmtShortDateTime(event.deadline)}`;
  return { label, tone: days <= 3 ? 'urgent' : 'open', closed: false, days };
}

const stateLabels = {
  confirmed: 'Confirmed',
  pending_payment: 'Payment pending',
  waitlisted: 'Waitlisted',
  cancelled: 'Cancelled',
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  submitted: 'Awaiting review',
  verified: 'Verified',
  not_required: 'No payment needed',
};

export const registrationLabel = (state, waitlistPosition) =>
  state === 'waitlisted' && waitlistPosition ? `Waitlist #${waitlistPosition}` : stateLabels[state] ?? state;

export const paymentLabel = (status) => stateLabels[status] ?? status;

export function registrationTone(state) {
  if (state === 'confirmed') return 'open';
  if (state === 'pending_payment') return 'waitlist';
  if (state === 'waitlisted') return 'waitlist';
  return 'closed';
}

export function paymentTone(status) {
  if (status === 'verified' || status === 'not_required') return 'open';
  if (status === 'pending' || status === 'submitted') return 'waitlist';
  if (status === 'rejected') return 'urgent';
  return 'closed';
}

export const initials = (name = '') =>
  name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');
