import { Hono } from 'hono';
import { assertDomainAccess, createAuth, fail } from './auth.js';
import { createLib, istLabel, nowIso, toCsv } from './lib.js';

const IMAGE_TYPES = /^image\/(png|jpe?g|webp)$/;
const MAX_UPLOAD = 5 * 1024 * 1024;

function extensionFor(file) {
  if (file.type === 'image/png') return '.png';
  if (file.type === 'image/webp') return '.webp';
  if (file.type === 'image/jpeg') return '.jpg';
  const match = /\.([a-z0-9]+)$/i.exec(file.name ?? '');
  return match ? `.${match[1].toLowerCase()}` : '.jpg';
}

function randomHex(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    domainId: user.domain_id ?? null,
    domainName: user.domain_name ?? null,
    bio: user.bio ?? null,
  };
}

function eventPayload(body) {
  const title = String(body?.title ?? '').trim();
  const venue = String(body?.venue ?? '').trim();
  const domainId = Number(body?.domainId);
  const capacity = Number(body?.capacity);
  const startsAt = new Date(body?.startsAt);
  const deadline = new Date(body?.regDeadline);
  if (title.length < 4) throw fail(400, 'Give the event a title of at least four characters.');
  if (!domainId) throw fail(400, 'Choose a domain.');
  if (!venue) throw fail(400, 'Add a venue.');
  if (!Number.isFinite(capacity) || capacity < 1) throw fail(400, 'Capacity must be at least one seat.');
  if (Number.isNaN(startsAt.getTime())) throw fail(400, 'Add a valid start date and time.');
  if (Number.isNaN(deadline.getTime())) throw fail(400, 'Add a valid registration deadline.');
  if (deadline.getTime() >= startsAt.getTime()) throw fail(400, 'The registration deadline must fall before the event starts.');
  const isPaid = Boolean(body?.isPaid);
  const fee = isPaid ? Number(body?.fee) : null;
  if (isPaid && (!Number.isFinite(fee) || fee <= 0)) throw fail(400, 'Set a fee for a paid event.');
  const poster = posterPattern.test(String(body?.poster ?? '')) ? String(body.poster) : '/posters/green-drive.jpg';
  return {
    title,
    summary: String(body?.summary ?? '').trim(),
    description: String(body?.description ?? '').trim(),
    poster,
    startsAt: startsAt.toISOString(),
    endsAt: body?.endsAt ? new Date(body.endsAt).toISOString() : null,
    venue,
    eligibility: String(body?.eligibility ?? '').trim(),
    organizerName: String(body?.organizerName ?? '').trim() || 'Campus events office',
    organizerEmail: String(body?.organizerEmail ?? '').trim(),
    organizerPhone: String(body?.organizerPhone ?? '').trim(),
    regDeadline: deadline.toISOString(),
    capacity,
    isPaid,
    fee,
    paymentInstructions: String(body?.paymentInstructions ?? '').trim(),
    domainId,
    scope: body?.scope === 'inter_college' ? 'inter_college' : 'campus',
  };
}

const posterPattern = /^(\/posters\/[a-z0-9-]+\.jpg|\/uploads\/[A-Za-z0-9._-]+)$/;

