import schemaSql from './schema-text.js';

/** A Bengaluru wall-clock time, N days from today, stored as UTC ISO. */
function istStartsIn(days, hour, minute = 0) {
  const target = new Date(Date.now() + days * 86400000);
  return new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate(), hour - 5, minute - 30),
  ).toISOString();
}


const domains = [
  { id: 1, slug: 'nss', name: 'NSS', blurb: 'Community service, camps and neighbourhood drives.', image: '/posters/green-drive.jpg' },
  { id: 2, slug: 'ncc', name: 'NCC', blurb: 'Drill, first aid, disaster readiness and national camps.', image: '/posters/first-aid.jpg' },
  { id: 3, slug: 'cultural', name: 'Cultural', blurb: 'Music, theatre, open mics and the annual fest.', image: '/posters/fest-stage.jpg' },
  { id: 4, slug: 'sports', name: 'Sports', blurb: 'Leagues, trials and inter-department tournaments.', image: '/posters/fest-sports.jpg' },
  { id: 5, slug: 'technical', name: 'Technical', blurb: 'Hackdays, workshops and department seminars.', image: '/posters/hackday.jpg' },
  { id: 6, slug: 'academic', name: 'Academic', blurb: 'Guest lectures, quizzes, seminars and project showcases.', image: '/posters/academic-lecture.jpg' },
];

const staff = [
  { name: 'Priya Raghavan', email: 'priya.raghavan@campushub.demo', role: 'super_admin', domain_id: null, bio: 'Dean of student affairs. Oversees every domain and its admins.' },
  { name: 'Deepa Shetty', email: 'deepa.shetty@campushub.demo', role: 'domain_admin', domain_id: 1, bio: 'NSS programme officer.' },
  { name: 'Arjun Menon', email: 'arjun.menon@campushub.demo', role: 'domain_admin', domain_id: 2, bio: 'NCC associate officer.' },
  { name: 'Nandita Rao', email: 'nandita.rao@campushub.demo', role: 'domain_admin', domain_id: 3, bio: 'Cultural coordinator.' },
  { name: 'Kiran Bhat', email: 'kiran.bhat@campushub.demo', role: 'domain_admin', domain_id: 4, bio: 'Department of physical education.' },
  { name: 'Sahil Kulkarni', email: 'sahil.kulkarni@campushub.demo', role: 'domain_admin', domain_id: 5, bio: 'Technical events lead, BCA department.' },
  { name: 'Rekha Iyer', email: 'rekha.iyer@campushub.demo', role: 'domain_admin', domain_id: 6, bio: 'Academic events coordinator.' },
];

