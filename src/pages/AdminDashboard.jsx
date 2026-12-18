import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Dialog } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { deadlineInfo, fmtShortDateTime, paymentLabel, paymentTone, registrationLabel } from '../lib/format.js';
import StatusChip from '../components/StatusChip.jsx';
import { ErrorBlock, Empty, Loading } from '../components/StateBlock.jsx';

const posters = [
  '/posters/fest-stage.jpg', '/posters/fest-night.jpg', '/posters/fest-food.jpg', '/posters/fest-theatre.jpg',
  '/posters/fest-crowd.jpg', '/posters/fest-band.jpg', '/posters/fest-sports.jpg', '/posters/campus-fest.jpg',
  '/posters/green-drive.jpg', '/posters/first-aid.jpg', '/posters/open-mic.jpg', '/posters/futsal.jpg',
  '/posters/hackday.jpg', '/posters/academic-expo.jpg', '/posters/academic-lecture.jpg',
];

const toInput = (iso) => (iso ? new Date(new Date(iso).getTime() + 5.5 * 3600000).toISOString().slice(0, 16) : '');
const fromInput = (value) => (value ? new Date(`${value}:00+05:30`).toISOString() : '');

const blankEvent = (domainId) => ({
  title: '', summary: '', description: '', poster: posters[0], domainId: domainId ?? 1, scope: 'campus',
  startsAt: '', endsAt: '', venue: '', eligibility: '',
  organizerName: '', organizerEmail: '', organizerPhone: '',
  regDeadline: '', capacity: 40, isPaid: false, fee: '', paymentInstructions: '',
});

