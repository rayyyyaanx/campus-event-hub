/**
 * End-to-end smoke test for Campus Event Hub.
 * Boots a throwaway server with its own database, then exercises every rule the
 * UI depends on: deadlines, capacity, waitlist promotion, payments, volunteers,
 * domain scoping, CSV exports and super-admin assignment.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const PORT = 3101;
const BASE = `http://127.0.0.1:${PORT}`;
const DB = path.join('/tmp', `ceh-smoke-${Date.now()}.db`);

const server = spawn('node', ['server/index.js'], {
  cwd: path.resolve(import.meta.dirname, '..'),
  env: { ...process.env, PORT: String(PORT), DB_PATH: DB },
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stderr.on('data', (chunk) => {
  const text = String(chunk);
  if (!text.includes('ExperimentalWarning') && !text.includes('trace-warnings')) process.stderr.write(text);
});

const waitForBoot = async () => {
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/events`);
      if (response.ok) return;
    } catch { /* not up yet */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Server did not start');
};

class Session {
  constructor() { this.cookie = ''; }
  async request(method, url, body) {
    const headers = {};
    if (this.cookie) headers.cookie = this.cookie;
    if (body instanceof FormData) {
      // let fetch set the boundary
    } else if (body !== undefined) {
      headers['content-type'] = 'application/json';
    }
    const response = await fetch(`${BASE}${url}`, {
      method,
      headers,
      body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = response.headers.getSetCookie?.() ?? [];
    if (setCookie.length) this.cookie = setCookie.map((item) => item.split(';')[0]).join('; ');
    const text = await response.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    return { status: response.status, data, headers: response.headers };
  }
  get(url) { return this.request('GET', url); }
  post(url, body) { return this.request('POST', url, body ?? {}); }
  patch(url, body) { return this.request('PATCH', url, body ?? {}); }
  del(url) { return this.request('DELETE', url); }
  async login(email, password = 'demo1234') {
    const { status, data } = await this.post('/api/auth/login', { email, password });
    if (status !== 200) throw new Error(`login failed for ${email}: ${JSON.stringify(data)}`);
    return data.user;
  }
}

const results = [];
const check = (name, condition, detail = '') => {
  results.push({ name, pass: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const run = async () => {
  await waitForBoot();

  const anon = new Session();
  const aarav = new Session();
  const divya = new Session();
  const imran = new Session();
  const harish = new Session();
  const asha = new Session();
  const nssAdmin = new Session();
  const sportsAdmin = new Session();
  const culturalAdmin = new Session();
  const superAdmin = new Session();

  // 1. Auth
  const badLogin = await anon.post('/api/auth/login', { email: 'aarav.nayak@campushub.demo', password: 'wrong' });
  check('wrong password is rejected', badLogin.status === 401);

  await aarav.login('aarav.nayak@campushub.demo');
  await divya.login('divya.menon@campushub.demo');
  await imran.login('imran.sheikh@campushub.demo');
  await harish.login('harish.gowda@campushub.demo');
  await asha.login('asha.thomas@campushub.demo');
  await nssAdmin.login('deepa.shetty@campushub.demo');
  await sportsAdmin.login('kiran.bhat@campushub.demo');
  await culturalAdmin.login('nandita.rao@campushub.demo');
  await superAdmin.login('priya.raghavan@campushub.demo');
  const me = await aarav.get('/api/auth/me');
  check('session cookie identifies the student', me.data.user?.email === 'aarav.nayak@campushub.demo');

  // 2. Deadlines
  const closed = await asha.post('/api/events/6/register');
  check('registration after the deadline is refused', closed.status === 409, closed.data.error);

  // 3. Duplicate registrations
  const duplicate = await aarav.post('/api/events/1/register');
  check('duplicate registration is refused', duplicate.status === 409, duplicate.data.error);

  // 4. Waitlist when full
  const full = await imran.post('/api/events/3/register');
  check('full event puts the student on the waitlist', full.status === 201 && full.data.event.myRegistration.state === 'waitlisted',
    `position ${full.data.event.myRegistration.waitlist_position}`);

  // 5. Cancellation promotes the next waitlisted student (divya is #1)
  const dashboard = await aarav.get('/api/me/dashboard');
  const openMic = dashboard.data.registrations.find((item) => item.eventId === 3);
  const cancel = await aarav.del(`/api/registrations/${openMic.id}`);
  check('cancelling frees the seat', cancel.status === 200);
  const waitlisterDashboard = await divya.get('/api/me/dashboard');
  const promoted = waitlisterDashboard.data.registrations.find((item) => item.eventId === 3);
  check('first waitlisted student is promoted automatically', promoted?.state === 'confirmed', `state ${promoted?.state}`);

  // 6. Paid event: proof → admin verification
  const paidDashboard = await aarav.get('/api/me/dashboard');
  const futsal = paidDashboard.data.registrations.find((item) => item.eventId === 4);
  check('paid registration starts as payment pending', futsal?.paymentStatus === 'pending', `status ${futsal?.paymentStatus}`);
  const proof = new FormData();
  proof.append('transactionId', 'UPI9990011');
  const submitted = await aarav.request('POST', `/api/registrations/${futsal.id}/proof`, proof);
  check('payment reference can be submitted', submitted.status === 200 && submitted.data.event.myRegistration.payment_status === 'submitted');
  const verified = await sportsAdmin.post(`/api/registrations/${futsal.id}/verify`, { decision: 'verified' });
  check('domain admin verifies the payment', verified.status === 200);
  const afterVerify = await aarav.get('/api/me/dashboard');
  const confirmed = afterVerify.data.registrations.find((item) => item.eventId === 4);
  check('verified payment confirms the seat', confirmed?.state === 'confirmed' && confirmed?.paymentStatus === 'verified');

  // 7. Rejection frees the seat
  const sportsOverview = await sportsAdmin.get('/api/admin/overview');
  const awaitingReview = sportsOverview.data.events
    .find((event) => event.id === 4).registrations
    .find((registration) => registration.paymentStatus === 'submitted');
  const rejected = await sportsAdmin.post(`/api/registrations/${awaitingReview.id}/verify`, { decision: 'rejected' });
  check('domain admin can reject a payment', rejected.status === 200 && Boolean(awaitingReview), awaitingReview?.name);

  // 8. Domain scoping
  const crossDomain = await nssAdmin.patch('/api/events/4', {
    title: 'Hijacked event', venue: 'Nowhere', capacity: 10,
    startsAt: new Date(Date.now() + 86400000 * 9).toISOString(),
    regDeadline: new Date(Date.now() + 86400000 * 5).toISOString(),
    domainId: 4,
  });
  check('a domain admin cannot edit another domain', crossDomain.status === 403, crossDomain.data.error);
  const scopedOverview = await nssAdmin.get('/api/admin/overview');
  check('a domain admin only sees their own events', scopedOverview.data.events.every((event) => event.domain.slug === 'nss'));

  // 9. Volunteer capacity
  const roles = await anon.get('/api/events/3');
  const soundDesk = roles.data.event.volunteerRoles.find((role) => role.title === 'Sound desk');
  await harish.post(`/api/roles/${soundDesk.id}/apply`);
  await imran.post(`/api/roles/${soundDesk.id}/apply`);
  const applyAgain = await imran.post(`/api/roles/${soundDesk.id}/apply`);
  check('duplicate volunteer application is refused', applyAgain.status === 409);
  const apps = (await culturalAdmin.get('/api/admin/overview')).data.events
    .find((event) => event.id === 3).applications
    .filter((application) => application.roleId === soundDesk.id && application.state === 'pending');
  for (const application of apps) {
    await culturalAdmin.patch(`/api/applications/${application.id}`, { decision: 'approved' });
  }
  const roleNow = (await anon.get('/api/events/3')).data.event.volunteerRoles.find((role) => role.id === soundDesk.id);
  const overCapacity = await asha.post(`/api/roles/${soundDesk.id}/apply`);
  check('volunteer role capacity is enforced', roleNow.isFull || overCapacity.status === 409,
    `places left ${roleNow.placesLeft}, over-capacity apply ${overCapacity.status}`);

  // 10. CSV exports
  const exportResponse = await fetch(`${BASE}/api/admin/events/4/export/payments`, { headers: { cookie: sportsAdmin.cookie } });
  const csv = await exportResponse.text();
  check('payment CSV downloads with a header row', exportResponse.headers.get('content-type')?.includes('text/csv') && csv.startsWith('Name,Email,Payment status'));

  // 11. Event validation and creation
  const badEvent = await nssAdmin.post('/api/events', {
    title: 'Bad deadline event', domainId: 1, venue: 'Hall', capacity: 10,
    startsAt: new Date(Date.now() + 86400000 * 2).toISOString(),
    regDeadline: new Date(Date.now() + 86400000 * 5).toISOString(),
  });
  check('deadline after the start date is refused', badEvent.status === 400, badEvent.data.error);
  const goodEvent = await nssAdmin.post('/api/events', {
    title: 'NSS Lake Cleanup Briefing', domainId: 1, venue: 'Room 204', capacity: 30,
    summary: 'Planning session for the lake cleanup volunteers.',
    startsAt: new Date(Date.now() + 86400000 * 12).toISOString(),
    regDeadline: new Date(Date.now() + 86400000 * 8).toISOString(),
  });
  check('domain admin can publish an event', goodEvent.status === 201, goodEvent.data.event?.title);

  // 12. Super admin assignment
  const admins = await superAdmin.get('/api/admin/domain-admins');
  const technical = admins.data.admins.find((admin) => admin.email === 'sahil.kulkarni@campushub.demo');
  const assign = await superAdmin.patch('/api/admin/domains/1/admin', { adminId: technical.id });
  const domainsAfter = await superAdmin.get('/api/domains');
  const nssNow = domainsAfter.data.domains.find((domain) => domain.id === 1);
  check('super admin can assign a domain admin', assign.status === 200 && nssNow.admin?.email === 'sahil.kulkarni@campushub.demo');
  const restore = domainsAfter.data.domains.find((domain) => domain.slug === 'ncc');
  void restore;
  const deepa = admins.data.admins.find((admin) => admin.email === 'deepa.shetty@campushub.demo');
  await superAdmin.patch('/api/admin/domains/1/admin', { adminId: deepa.id });

  // 13. Public browsing
  const list = await anon.get('/api/events?domain=cultural&type=free');
  check('filters return only matching events', list.data.events.length > 0 && list.data.events.every((event) => event.domain.slug === 'cultural' && !event.isPaid));
  const search = await anon.get('/api/events?q=futsal');
  check('keyword search finds the futsal league', search.data.events.some((event) => event.title.includes('Futsal')));

  // 14. Communities and notifications
  const join = await imran.post('/api/domains/academic/join');
  check('a student can join a domain community', join.status === 200 && join.data.domain.isMember === true, `members ${join.data.domain.memberCount}`);
  const postAlert = await superAdmin.post('/api/admin/alerts', {
    domainId: 6, kind: 'urgent_need', title: 'Smoke test call for expo runners', body: 'Testing the alert flow.', eventId: 12,
  });
  check('an admin can post an urgent call', postAlert.status === 201 && postAlert.data.notified > 0, `notified ${postAlert.data.notified}`);
  const imranInbox = await imran.get('/api/notifications');
  check('community members receive the alert', imranInbox.data.notifications.some((item) => item.title === 'Smoke test call for expo runners'));
  const leave = await imran.del('/api/domains/academic/join');
  check('a student can leave a community', leave.status === 200 && leave.data.domain.isMember === false);
  const fests = await anon.get('/api/events?scope=inter_college');
  check('inter-college filter returns only fests', fests.data.events.length > 0 && fests.data.events.every((event) => event.isInterCollege));
  const domainPage = await anon.get('/api/domains/cultural');
  check('domain page returns events, alerts and members', domainPage.data.events.length > 0 && domainPage.data.members.length > 0);
  check(
    'community page gallery collects photos from its events',
    domainPage.data.gallery.length > 0
      && domainPage.data.gallery.every((photo) => photo.path.startsWith('/posters/') || photo.path.startsWith('/uploads/'))
      && domainPage.data.gallery.some((photo) => photo.eventId === 9),
    `${domainPage.data.gallery.length} photos`,
  );

  // 15. Fest photo galleries
  const culravia = await anon.get('/api/events/9');
  const photosBefore = culravia.data.event.photos.length;
  check('fest event returns its gallery photos', photosBefore >= 3, `${photosBefore} photos`);
  const studentAdd = await imran.post('/api/events/9/photos', { path: '/posters/fest-crowd.jpg', caption: 'nope' });
  check('students cannot add gallery photos', studentAdd.status === 403);
  const addPhoto = await culturalAdmin.post('/api/events/9/photos', { path: '/posters/fest-crowd.jpg', caption: 'Crowd at the closing set' });
  check('domain admin adds a gallery photo', addPhoto.status === 201 && addPhoto.data.event.photos.length === photosBefore + 1, addPhoto.data.message);
  const newPhoto = addPhoto.data.event.photos[addPhoto.data.event.photos.length - 1];
  const crossPhoto = await nssAdmin.post('/api/events/9/photos', { path: '/posters/fest-crowd.jpg' });
  check('another domain admin cannot add photos to a fest', crossPhoto.status === 403);
  const delPhoto = await culturalAdmin.del(`/api/photos/${newPhoto.id}`);
  check('domain admin removes a gallery photo', delPhoto.status === 200);

  // 16. Student photo submissions and admin review
  const pngBytes = Uint8Array.from(Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ));
  const beforeSubmit = (await anon.get('/api/events/9')).data.event.photos.length;
  const submitForm = new FormData();
  submitForm.append('photo', new Blob([pngBytes], { type: 'image/png' }), 'finish-line.png');
  submitForm.append('caption', 'Smoke test submission');
  const submittedPhoto = await imran.request('POST', '/api/events/9/photos/submit', submitForm);
  check('a student can send a photo for review', submittedPhoto.status === 201, submittedPhoto.data.message);
  const afterSubmit = (await anon.get('/api/events/9')).data.event.photos.length;
  check('a pending photo stays out of the public gallery', afterSubmit === beforeSubmit);
  const myPhotos = await imran.get('/api/me/photos');
  const pendingPhoto = myPhotos.data.submissions.find((item) => item.caption === 'Smoke test submission');
  check('the student sees the submission as pending', pendingPhoto?.state === 'pending');
  const adminInbox = await culturalAdmin.get('/api/notifications');
  check(
    'the domain admin is notified when a photo arrives',
    adminInbox.data.notifications.some((item) => item.kind === 'photo_submission' && item.title.includes('New photo to review') && item.link === '/admin?tab=photos'),
  );
  const otherAdminInbox = await nssAdmin.get('/api/notifications');
  check(
    'admins of other domains are not notified',
    !otherAdminInbox.data.notifications.some((item) => item.kind === 'photo_submission' && item.body?.includes('Smoke test submission')),
  );
  const queue = await culturalAdmin.get('/api/admin/overview');
  check('the domain admin sees it in the photo queue', queue.data.photoQueue.some((item) => item.id === pendingPhoto.id));
  const wrongReview = await nssAdmin.post(`/api/photos/${pendingPhoto.id}/review`, { decision: 'approved' });
  check('another domain admin cannot review the photo', wrongReview.status === 403);
  const approve = await culturalAdmin.post(`/api/photos/${pendingPhoto.id}/review`, { decision: 'approved' });
  check('domain admin approves the photo', approve.status === 200);
  const approvedGallery = (await anon.get('/api/events/9')).data.event.photos;
  check('approved photo appears in the gallery', approvedGallery.length === beforeSubmit + 1);
  const inboxAfter = await imran.get('/api/notifications');
  check('the student is told the photo was approved', inboxAfter.data.notifications.some((item) => item.title.includes('is in the gallery')));
  const rejectForm = new FormData();
  rejectForm.append('photo', new Blob([pngBytes], { type: 'image/png' }), 'noise.png');
  rejectForm.append('caption', 'Second submission');
  await imran.request('POST', '/api/events/9/photos/submit', rejectForm);
  const second = (await imran.get('/api/me/photos')).data.submissions.find((item) => item.caption === 'Second submission');
  const reject = await culturalAdmin.post(`/api/photos/${second.id}/review`, { decision: 'rejected' });
  const afterReject = (await anon.get('/api/events/9')).data.event.photos.length;
  check('rejected photo is not added to the gallery', reject.status === 200 && afterReject === beforeSubmit + 1);

  // 17. Domain admins are notified of new registrations
  const academicAdmin = new Session();
  await academicAdmin.login('rekha.iyer@campushub.demo');
  const tanvi = new Session();
  await tanvi.login('tanvi.reddy@campushub.demo');
  const regGuestLecture = await tanvi.post('/api/events/13/register');
  const academicInbox = await academicAdmin.get('/api/notifications');
  const regNote = academicInbox.data.notifications.find((item) => item.kind === 'new_registration' && item.title.includes('Guest Lecture'));
  check(
    'a new registration notifies the domain admin',
    regGuestLecture.status === 201 && Boolean(regNote) && regNote.body.includes('Tanvi Reddy') && regNote.link === '/admin?tab=events',
    regNote?.body,
  );
  const nssInbox = await nssAdmin.get('/api/notifications');
  check('admins of other domains are not notified of a registration',
    !nssInbox.data.notifications.some((item) => item.title.includes('Guest Lecture')));
  const waitlistNote = (await culturalAdmin.get('/api/notifications')).data.notifications
    .find((item) => item.kind === 'new_registration' && item.title.includes('Open Mic'));
  check('a waitlist join is reported as a waitlist', Boolean(waitlistNote) && waitlistNote.body.includes('waitlist'), waitlistNote?.body);

  // 18. Payment proof notifications
  const sportsInbox = await sportsAdmin.get('/api/notifications');
  const proofNote = sportsInbox.data.notifications.find((item) => item.kind === 'payment_proof');
  check(
    'a payment proof notifies the domain admin with the reference',
    Boolean(proofNote) && proofNote.link === '/admin?tab=payments' && proofNote.body.includes('UPI9990011'),
    proofNote?.body,
  );
  const nssProof = (await nssAdmin.get('/api/notifications')).data.notifications.filter((item) => item.kind === 'payment_proof');
  check('other domain admins are not notified of a payment proof', nssProof.length === 0);

  const passed = results.filter((item) => item.pass).length;
  console.log(`\n${passed}/${results.length} checks passed`);
  server.kill('SIGTERM');
  fs.rmSync(DB, { force: true });
  process.exit(passed === results.length ? 0 : 1);
};

run().catch((error) => {
  console.error(error);
  server.kill('SIGTERM');
  process.exit(1);
});