const studentNames = [
  'Aarav Nayak', 'Meera Iyengar', 'Rohan Dsouza', 'Sneha Pillai', 'Kabir Anand',
  'Ananya Hegde', 'Vikram Shetty', 'Ishita Bansal', 'Tanvi Reddy', 'Aditya Kini',
  'Farah Khan', 'Nikhil Varma', 'Divya Menon', 'Harish Gowda', 'Pooja Shetty',
  'Sameer Qureshi', 'Lakshmi Prasad', 'Rahul Kamath', 'Zoya Siddiqui', 'Manoj Rao',
  'Asha Thomas', 'Yash Patil', 'Neha Krishnan', 'Imran Sheikh',
];
const students = studentNames.map((name, index) => ({
  name,
  email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@campushub.demo`,
  role: 'student',
  domain_id: null,
  bio: index === 0 ? 'Second year BCA. Runs the campus film club.' : null,
}));

const buildEvents = () => [
  {
    id: 1, domain_id: 1,
    title: 'NSS Green Neighbourhood Drive',
    summary: 'A Saturday morning of tree planting, drain clearing and a waste audit with Ward 74 residents.',
    description:
      'The NSS unit adopts the lanes around Kalyan Nagar for a morning of work the neighbourhood asked for: 40 saplings along the 3rd cross, clearing of the storm drain near the bus stand, and a waste audit with the resident welfare association.\n\nVolunteers work in four groups. Saplings, gloves, tools and breakfast are provided. Bring a filled water bottle and closed shoes. Attendance is recorded for NSS credit.',
    poster: '/posters/green-drive.jpg',
    starts_at: istStartsIn(18, 7, 30), ends_at: istStartsIn(18, 12, 30),
    venue: 'Ward 74 community ground, Kalyan Nagar',
    eligibility: 'Open to all students. Closed shoes required; gloves provided.',
    organizer_name: 'Deepa Shetty', organizer_email: 'deepa.shetty@campushub.demo', organizer_phone: '+91 80 4123 7781',
    reg_deadline: istStartsIn(10, 18, 0), capacity: 60, is_paid: 0,
  },
  {
    id: 2, domain_id: 2,
    title: 'NCC First Aid and Disaster Readiness',
    summary: 'A full-day certification workshop on triage, CPR and campus evacuation drills.',
    description:
      'Run with the St. John Ambulance trainers, this workshop covers scene assessment, CPR, bleeding control, burns and fracture immobilisation, followed by a campus evacuation drill in the afternoon.\n\nParticipants who complete both sessions receive a certificate valid for two years. The batch is capped at 40 so every participant gets hands-on time with the manikins.',
    poster: '/posters/first-aid.jpg',
    starts_at: istStartsIn(14, 9, 0), ends_at: istStartsIn(14, 16, 0),
    venue: 'Seminar Hall 2, Block C',
    eligibility: 'All students and staff. Attendance for the full day is required for certification.',
    organizer_name: 'Arjun Menon', organizer_email: 'arjun.menon@campushub.demo', organizer_phone: '+91 80 4123 7790',
    reg_deadline: istStartsIn(6, 20, 0), capacity: 40, is_paid: 0,
  },
  {
    id: 3, domain_id: 3,
    title: 'Courtyard Sessions: Open Mic',
    summary: 'Eight minutes each, one courtyard, a borrowed amp and whatever the campus wants to say.',
    description:
      'The first Courtyard Session of the semester. Poetry, stand-up, a cappella, a first attempt at the violin — the slot is eight minutes and the audience is whoever walks in.\n\nSeats are limited by the courtyard steps and the fire marshal, so registration is capped. Sign-up closes four days before the evening; a waitlist opens automatically and seats are released in order if someone drops out.\n\nBackline (two mics, a keyboard, a cajón) is provided. Bring your own instrument if it is not listed.',
    poster: '/posters/open-mic.jpg',
    starts_at: istStartsIn(11, 18, 0), ends_at: istStartsIn(11, 21, 0),
    venue: 'Main Quadrangle, beside the chapel',
    eligibility: 'All students. Performers and audience both register.',
    organizer_name: 'Nandita Rao', organizer_email: 'nandita.rao@campushub.demo', organizer_phone: '+91 80 4123 7802',
    reg_deadline: istStartsIn(4, 17, 0), capacity: 12, is_paid: 0,
  },
  {
    id: 4, domain_id: 4,
    title: 'Inter-department Futsal League',
    summary: 'Five-a-side, six departments, three weekends on the new turf.',
    description:
      'A league for department teams: five a side, rolling substitutions, two ten-minute halves. Group stage across two weekends, final on the third.\n\nThe ₹250 entry fee per player covers turf hire, referee fees, bibs and water. Pay by UPI to the QR code shown on the payment step, then submit the transaction reference here so the sports office can verify it. Your place is held while verification is pending.',
    poster: '/posters/futsal.jpg',
    starts_at: istStartsIn(25, 15, 30), ends_at: istStartsIn(25, 19, 0),
    venue: 'Sports Complex turf',
    eligibility: 'Teams of five to eight. One team per department; inter-department teams need sports office approval.',
    organizer_name: 'Kiran Bhat', organizer_email: 'kiran.bhat@campushub.demo', organizer_phone: '+91 80 4123 7815',
    reg_deadline: istStartsIn(15, 23, 59), capacity: 48, is_paid: 1, fee: 250,
    payment_instructions: 'Pay ₹250 by UPI to the sports office QR, then enter the UPI reference number below. The sports office verifies entries on working days.',
  },
  {
    id: 5, domain_id: 5,
    title: 'Build for Bengaluru Hackday',
    summary: 'One day, three civic briefs from BBMP ward offices, teams of four.',
    description:
      'The department hands you three real briefs — bus-stop accessibility, ward-level complaint routing and a waste-collection calendar — and one day to build something that answers one of them.\n\nTeams of up to four. Bring your own laptops; the lab and power are provided. Mentors from two Bengaluru civic-tech groups float through the day, and each team demos for five minutes at 5 pm.\n\nThe ₹150 fee covers lunch, coffee and printing of the judging sheets.',
    poster: '/posters/hackday.jpg',
    starts_at: istStartsIn(32, 9, 0), ends_at: istStartsIn(32, 18, 0),
    venue: 'CS Lab 3, Block B',
    eligibility: 'Teams of one to four students from any department. Bring your own laptop.',
    organizer_name: 'Sahil Kulkarni', organizer_email: 'sahil.kulkarni@campushub.demo', organizer_phone: '+91 80 4123 7828',
    reg_deadline: istStartsIn(20, 23, 59), capacity: 120, is_paid: 1, fee: 150,
    payment_instructions: 'Pay ₹150 by UPI to the department account shown on the payment step, then submit the reference number. The department verifies within two working days.',
  },
  {
    id: 6, domain_id: 3,
    title: 'Student Photography Walk',
    summary: 'A slow walk through Shivajinagar with the photo club, ending at the morning market.',
    description:
      'The photo club walks from the college gate to the Shivajinagar market and back, stopping where the light is good. Any camera, including a phone. The club’s seniors review ten frames each afterwards in the studio.\n\nRegistration closed three days before the walk so the group size stays workable for the market lanes.',
    poster: null,
    starts_at: istStartsIn(5, 6, 30), ends_at: istStartsIn(5, 9, 30),
    venue: 'Meet at the college main gate',
    eligibility: 'All students. Any camera or phone.',
    organizer_name: 'Nandita Rao', organizer_email: 'nandita.rao@campushub.demo', organizer_phone: '+91 80 4123 7802',
    reg_deadline: istStartsIn(-3, 18, 0), capacity: 25, is_paid: 0,
  },
  {
    id: 7, domain_id: 1,
    title: 'NSS Blood Donation Camp',
    summary: 'With the Rotary Blood Bank, in the auditorium foyer, all morning.',
    description:
      'The unit’s annual camp with the Rotary Blood Bank. Screening, haemoglobin check and donation take about 40 minutes; donor cards are issued on the spot and the bank shares the donation record with the unit.\n\nEat breakfast before you come and carry a photo ID. Volunteers manage the queue, the refreshments table and donor records.',
    poster: '/posters/first-aid.jpg',
    starts_at: istStartsIn(21, 8, 30), ends_at: istStartsIn(21, 13, 0),
    venue: 'Auditorium foyer',
    eligibility: 'Donors must be 18 or older and weigh above 50 kg. Photo ID required.',
    organizer_name: 'Deepa Shetty', organizer_email: 'deepa.shetty@campushub.demo', organizer_phone: '+91 80 4123 7781',
    reg_deadline: istStartsIn(12, 18, 0), capacity: 100, is_paid: 0,
  },
  {
    id: 8, domain_id: 4,
    title: 'Sports Aquatics Trials',
    summary: 'Selection trials for the inter-collegiate swim meet: 50m free, 50m breast, 100m IM.',
    description:
      'Trials for the university swim team ahead of the inter-collegiate meet. Warm-up at 6:30, first heat at 7:00. Bring your own goggles and cap; lanes are assigned on arrival.\n\nTimes are recorded by the physical education department and shared with selected swimmers the same evening.',
    poster: '/posters/futsal.jpg',
    starts_at: istStartsIn(16, 6, 30), ends_at: istStartsIn(16, 9, 0),
    venue: 'University swimming pool',
    eligibility: 'Students who can swim 50m unaided. Medical declaration required at the pool.',
    organizer_name: 'Kiran Bhat', organizer_email: 'kiran.bhat@campushub.demo', organizer_phone: '+91 80 4123 7815',
    reg_deadline: istStartsIn(8, 18, 0), capacity: 30, is_paid: 0,
  },
  {
    id: 9, domain_id: 3,
    title: 'Culravia 2027: Inter-College Cultural Fest',
    summary: 'Forty colleges, two stages, one day of dance, music, theatre and film.',
    description:
      'The flagship inter-college cultural fest returns to the main campus grounds. Dance, music, theatre, street play and film compete across two stages from morning to night, with a guest jury from four city colleges.\n\nEntry is free for registered students of St. Joseph\u2019s; visiting colleges register through their student coordinator. The main stage runs from 10 am, and Battle of Bands closes the evening. Food stalls and a photo booth sit along the quadrangle.\n\nVolunteers are still needed for stage crew, crowd desk and the reception desk for visiting teams.',
    poster: '/posters/fest-stage.jpg',
    starts_at: istStartsIn(18, 10, 0), ends_at: istStartsIn(18, 22, 0),
    venue: 'Main campus grounds and Auditorium stage',
    eligibility: 'All students, plus visiting-college teams through their coordinator.',
    organizer_name: 'Nandita Rao', organizer_email: 'nandita.rao@campushub.demo', organizer_phone: '+91 80 4123 7802',
    reg_deadline: istStartsIn(11, 18, 0), capacity: 300, is_paid: 0, scope: 'inter_college',
  },
  {
    id: 10, domain_id: 3,
    title: 'Battle of Bands: Inter-College',
    summary: 'Six college bands, a twenty-minute set each, the open-air theatre on a Saturday evening.',
    description:
      'The closing night of Culravia. Six bands from colleges across Bengaluru play a twenty-minute set each on the open-air stage; a guest panel of two producers and a radio host picks the winner.\n\nBackline, drums and a three-mic setup are provided. Each band registers as a group of four to eight and enters its set list on the day.',
    poster: '/posters/fest-band.jpg',
    starts_at: istStartsIn(18, 18, 30), ends_at: istStartsIn(18, 21, 30),
    venue: 'Open Air Theatre',
    eligibility: 'Registered college bands of four to eight members.',
    organizer_name: 'Nandita Rao', organizer_email: 'nandita.rao@campushub.demo', organizer_phone: '+91 80 4123 7802',
    reg_deadline: istStartsIn(8, 18, 0), capacity: 40, is_paid: 0, scope: 'inter_college',
  },
  {
    id: 11, domain_id: 4,
    title: 'Sparda: Inter-College Athletics Meet',
    summary: 'Track and field across eleven colleges, 100m to 5000m, with discus and long jump.',
    description:
      'The annual inter-college athletics meet on the university track: sprints, middle distance, relay events, long jump, shot put and discus across four categories.\n\nTeams register via their college physical education department. Individual participants select their events on registration. Certificates and medals are awarded the same evening.',
    poster: '/posters/fest-sports.jpg',
    starts_at: istStartsIn(20, 7, 0), ends_at: istStartsIn(20, 17, 0),
    venue: 'University athletics track',
    eligibility: 'Registered team members from participating colleges with a sports department letter.',
    organizer_name: 'Kiran Bhat', organizer_email: 'kiran.bhat@campushub.demo', organizer_phone: '+91 80 4123 7815',
    reg_deadline: istStartsIn(13, 18, 0), capacity: 150, is_paid: 0, scope: 'inter_college',
  },
  {
    id: 12, domain_id: 6,
    title: 'Vidyut: Inter-College Project Expo',
    summary: 'Undergraduate projects from twelve colleges, judged by working founders and faculty.',
    description:
      'Vidyut brings final-year and pre-final projects to the central exhibition hall: hardware, apps, civic and sustainability projects. Each team sets a poster and gets ten minutes with judges from three Bengaluru startups and two faculty panels.\n\nTeams of one to three, one project per team. Power sockets are limited, so register your equipment needs on the day at the help desk.',
    poster: '/posters/academic-expo.jpg',
    starts_at: istStartsIn(22, 10, 0), ends_at: istStartsIn(22, 16, 30),
    venue: 'Central exhibition hall',
    eligibility: 'Undergraduate students from participating colleges; teams of one to three.',
    organizer_name: 'Rekha Iyer', organizer_email: 'rekha.iyer@campushub.demo', organizer_phone: '+91 80 4123 7830',
    reg_deadline: istStartsIn(14, 18, 0), capacity: 80, is_paid: 0, scope: 'inter_college',
  },
  {
    id: 13, domain_id: 6,
    title: 'Guest Lecture: Designing for Public Systems',
    summary: 'A morning with two civic-tech designers on how public interfaces get built, and fail.',
    description:
      'A guest lecture on how public-service interfaces are designed in busy city offices: routing, timetables and grievance apps. The speakers are two designers working with city transport and municipal complaints teams.\n\nA Q&A runs for the last thirty minutes; bring questions from your own project work.',
    poster: '/posters/academic-lecture.jpg',
    starts_at: istStartsIn(9, 15, 0), ends_at: istStartsIn(9, 17, 0),
    venue: 'Auditorium, Block A',
    eligibility: 'All students.',
    organizer_name: 'Rekha Iyer', organizer_email: 'rekha.iyer@campushub.demo', organizer_phone: '+91 80 4123 7830',
    reg_deadline: istStartsIn(5, 18, 0), capacity: 120, is_paid: 0,
  },
];

const roles = [
  { id: 1, event_id: 1, title: 'Planting crew', responsibilities: 'Dig, plant and stake the 40 saplings along the 3rd cross.', capacity: 12 },
  { id: 2, event_id: 1, title: 'Waste audit', responsibilities: 'Sort and weigh the collected waste with the RWA team.', capacity: 6 },
  { id: 3, event_id: 2, title: 'First aid station', responsibilities: 'Assist trainers, restock manikins and manage the drill checkpoints.', capacity: 4 },
  { id: 4, event_id: 3, title: 'Stage crew', responsibilities: 'Set the backline, run the sign-up sheet and time each slot.', capacity: 3 },
  { id: 5, event_id: 3, title: 'Sound desk', responsibilities: 'Run the borrowed amp and two mics; soundcheck at 17:00.', capacity: 2 },
  { id: 6, event_id: 4, title: 'Referee support', responsibilities: 'Keep score sheets, manage substitutions and water breaks.', capacity: 4 },
  { id: 7, event_id: 5, title: 'Mentor runner', responsibilities: 'Pair mentors with teams and keep the demo schedule moving.', capacity: 3 },
  { id: 8, event_id: 7, title: 'Donor desk', responsibilities: 'Register donors, check IDs and hand out refreshments.', capacity: 5 },
  { id: 9, event_id: 8, title: 'Lane marshal', responsibilities: 'Call heats, record times and hand results to the coach.', capacity: 4 },
  { id: 10, event_id: 9, title: 'Stage crew', responsibilities: 'Set and reset the two stages, run the cue sheet for each act.', capacity: 8 },
  { id: 11, event_id: 9, title: 'Crowd desk', responsibilities: 'Manage the gate, wristbands and the visiting-college reception.', capacity: 8 },
  { id: 12, event_id: 11, title: 'Track marshal', responsibilities: 'Call heats, record finish times and hand slips to the announcer.', capacity: 10 },
  { id: 13, event_id: 12, title: 'Expo runner', responsibilities: 'Guide teams to booths, keep the judging schedule moving.', capacity: 6 },
];

// [eventId, studentIndex(0-based), state, paymentStatus]
const registrations = [
  [1, 0, 'confirmed', 'not_required'], [1, 1, 'confirmed', 'not_required'],
  [1, 2, 'confirmed', 'not_required'], [1, 3, 'confirmed', 'not_required'],
  [1, 4, 'confirmed', 'not_required'], [1, 5, 'confirmed', 'not_required'],
  [1, 6, 'confirmed', 'not_required'], [1, 7, 'confirmed', 'not_required'],
  [2, 8, 'confirmed', 'not_required'], [2, 9, 'confirmed', 'not_required'],
  [2, 10, 'confirmed', 'not_required'],
  // Open mic: full, with a waitlist
  [3, 0, 'confirmed', 'not_required'], [3, 1, 'confirmed', 'not_required'],
  [3, 2, 'confirmed', 'not_required'], [3, 3, 'confirmed', 'not_required'],
  [3, 4, 'confirmed', 'not_required'], [3, 5, 'confirmed', 'not_required'],
  [3, 6, 'confirmed', 'not_required'], [3, 7, 'confirmed', 'not_required'],
  [3, 8, 'confirmed', 'not_required'], [3, 9, 'confirmed', 'not_required'],
  [3, 10, 'confirmed', 'not_required'], [3, 11, 'confirmed', 'not_required'],
  [3, 12, 'waitlisted', 'not_required'], [3, 13, 'waitlisted', 'not_required'],
  [3, 14, 'waitlisted', 'not_required'],
  // Paid league: every payment state
  [4, 0, 'pending_payment', 'pending'],
  [4, 1, 'pending_payment', 'submitted'],
  [4, 2, 'cancelled', 'rejected'],
  [4, 3, 'confirmed', 'verified'],
  [4, 4, 'pending_payment', 'submitted'],
  // Hackday
  [5, 5, 'pending_payment', 'submitted'],
  [5, 6, 'confirmed', 'verified'],
  // Closed event, still has its original registrations
  [6, 7, 'confirmed', 'not_required'], [6, 8, 'confirmed', 'not_required'],
  [7, 9, 'confirmed', 'not_required'], [8, 10, 'confirmed', 'not_required'],
];

const applications = [
  [1, 2, 'approved'], [2, 3, 'approved'], [1, 4, 'pending'],
  [3, 5, 'approved'], [3, 6, 'pending'], [3, 7, 'rejected'],
  [4, 1, 'pending'], [5, 0, 'approved'],
  [6, 9, 'approved'], [7, 11, 'pending'],
  [8, 4, 'approved'], [8, 10, 'approved'], [8, 12, 'approved'],
  [9, 2, 'pending'],
];

// [domainId, studentIndex]: fixed, stable memberships for the demo
const memberships = [
  [1, 0], [1, 1], [1, 2], [1, 5], [1, 8], [1, 10], [1, 16], [1, 20],
  [2, 3], [2, 4], [2, 9], [2, 11], [2, 18],
  [3, 0], [3, 1], [3, 2], [3, 3], [3, 6], [3, 7], [3, 12], [3, 14], [3, 17], [3, 19], [3, 22],
  [4, 5], [4, 6], [4, 8], [4, 13], [4, 15], [4, 21], [4, 23],
  [5, 0], [5, 4], [5, 9], [5, 11],
  [6, 2], [6, 7], [6, 10], [6, 12], [6, 16], [6, 22],
];

const alerts = [
  { domain_id: 3, event_id: 9, kind: 'urgent_need', title: 'Eight stage crew places still open for Culravia', body: 'Setup starts at 8 am on both stages and crowd desk needs two more hands after 6 pm. Apply from the Stage crew role on the event page.' },
  { domain_id: 6, event_id: 12, kind: 'urgent_need', title: 'Expo runners needed for Vidyut judging schedule', body: 'Six places open: you would walk teams between booths and keep the judges on time.' },
  { domain_id: 4, event_id: 11, kind: 'update', title: 'Sparda team entries close in five days', body: 'College sports departments need the team lists before the deadline on the event page.' },
  { domain_id: 1, event_id: 7, kind: 'update', title: 'Blood camp donors: breakfast is served from 8 am', body: 'Come fed, carry a photo ID, and expect about 40 minutes from screening to refreshments.' },
];

// [eventId, photo path, caption] — gallery photos on the four inter-college fests
const photos = [
  [9, '/posters/fest-stage.jpg', 'Dance finals on the main stage'],
  [9, '/posters/fest-night.jpg', 'Main stage after sundown'],
  [9, '/posters/fest-food.jpg', 'Food stalls along the quadrangle'],
  [9, '/posters/fest-theatre.jpg', 'Street play in the courtyard'],
  [9, '/posters/fest-crowd.jpg', 'Closing crowd at the main stage'],
  [9, '/posters/campus-fest.jpg', 'The walk up to the grounds'],
  [10, '/posters/fest-band.jpg', 'Soundcheck before the sets'],
  [10, '/posters/fest-crowd.jpg', 'The open-air theatre filling up'],
  [10, '/posters/fest-stage.jpg', 'Last year\u2019s winners on the same stage'],
  [11, '/posters/fest-sports.jpg', 'The 4x100 relay on the track'],
  [11, '/posters/futsal.jpg', 'Inter-college football on the turf'],
  [11, '/posters/campus-fest.jpg', 'Teams walking to the track'],
  [12, '/posters/academic-expo.jpg', 'Project booths in the exhibition hall'],
  [12, '/posters/academic-lecture.jpg', 'The judging briefing'],
  [12, '/posters/hackday.jpg', 'Teams at work the evening before'],
];

export async function seed({ db, hashPassword, force = false } = {}) {
  const now = new Date().toISOString();
  const events = buildEvents();
  await db.exec(schemaSql);
  const existing = await db.get('SELECT COUNT(*) AS count FROM users');
  if (existing.count > 0 && !force) {
    console.log(`Seed skipped: ${existing.count} users already present.`);
    return;
  }
  const PASSWORD = await hashPassword('demo1234');

  for (const table of ['notifications', 'alerts', 'event_photos', 'community_members', 'volunteer_applications', 'volunteer_roles', 'registrations', 'events', 'users', 'domains']) {
    await db.run(`DELETE FROM ${table}`);
  }
  try {
    await db.run("DELETE FROM sqlite_sequence WHERE name IN ('users','events','registrations','volunteer_roles','volunteer_applications','alerts','notifications','event_photos')");
  } catch { /* D1 does not expose sqlite_sequence the same way */ }

  for (const domain of domains) {
    await db.run(
      'INSERT INTO domains (id, slug, name, blurb, image) VALUES (?,?,?,?,?)',
      domain.id, domain.slug, domain.name, domain.blurb, domain.image ?? null,
    );
  }

  const userIds = new Map();
  for (const person of staff) {
    const result = await db.run(
      'INSERT INTO users (name, email, password_hash, role, domain_id, bio, created_at) VALUES (?,?,?,?,?,?,?)',
      person.name, person.email, PASSWORD, person.role, person.domain_id, person.bio, now,
    );
    userIds.set(person.email, Number(result.lastInsertRowid));
  }
  for (let index = 0; index < students.length; index += 1) {
    const student = students[index];
    const result = await db.run(
      'INSERT INTO users (name, email, password_hash, role, domain_id, bio, created_at) VALUES (?,?,?,?,?,?,?)',
      student.name, student.email, PASSWORD, 'student', null, student.bio, now,
    );
    userIds.set(`student:${index}`, Number(result.lastInsertRowid));
  }

  const superAdminId = userIds.get('priya.raghavan@campushub.demo');

  for (const event of events) {
    await db.run(
      `INSERT INTO events (id, domain_id, title, summary, description, poster, starts_at, ends_at, venue, eligibility,
        organizer_name, organizer_email, organizer_phone, reg_deadline, capacity, is_paid, fee, payment_instructions,
        is_demo, scope, status, created_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,'published',?,?,?)`,
      event.id, event.domain_id, event.title, event.summary, event.description, event.poster,
      event.starts_at, event.ends_at, event.venue, event.eligibility, event.organizer_name,
      event.organizer_email, event.organizer_phone, event.reg_deadline, event.capacity,
      event.is_paid ?? 0, event.fee ?? null, event.payment_instructions ?? null,
      event.scope ?? 'campus',
      superAdminId, now, now,
    );
  }

  for (const role of roles) {
    await db.run(
      'INSERT INTO volunteer_roles (id, event_id, title, responsibilities, capacity, created_at) VALUES (?,?,?,?,?,?)',
      role.id, role.event_id, role.title, role.responsibilities, role.capacity, now,
    );
  }

  const waitlistPosition = new Map();
  const registrationStatements = [];
  for (const [eventId, studentIndex, state, paymentStatus] of registrations) {
    const position = state === 'waitlisted' ? (waitlistPosition.get(eventId) ?? 0) + 1 : null;
    if (position) waitlistPosition.set(eventId, position);
    const proof = paymentStatus === 'submitted' ? '/proofs/demo-upi-reference.txt' : null;
    registrationStatements.push([
      `INSERT INTO registrations (event_id, user_id, state, waitlist_position, payment_status, transaction_id, proof_path, created_at, updated_at, cancelled_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [
        eventId, userIds.get(`student:${studentIndex}`), state, position, paymentStatus,
        paymentStatus === 'submitted' || paymentStatus === 'verified' ? `UPI${4820000 + eventId * 37 + studentIndex}` : null,
        proof, now, now, state === 'cancelled' ? now : null,
      ],
    ]);
  }
  await db.batch(registrationStatements);

  const photoStatements = [];
  photos.forEach(([eventId, path, caption], index) => {
    photoStatements.push([
      "INSERT INTO event_photos (event_id, path, caption, sort_order, state, created_at) VALUES (?,?,?,?,'approved',?)",
      [eventId, path, caption, index, now],
    ]);
  });
  // two student submissions waiting for the domain admin's review
  const pending = [
    [9, 1, '/posters/fest-food.jpg', 'The food stalls from Saturday'],
    [11, 13, '/posters/fest-sports.jpg', 'The relay finish'],
  ];
  pending.forEach(([eventId, studentIndex, path, caption], index) => {
    photoStatements.push([
      "INSERT INTO event_photos (event_id, path, caption, sort_order, state, uploaded_by, created_at) VALUES (?,?,?,?,'pending',?,?)",
      [eventId, path, caption, 100 + index, userIds.get(`student:${studentIndex}`), now],
    ]);
  });
  await db.batch(photoStatements);

  for (const [domainId, studentIndex] of memberships) {
    await db.run(
      'INSERT OR IGNORE INTO community_members (domain_id, user_id, joined_at) VALUES (?,?,?)',
      domainId, userIds.get(`student:${studentIndex}`), now,
    );
  }

  const adminByDomain = new Map();
  for (const person of staff) {
    if (person.role === 'domain_admin') adminByDomain.set(person.domain_id, userIds.get(person.email));
  }
  for (const alert of alerts) {
    await db.run(
      'INSERT INTO alerts (domain_id, event_id, kind, title, body, created_by, created_at) VALUES (?,?,?,?,?,?,?)',
      alert.domain_id, alert.event_id, alert.kind, alert.title, alert.body, adminByDomain.get(alert.domain_id) ?? superAdminId, now,
    );
    const members = await db.all('SELECT user_id FROM community_members WHERE domain_id = ?', alert.domain_id);
    if (members.length > 0) {
      await db.batch(members.map((member) => [
        'INSERT INTO notifications (user_id, kind, title, body, link, created_at) VALUES (?,?,?,?,?,?)',
        [
          member.user_id, 'alert', alert.title, alert.body,
          alert.event_id ? `/events/${alert.event_id}` : `/domains/${domains.find((d) => d.id === alert.domain_id)?.slug}`,
          now,
        ],
      ]));
    }
  }

  for (const [roleId, studentIndex, state] of applications) {
    await db.run(
      'INSERT INTO volunteer_applications (role_id, user_id, state, created_at, decided_at) VALUES (?,?,?,?,?)',
      roleId, userIds.get(`student:${studentIndex}`), state, now,
      state === 'pending' ? null : now,
    );
  }

  console.log(`Seeded ${domains.length} domains, ${staff.length + students.length} accounts and ${events.length} events.`);
  console.log('Demo password for every account: demo1234');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { openNodeDb } = await import('./db.js');
  const { createAuth } = await import('./auth.js');
  const { join } = await import('node:path');
  const { default: path } = await import('node:path');
  const dbPath = process.env.DB_PATH || join(process.cwd(), 'data', 'campus.db');
  const db = openNodeDb(dbPath);
  const auth = createAuth({ db, secret: process.env.JWT_SECRET || 'demo-only-secret-change-me' });
  await seed({ db, hashPassword: auth.hashPassword, force: process.argv.includes('--force') });
  db.close();
}