export default function AdminDashboard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [domains, setDomains] = useState([]);
  const [error, setError] = useState('');
  const [tab, setTab] = useState(['events', 'payments', 'volunteers', 'photos', 'alerts'].includes(searchParams.get('tab')) ? searchParams.get('tab') : 'events');
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [roleTarget, setRoleTarget] = useState(null);
  const [roleForm, setRoleForm] = useState({ title: '', capacity: 4, responsibilities: '' });
  const [alertForm, setAlertForm] = useState({ eventId: '', kind: 'urgent_need', title: '', body: '' });
  const [postingAlert, setPostingAlert] = useState(false);
  const [photoTarget, setPhotoTarget] = useState(null);
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

  const load = () => {
    api.get('/admin/overview').then(setData).catch((err) => setError(err.message));
    api.get('/domains').then((result) => setDomains(result.domains)).catch(() => {});
    api.get('/notifications')
      .then((result) => { setNotifications(result.notifications); setUnread(result.unread); })
      .catch(() => {});
  };

  const markRead = async () => {
    try {
      await api.post('/notifications/read');
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
      setUnread(0);
    } catch { /* leave the list as it is */ }
  };

  useEffect(load, []);

  useEffect(() => {
    const requested = searchParams.get('tab');
    if (requested && ['events', 'payments', 'volunteers', 'photos', 'alerts'].includes(requested)) {
      setTab(requested);
    }
  }, [searchParams]);

  const events = data?.events ?? [];
  const domainName = useMemo(
    () => domains.find((domain) => domain.id === events[0]?.domain?.id)?.name ?? user?.domainName ?? 'All domains',
    [domains, events, user],
  );

  const openCreate = () => {
    setEditing('new');
    setForm(blankEvent(user.domainId ?? 1));
    setFormError('');
  };

  const openEdit = (event) => {
    setEditing(event.id);
    setForm({
      title: event.title, summary: event.summary ?? '', description: event.description ?? '', poster: event.poster, scope: event.scope ?? 'campus',
      domainId: event.domain?.id, startsAt: toInput(event.startsAt), endsAt: toInput(event.endsAt), venue: event.venue,
      eligibility: event.eligibility ?? '', organizerName: event.organizer?.name ?? '', organizerEmail: event.organizer?.email ?? '',
      organizerPhone: event.organizer?.phone ?? '', regDeadline: toInput(event.deadline), capacity: event.capacity,
      isPaid: event.isPaid, fee: event.fee ?? '', paymentInstructions: event.paymentInstructions ?? '',
    });
    setFormError('');
  };

  const saveEvent = async () => {
    setSaving(true);
    setFormError('');
    const payload = {
      ...form,
      capacity: Number(form.capacity),
      isPaid: Boolean(form.isPaid),
      fee: form.isPaid ? Number(form.fee) : null,
      startsAt: fromInput(form.startsAt),
      endsAt: form.endsAt ? fromInput(form.endsAt) : null,
      regDeadline: fromInput(form.regDeadline),
      domainId: Number(form.domainId),
    };
    try {
      if (editing === 'new') await api.post('/events', payload);
      else await api.patch(`/events/${editing}`, payload);
      setMessage(editing === 'new' ? 'Event published.' : 'Event updated.');
      setEditing(null);
      load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const cancelEvent = async () => {
    try {
      await api.post(`/events/${cancelTarget.id}/cancel`, {});
      setMessage(`${cancelTarget.title} cancelled. Registered students keep their record.`);
      setCancelTarget(null);
      load();
    } catch (err) {
      setMessage(err.message);
      setCancelTarget(null);
    }
  };

  const decidePayment = async (registration, decision) => {
    try {
      const result = await api.post(`/registrations/${registration.id}/verify`, { decision });
      setMessage(result.message);
      load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const decidePhoto = async (photo, decision) => {
    try {
      const result = await api.post(`/photos/${photo.id}/review`, { decision });
      setMessage(result.message);
      load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const decideApplication = async (application, decision) => {
    try {
      const result = await api.patch(`/applications/${application.id}`, { decision });
      setMessage(result.message);
      load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const refreshPhotoTarget = async (eventId) => {
    try {
      const data = await api.get(`/events/${eventId}`);
      setPhotoTarget(data.event);
    } catch { /* keep the dialog as it is */ }
    load();
  };

  const addPhotoFromLibrary = async (path) => {
    setPhotoBusy(true);
    try {
      const data = await api.post(`/events/${photoTarget.id}/photos`, { path, caption: photoCaption });
      setPhotoTarget(data.event);
      setPhotoCaption('');
      setMessage(data.message);
      load();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const uploadPhoto = async (file) => {
    setPhotoBusy(true);
    try {
      const body = new FormData();
      body.append('photo', file);
      body.append('caption', photoCaption);
      const data = await api.upload(`/events/${photoTarget.id}/photos`, body);
      setPhotoTarget(data.event);
      setPhotoCaption('');
      setMessage(data.message);
      load();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async (photoId) => {
    setPhotoBusy(true);
    try {
      const result = await api.del(`/photos/${photoId}`);
      await refreshPhotoTarget(photoTarget.id);
      setMessage(result.message);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const addRole = async () => {
    try {
      await api.post(`/events/${roleTarget.id}/roles`, {
        title: roleForm.title,
        capacity: Number(roleForm.capacity),
        responsibilities: roleForm.responsibilities,
      });
      setMessage(`Volunteer role added to ${roleTarget.title}.`);
      setRoleTarget(null);
      setRoleForm({ title: '', capacity: 4, responsibilities: '' });
      load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  if (error) return <div className="container" style={{ paddingBlock: '3rem' }}><ErrorBlock error={error} onRetry={load} /></div>;
  if (!data) return <div className="container" style={{ paddingBlock: '3rem' }}><Loading rows={4} label="Loading admin dashboard" /></div>;

  const allRegistrations = events.flatMap((event) => event.registrations.map((registration) => ({ ...registration, event })));
  const awaiting = allRegistrations.filter((registration) => registration.paymentStatus === 'submitted');
  const allApplications = events.flatMap((event) => event.applications.map((application) => ({ ...application, event })));
  const pendingApplications = allApplications.filter((application) => application.state === 'pending');
  const totals = events.reduce(
    (acc, event) => ({
      confirmed: acc.confirmed + event.summary.confirmed,
      pending: acc.pending + event.summary.pendingPayment,
      waitlisted: acc.waitlisted + event.summary.waitlisted,
      review: acc.review + event.summary.awaitingReview,
      volunteers: acc.volunteers + event.summary.volunteersPending,
    }),
    { confirmed: 0, pending: 0, waitlisted: 0, review: 0, volunteers: 0 },
  );

  return (
    <div className="container">
      <header className="page-head">
        <p className="xs muted">{user.role === 'super_admin' ? 'Super admin' : `${domainName} domain admin`}</p>
        <h1>{user.role === 'super_admin' ? 'Every domain' : `${domainName} dashboard`}</h1>
        <p className="muted small">
          {user.role === 'super_admin'
            ? 'You can manage events in every domain and assign domain admins.'
            : 'You manage events, registrations, payments and volunteers for your domain only.'}
        </p>
      </header>

      {message && <p className="notice" role="status" style={{ marginBottom: 'var(--space-4)' }}>{message}</p>}

      <section id="notifications" className="panel panel--flush" style={{ marginBottom: 'var(--space-5)' }}>
        <div className="panel__head">
          <h2>Notifications {unread > 0 ? <span className="bell__count">{unread} new</span> : null}</h2>
          {unread > 0 && <button type="button" className="btn btn--secondary btn--sm" onClick={markRead}>Mark all read</button>}
        </div>
        <div className="panel__body" style={{ paddingBlock: 'var(--space-2)' }}>
          {notifications.length === 0 ? (
            <p className="small muted">Nothing yet. Photo submissions from students land here.</p>
          ) : (
            <div className="notif-list">
              {notifications.slice(0, 6).map((item) => {
                const content = (
                  <>
                    <span className="small" style={{ fontWeight: item.readAt ? 400 : 500 }}>{item.title}</span>
                    {item.body && <span className="xs muted">{item.body}</span>}
                    <span className="notif__meta">
                      {item.kind === 'photo_submission' ? 'Photo submission' : item.kind === 'new_registration' ? 'New registration' : item.kind === 'payment_proof' ? 'Payment proof' : 'Alert'} · {fmtShortDateTime(item.createdAt)}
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

      <div className="stats" style={{ marginBottom: 'var(--space-5)' }}>
        <div className="stat"><p className="stat__value">{events.length}</p><p className="stat__label">Events</p></div>
        <div className="stat"><p className="stat__value">{totals.confirmed}</p><p className="stat__label">Confirmed seats</p></div>
        <div className="stat"><p className="stat__value">{totals.review}</p><p className="stat__label">Payments to verify</p></div>
        <div className="stat"><p className="stat__value">{totals.waitlisted}</p><p className="stat__label">On waitlists</p></div>
        <div className="stat"><p className="stat__value">{totals.volunteers}</p><p className="stat__label">Volunteer applications</p></div>
      </div>

      <div className="btn-row" style={{ marginBottom: 'var(--space-4)' }}>
        <button type="button" className="btn" onClick={openCreate}>New event</button>
        {user.role === 'super_admin' && <Link className="btn btn--secondary" to="/admin/domains">Domains and admins</Link>}
        <span className="chip chip--demo">Demo data</span>
      </div>

      <div className="tabs" role="tablist" aria-label="Admin sections">
        <button className="tab" role="tab" aria-selected={tab === 'events'} onClick={() => setTab('events')}>Events</button>
        <button className="tab" role="tab" aria-selected={tab === 'payments'} onClick={() => setTab('payments')}>
          Payments {awaiting.length > 0 ? `(${awaiting.length})` : ''}
        </button>
        <button className="tab" role="tab" aria-selected={tab === 'volunteers'} onClick={() => setTab('volunteers')}>
          Volunteers {pendingApplications.length > 0 ? `(${pendingApplications.length})` : ''}
        </button>
        <button className="tab" role="tab" aria-selected={tab === 'photos'} onClick={() => setTab('photos')}>
          Photos {(data.photoQueue ?? []).length > 0 ? `(${data.photoQueue.length})` : ''}
        </button>
        <button className="tab" role="tab" aria-selected={tab === 'alerts'} onClick={() => setTab('alerts')}>
          Alerts {data.alerts?.length ? `(${data.alerts.length})` : ''}
        </button>
      </div>

      <div style={{ marginTop: 'var(--space-5)' }}>
        {tab === 'events' && (
          events.length === 0 ? (
            <Empty title="No events yet" action={<button type="button" className="btn" onClick={openCreate}>Create the first event</button>} />
          ) : (
            <div className="panel panel--flush table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Event</th><th>Domain</th><th>Starts</th><th>Deadline</th><th>Seats</th><th>State</th><th>Exports</th><th />
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => {
                    const deadline = deadlineInfo(event);
                    return (
                      <tr key={event.id}>
                        <td>
                          <Link to={`/events/${event.id}`} style={{ fontWeight: 500 }}>{event.title}</Link>
                          <p className="xs muted">{event.isPaid ? `₹${event.fee} · paid` : 'Free'} · {event.volunteerRoles.length} volunteer roles</p>
                        </td>
                        <td className="small">{event.domain?.name}</td>
                        <td className="small">{fmtShortDateTime(event.startsAt)}</td>
                        <td className="small">
                          <span className={`deadline deadline--${deadline.tone === 'closed' ? 'closed' : 'open'}`}>
                            <span className="deadline__dot" aria-hidden="true" />{deadline.label}
                          </span>
                        </td>
                        <td className="small">{event.seatsTaken}/{event.capacity}{event.waitlistCount ? ` · +${event.waitlistCount} waitlisted` : ''}</td>
                        <td>
                          {event.status === 'cancelled'
                            ? <StatusChip tone="urgent">Cancelled</StatusChip>
                            : <StatusChip tone={event.isDeadlinePassed ? 'closed' : 'open'}>{event.isDeadlinePassed ? 'Closed' : 'Open'}</StatusChip>}
                        </td>
                        <td className="small">
                          <div className="export-links">
                            <a href={`/api/admin/events/${event.id}/export/attendees`}>Attendees</a>
                            <a href={`/api/admin/events/${event.id}/export/payments`}>Payments</a>
                            <a href={`/api/admin/events/${event.id}/export/volunteers`}>Volunteers</a>
                          </div>
                        </td>
                        <td>
                          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                            <button type="button" className="btn btn--secondary btn--sm" onClick={() => openEdit(event)}>Edit</button>
                            <button type="button" className="btn btn--secondary btn--sm" onClick={() => { setPhotoTarget(event); setPhotoCaption(''); }}>Photos</button>
                            <button type="button" className="btn btn--secondary btn--sm" onClick={() => setRoleTarget(event)}>Add role</button>
                            {event.status !== 'cancelled' && (
                              <button type="button" className="btn btn--danger btn--sm" onClick={() => setCancelTarget(event)}>Cancel</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'payments' && (
          <div className="panel panel--flush table-wrap">
            <table className="data">
              <thead>
                <tr><th>Student</th><th>Event</th><th>Reference</th><th>Status</th><th>Registration</th><th /></tr>
              </thead>
              <tbody>
                {allRegistrations.filter((item) => item.paymentStatus !== 'not_required').length === 0 && (
                  <tr><td colSpan={6} className="muted">No paid registrations yet.</td></tr>
                )}
                {allRegistrations.filter((item) => item.paymentStatus !== 'not_required').map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}<p className="xs muted">{item.email}</p></td>
                    <td className="small">{item.event.title}</td>
                    <td className="small">{item.transactionId ?? 'No reference'}{item.proofPath ? <p className="xs muted">Proof attached</p> : null}</td>
                    <td><StatusChip tone={paymentTone(item.paymentStatus)}>{paymentLabel(item.paymentStatus)}</StatusChip></td>
                    <td className="small">{registrationLabel(item.state)}</td>
                    <td>
                      {item.paymentStatus === 'submitted' && (
                        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                          <button type="button" className="btn btn--sm" onClick={() => decidePayment(item, 'verified')}>Verify</button>
                          <button type="button" className="btn btn--danger btn--sm" onClick={() => decidePayment(item, 'rejected')}>Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'volunteers' && (
          <div className="panel panel--flush table-wrap">
            <table className="data">
              <thead><tr><th>Student</th><th>Role</th><th>Event</th><th>State</th><th /></tr></thead>
              <tbody>
                {allApplications.length === 0 && <tr><td colSpan={5} className="muted">No volunteer applications yet.</td></tr>}
                {allApplications.map((application) => (
                  <tr key={application.id}>
                    <td>{application.name}<p className="xs muted">{application.email}</p></td>
                    <td className="small">{application.roleTitle}</td>
                    <td className="small">{application.event.title}</td>
                    <td>
                      <StatusChip tone={application.state === 'approved' ? 'open' : application.state === 'rejected' ? 'urgent' : 'waitlist'}>
                        {application.state === 'approved' ? 'Approved' : application.state === 'rejected' ? 'Rejected' : 'Pending'}
                      </StatusChip>
                    </td>
                    <td>
                      {application.state === 'pending' && (
                        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                          <button type="button" className="btn btn--sm" onClick={() => decideApplication(application, 'approved')}>Approve</button>
                          <button type="button" className="btn btn--danger btn--sm" onClick={() => decideApplication(application, 'rejected')}>Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'photos' && (
          (data.photoQueue ?? []).length === 0 ? (
            <Empty title="No photos waiting for review">When a student sends a photo from an event page, it lands here for you to approve or reject.</Empty>
          ) : (
            <div className="photo-queue">
              {data.photoQueue.map((photo) => (
                <div className="photo-queue__item" key={photo.id}>
                  <img src={photo.path} alt={photo.caption || `Photo submitted for ${photo.eventTitle}`} />
                  <div className="stack" style={{ gap: 4 }}>
                    <p className="small" style={{ fontWeight: 500 }}>{photo.caption || 'No caption'}</p>
                    <p className="xs muted">{photo.eventTitle} · {photo.domainName}</p>
                    <p className="xs muted">Sent by {photo.uploader} · {fmtShortDateTime(photo.createdAt)}</p>
                    <div className="btn-row">
                      <button type="button" className="btn btn--sm" onClick={() => decidePhoto(photo, 'approved')}>Approve</button>
                      <button type="button" className="btn btn--danger btn--sm" onClick={() => decidePhoto(photo, 'rejected')}>Reject</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'alerts' && (
          <div className="stack-lg">
            <div className="panel stack">
              <div>
                <h2 className="serif" style={{ fontSize: '1.2rem' }}>Post an alert to the community</h2>
                <p className="small muted">Urgent calls and updates reach every student who joined this domain&rsquo;s community, in their dashboard notifications.</p>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="alert-kind">Type</label>
                  <select id="alert-kind" value={alertForm.kind} onChange={(e) => setAlertForm({ ...alertForm, kind: e.target.value })}>
                    <option value="urgent_need">Urgent call (volunteers needed)</option>
                    <option value="update">Update</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="alert-event">About an event (optional)</label>
                  <select id="alert-event" value={alertForm.eventId} onChange={(e) => setAlertForm({ ...alertForm, eventId: e.target.value })}>
                    <option value="">No specific event</option>
                    {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
                  </select>
                </div>
                <div className="field span-2">
                  <label htmlFor="alert-title">Headline</label>
                  <input id="alert-title" value={alertForm.title} onChange={(e) => setAlertForm({ ...alertForm, title: e.target.value })} placeholder="e.g. Six stage crew places still open" />
                </div>
                <div className="field span-2">
                  <label htmlFor="alert-body">Details</label>
                  <textarea id="alert-body" value={alertForm.body} onChange={(e) => setAlertForm({ ...alertForm, body: e.target.value })} />
                </div>
              </div>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn"
                  disabled={postingAlert || alertForm.title.trim().length < 5}
                  onClick={async () => {
                    setPostingAlert(true);
                    try {
                      const result = await api.post('/admin/alerts', {
                        ...alertForm,
                        eventId: alertForm.eventId || null,
                        domainId: user.domainId ?? undefined,
                      });
                      setMessage(result.message);
                      setAlertForm({ eventId: '', kind: 'urgent_need', title: '', body: '' });
                      load();
                    } catch (err) {
                      setMessage(err.message);
                    } finally {
                      setPostingAlert(false);
                    }
                  }}
                >
                  {postingAlert ? 'Posting…' : 'Post to community'}
                </button>
              </div>
            </div>

            {(data.alerts ?? []).length === 0 ? (
              <Empty title="No alerts posted yet">Use the form above when an event needs volunteers quickly or the plan changes.</Empty>
            ) : (
              <div className="stack">
                {data.alerts.map((alert) => (
                  <div className={`alert-card alert-card--${alert.kind}`} key={alert.id}>
                    <div className="btn-row">
                      <span className={`alert-card__tag alert-card__tag--${alert.kind}`}>
                        {alert.kind === 'urgent_need' ? 'Urgent call' : 'Update'}
                      </span>
                      <span className="xs muted">{alert.domainName} · {fmtShortDateTime(alert.createdAt)}</span>
                    </div>
                    <p className="serif" style={{ fontSize: '1.1rem' }}>{alert.title}</p>
                    {alert.body && <p className="small muted">{alert.body}</p>}
                    <div className="btn-row">
                      {alert.eventId && <Link className="small" to={`/events/${alert.eventId}`}>{alert.eventTitle}</Link>}
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={async () => {
                          try {
                            const result = await api.del(`/admin/alerts/${alert.id}`);
                            setMessage(result.message);
                            load();
                          } catch (err) {
                            setMessage(err.message);
                          }
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Event form */}
      <Dialog isOpen={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)} width={760} purpose="form">
        {form && (
          <div className="stack">
            <h2 className="serif" style={{ fontSize: '1.5rem' }}>{editing === 'new' ? 'Publish an event' : 'Edit event'}</h2>
            <div className="form-grid">
              <div className="field span-2">
                <label htmlFor="f-title">Title</label>
                <input id="f-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="f-domain">Domain</label>
                <select id="f-domain" value={form.domainId} onChange={(e) => setForm({ ...form, domainId: e.target.value })} disabled={user.role !== 'super_admin'}>
                  {domains.map((domain) => <option key={domain.id} value={domain.id}>{domain.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="f-scope">Format</label>
                <select id="f-scope" value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
                  <option value="campus">Campus event</option>
                  <option value="inter_college">Inter-college fest</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="f-capacity">Participant capacity</label>
                <input id="f-capacity" type="number" min="1" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="f-start">Starts (IST)</label>
                <input id="f-start" type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="f-end">Ends (optional)</label>
                <input id="f-end" type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="f-deadline">Registration deadline (IST)</label>
                <input id="f-deadline" type="datetime-local" value={form.regDeadline} onChange={(e) => setForm({ ...form, regDeadline: e.target.value })} />
                <p className="hint">Must fall before the event starts. Server enforces it on every registration.</p>
              </div>
              <div className="field">
                <label htmlFor="f-venue">Venue</label>
                <input id="f-venue" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
              </div>
              <div className="field span-2">
                <label htmlFor="f-summary">One-line summary</label>
                <input id="f-summary" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
              </div>
              <div className="field span-2">
                <label htmlFor="f-description">Description</label>
                <textarea id="f-description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="field span-2">
                <label htmlFor="f-eligibility">Eligibility</label>
                <input id="f-eligibility" value={form.eligibility} onChange={(e) => setForm({ ...form, eligibility: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="f-org">Organiser name</label>
                <input id="f-org" value={form.organizerName} onChange={(e) => setForm({ ...form, organizerName: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="f-org-email">Organiser email</label>
                <input id="f-org-email" type="email" value={form.organizerEmail} onChange={(e) => setForm({ ...form, organizerEmail: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="f-org-phone">Organiser phone</label>
                <input id="f-org-phone" value={form.organizerPhone} onChange={(e) => setForm({ ...form, organizerPhone: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="f-paid">Fee</label>
                <select id="f-paid" value={form.isPaid ? 'paid' : 'free'} onChange={(e) => setForm({ ...form, isPaid: e.target.value === 'paid' })}>
                  <option value="free">Free event</option>
                  <option value="paid">Paid event</option>
                </select>
              </div>
              {form.isPaid && (
                <>
                  <div className="field">
                    <label htmlFor="f-fee">Fee (₹)</label>
                    <input id="f-fee" type="number" min="1" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} />
                  </div>
                  <div className="field span-2">
                    <label htmlFor="f-pay">Payment instructions</label>
                    <textarea id="f-pay" value={form.paymentInstructions} onChange={(e) => setForm({ ...form, paymentInstructions: e.target.value })} />
                    <p className="hint">Tell students where to pay and what to submit. No gateway is connected.</p>
                  </div>
                </>
              )}
              <div className="field span-2">
                <span className="field-label">Poster</span>
                <div className="btn-row" style={{ gap: 8, alignItems: 'flex-start' }}>
                  {posters.map((poster) => (
                    <button
                      key={poster}
                      type="button"
                      onClick={() => setForm({ ...form, poster })}
                      aria-pressed={form.poster === poster}
                      aria-label={`Use poster ${poster.split('/').pop()}`}
                      style={{
                        padding: 0, border: form.poster === poster ? '2px solid var(--burgundy)' : '1px solid var(--line-strong)',
                        background: 'none', width: 86, height: 64, overflow: 'hidden', borderRadius: 3, cursor: 'pointer',
                      }}
                    >
                      <img src={poster} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </button>
                  ))}
                </div>
                <div className="field" style={{ marginTop: 8 }}>
                  <label htmlFor="f-upload">Or upload a poster</label>
                  <input
                    id="f-upload"
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const chosen = e.target.files?.[0];
                      if (!chosen) return;
                      const body = new FormData();
                      body.append('poster', chosen);
                      try {
                        const result = await api.upload('/uploads/poster', body);
                        setForm((current) => ({ ...current, poster: result.path }));
                      } catch (err) {
                        setFormError(err.message);
                      }
                    }}
                  />
                  <p className="hint">The chosen poster is saved with the event; it does not change on reload.</p>
                </div>
              </div>
            </div>
            {formError && <p className="notice notice--error" role="alert">{formError}</p>}
            <div className="btn-row">
              <button type="button" className="btn" disabled={saving} onClick={saveEvent}>{saving ? 'Saving…' : editing === 'new' ? 'Publish event' : 'Save changes'}</button>
              <button type="button" className="btn btn--secondary" onClick={() => setEditing(null)}>Close</button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Gallery manager */}
      <Dialog isOpen={Boolean(photoTarget)} onOpenChange={(open) => !open && setPhotoTarget(null)} width={760} purpose="form">
        {photoTarget && (
          <div className="stack">
            <div>
              <h2 className="serif" style={{ fontSize: '1.4rem' }}>Photos for {photoTarget.title}</h2>
              <p className="small muted">These appear in the gallery on the event page. Add from the library or upload your own.</p>
            </div>

            {(photoTarget.photos ?? []).length === 0 ? (
              <p className="small muted">No photos yet.</p>
            ) : (
              <div className="photo-manage">
                {photoTarget.photos.map((photo) => (
                  <div className="photo-manage__item" key={photo.id}>
                    <img src={photo.path} alt={photo.caption || ''} />
                    <button type="button" className="btn btn--danger btn--sm" disabled={photoBusy} onClick={() => removePhoto(photo.id)} aria-label={`Remove photo ${photo.caption || ''}`}>
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="field">
              <label htmlFor="photo-caption">Caption for the next photo (optional)</label>
              <input id="photo-caption" value={photoCaption} onChange={(e) => setPhotoCaption(e.target.value)} placeholder="e.g. Dance finals on the main stage" />
            </div>

            <div className="field">
              <span className="field-label">Add from the library</span>
              <div className="photo-library">
                {posters.map((path) => (
                  <button key={path} type="button" className="photo-library__item" disabled={photoBusy} onClick={() => addPhotoFromLibrary(path)} aria-label={`Add ${path.split('/').pop()}`}>
                    <img src={path} alt="" />
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="photo-upload">Or upload a photo</label>
              <input
                id="photo-upload"
                type="file"
                accept="image/*"
                disabled={photoBusy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadPhoto(file);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="btn-row">
              <button type="button" className="btn btn--secondary" onClick={() => setPhotoTarget(null)}>Done</button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Cancel confirm */}
      <Dialog isOpen={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)} width={440} purpose="required">
        <div className="stack">
          <h2 className="serif" style={{ fontSize: '1.4rem' }}>Cancel this event?</h2>
          <p className="small muted">
            {cancelTarget?.title} will stop taking registrations and volunteer applications. Existing registrations stay in the records, and this cannot be undone from the interface.
          </p>
          <div className="btn-row">
            <button type="button" className="btn btn--danger" onClick={cancelEvent}>Yes, cancel event</button>
            <button type="button" className="btn btn--secondary" onClick={() => setCancelTarget(null)}>Keep it</button>
          </div>
        </div>
      </Dialog>

      {/* Volunteer role dialog */}
      <Dialog isOpen={Boolean(roleTarget)} onOpenChange={(open) => !open && setRoleTarget(null)} width={460} purpose="form">
        <div className="stack">
          <h2 className="serif" style={{ fontSize: '1.4rem' }}>Add a volunteer role</h2>
          <p className="small muted">{roleTarget?.title}</p>
          <TextInput label="Role title" value={roleForm.title} onChange={(value) => setRoleForm({ ...roleForm, title: value })} isRequired />
          <TextInput label="Capacity" type="text" value={String(roleForm.capacity)} onChange={(value) => setRoleForm({ ...roleForm, capacity: value })} isRequired />
          <div className="field">
            <label htmlFor="role-resp">Responsibilities</label>
            <textarea id="role-resp" value={roleForm.responsibilities} onChange={(e) => setRoleForm({ ...roleForm, responsibilities: e.target.value })} />
          </div>
          <div className="btn-row">
            <button type="button" className="btn" onClick={addRole}>Add role</button>
            <button type="button" className="btn btn--secondary" onClick={() => setRoleTarget(null)}>Close</button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
