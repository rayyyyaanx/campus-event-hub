import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Dialog } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { deadlineInfo, fmtRange, fmtShortDateTime, paymentLabel, paymentTone, registrationLabel, registrationTone } from '../lib/format.js';
import StatusChip from '../components/StatusChip.jsx';
import Poster from '../components/Poster.jsx';
import Tilt from '../components/Tilt.jsx';
import Gallery from '../components/Gallery.jsx';
import { ErrorBlock, Loading } from '../components/StateBlock.jsx';

function Registration({ event, onChange, message, setMessage }) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);
  const [transactionId, setTransactionId] = useState('');
  const [file, setFile] = useState(null);

  const registration = event.myRegistration;
  const deadline = deadlineInfo(event);

  const act = async (fn) => {
    setPending(true);
    setError('');
    try {
      const data = await fn();
      onChange(data.event ?? event);
      if (data.message) setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  const register = () => act(() => api.post(`/events/${event.id}/register`));
  const cancel = () => act(async () => {
    const data = await api.del(`/registrations/${registration.id}`);
    setConfirmCancel(false);
    return data;
  });

  const submitProof = async () => {
    const form = new FormData();
    form.append('transactionId', transactionId);
    if (file) form.append('proof', file);
    await act(() => api.upload(`/registrations/${registration.id}/proof`, form));
    setProofOpen(false);
    setTransactionId('');
    setFile(null);
  };

  return (
    <div className="panel stack">
      <div>
        <p className="xs muted" style={{ marginBottom: 4 }}>Registration</p>
        <p className="serif" style={{ fontSize: '1.35rem' }}>{deadline.label}</p>
      </div>

      <div>
        <div className="meter" aria-hidden="true">
          <div className="meter__fill" style={{ width: `${Math.min(100, Math.round((event.seatsTaken / event.capacity) * 100))}%` }} />
        </div>
        <p className="xs muted" style={{ marginTop: 6 }}>
          {event.seatsTaken} of {event.capacity} seats taken
          {event.waitlistCount > 0 ? ` · ${event.waitlistCount} on the waitlist` : ''}
        </p>
      </div>

      {message && <p className="notice" role="status">{message}</p>}
      {error && <p className="notice notice--error" role="alert">{error}</p>}

      {loading ? null : !user && (
        <>
          <p className="small muted">Sign in with your college account to register.</p>
          <button type="button" className="btn" onClick={() => navigate(`/login?next=/events/${event.id}`)}>
            Sign in to register
          </button>
        </>
      )}

      {user && user.role !== 'student' && (
        <p className="small muted">
          You are signed in as a {user.role === 'super_admin' ? 'super admin' : 'domain admin'}. Registrations are made by students; manage this event from your dashboard.
        </p>
      )}

      {user && user.role === 'student' && (
        <>
          {registration && registration.state !== 'cancelled' ? (
            <div className="stack" style={{ gap: 'var(--space-3)' }}>
              <div className="btn-row">
                <StatusChip tone={registrationTone(registration.state)}>
                  {registrationLabel(registration.state, registration.waitlist_position)}
                </StatusChip>
                {event.isPaid && (
                  <StatusChip tone={paymentTone(registration.payment_status)}>
                    {paymentLabel(registration.payment_status)}
                  </StatusChip>
                )}
              </div>

              {registration.state === 'waitlisted' && (
                <p className="small muted">
                  You are number {registration.waitlist_position} in line. If a seat opens, you move into it automatically and your dashboard shows the change.
                </p>
              )}

              {event.isPaid && registration.state === 'pending_payment' && registration.payment_status !== 'submitted' && registration.payment_status !== 'verified' && (
                <div className="stack" style={{ gap: 'var(--space-3)' }}>
                  <p className="small"><strong>Fee ₹{event.fee}.</strong> {event.paymentInstructions}</p>
                  <p className="small muted">Your seat is held while the payment is verified.</p>
                  <button type="button" className="btn" onClick={() => setProofOpen(true)}>Submit payment reference</button>
                </div>
              )}

              {registration.payment_status === 'submitted' && (
                <p className="small muted">
                  Reference {registration.transaction_id} is with the domain admin. Verification usually happens on working days.
                </p>
              )}

              {registration.payment_status === 'rejected' && (
                <p className="small" style={{ color: 'var(--danger)' }}>
                  The admin rejected this payment. Contact {event.organizer.name} ({event.organizer.email}) before paying again.
                </p>
              )}

              <button type="button" className="btn btn--secondary btn--sm" disabled={pending} onClick={() => setConfirmCancel(true)}>
                Cancel registration
              </button>
            </div>
          ) : (
            <div className="stack" style={{ gap: 'var(--space-3)' }}>
              {event.status === 'cancelled' && <p className="small muted">This event was cancelled by the domain admin.</p>}
              {event.isDeadlinePassed && event.status !== 'cancelled' && (
                <p className="small muted">Registration closed on {fmtShortDateTime(event.deadline)}.</p>
              )}
              {event.isPaid && !event.isDeadlinePassed && event.status !== 'cancelled' && (
                <p className="small">
                  <strong>₹{event.fee}</strong> entry. {event.paymentInstructions}
                </p>
              )}
              <button
                type="button"
                className="btn"
                disabled={pending || event.isDeadlinePassed || event.status === 'cancelled'}
                onClick={register}
              >
                {event.availability === 'waitlist' ? 'Join the waitlist' : event.isPaid ? 'Register and pay' : 'Register'}
              </button>
              {event.availability === 'waitlist' && (
                <p className="xs muted">The event is full. Joining puts you at the end of the queue, in order.</p>
              )}
            </div>
          )}
        </>
      )}

      <Dialog isOpen={confirmCancel} onOpenChange={setConfirmCancel} width={420} purpose="required">
        <div className="stack">
          <h2 className="serif" style={{ fontSize: '1.4rem' }}>Cancel this registration?</h2>
          <p className="small muted">
            Your seat goes to the next person on the waitlist. You can register again later if places remain and the deadline has not passed.
          </p>
          <div className="btn-row">
            <button type="button" className="btn btn--danger" disabled={pending} onClick={cancel}>Yes, cancel it</button>
            <button type="button" className="btn btn--secondary" onClick={() => setConfirmCancel(false)}>Keep my seat</button>
          </div>
        </div>
      </Dialog>

      <Dialog isOpen={proofOpen} onOpenChange={setProofOpen} width={480} purpose="form">
        <div className="stack">
          <h2 className="serif" style={{ fontSize: '1.4rem' }}>Submit payment reference</h2>
          <p className="small muted">
            Pay ₹{event.fee} to the organiser&rsquo;s UPI QR shown in the event details, then enter the reference below. No gateway is involved: the domain admin checks it by hand.
          </p>
          <TextInput
            label="UPI or transaction reference"
            value={transactionId}
            onChange={setTransactionId}
            isRequired
            placeholder="e.g. UPI4820137"
          />
          <div className="field">
            <label htmlFor="proof">Screenshot (optional)</label>
            <input id="proof" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
          <div className="btn-row">
            <button type="button" className="btn" disabled={pending || transactionId.trim().length < 4} onClick={submitProof}>Send for verification</button>
            <button type="button" className="btn btn--secondary" onClick={() => setProofOpen(false)}>Cancel</button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}



function PhotoSubmission({ event }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  if (!user || user.role !== 'student' || event.status === 'cancelled') return null;

  const send = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    const form = new FormData();
    form.append('photo', file);
    form.append('caption', caption);
    try {
      const data = await api.upload(`/events/${event.id}/photos/submit`, form);
      setNote(data.message);
      setOpen(false);
      setFile(null);
      setCaption('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="photo-submit">
      {note && <p className="notice" role="status">{note}</p>}
      <button type="button" className="btn btn--secondary btn--sm" onClick={() => { setOpen(true); setError(''); }}>
        Send a photo for review
      </button>
      <Dialog isOpen={open} onOpenChange={setOpen} width={460} purpose="form">
        <div className="stack">
          <h2 className="serif" style={{ fontSize: '1.35rem' }}>Send a photo from this event</h2>
          <p className="small muted">The domain admin reviews it before it appears in the gallery.</p>
          <div className="field">
            <label htmlFor="photo-file">Photo (JPG, PNG or WebP)</label>
            <input id="photo-file" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
          <div className="field">
            <label htmlFor="photo-caption">Caption (optional)</label>
            <input id="photo-caption" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="e.g. Dance finals on the main stage" />
          </div>
          {error && <p className="notice notice--error" role="alert">{error}</p>}
          <div className="btn-row">
            <button type="button" className="btn" disabled={busy || !file} onClick={send}>{busy ? 'Sending…' : 'Send for review'}</button>
            <button type="button" className="btn btn--secondary" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

export default function EventDetail() {
  const { id } = useParams();
  const { user, loading: authLoading } = useAuth();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [applying, setApplying] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get(`/events/${id}`)
      .then((data) => { if (alive) setEvent(data.event); })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [id]);

  const apply = async (role) => {
    setApplying(role.id);
    setMessage('');
    try {
      const data = await api.post(`/roles/${role.id}/apply`, {});
      setEvent((current) => ({ ...current, volunteerRoles: data.roles }));
      setMessage(data.message);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setApplying(null);
    }
  };

  const deadline = useMemo(() => (event ? deadlineInfo(event) : null), [event]);

  if (error) {
    return (
      <div className="container" style={{ paddingBlock: '3rem' }}>
        <ErrorBlock error={error} />
        <p style={{ marginTop: 16 }}><Link to="/events">Back to events</Link></p>
      </div>
    );
  }

  if (!event) {
    return <div className="container" style={{ paddingBlock: '3rem' }}><Loading rows={3} /></div>;
  }

  return (
    <div className="container">
      <p className="small" style={{ paddingTop: 'var(--space-4)' }}>
        <Link to="/events">← All events</Link>
      </p>

      <div className="mobile-cta">
        <span className="small">{deadline.label}</span>
        {event.status !== 'cancelled' && !event.isDeadlinePassed ? (
          <a className="btn btn--sm" href="#registration">{event.availability === 'waitlist' ? 'Join waitlist' : 'Register'}</a>
        ) : (
          <StatusChip tone="closed">{event.status === 'cancelled' ? 'Cancelled' : 'Registration closed'}</StatusChip>
        )}
      </div>

      <article className="detail">
        <div className="stack-lg">
          <div>
            <div className="btn-row" style={{ marginBottom: 'var(--space-3)' }}>
              <StatusChip tone="domain">{event.domain?.name}</StatusChip>
              {event.isInterCollege && <StatusChip tone="paid">Inter-college fest</StatusChip>}
              <StatusChip tone={event.isPaid ? 'paid' : 'closed'}>{event.isPaid ? `₹${event.fee} · paid event` : 'Free event'}</StatusChip>
              {event.status === 'cancelled' && <StatusChip tone="urgent">Cancelled</StatusChip>}
            </div>
            <h1>{event.title}</h1>
            <p className="muted" style={{ marginTop: 'var(--space-3)', fontSize: 'var(--text-lg)' }}>{event.summary}</p>
          </div>

          <Tilt className="detail__poster" max={2.5} lift={5}>
            <Poster src={event.poster} title={event.title} domain={event.domain?.name} />
          </Tilt>

          <dl style={{ margin: 0 }}>
            <div className="detail__fact">
              <dt>When</dt>
              <dd>{fmtRange(event.startsAt, event.endsAt)} · IST</dd>
            </div>
            <div className="detail__fact">
              <dt>Venue</dt>
              <dd>{event.venue}</dd>
            </div>
            <div className="detail__fact">
              <dt>Eligibility</dt>
              <dd>{event.eligibility || 'Open to all students.'}</dd>
            </div>
            <div className="detail__fact">
              <dt>Registration</dt>
              <dd>
                {deadline.label} · {event.isPaid ? `₹${event.fee} per participant` : 'Free'}
              </dd>
            </div>
            <div className="detail__fact">
              <dt>Organiser</dt>
              <dd>
                {event.organizer.name}
                <br />
                <a href={`mailto:${event.organizer.email}`}>{event.organizer.email}</a>
                {event.organizer.phone ? ` · ${event.organizer.phone}` : ''}
              </dd>
            </div>
          </dl>

          <div className="prose measure">
            {event.description.split('\n\n').map((paragraph) => <p key={paragraph.slice(0, 24)}>{paragraph}</p>)}
          </div>

          {(event.photos?.length > 0 || (user && user.role === 'student')) && (
            <section aria-labelledby="event-photos">
              <div className="section__head" style={{ marginBottom: 'var(--space-3)' }}>
                <h2 id="event-photos" style={{ fontSize: 'var(--text-xl)' }}>Photos</h2>
                {event.photos?.length > 0 && (
                  <span className="muted small">{event.photos.length} {event.photos.length === 1 ? 'photo' : 'photos'} from this fest</span>
                )}
              </div>
              {event.photos?.length > 0 ? (
                <Gallery
                  photos={event.photos.map((photo) => ({ ...photo, key: `p${photo.id}` }))}
                  title=""
                  hideHeading
                  subtitle=""
                />
              ) : (
                <p className="small muted" style={{ marginBottom: 'var(--space-3)' }}>No photos yet. If you were there, send one in.</p>
              )}
              <PhotoSubmission event={event} />
            </section>
          )}

          {event.alerts?.length > 0 && (
            <div className="stack">
              {event.alerts.map((alert) => (
                <div className={`alert-card alert-card--${alert.kind}`} key={alert.id}>
                  <span className={`alert-card__tag alert-card__tag--${alert.kind}`}>
                    {alert.kind === 'urgent_need' ? 'Urgent call from the admin' : 'Update from the admin'}
                  </span>
                  <p className="serif" style={{ fontSize: '1.1rem' }}>{alert.title}</p>
                  {alert.body && <p className="small muted">{alert.body}</p>}
                </div>
              ))}
            </div>
          )}

          {event.isPaid && event.paymentInstructions && (
            <div className="notice">
              <strong>Paying for this event.</strong> {event.paymentInstructions} This demo has no payment gateway: nothing is charged.
            </div>
          )}

          {event.volunteerRoles.length > 0 && (
            <section aria-labelledby="volunteer">
              <h2 id="volunteer" style={{ fontSize: 'var(--text-xl)', marginBottom: 'var(--space-2)' }}>Volunteer roles</h2>
              <p className="small muted" style={{ marginBottom: 'var(--space-3)' }}>
                Applying is separate from registering as a participant. Each role has its own capacity and the domain admin approves applicants.
              </p>
              {event.volunteerRoles.map((role) => (
                <div className="role" key={role.id}>
                  <div className="role__head">
                    <span className="role__title">{role.title}</span>
                    <span className="xs muted">
                      {role.placesLeft} of {role.capacity} places left
                      {role.pending > 0 ? ` · ${role.pending} pending` : ''}
                    </span>
                  </div>
                  <p className="small muted">{role.responsibilities}</p>
                  <div className="btn-row">
                    {role.myApplication ? (
                      <StatusChip tone={role.myApplication.state === 'approved' ? 'open' : role.myApplication.state === 'rejected' ? 'urgent' : 'waitlist'}>
                        {role.myApplication.state === 'approved' ? 'You are approved' : role.myApplication.state === 'rejected' ? 'Application rejected' : 'Application pending'}
                      </StatusChip>
                    ) : !user || authLoading ? (
                      <Link className="btn btn--secondary btn--sm" to={`/login?next=/events/${event.id}`}>Sign in to apply</Link>
                    ) : user.role !== 'student' ? (
                      <span className="xs muted">Students apply for roles.</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        disabled={role.isFull || event.isDeadlinePassed || applying === role.id}
                        onClick={() => apply(role)}
                      >
                        {role.isFull ? 'Role full' : event.isDeadlinePassed ? 'Applications closed' : 'Apply for this role'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>

        <aside className="aside-card" id="registration">
          <Registration event={event} onChange={setEvent} message={message} setMessage={setMessage} />
          <div className="panel stack" style={{ gap: 'var(--space-2)' }}>
            <p className="xs muted">About the domain</p>
            <p className="serif" style={{ fontSize: '1.1rem' }}>{event.domain?.name}</p>
            <p className="small muted">Events in this domain are published by its own admin. Contact the organiser above for questions about this event.</p>
            <Link className="small" to={`/events?domain=${event.domain?.slug}`}>More {event.domain?.name} events</Link>
          </div>
        </aside>
      </article>
    </div>
  );
}
