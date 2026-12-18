import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { fmtShortDateTime, initials } from '../lib/format.js';
import EventRow from '../components/EventRow.jsx';
import Gallery from '../components/Gallery.jsx';
import Poster from '../components/Poster.jsx';
import { ErrorBlock, Empty, Loading } from '../components/StateBlock.jsx';

export default function DomainPage() {
  const { slug } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setError('');
    api.get(`/domains/${slug}`).then(setData).catch((err) => setError(err.message));
  };

  useEffect(load, [slug]);

  const toggle = async () => {
    if (!data) return;
    setBusy(true);
    setMessage('');
    try {
      const result = data.domain.isMember
        ? await api.del(`/domains/${slug}/join`)
        : await api.post(`/domains/${slug}/join`, {});
      setMessage(result.message);
      setData((current) => ({ ...current, domain: result.domain }));
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="container" style={{ paddingBlock: '3rem' }}>
        <ErrorBlock error={error} onRetry={load} />
        <p style={{ marginTop: 16 }}><Link to="/events">Back to events</Link></p>
      </div>
    );
  }
  if (!data) return <div className="container" style={{ paddingBlock: '3rem' }}><Loading rows={3} /></div>;

  const { domain, events, alerts, members, gallery } = data;
  const upcoming = events.filter((event) => event.status === 'published' && new Date(event.startsAt).getTime() > Date.now());
  const past = events.filter((event) => !(event.status === 'published' && new Date(event.startsAt).getTime() > Date.now()));

  return (
    <>
      <section className="domain-hero">
        <div className="domain-hero__media">
          <Poster src={domain.image} title={domain.name} domain="" />
        </div>
        <div className="container domain-hero__inner">
          <p className="xs" style={{ color: '#e8d8d2' }}>Community · {domain.memberCount} members</p>
          <h1>{domain.name}</h1>
          <p className="domain-hero__blurb">{domain.blurb}</p>
          <div className="btn-row" style={{ marginTop: 'var(--space-4)' }}>
            {!user && (
              <Link className="btn" to={`/login?next=/domains/${slug}`}>Sign in to join</Link>
            )}
            {user && user.role === 'student' && (
              <button type="button" className={`btn${domain.isMember ? ' btn--secondary' : ''}`} disabled={busy} onClick={toggle}>
                {domain.isMember ? 'Leave community' : 'Join community'}
              </button>
            )}
            {user && user.role !== 'student' && (
              <span className="small" style={{ color: '#e8d8d2' }}>
                {user.domain_name === domain.name ? 'You manage this domain.' : 'Communities are joined by students.'}
              </span>
            )}
            <Link className="btn btn--secondary" to={`/events?domain=${domain.slug}`}>All {domain.name} events</Link>
          </div>
          {message && <p className="notice" role="status" style={{ marginTop: 'var(--space-4)' }}>{message}</p>}
          {domain.isMember && (
            <p className="xs" style={{ color: '#e8d8d2', marginTop: 'var(--space-3)' }}>
              You are in. New events and admin calls from this domain appear in your dashboard notifications.
            </p>
          )}
        </div>
      </section>

      <div className="container" style={{ paddingBlock: 'var(--space-6) var(--space-8)' }}>
        <div className="detail" style={{ paddingTop: 0 }}>
          <div className="stack-lg">
            {alerts.length > 0 && (
              <section aria-labelledby="domain-alerts">
                <h2 id="domain-alerts" style={{ fontSize: 'var(--text-xl)', marginBottom: 'var(--space-3)' }}>From the admin</h2>
                <div className="stack">
                  {alerts.map((alert) => (
                    <div className={`alert-card alert-card--${alert.kind}`} key={alert.id}>
                      <div className="btn-row">
                        <span className={`alert-card__tag alert-card__tag--${alert.kind}`}>
                          {alert.kind === 'urgent_need' ? 'Urgent call' : 'Update'}
                        </span>
                        <span className="xs muted">{fmtShortDateTime(alert.created_at)}</span>
                      </div>
                      <p className="serif" style={{ fontSize: '1.15rem' }}>{alert.title}</p>
                      {alert.body && <p className="small muted">{alert.body}</p>}
                      {alert.event_id && <Link className="small" to={`/events/${alert.event_id}`}>{alert.event_title ?? 'Open the event'}</Link>}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section aria-labelledby="domain-events">
              <div className="section__head" style={{ border: 0, padding: 0, marginBottom: 'var(--space-3)' }}>
                <h2 id="domain-events" style={{ fontSize: 'var(--text-xl)' }}>Upcoming events</h2>
                <span className="muted small">{upcoming.length} open</span>
              </div>
              {upcoming.length === 0 ? (
                <Empty title="Nothing scheduled yet">This domain has no upcoming events. Join the community and the next one will reach you.</Empty>
              ) : (
                <div className="event-list">
                  {upcoming.map((event) => <EventRow key={event.id} event={event} />)}
                </div>
              )}
            </section>

            {gallery?.length > 0 && (
              <Gallery
                photos={gallery}
                title={`Photos from ${domain.name}`}
                subtitle={`${gallery.length} ${gallery.length === 1 ? 'photo' : 'photos'} from ${domain.name} events`}
                headingId="community-photos"
              />
            )}

            {past.length > 0 && (
              <section aria-labelledby="domain-past">
                <h2 id="domain-past" style={{ fontSize: 'var(--text-xl)', marginBottom: 'var(--space-3)' }}>Already over or closed</h2>
                <div className="event-list">
                  {past.map((event) => <EventRow key={event.id} event={event} />)}
                </div>
              </section>
            )}
          </div>

          <aside className="aside-card">
            <div className="panel stack">
              <p className="xs muted">Community</p>
              <p className="serif" style={{ fontSize: '1.2rem' }}>{domain.memberCount} students</p>
              <div className="avatar-row">
                {members.map((name) => (
                  <span className="avatar" key={name} title={name}>{initials(name)}</span>
                ))}
              </div>
              <p className="small muted">
                Members get every new event, admin update and urgent call for {domain.name} in their dashboard notifications.
              </p>
              {domain.admin && (
                <>
                  <hr className="ticket__rule" />
                  <p className="xs muted">Domain admin</p>
                  <p className="small">{domain.admin.name}</p>
                </>
              )}
            </div>
            {domain.alertCount > 0 && (
              <div className="panel stack" style={{ gap: 'var(--space-2)' }}>
                <p className="xs muted">Open calls</p>
                <p className="small">{domain.alertCount} urgent {domain.alertCount === 1 ? 'call is' : 'calls are'} open in this domain right now.</p>
              </div>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
