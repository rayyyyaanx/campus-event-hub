import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-8)' }}>
      <p className="serif" style={{ fontSize: '2rem' }}>That page is not in the calendar.</p>
      <p className="muted" style={{ marginTop: 8 }}>The link may be old, or the event may have been removed.</p>
      <p style={{ marginTop: 20 }}><Link className="btn btn--secondary" to="/events">Browse events</Link></p>
    </div>
  );
}