export function createApp({ db, storage, secret, publicSite = false }) {
  const app = new Hono();
  const auth = createAuth({ db, secret });
  const lib = createLib(db);

  async function jsonBody(c) {
    try {
      return await c.req.json();
    } catch {
      return {};
    }
  }

  async function readForm(c, fileField) {
    const type = (c.req.header('content-type') ?? '').toLowerCase();
    if (!type.includes('multipart/form-data')) {
      return { fields: await jsonBody(c), file: null };
    }
    let form;
    try {
      form = await c.req.formData();
    } catch {
      throw fail(400, 'Could not read the form.');
    }
    const fields = {};
    let file = null;
    for (const [key, value] of form.entries()) {
      if (typeof value === 'string') {
        fields[key] = value;
      } else if (key === fileField && value && typeof value.arrayBuffer === 'function' && value.size > 0) {
        if (!IMAGE_TYPES.test(value.type)) throw fail(400, 'Upload a PNG, JPG or WebP image.');
        if (value.size > MAX_UPLOAD) throw fail(400, 'Keep uploads under 5 MB.');
        const name = `${Date.now()}-${randomHex(4)}${extensionFor(value)}`;
        await storage.put(name, new Uint8Array(await value.arrayBuffer()), value.type);
        file = { filename: name, path: `/uploads/${name}` };
      }
    }
    return { fields, file };
  }

  app.use('*', async (c, next) => {
    c.set('user', await auth.sessionUser(c));
    await next();
  });

  app.onError((error, c) => {
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    return c.json({ error: error.message || 'Something went wrong.' }, status);
  });

  app.notFound((c) => c.json({ error: 'Not found.' }, 404));

  const currentUser = (c) => c.get('user');
  function requireAuth(c) {
    const user = currentUser(c);
    if (!user) throw fail(401, 'Sign in to continue.');
    return user;
  }
  function requireRole(c, ...roles) {
    const user = requireAuth(c);
    if (!roles.includes(user.role)) throw fail(403, 'Your account does not have access to this area.');
    return user;
  }

  /** Demo admin shortcuts are a local-only affordance; the public site uses real admin accounts. */
  const demoAdminBlocked = (email, role) => publicSite && role !== 'student' && String(email ?? '').endsWith('@campushub.demo');

  app.get('/config', (c) => c.json({ publicSite, demoAdmins: !publicSite }));

  /* ---------------------------------- auth --------------------------------- */

  app.post('/auth/login', async (c) => {
    const payload = await jsonBody(c);
    const email = String(payload?.email ?? '').trim().toLowerCase();
    const password = String(payload?.password ?? '');
    const user = await db.get('SELECT * FROM users WHERE lower(email) = ?', email);
    if (!user || !(await auth.checkPassword(password, user.password_hash))) {
      throw fail(401, 'That email and password do not match an account.');
    }
    if (demoAdminBlocked(user.email, user.role)) {
      throw fail(403, 'The seeded demo admin accounts are switched off on the live site. Sign in with your own admin account.');
    }
    await auth.startSession(c, user);
    const fresh = await db.get('SELECT u.*, d.name AS domain_name FROM users u LEFT JOIN domains d ON d.id = u.domain_id WHERE u.id = ?', user.id);
    return c.json({ user: publicUser(fresh) });
  });

  app.post('/auth/register', async (c) => {
    const payload = await jsonBody(c);
    const name = String(payload?.name ?? '').trim();
    const email = String(payload?.email ?? '').trim().toLowerCase();
    const password = String(payload?.password ?? '');
    if (name.length < 2) throw fail(400, 'Enter your full name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw fail(400, 'Enter a valid email address.');
    if (password.length < 8) throw fail(400, 'Use at least 8 characters for the password.');
    if (await db.get('SELECT id FROM users WHERE lower(email) = ?', email)) throw fail(409, 'An account with that email already exists.');
    const result = await db.run(
      'INSERT INTO users (name, email, password_hash, role, domain_id, created_at) VALUES (?,?,?,?,?,?)',
      name, email, await auth.hashPassword(password), 'student', null, nowIso(),
    );
    const user = await db.get('SELECT * FROM users WHERE id = ?', Number(result.lastInsertRowid));
    await auth.startSession(c, user);
    return c.json({ user: publicUser(user) }, 201);
  });

  app.post('/auth/logout', (c) => {
    auth.endSession(c);
    return c.json({ ok: true });
  });

  app.get('/auth/me', (c) => {
    const user = currentUser(c);
    return c.json({ user: user ? publicUser(user) : null });
  });

  /** Demo entry: sign in a fixed fictional account so each role can be explored. */
  app.post('/auth/demo', async (c) => {
    const payload = await jsonBody(c);
    const role = payload?.role;
    let user = null;
    if (role === 'super_admin') {
      user = await db.get("SELECT * FROM users WHERE role = 'super_admin' ORDER BY id LIMIT 1");
    } else if (role === 'domain_admin') {
      const domainId = Number(payload?.domainId);
      user = await db.get("SELECT * FROM users WHERE role = 'domain_admin' AND domain_id = ? ORDER BY id", domainId)
        ?? await db.get("SELECT * FROM users WHERE role = 'domain_admin' ORDER BY id LIMIT 1");
    } else {
      user = await db.get("SELECT * FROM users WHERE role = 'student' ORDER BY id LIMIT 1");
    }
    if (!user) throw fail(404, 'No demo account is seeded for that role.');
    if (demoAdminBlocked(user.email, user.role)) {
      throw fail(403, 'The demo admin logins are switched off on the live site. Sign in with your own admin account.');
    }
    await auth.startSession(c, user);
    const fresh = await db.get('SELECT u.*, d.name AS domain_name FROM users u LEFT JOIN domains d ON d.id = u.domain_id WHERE u.id = ?', user.id);
    return c.json({ user: publicUser(fresh) });
  });

  /* --------------------------------- events -------------------------------- */

  // Browsing is public for every role; domain scoping applies to admin management views.
  const visibleEvents = () => db.all('SELECT * FROM events ORDER BY starts_at');

  app.get('/events', async (c) => {
    const q = c.req.query('q');
    const domain = c.req.query('domain');
    const type = c.req.query('type');
    const from = c.req.query('from');
    const to = c.req.query('to');
    const availability = c.req.query('availability');
    const scope = c.req.query('scope');
    const rows = await visibleEvents();
    const needle = String(q ?? '').trim().toLowerCase();
    const user = currentUser(c);

    let events = await Promise.all(rows.map((row) => lib.eventView(row, user?.id)));
    if (needle) {
      events = events.filter((event) =>
        [event.title, event.summary, event.description, event.venue, event.domain?.name]
          .filter(Boolean).join(' ').toLowerCase().includes(needle));
    }
    if (domain) events = events.filter((event) => event.domain?.slug === domain || String(event.domain?.id) === String(domain));
    if (type === 'free') events = events.filter((event) => !event.isPaid);
    if (type === 'paid') events = events.filter((event) => event.isPaid);
    if (from) events = events.filter((event) => new Date(event.startsAt) >= new Date(`${from}T00:00:00+05:30`));
    if (to) events = events.filter((event) => new Date(event.startsAt) <= new Date(`${to}T23:59:59+05:30`));
    if (availability) events = events.filter((event) => event.availability === availability);
    if (scope === 'inter_college') events = events.filter((event) => event.isInterCollege);
    if (scope === 'campus') events = events.filter((event) => !event.isInterCollege);
    return c.json({ events, total: events.length });
  });

  app.get('/events/:id', async (c) => {
    const row = await db.get('SELECT * FROM events WHERE id = ?', Number(c.req.param('id')));
    if (!row) throw fail(404, 'That event does not exist.');
    return c.json({ event: await lib.eventView(row, currentUser(c)?.id) });
  });

  app.post('/events', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const data = eventPayload(await jsonBody(c));
    assertDomainAccess(user, data.domainId);
    const stamp = nowIso();
    const result = await db.run(
      `INSERT INTO events (domain_id, title, summary, description, poster, starts_at, ends_at, venue, eligibility,
        organizer_name, organizer_email, organizer_phone, reg_deadline, capacity, is_paid, fee, payment_instructions,
        is_demo, status, created_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,'published',?,?,?)`,
      data.domainId, data.title, data.summary, data.description, data.poster, data.startsAt, data.endsAt,
      data.venue, data.eligibility, data.organizerName, data.organizerEmail, data.organizerPhone,
      data.regDeadline, data.capacity, data.isPaid ? 1 : 0, data.fee, data.paymentInstructions,
      user.id, stamp, stamp,
    );
    const row = await db.get('SELECT * FROM events WHERE id = ?', Number(result.lastInsertRowid));
    return c.json({ event: await lib.eventView(row, user.id) }, 201);
  });

  app.patch('/events/:id', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const row = await db.get('SELECT * FROM events WHERE id = ?', Number(c.req.param('id')));
    if (!row) throw fail(404, 'That event does not exist.');
    assertDomainAccess(user, row.domain_id);
    const payload = await jsonBody(c);
    const data = eventPayload({ ...payload, domainId: payload.domainId ?? row.domain_id });
    assertDomainAccess(user, data.domainId);
    await db.run(
      `UPDATE events SET domain_id = ?, title = ?, summary = ?, description = ?, poster = ?, starts_at = ?, ends_at = ?,
        venue = ?, eligibility = ?, organizer_name = ?, organizer_email = ?, organizer_phone = ?, reg_deadline = ?,
        capacity = ?, is_paid = ?, fee = ?, payment_instructions = ?, scope = ?, updated_at = ? WHERE id = ?`,
      data.domainId, data.title, data.summary, data.description, data.poster, data.startsAt, data.endsAt,
      data.venue, data.eligibility, data.organizerName, data.organizerEmail, data.organizerPhone,
      data.regDeadline, data.capacity, data.isPaid ? 1 : 0, data.fee, data.paymentInstructions, data.scope, nowIso(), row.id,
    );
    const fresh = await db.get('SELECT * FROM events WHERE id = ?', row.id);
    return c.json({ event: await lib.eventView(fresh, user.id) });
  });

  app.post('/events/:id/cancel', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const row = await db.get('SELECT * FROM events WHERE id = ?', Number(c.req.param('id')));
    if (!row) throw fail(404, 'That event does not exist.');
    assertDomainAccess(user, row.domain_id);
    if (row.status === 'cancelled') throw fail(409, 'That event is already cancelled.');
    await db.run("UPDATE events SET status = 'cancelled', updated_at = ? WHERE id = ?", nowIso(), row.id);
    const fresh = await db.get('SELECT * FROM events WHERE id = ?', row.id);
    return c.json({ event: await lib.eventView(fresh, user.id) });
  });

  app.post('/events/:id/roles', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const row = await db.get('SELECT * FROM events WHERE id = ?', Number(c.req.param('id')));
    if (!row) throw fail(404, 'That event does not exist.');
    assertDomainAccess(user, row.domain_id);
    const payload = await jsonBody(c);
    const title = String(payload?.title ?? '').trim();
    const capacity = Number(payload?.capacity);
    if (title.length < 3) throw fail(400, 'Name the volunteer role.');
    if (!Number.isFinite(capacity) || capacity < 1) throw fail(400, 'Give the role a capacity of at least one.');
    await db.run(
      'INSERT INTO volunteer_roles (event_id, title, responsibilities, capacity, created_at) VALUES (?,?,?,?,?)',
      row.id, title, String(payload?.responsibilities ?? '').trim(), capacity, nowIso(),
    );
    const roles = await db.all('SELECT * FROM volunteer_roles WHERE event_id = ? ORDER BY id', row.id);
    return c.json({ roles: await Promise.all(roles.map((role) => lib.roleView(role, user.id))) }, 201);
  });

  /* ----------------------------- registrations ----------------------------- */

  app.post('/events/:id/register', async (c) => {
    const user = requireAuth(c);
    const event = await db.get('SELECT * FROM events WHERE id = ?', Number(c.req.param('id')));
    if (!event) throw fail(404, 'That event does not exist.');
    if (event.status === 'cancelled') throw fail(409, 'This event has been cancelled.');
    if (Date.now() > new Date(event.reg_deadline).getTime()) {
      throw fail(409, `Registration closed on ${istLabel(event.reg_deadline)}.`);
    }
    if (user.role !== 'student') throw fail(403, 'Only student accounts register for events.');

    const existing = await db.get('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?', event.id, user.id);
    if (existing && existing.state !== 'cancelled') {
      throw fail(409, existing.state === 'waitlisted'
        ? 'You are already on the waitlist for this event.'
        : 'You are already registered for this event.');
    }

    const { seats, waitlist } = await lib.seatCounts(event.id);
    const full = seats >= event.capacity;
    const state = full ? 'waitlisted' : (event.is_paid ? 'pending_payment' : 'confirmed');
    const paymentStatus = event.is_paid ? 'pending' : 'not_required';
    const position = full ? waitlist + 1 : null;
    const stamp = nowIso();

    if (existing) {
      await db.run(
        `UPDATE registrations SET state = ?, waitlist_position = ?, payment_status = ?, transaction_id = NULL,
          proof_path = NULL, cancelled_at = NULL, updated_at = ? WHERE id = ?`,
        state, position, paymentStatus, stamp, existing.id,
      );
    } else {
      await db.run(
        `INSERT INTO registrations (event_id, user_id, state, waitlist_position, payment_status, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?)`,
        event.id, user.id, state, position, paymentStatus, stamp, stamp,
      );
    }

    const adminNote = full
      ? `${user.name} joined the waitlist for ${event.title} (position ${position}).`
      : event.is_paid
        ? `${user.name} started a paid registration for ${event.title}; payment is pending.`
        : `${user.name} registered for ${event.title}.`;
    const admins = await db.all("SELECT id FROM users WHERE role = 'domain_admin' AND domain_id = ?", event.domain_id);
    if (admins.length > 0) {
      await db.batch(admins.map((admin) => [
        'INSERT INTO notifications (user_id, kind, title, body, link, created_at) VALUES (?,?,?,?,?,?)',
        [admin.id, 'new_registration', `New registration: ${event.title}`, adminNote, '/admin?tab=events', nowIso()],
      ]));
    }

    const fresh = await db.get('SELECT * FROM events WHERE id = ?', event.id);
    return c.json({
      event: await lib.eventView(fresh, user.id),
      message: full
        ? `The event is full, so you are number ${position} on the waitlist.`
        : (event.is_paid ? 'Your seat is held for payment verification.' : 'You are registered.'),
    }, 201);
  });

  app.delete('/registrations/:id', async (c) => {
    const user = requireAuth(c);
    const registration = await db.get('SELECT * FROM registrations WHERE id = ?', Number(c.req.param('id')));
    if (!registration) throw fail(404, 'That registration does not exist.');
    if (registration.user_id !== user.id) throw fail(403, 'That is not your registration.');
    if (registration.state === 'cancelled') throw fail(409, 'That registration is already cancelled.');

    const heldSeat = registration.state === 'confirmed' || registration.state === 'pending_payment';
    await db.run(
      "UPDATE registrations SET state = 'cancelled', waitlist_position = NULL, cancelled_at = ?, updated_at = ? WHERE id = ?",
      nowIso(), nowIso(), registration.id,
    );
    if (registration.state === 'waitlisted') await lib.renumberWaitlist(registration.event_id);
    else if (heldSeat) await lib.promoteFromWaitlist(registration.event_id);
    const event = await db.get('SELECT * FROM events WHERE id = ?', registration.event_id);
    return c.json({ event: await lib.eventView(event, user.id), message: 'Registration cancelled.' });
  });

  app.post('/registrations/:id/proof', async (c) => {
    const user = requireAuth(c);
    const registration = await db.get('SELECT * FROM registrations WHERE id = ?', Number(c.req.param('id')));
    if (!registration) throw fail(404, 'That registration does not exist.');
    if (registration.user_id !== user.id) throw fail(403, 'That is not your registration.');
    if (registration.state === 'cancelled' || registration.state === 'waitlisted') {
      throw fail(409, 'Only a seat that is being held can take a payment reference.');
    }
    const { fields, file } = await readForm(c, 'proof');
    const transactionId = String(fields?.transactionId ?? '').trim();
    if (transactionId.length < 4) throw fail(400, 'Enter the UPI or transaction reference.');
    const proofPath = file ? file.path : registration.proof_path;
    await db.run(
      "UPDATE registrations SET payment_status = 'submitted', transaction_id = ?, proof_path = ?, updated_at = ? WHERE id = ?",
      transactionId, proofPath, nowIso(), registration.id,
    );
    const event = await db.get('SELECT * FROM events WHERE id = ?', registration.event_id);
    const admins = await db.all("SELECT id FROM users WHERE role = 'domain_admin' AND domain_id = ?", event.domain_id);
    if (admins.length > 0) {
      await db.batch(admins.map((admin) => [
        'INSERT INTO notifications (user_id, kind, title, body, link, created_at) VALUES (?,?,?,?,?,?)',
        [
          admin.id,
          'payment_proof',
          `Payment proof submitted: ${event.title}`,
          `${user.name} sent reference ${transactionId}${proofPath && file ? ' with a screenshot' : ''} for ${event.title}.`,
          '/admin?tab=payments',
          nowIso(),
        ],
      ]));
    }
    return c.json({ event: await lib.eventView(event, user.id), message: 'Payment submitted for verification.' });
  });

  app.post('/registrations/:id/verify', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const registration = await db.get('SELECT * FROM registrations WHERE id = ?', Number(c.req.param('id')));
    if (!registration) throw fail(404, 'That registration does not exist.');
    const event = await db.get('SELECT * FROM events WHERE id = ?', registration.event_id);
    assertDomainAccess(user, event.domain_id);
    const payload = await jsonBody(c);
    const decision = payload?.decision;
    if (!['verified', 'rejected'].includes(decision)) throw fail(400, 'Choose verify or reject.');
    if (registration.payment_status !== 'submitted') throw fail(409, 'That payment has no proof waiting for review.');

    if (decision === 'verified') {
      await db.run(
        "UPDATE registrations SET payment_status = 'verified', state = 'confirmed', updated_at = ? WHERE id = ?",
        nowIso(), registration.id,
      );
    } else {
      await db.run(
        "UPDATE registrations SET payment_status = 'rejected', state = 'cancelled', cancelled_at = ?, updated_at = ? WHERE id = ?",
        nowIso(), nowIso(), registration.id,
      );
      await lib.promoteFromWaitlist(event.id);
    }
    return c.json({ ok: true, message: decision === 'verified' ? 'Payment verified.' : 'Payment rejected and the seat released.' });
  });

  /* ------------------------------- volunteers ------------------------------ */

  app.post('/roles/:id/apply', async (c) => {
    const user = requireAuth(c);
    if (user.role !== 'student') throw fail(403, 'Only student accounts apply for volunteer roles.');
    const role = await db.get('SELECT * FROM volunteer_roles WHERE id = ?', Number(c.req.param('id')));
    if (!role) throw fail(404, 'That volunteer role does not exist.');
    const event = await db.get('SELECT * FROM events WHERE id = ?', role.event_id);
    if (event.status === 'cancelled') throw fail(409, 'This event has been cancelled.');
    if (Date.now() > new Date(event.reg_deadline).getTime()) throw fail(409, 'Volunteer applications closed with registration.');
    if (await db.get('SELECT id FROM volunteer_applications WHERE role_id = ? AND user_id = ?', role.id, user.id)) {
      throw fail(409, 'You have already applied for this role.');
    }
    const approved = (await db.get("SELECT COUNT(*) AS c FROM volunteer_applications WHERE role_id = ? AND state = 'approved'", role.id)).c;
    if (approved >= role.capacity) throw fail(409, 'This role is full.');

    const payload = await jsonBody(c);
    await db.run(
      "INSERT INTO volunteer_applications (role_id, user_id, state, note, created_at) VALUES (?,?,'pending',?,?)",
      role.id, user.id, String(payload?.note ?? '').trim(), nowIso(),
    );
    const roles = await db.all('SELECT * FROM volunteer_roles WHERE event_id = ? ORDER BY id', event.id);
    return c.json({
      roles: await Promise.all(roles.map((item) => lib.roleView(item, user.id))),
      message: 'Application sent to the domain admin.',
    }, 201);
  });

  app.patch('/applications/:id', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const application = await db.get('SELECT * FROM volunteer_applications WHERE id = ?', Number(c.req.param('id')));
    if (!application) throw fail(404, 'That application does not exist.');
    const role = await db.get('SELECT * FROM volunteer_roles WHERE id = ?', application.role_id);
    const event = await db.get('SELECT * FROM events WHERE id = ?', role.event_id);
    assertDomainAccess(user, event.domain_id);
    const payload = await jsonBody(c);
    const decision = payload?.decision;
    if (!['approved', 'rejected'].includes(decision)) throw fail(400, 'Choose approve or reject.');
    if (application.state !== 'pending') throw fail(409, 'That application has already been decided.');
    if (decision === 'approved') {
      const approved = (await db.get("SELECT COUNT(*) AS c FROM volunteer_applications WHERE role_id = ? AND state = 'approved'", role.id)).c;
      if (approved >= role.capacity) throw fail(409, 'That role is already at capacity.');
    }
    await db.run(
      'UPDATE volunteer_applications SET state = ?, decided_at = ? WHERE id = ?',
      decision, nowIso(), application.id,
    );
    return c.json({ ok: true, message: decision === 'approved' ? 'Volunteer approved.' : 'Application rejected.' });
  });

  /* -------------------------------- student -------------------------------- */

  app.get('/me/dashboard', async (c) => {
    const user = requireAuth(c);
    const rows = await db.all(
      `SELECT r.*, e.title, e.poster, e.starts_at, e.reg_deadline, e.venue, e.capacity, e.is_paid, e.fee, e.status AS event_status,
              d.name AS domain_name
       FROM registrations r
       JOIN events e ON e.id = r.event_id
       JOIN domains d ON d.id = e.domain_id
       WHERE r.user_id = ? ORDER BY e.starts_at`,
      user.id,
    );
    const applications = await db.all(
      `SELECT a.*, r.title AS role_title, r.capacity, e.id AS event_id, e.title AS event_title, e.starts_at
       FROM volunteer_applications a
       JOIN volunteer_roles r ON r.id = a.role_id
       JOIN events e ON e.id = r.event_id
       WHERE a.user_id = ? ORDER BY a.created_at`,
      user.id,
    );
    const photoSubmissions = await db.all(
      `SELECT p.id, p.path, p.caption, p.state, p.created_at AS createdAt, p.event_id AS eventId, e.title AS eventTitle
       FROM event_photos p JOIN events e ON e.id = p.event_id
       WHERE p.uploaded_by = ? ORDER BY p.created_at DESC`,
      user.id,
    );
    const communities = await db.all(
      `SELECT d.id, d.slug, d.name, d.image FROM community_members m JOIN domains d ON d.id = m.domain_id
       WHERE m.user_id = ? ORDER BY d.name`,
      user.id,
    );
    return c.json({
      photoSubmissions,
      communities,
      registrations: rows.map((row) => ({
        id: row.id,
        eventId: row.event_id,
        title: row.title,
        poster: row.poster,
        domain: row.domain_name,
        startsAt: row.starts_at,
        deadline: row.reg_deadline,
        deadlinePassed: Date.now() > new Date(row.reg_deadline).getTime(),
        venue: row.venue,
        state: row.state,
        waitlistPosition: row.waitlist_position,
        paymentStatus: row.payment_status,
        transactionId: row.transaction_id,
        proofPath: row.proof_path,
        isPaid: Boolean(row.is_paid),
        fee: row.fee,
        eventStatus: row.event_status,
      })),
      volunteerApplications: applications.map((row) => ({
        id: row.id,
        roleId: row.role_id,
        roleTitle: row.role_title,
        eventId: row.event_id,
        eventTitle: row.event_title,
        startsAt: row.starts_at,
        state: row.state,
        note: row.note,
      })),
    });
  });

  /* --------------------------------- admin --------------------------------- */

  function adminEvents(user) {
    return user.role === 'super_admin'
      ? db.all('SELECT * FROM events ORDER BY starts_at DESC')
      : db.all('SELECT * FROM events WHERE domain_id = ? ORDER BY starts_at DESC', user.domain_id);
  }

  app.get('/admin/overview', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const rows = await adminEvents(user);
    const events = [];
    for (const row of rows) {
      const view = await lib.eventView(row, user.id);
      const viewers = await db.all(
        `SELECT r.*, u.name, u.email FROM registrations r JOIN users u ON u.id = r.user_id
         WHERE r.event_id = ? ORDER BY r.created_at`,
        row.id,
      );
      const applications = await db.all(
        `SELECT a.*, v.title AS role_title, u.name, u.email FROM volunteer_applications a
         JOIN volunteer_roles v ON v.id = a.role_id JOIN users u ON u.id = a.user_id
         WHERE v.event_id = ? ORDER BY a.created_at`,
        row.id,
      );
      events.push({
        ...view,
        registrations: viewers.filter((item) => item.state !== 'cancelled').map((item) => ({
          id: item.id,
          name: item.name,
          email: item.email,
          state: item.state,
          waitlistPosition: item.waitlist_position,
          paymentStatus: item.payment_status,
          transactionId: item.transaction_id,
          proofPath: item.proof_path,
          createdAt: item.created_at,
        })),
        applications: applications.map((item) => ({
          id: item.id,
          roleId: item.role_id,
          roleTitle: item.role_title,
          name: item.name,
          email: item.email,
          state: item.state,
          createdAt: item.created_at,
        })),
        summary: {
          confirmed: viewers.filter((item) => item.state === 'confirmed').length,
          pendingPayment: viewers.filter((item) => item.state === 'pending_payment').length,
          waitlisted: viewers.filter((item) => item.state === 'waitlisted').length,
          awaitingReview: viewers.filter((item) => item.payment_status === 'submitted').length,
          volunteersApproved: applications.filter((item) => item.state === 'approved').length,
          volunteersPending: applications.filter((item) => item.state === 'pending').length,
        },
      });
    }
    const photoQueue = user.role === 'super_admin'
      ? await db.all(`SELECT p.id, p.path, p.caption, p.created_at AS createdAt, p.event_id AS eventId, e.title AS eventTitle,
                    d.name AS domainName, u.name AS uploader
             FROM event_photos p JOIN events e ON e.id = p.event_id JOIN domains d ON d.id = e.domain_id
             JOIN users u ON u.id = p.uploaded_by
             WHERE p.state = 'pending' ORDER BY p.created_at`)
      : await db.all(`SELECT p.id, p.path, p.caption, p.created_at AS createdAt, p.event_id AS eventId, e.title AS eventTitle,
                    d.name AS domainName, u.name AS uploader
             FROM event_photos p JOIN events e ON e.id = p.event_id JOIN domains d ON d.id = e.domain_id
             JOIN users u ON u.id = p.uploaded_by
             WHERE p.state = 'pending' AND e.domain_id = ? ORDER BY p.created_at`, user.domain_id);
    const alerts = user.role === 'super_admin'
      ? await db.all(`SELECT a.id, a.kind, a.title, a.body, a.created_at AS createdAt, a.event_id AS eventId,
                    d.name AS domainName, e.title AS eventTitle
             FROM alerts a JOIN domains d ON d.id = a.domain_id LEFT JOIN events e ON e.id = a.event_id
             ORDER BY a.created_at DESC`)
      : await db.all(`SELECT a.id, a.kind, a.title, a.body, a.created_at AS createdAt, a.event_id AS eventId,
                    d.name AS domainName, e.title AS eventTitle
             FROM alerts a JOIN domains d ON d.id = a.domain_id LEFT JOIN events e ON e.id = a.event_id
             WHERE a.domain_id = ? ORDER BY a.created_at DESC`, user.domain_id);
    return c.json({ events, domain: user.domain_id, alerts, photoQueue });
  });

  const exportKinds = {
    attendees: async (eventId) => {
      const rows = await db.all(
        `SELECT u.name, u.email, r.state, r.waitlist_position, r.created_at FROM registrations r
         JOIN users u ON u.id = r.user_id WHERE r.event_id = ? AND r.state != 'cancelled' ORDER BY r.created_at`,
        eventId,
      );
      return {
        filename: 'attendees.csv',
        csv: toCsv(rows, [
          { label: 'Name', value: (row) => row.name },
          { label: 'Email', value: (row) => row.email },
          { label: 'State', value: (row) => row.state },
          { label: 'Waitlist position', value: (row) => row.waitlist_position ?? '' },
          { label: 'Registered at (UTC)', value: (row) => row.created_at },
        ]),
      };
    },
    payments: async (eventId) => {
      const rows = await db.all(
        `SELECT u.name, u.email, r.payment_status, r.transaction_id, r.proof_path, r.state, r.updated_at
         FROM registrations r JOIN users u ON u.id = r.user_id WHERE r.event_id = ? ORDER BY r.created_at`,
        eventId,
      );
      return {
        filename: 'payments.csv',
        csv: toCsv(rows, [
          { label: 'Name', value: (row) => row.name },
          { label: 'Email', value: (row) => row.email },
          { label: 'Payment status', value: (row) => row.payment_status },
          { label: 'Reference', value: (row) => row.transaction_id ?? '' },
          { label: 'Proof', value: (row) => row.proof_path ?? '' },
          { label: 'Registration state', value: (row) => row.state },
          { label: 'Updated at (UTC)', value: (row) => row.updated_at },
        ]),
      };
    },
    volunteers: async (eventId) => {
      const rows = await db.all(
        `SELECT v.title AS role, u.name, u.email, a.state, a.created_at FROM volunteer_applications a
         JOIN volunteer_roles v ON v.id = a.role_id JOIN users u ON u.id = a.user_id
         WHERE v.event_id = ? ORDER BY v.title, a.created_at`,
        eventId,
      );
      return {
        filename: 'volunteers.csv',
        csv: toCsv(rows, [
          { label: 'Role', value: (row) => row.role },
          { label: 'Name', value: (row) => row.name },
          { label: 'Email', value: (row) => row.email },
          { label: 'State', value: (row) => row.state },
          { label: 'Applied at (UTC)', value: (row) => row.created_at },
        ]),
      };
    },
  };

  /* --------------------------------- photos -------------------------------- */

  app.post('/events/:id/photos', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const event = await db.get('SELECT * FROM events WHERE id = ?', Number(c.req.param('id')));
    if (!event) throw fail(404, 'That event does not exist.');
    assertDomainAccess(user, event.domain_id);
    const { fields, file } = await readForm(c, 'photo');
    const photoPath = file ? file.path : String(fields?.path ?? '');
    if (!posterPattern.test(photoPath)) throw fail(400, 'Choose a photo from the library or upload one.');
    const caption = String(fields?.caption ?? '').trim();
    const order = (await db.get('SELECT COALESCE(MAX(sort_order), 0) AS m FROM event_photos WHERE event_id = ?', event.id)).m + 1;
    await db.run(
      'INSERT INTO event_photos (event_id, path, caption, sort_order, created_at) VALUES (?,?,?,?,?)',
      event.id, photoPath, caption, order, nowIso(),
    );
    const fresh = await db.get('SELECT * FROM events WHERE id = ?', event.id);
    return c.json({ event: await lib.eventView(fresh, user.id), message: 'Photo added to the gallery.' }, 201);
  });

  app.post('/events/:id/photos/submit', async (c) => {
    const user = requireAuth(c);
    if (user.role !== 'student') throw fail(403, 'Students send photos for review; admins can add photos straight to a gallery.');
    const event = await db.get('SELECT * FROM events WHERE id = ?', Number(c.req.param('id')));
    if (!event) throw fail(404, 'That event does not exist.');
    if (event.status === 'cancelled') throw fail(409, 'This event has been cancelled.');
    const { fields, file } = await readForm(c, 'photo');
    if (!file) throw fail(400, 'Choose a photo to upload.');
    const pendingCount = (await db.get(
      "SELECT COUNT(*) AS c FROM event_photos WHERE event_id = ? AND uploaded_by = ? AND state = 'pending'",
      event.id, user.id,
    )).c;
    if (pendingCount >= 5) throw fail(409, 'You already have five photos waiting for review on this event.');
    const caption = String(fields?.caption ?? '').trim();
    const order = (await db.get('SELECT COALESCE(MAX(sort_order), 0) AS m FROM event_photos WHERE event_id = ?', event.id)).m + 1;
    await db.run(
      "INSERT INTO event_photos (event_id, path, caption, sort_order, state, uploaded_by, created_at) VALUES (?,?,?,?,'pending',?,?)",
      event.id, file.path, caption, order, user.id, nowIso(),
    );
    const admins = await db.all("SELECT id FROM users WHERE role = 'domain_admin' AND domain_id = ?", event.domain_id);
    if (admins.length > 0) {
      await db.batch(admins.map((admin) => [
        'INSERT INTO notifications (user_id, kind, title, body, link, created_at) VALUES (?,?,?,?,?,?)',
        [
          admin.id,
          'photo_submission',
          `New photo to review: ${event.title}`,
          `${user.name} sent a photo${caption ? ` ("${caption}")` : ''} for ${event.title}.`,
          '/admin?tab=photos',
          nowIso(),
        ],
      ]));
    }
    return c.json({ message: `Thanks. Your photo for ${event.title} is waiting for the domain admin to review.` }, 201);
  });

  app.get('/me/photos', async (c) => {
    const user = requireAuth(c);
    const submissions = await db.all(
      `SELECT p.id, p.path, p.caption, p.state, p.created_at AS createdAt, p.reviewed_at AS reviewedAt,
              p.event_id AS eventId, e.title AS eventTitle
       FROM event_photos p JOIN events e ON e.id = p.event_id
       WHERE p.uploaded_by = ? ORDER BY p.created_at DESC`,
      user.id,
    );
    return c.json({ submissions });
  });

  app.post('/photos/:id/review', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const photo = await db.get('SELECT * FROM event_photos WHERE id = ?', Number(c.req.param('id')));
    if (!photo) throw fail(404, 'That photo does not exist.');
    const event = await db.get('SELECT * FROM events WHERE id = ?', photo.event_id);
    if (!event) throw fail(404, 'That event does not exist.');
    assertDomainAccess(user, event.domain_id);
    if (photo.state !== 'pending') throw fail(409, 'That photo has already been reviewed.');
    const payload = await jsonBody(c);
    const decision = payload?.decision;
    if (!['approved', 'rejected'].includes(decision)) throw fail(400, 'Choose approve or reject.');

    await db.run(
      'UPDATE event_photos SET state = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?',
      decision, user.id, nowIso(), photo.id,
    );
    if (photo.uploaded_by) {
      await db.run(
        'INSERT INTO notifications (user_id, kind, title, body, link, created_at) VALUES (?,?,?,?,?,?)',
        photo.uploaded_by,
        'photo_review',
        decision === 'approved'
          ? `Your photo from ${event.title} is in the gallery`
          : `Your photo for ${event.title} was not approved`,
        photo.caption ? `"${photo.caption}"` : (decision === 'approved' ? 'Thanks for sending it.' : 'The domain admin did not add it to the gallery.'),
        `/events/${event.id}`,
        nowIso(),
      );
    }
    return c.json({ ok: true, message: decision === 'approved' ? 'Photo approved and added to the gallery.' : 'Photo rejected.' });
  });

  app.delete('/photos/:id', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const photo = await db.get('SELECT * FROM event_photos WHERE id = ?', Number(c.req.param('id')));
    if (!photo) throw fail(404, 'That photo does not exist.');
    const event = await db.get('SELECT * FROM events WHERE id = ?', photo.event_id);
    if (!event) throw fail(404, 'That event does not exist.');
    assertDomainAccess(user, event.domain_id);
    await db.run('DELETE FROM event_photos WHERE id = ?', photo.id);
    return c.json({ ok: true, message: 'Photo removed from the gallery.' });
  });

  app.get('/admin/events/:id/export/:kind', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const event = await db.get('SELECT * FROM events WHERE id = ?', Number(c.req.param('id')));
    if (!event) throw fail(404, 'That event does not exist.');
    assertDomainAccess(user, event.domain_id);
    const builder = exportKinds[c.req.param('kind')];
    if (!builder) throw fail(404, 'Unknown export.');
    const { filename, csv } = await builder(event.id);
    const slug = event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return c.body(csv, 200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${slug}-${filename}"`,
    });
  });

  /* -------------------------------- domains -------------------------------- */

  async function domainSummary(domain, userId) {
    const admin = await db.get("SELECT id, name, email FROM users WHERE role = 'domain_admin' AND domain_id = ? ORDER BY id LIMIT 1", domain.id);
    const memberCount = (await db.get('SELECT COUNT(*) AS c FROM community_members WHERE domain_id = ?', domain.id)).c;
    const isMember = userId
      ? Boolean(await db.get('SELECT 1 AS x FROM community_members WHERE domain_id = ? AND user_id = ?', domain.id, userId))
      : false;
    return {
      ...domain,
      admin: admin ? { id: admin.id, name: admin.name, email: admin.email } : null,
      eventCount: (await db.get("SELECT COUNT(*) AS c FROM events WHERE domain_id = ? AND status = 'published'", domain.id)).c,
      memberCount,
      isMember,
      alertCount: (await db.get("SELECT COUNT(*) AS c FROM alerts WHERE domain_id = ? AND kind = 'urgent_need'", domain.id)).c,
    };
  }

  app.get('/domains', async (c) => {
    const user = currentUser(c);
    const rows = await db.all('SELECT * FROM domains ORDER BY id');
    const domains = await Promise.all(rows.map((domain) => domainSummary(domain, user?.id)));
    return c.json({ domains });
  });

  app.get('/domains/:slug', async (c) => {
    const user = currentUser(c);
    const domain = await db.get('SELECT * FROM domains WHERE slug = ?', c.req.param('slug'));
    if (!domain) throw fail(404, 'That community does not exist.');
    const summary = await domainSummary(domain, user?.id);
    const events = await Promise.all((await db.all('SELECT * FROM events WHERE domain_id = ? ORDER BY starts_at', domain.id))
      .map((row) => lib.eventView(row, user?.id)));
    const alerts = await db.all(
      'SELECT a.*, e.title AS event_title FROM alerts a LEFT JOIN events e ON e.id = a.event_id WHERE a.domain_id = ? ORDER BY a.created_at DESC',
      domain.id,
    );
    const members = (await db.all(
      `SELECT u.name FROM community_members m JOIN users u ON u.id = m.user_id
       WHERE m.domain_id = ? ORDER BY m.joined_at LIMIT 8`,
      domain.id,
    )).map((row) => row.name);
    // Community gallery: every photo attached to this domain's events, newest events first.
    // Events without a gallery contribute their poster so no community is left with an empty wall.
    const gallery = [];
    for (const event of await db.all('SELECT id, title, poster, starts_at FROM events WHERE domain_id = ? ORDER BY starts_at DESC', domain.id)) {
      const photos = await db.all("SELECT id, path, caption FROM event_photos WHERE event_id = ? AND state = 'approved' ORDER BY sort_order, id", event.id);
      if (photos.length > 0) {
        for (const photo of photos) {
          gallery.push({ key: `p${photo.id}`, path: photo.path, caption: photo.caption, eventId: event.id, eventTitle: event.title });
        }
      } else if (event.poster) {
        gallery.push({ key: `e${event.id}`, path: event.poster, caption: null, eventId: event.id, eventTitle: event.title });
      }
    }
    return c.json({ domain: summary, events, alerts, members, gallery: gallery.slice(0, 18) });
  });

  app.post('/domains/:slug/join', async (c) => {
    const user = requireAuth(c);
    if (user.role !== 'student') throw fail(403, 'Communities are for student accounts.');
    const domain = await db.get('SELECT * FROM domains WHERE slug = ?', c.req.param('slug'));
    if (!domain) throw fail(404, 'That community does not exist.');
    await db.run(
      'INSERT OR IGNORE INTO community_members (domain_id, user_id, joined_at) VALUES (?,?,?)',
      domain.id, user.id, nowIso(),
    );
    return c.json({ domain: await domainSummary(domain, user.id), message: `You joined the ${domain.name} community. New events and admin alerts will reach your dashboard.` });
  });

  app.delete('/domains/:slug/join', async (c) => {
    const user = requireAuth(c);
    const domain = await db.get('SELECT * FROM domains WHERE slug = ?', c.req.param('slug'));
    if (!domain) throw fail(404, 'That community does not exist.');
    await db.run('DELETE FROM community_members WHERE domain_id = ? AND user_id = ?', domain.id, user.id);
    return c.json({ domain: await domainSummary(domain, user.id), message: `You left the ${domain.name} community.` });
  });

  /* ---------------------------- alerts & inbox ---------------------------- */

  app.get('/alerts', async (c) => {
    const alerts = await db.all(
      `SELECT a.id, a.kind, a.title, a.body, a.created_at AS createdAt, a.event_id AS eventId,
              d.name AS domainName, d.slug AS domainSlug, e.title AS eventTitle
       FROM alerts a JOIN domains d ON d.id = a.domain_id LEFT JOIN events e ON e.id = a.event_id
       ORDER BY CASE a.kind WHEN 'urgent_need' THEN 0 ELSE 1 END, a.created_at DESC LIMIT 6`,
    );
    return c.json({ alerts });
  });

  app.get('/notifications', async (c) => {
    const user = requireAuth(c);
    const notifications = await db.all(
      'SELECT id, kind, title, body, link, created_at AS createdAt, read_at AS readAt FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30',
      user.id,
    );
    const unread = notifications.filter((item) => !item.readAt).length;
    return c.json({ notifications, unread });
  });

  app.post('/notifications/read', async (c) => {
    const user = requireAuth(c);
    await db.run('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL', nowIso(), user.id);
    return c.json({ ok: true });
  });

  app.post('/admin/alerts', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const payload = await jsonBody(c);
    const domainId = Number(payload?.domainId ?? user.domain_id);
    if (!domainId) throw fail(400, 'Choose a domain.');
    assertDomainAccess(user, domainId);
    const domain = await db.get('SELECT * FROM domains WHERE id = ?', domainId);
    if (!domain) throw fail(400, 'Choose a valid domain.');
    const title = String(payload?.title ?? '').trim();
    const body = String(payload?.body ?? '').trim();
    const kind = payload?.kind === 'urgent_need' ? 'urgent_need' : 'update';
    if (title.length < 5) throw fail(400, 'Give the alert a clear title.');
    let eventId = payload?.eventId ? Number(payload.eventId) : null;
    if (eventId) {
      const event = await db.get('SELECT * FROM events WHERE id = ?', eventId);
      if (!event || event.domain_id !== domainId) throw fail(400, 'Pick an event from this domain, or none.');
    } else {
      eventId = null;
    }
    const result = await db.run(
      'INSERT INTO alerts (domain_id, event_id, kind, title, body, created_by, created_at) VALUES (?,?,?,?,?,?,?)',
      domainId, eventId, kind, title, body, user.id, nowIso(),
    );
    const sent = await lib.notifyCommunity(domainId, {
      kind: 'alert',
      title,
      body,
      link: eventId ? `/events/${eventId}` : `/domains/${domain.slug}`,
    });
    return c.json({
      ok: true,
      id: Number(result.lastInsertRowid),
      notified: sent,
      message: `Posted to ${domain.name}${sent ? ` and sent to ${sent} community ${sent === 1 ? 'member' : 'members'}` : ''}.`,
    }, 201);
  });

  app.delete('/admin/alerts/:id', async (c) => {
    const user = requireRole(c, 'domain_admin', 'super_admin');
    const alert = await db.get('SELECT * FROM alerts WHERE id = ?', Number(c.req.param('id')));
    if (!alert) throw fail(404, 'That alert does not exist.');
    assertDomainAccess(user, alert.domain_id);
    await db.run('DELETE FROM alerts WHERE id = ?', alert.id);
    return c.json({ ok: true, message: 'Alert removed.' });
  });

  app.get('/admin/domain-admins', async (c) => {
    requireRole(c, 'super_admin');
    const admins = await db.all(
      `SELECT u.id, u.name, u.email, u.domain_id, d.name AS domain_name
       FROM users u LEFT JOIN domains d ON d.id = u.domain_id WHERE u.role = 'domain_admin' ORDER BY u.id`,
    );
    return c.json({ admins });
  });

  app.patch('/admin/domains/:id/admin', async (c) => {
    requireRole(c, 'super_admin');
    const domain = await db.get('SELECT * FROM domains WHERE id = ?', Number(c.req.param('id')));
    if (!domain) throw fail(404, 'That domain does not exist.');
    const payload = await jsonBody(c);
    const adminId = Number(payload?.adminId);
    const admin = await db.get("SELECT * FROM users WHERE id = ? AND role = 'domain_admin'", adminId);
    if (!admin) throw fail(400, 'Choose a domain admin account.');

    const current = await db.get("SELECT id FROM users WHERE role = 'domain_admin' AND domain_id = ?", domain.id);
    if (current) await db.run('UPDATE users SET domain_id = NULL WHERE id = ?', current.id);
    await db.run('UPDATE users SET domain_id = ? WHERE id = ?', domain.id, admin.id);
    return c.json({ ok: true, message: `${admin.name} now manages ${domain.name}.` });
  });

  /* -------------------------------- uploads -------------------------------- */

  app.post('/uploads/poster', async (c) => {
    requireRole(c, 'domain_admin', 'super_admin');
    const { file } = await readForm(c, 'poster');
    if (!file) throw fail(400, 'Choose an image to upload.');
    return c.json({ path: file.path }, 201);
  });

  return app;
}
