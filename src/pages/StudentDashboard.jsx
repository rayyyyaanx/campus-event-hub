import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { deadlineInfo, fmtShortDateTime, paymentLabel, paymentTone, registrationLabel, registrationTone } from '../lib/format.js';
import StatusChip from '../components/StatusChip.jsx';
import Poster from '../components/Poster.jsx';
import Tilt from '../components/Tilt.jsx';
import { ErrorBlock, Empty, Loading } from '../components/StateBlock.jsx';

const tabs = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'payments', label: 'Payments' },
  { id: 'volunteering', label: 'Volunteering' },
  { id: 'history', label: 'History' },
];

export default function StudentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('upcoming');
  const [message, setMessage] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [proofTarget, setProofTarget] = useState(null);
  const [transactionId, setTransactionId] = useState('');
  const [file, setFile] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);

  const load = () => {
    api.get('/me/dashboard')
      .then(setData)
      .catch((err) => setError(err.message));
    api.get('/notifications')
      .then((result) => { setNotifications(result.notifications); setUnread(result.unread); })
      .catch(() => {});
  };

  const markRead = async () => {
    try {
      await api.post('/notifications/read');
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
      setUnread(0);
    } catch { /* keep the list as it is */ }
  };

  useEffect(load, []);

  const cancel = async () => {
    try {
      await api.del(`/registrations/${cancelTarget.id}`);
      setMessage(`${cancelTarget.title}: registration cancelled.`);
      setCancelTarget(null);
      load();
    } catch (err) {
      setMessage(err.message);
      setCancelTarget(null);
    }
  };

  const submitProof = async () => {
    const form = new FormData();
    form.append('transactionId', transactionId);
    if (file) form.append('proof', file);
    try {
      await api.upload(`/registrations/${proofTarget.id}/proof`, form);
      setMessage('Payment reference sent to the domain admin.');
      setProofTarget(null);
      setTransactionId('');
      setFile(null);
      load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  if (error) return <div className="container" style={{ paddingBlock: '3rem' }}><ErrorBlock error={error} onRetry={load} /></div>;
  if (!data) return <div className="container" style={{ paddingBlock: '3rem' }}><Loading rows={3} label="Loading your dashboard" /></div>;

  const active = data.registrations.filter((item) => item.state !== 'cancelled' && new Date(item.startsAt).getTime() > Date.now());
  const payments = data.registrations.filter((item) => item.isPaid);
  const history = data.registrations.filter((item) => item.state === 'cancelled' || new Date(item.startsAt).getTime() <= Date.now());
  const waitlisted = active.filter((item) => item.state === 'waitlisted');

  const rows = {
    upcoming: active.filter((item) => item.state !== 'waitlisted'),
    payments,
    history,
  }[tab];

  return (
    <div className="container">
      <header className="page-head">
        <p className="xs muted">Student dashboard</p>
        <h1>{user?.name}</h1>
        <p className="muted small">{active.length} active registrations · {waitlisted.length} on waitlists · {data.volunteerApplications.length} volunteer applications</p>
      </header>

      {message && <p className="notice" role="status" style={{ marginBottom: 'var(--space-4)' }}>{message}</p>}

      <div className="stats" style={{ marginBottom: 'var(--space-5)' }}>
        <div className="stat"><p className="stat__value">{active.length}</p><p className="stat__label">Active registrations</p></div>
        <div className="stat"><p className="stat__value">{waitlisted.length}</p><p className="stat__label">On a waitlist</p></div>
        <div className="stat"><p className="stat__value">{data.volunteerApplications.filter((item) => item.state === 'approved').length}</p><p className="stat__label">Volunteer roles approved</p></div>
        <div className="stat"><p className="stat__value">{payments.filter((item) => item.paymentStatus === 'pending' || item.paymentStatus === 'submitted').length}</p><p className="stat__label">Payments in review</p></div>
      </div>

      <section id="notifications" className="panel panel--flush" style={{ marginBottom: 'var(--space-5)' }}>
        <div className="panel__head">
          <h2>Notifications {unread > 0 ? <span className="bell__count">{unread} new</span> : null}</h2>
          {unread > 0 && <button type="button" className="btn btn--secondary btn--sm" onClick={markRead}>Mark all read</button>}
        </div>
        <div className="panel__body" style={{ paddingBlock: 'var(--space-2)' }}>
          {notifications.length === 0 ? (
            <p className="small muted">Nothing yet. Join a community below and its new events and admin calls will land here.</p>
          ) : (
            <div className="notif-list">
              {notifications.slice(0, 8).map((item) => {
                const content = (
                  <>
                    <span className="small" style={{ fontWeight: item.readAt ? 400 : 500 }}>{item.title}</span>
                    {item.body && <span className="xs muted">{item.body}</span>}
                    <span className="notif__meta">
                      {item.kind === 'alert' ? 'Admin alert' : 'New event'} · {fmtShortDateTime(item.createdAt)}
                    </span>
                  </>
                );
                return item.link
                  ? <Link key={item.id} className={`notif${item.readAt ? '' : ' notif--unread'}`} to={item.link}>{content}</Link>
                  : <div key={item.id} className={`notif${item.readAt ? '' : ' notif--unread'}`}>{content}</div>;
              })}
            </div>
          )}
        </div>
      </section>

      <section className="panel" style={{ marginBottom: 'var(--space-5)' }}>
        <div className="panel__head" style={{ paddingBottom: 0, border: 0 }}>
          <h2>Your communities</h2>
          <Link className="small" to="/#communities">Join more</Link>
        </div>
        <div className="panel__body" style={{ paddingTop: 'var(--space-3)' }}>
          {data.communities.length === 0 ? (
            <p className="small muted">You have not joined a community yet. <Link to="/#communities">Pick your domains</Link> and new events will reach you here.</p>
          ) : (
            <div className="community-chips">
              {data.communities.map((community) => (
                <Link key={community.id} className="community-chip" to={`/domains/${community.slug}`}>{community.name}</Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {(data.photoSubmissions ?? []).length > 0 && (
        <section className="panel" style={{ marginBottom: 'var(--space-5)' }}>
          <div className="panel__head" style={{ paddingBottom: 0, border: 0 }}>
            <h2>Photos you sent</h2>
          </div>
          <div className="panel__body" style={{ paddingTop: 'var(--space-3)' }}>
            <div className="photo-sent-list">
              {data.photoSubmissions.map((photo) => (
                <Link key={photo.id} className="photo-sent" to={`/events/${photo.eventId}`}>
                  <img src={photo.path} alt={photo.caption || photo.eventTitle} />
                  <span className="photo-sent__meta">
                    <span className="small">{photo.caption || 'No caption'}</span>
                    <span className="xs muted">{photo.eventTitle}</span>
                    <StatusChip tone={photo.state === 'approved' ? 'open' : photo.state === 'rejected' ? 'urgent' : 'waitlist'}>
                      {photo.state === 'approved' ? 'In the gallery' : photo.state === 'rejected' ? 'Not approved' : 'Waiting for review'}
                    </StatusChip>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="tabs" role="tablist" aria-label="Dashboard sections">
        {tabs.map((item) => (
          <button
            key={item.id}
            className="tab"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div style={{ marginTop: 'var(--space-5)' }}>
        {tab === 'volunteering' ? (
          data.volunteerApplications.length === 0 ? (
            <Empty title="No volunteer applications yet">Open an event and apply for a role from its page.</Empty>
          ) : (
            <div className="panel panel--flush">
              <table className="data">
                <thead>
                  <tr><th>Role</th><th>Event</th><th>State</th><th>Applied</th></tr>
                </thead>
                <tbody>
                  {data.volunteerApplications.map((application) => (
                    <tr key={application.id}>
                      <td>{application.roleTitle}</td>
                      <td><Link to={`/events/${application.eventId}`}>{application.eventTitle}</Link></td>
                      <td>
                        <StatusChip tone={application.state === 'approved' ? 'open' : application.state === 'rejected' ? 'urgent' : 'waitlist'}>
                          {application.state === 'approved' ? 'Approved' : application.state === 'rejected' ? 'Rejected' : 'Pending review'}
                        </StatusChip>
                      </td>
                      <td className="xs muted">{fmtShortDateTime(application.startsAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : rows.length === 0 ? (
          <Empty title={tab === 'history' ? 'Nothing in your history yet' : 'No registrations here'}>
            {tab === 'history' ? 'Cancelled and past events appear here once they are over.' : <Link to="/events">Browse events</Link>}
          </Empty>
        ) : (
          <div className="stack">
            {rows.map((item) => {
              const deadline = deadlineInfo({ deadline: item.deadline, isDeadlinePassed: item.deadlinePassed, availability: 'open', status: item.eventStatus });
              return (
                <div className="panel" key={item.id}>
                  <div className="event-row" style={{ border: 0, padding: 0, gridTemplateColumns: '88px minmax(0, 1fr) auto' }}>
                    <Tilt as="span" className="event-row__thumb" style={{ width: 88 }} max={6} lift={4}>
                      <Poster src={item.poster} title={item.title} domain={item.domain} />
                    </Tilt>
                    <span>
                      <Link className="event-row__title" to={`/events/${item.eventId}`}>{item.title}</Link>
                      <span className="event-row__meta">
                        <span>{item.domain}</span>
                        <span>{fmtShortDateTime(item.startsAt)}</span>
                        <span>{item.venue}</span>
                      </span>
                      <span className="btn-row" style={{ marginTop: 8 }}>
                        <StatusChip tone={registrationTone(item.state)}>{registrationLabel(item.state, item.waitlistPosition)}</StatusChip>
                        {item.isPaid && <StatusChip tone={paymentTone(item.paymentStatus)}>{paymentLabel(item.paymentStatus)}</StatusChip>}
                        <span className={`deadline deadline--${deadline.tone === 'closed' ? 'closed' : 'open'}`}>
                          <span className="deadline__dot" aria-hidden="true" />
                          {deadline.label}
                        </span>
                      </span>
                    </span>
                    <span className="btn-row" style={{ justifyContent: 'flex-end' }}>
                      {item.isPaid && item.state === 'pending_payment' && item.paymentStatus !== 'submitted' && item.paymentStatus !== 'verified' && (
                        <button type="button" className="btn btn--sm" onClick={() => { setProofTarget(item); setTransactionId(item.transactionId ?? ''); }}>Submit payment</button>
                      )}
                      {item.state !== 'cancelled' && new Date(item.startsAt).getTime() > Date.now() && (
                        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setCancelTarget(item)}>Cancel</button>
                      )}
                    </span>
                  </div>
                  {item.isPaid && item.paymentStatus === 'rejected' && (
                    <p className="small" style={{ color: 'var(--danger)', marginTop: 10 }}>
                      The admin rejected this payment. Contact the organiser before paying again.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog isOpen={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)} width={420} purpose="required">
        <div className="stack">
          <h2 className="serif" style={{ fontSize: '1.35rem' }}>Cancel this registration?</h2>
          <p className="small muted">{cancelTarget?.title}. Your place will be offered to the next person on the waitlist.</p>
          <div className="btn-row">
            <button type="button" className="btn btn--danger" onClick={cancel}>Yes, cancel</button>
            <button type="button" className="btn btn--secondary" onClick={() => setCancelTarget(null)}>Keep it</button>
          </div>
        </div>
      </Dialog>

      <Dialog isOpen={Boolean(proofTarget)} onOpenChange={(open) => !open && setProofTarget(null)} width={480} purpose="form">
        <div className="stack">
          <h2 className="serif" style={{ fontSize: '1.35rem' }}>Submit payment reference</h2>
          <p className="small muted">{proofTarget?.title} · the domain admin verifies this by hand. Nothing is charged in this demo.</p>
          <TextInput label="UPI or transaction reference" value={transactionId} onChange={setTransactionId} isRequired />
          <div className="field">
            <label htmlFor="proof-student">Screenshot (optional)</label>
            <input id="proof-student" type="file" accept="image/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </div>
          <div className="btn-row">
            <button type="button" className="btn" disabled={transactionId.trim().length < 4} onClick={submitProof}>Send for verification</button>
            <button type="button" className="btn btn--secondary" onClick={() => setProofTarget(null)}>Cancel</button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
