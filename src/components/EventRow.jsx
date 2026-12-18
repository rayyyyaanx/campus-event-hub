import { Link } from 'react-router-dom';
import StatusChip from './StatusChip.jsx';
import Poster from './Poster.jsx';
import Tilt from './Tilt.jsx';
import { deadlineInfo, fmtShortDateTime } from '../lib/format.js';

export default function EventRow({ event }) {
  const deadline = deadlineInfo(event);
  return (
    <Link className="event-row" to={`/events/${event.id}`}>
      <Tilt as="span" className="event-row__thumb" max={6} lift={4}>
        <Poster src={event.poster} title={event.title} domain={event.domain?.name} />
      </Tilt>
      <span>
        <span className="event-row__title">{event.title}</span>
        <span className="event-row__meta">
          <span>{event.domain?.name}</span>
          <span>{fmtShortDateTime(event.startsAt)}</span>
          <span>{event.venue}</span>
        </span>
      </span>
      <span className="event-row__side">
        {event.isInterCollege && <StatusChip tone="domain">Inter-college</StatusChip>}
        <StatusChip tone={event.isPaid ? 'paid' : 'closed'}>
          {event.isPaid ? `₹${event.fee} · paid` : 'Free'}
        </StatusChip>
        <span className={`deadline deadline--${deadline.tone === 'closed' ? 'closed' : 'open'}`}>
          <span className="deadline__dot" aria-hidden="true" />
          {deadline.label}
        </span>
        <span className="xs muted">
          {event.availability === 'waitlist'
            ? `${event.waitlistCount} on the waitlist`
            : `${event.seatsLeft} of ${event.capacity} seats left`}
        </span>
      </span>
    </Link>
  );
}
