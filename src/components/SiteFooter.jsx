import { Link } from 'react-router-dom';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div>
          <p className="serif" style={{ fontSize: '1.1rem', color: 'var(--ink)' }}>Campus Event Hub</p>
          <p className="small">A student project for St. Joseph&rsquo;s University, Bengaluru. Domain events, registrations, payments and volunteers in one place.</p>
        </div>
        <div className="stack" style={{ display: 'grid', gap: '0.25rem' }}>
          <Link to="/events">Browse events</Link>
          <Link to="/login">Sign in</Link>
          <Link to="/register">Create an account</Link>
        </div>
        <p className="xs">Demo data. No real university records, payments or students are shown.</p>
      </div>
    </footer>
  );
}
