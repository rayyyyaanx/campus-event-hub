export const nowIso = () => new Date().toISOString();

export function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows, headers) {
  const lines = [headers.map((header) => csvCell(header.label)).join(',')];
  for (const row of rows) {
    lines.push(headers.map((header) => csvCell(header.value(row))).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function istLabel(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/** Data helpers bound to a database adapter; every call is async so D1 and node:sqlite share the code. */
export function createLib(db) {
  async function seatCounts(eventId) {
    const seats = (await db.get(
      "SELECT COUNT(*) AS c FROM registrations WHERE event_id = ? AND state IN ('confirmed','pending_payment')",
      eventId,
    )).c;
    const waitlist = (await db.get(
      "SELECT COUNT(*) AS c FROM registrations WHERE event_id = ? AND state = 'waitlisted'",
      eventId,
    )).c;
    return { seats, waitlist };
  }

  async function registrationFor(eventId, userId) {
    if (!userId) return null;
    return (await db.get(
      'SELECT * FROM registrations WHERE event_id = ? AND user_id = ?',
      eventId,
      userId,
    )) ?? null;
  }

  async function roleView(role, userId) {
    const approved = (await db.get(
      "SELECT COUNT(*) AS c FROM volunteer_applications WHERE role_id = ? AND state = 'approved'",
      role.id,
    )).c;
    const pending = (await db.get(
      "SELECT COUNT(*) AS c FROM volunteer_applications WHERE role_id = ? AND state = 'pending'",
      role.id,
    )).c;
    const mine = userId
      ? await db.get('SELECT * FROM volunteer_applications WHERE role_id = ? AND user_id = ?', role.id, userId) ?? null
      : null;
    return {
      ...role,
      approved,
      pending,
      placesLeft: Math.max(0, role.capacity - approved),
      isFull: approved >= role.capacity,
      myApplication: mine ? { id: mine.id, state: mine.state } : null,
    };
  }

  async function eventView(row, userId) {
    const domain = await db.get('SELECT id, name, slug FROM domains WHERE id = ?', row.domain_id);
    const { seats, waitlist } = await seatCounts(row.id);
    const roles = await db.all('SELECT * FROM volunteer_roles WHERE event_id = ? ORDER BY id', row.id);
    const deadline = new Date(row.reg_deadline);
    const closedByDeadline = Date.now() > deadline.getTime();
    const cancelled = row.status === 'cancelled';
    const isFull = seats >= row.capacity;

    let availability = 'open';
    if (cancelled) availability = 'cancelled';
    else if (closedByDeadline) availability = 'closed';
    else if (isFull) availability = 'waitlist';

    return {
      id: row.id,
      title: row.title,
      summary: row.summary,
      description: row.description,
      poster: row.poster,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      venue: row.venue,
      eligibility: row.eligibility,
      organizer: {
        name: row.organizer_name,
        email: row.organizer_email,
        phone: row.organizer_phone,
      },
      domain: domain ? { id: domain.id, name: domain.name, slug: domain.slug } : null,
      deadline: row.reg_deadline,
      isDeadlinePassed: closedByDeadline,
      capacity: row.capacity,
      seatsTaken: seats,
      seatsLeft: Math.max(0, row.capacity - seats),
      waitlistCount: waitlist,
      isPaid: Boolean(row.is_paid),
      fee: row.fee,
      paymentInstructions: row.payment_instructions,
      status: row.status,
      availability,
      scope: row.scope ?? 'campus',
      isInterCollege: (row.scope ?? 'campus') === 'inter_college',
      photos: await db.all("SELECT id, path, caption FROM event_photos WHERE event_id = ? AND state = 'approved' ORDER BY sort_order, id", row.id),
      alerts: (await db.all('SELECT id, kind, title, body, created_at FROM alerts WHERE event_id = ? ORDER BY created_at DESC', row.id))
        .map((alert) => ({ id: alert.id, kind: alert.kind, title: alert.title, body: alert.body, createdAt: alert.created_at })),
      isDemo: Boolean(row.is_demo),
      volunteerRoles: await Promise.all(roles.map((role) => roleView(role, userId))),
      myRegistration: await registrationFor(row.id, userId),
      createdAt: row.created_at,
    };
  }

  async function renumberWaitlist(eventId) {
    const queue = await db.all(
      "SELECT id FROM registrations WHERE event_id = ? AND state = 'waitlisted' ORDER BY waitlist_position ASC, created_at ASC",
      eventId,
    );
    for (let index = 0; index < queue.length; index += 1) {
      await db.run('UPDATE registrations SET waitlist_position = ? WHERE id = ?', index + 1, queue[index].id);
    }
  }

  /** Next waitlisted person is moved into a seat when one frees up. */
  async function promoteFromWaitlist(eventId) {
    const event = await db.get('SELECT * FROM events WHERE id = ?', eventId);
    if (!event) return null;
    const next = await db.get(
      `SELECT * FROM registrations WHERE event_id = ? AND state = 'waitlisted'
       ORDER BY waitlist_position ASC, created_at ASC LIMIT 1`,
      eventId,
    );
    if (!next) return null;
    const state = event.is_paid ? 'pending_payment' : 'confirmed';
    await db.run(
      'UPDATE registrations SET state = ?, waitlist_position = NULL, payment_status = ?, updated_at = ? WHERE id = ?',
      state,
      event.is_paid ? 'pending' : 'not_required',
      nowIso(),
      next.id,
    );
    await renumberWaitlist(eventId);
    return { userId: next.user_id, state };
  }

  /** Notify everyone in a domain's community (members only, never admins). */
  async function notifyCommunity(domainId, { kind, title, body, link }) {
    const members = await db.all('SELECT user_id FROM community_members WHERE domain_id = ?', domainId);
    const stamp = nowIso();
    if (members.length > 0) {
      await db.batch(members.map((member) => [
        'INSERT INTO notifications (user_id, kind, title, body, link, created_at) VALUES (?,?,?,?,?,?)',
        [member.user_id, kind, title, body ?? null, link ?? null, stamp],
      ]));
    }
    return members.length;
  }

  return {
    seatCounts,
    registrationFor,
    roleView,
    eventView,
    renumberWaitlist,
    promoteFromWaitlist,
    notifyCommunity,
  };
}
