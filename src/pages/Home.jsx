import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { deadlineInfo, fmtDate, fmtShortDateTime } from '../lib/format.js';
import EventRow from '../components/EventRow.jsx';
import Poster from '../components/Poster.jsx';
import StatusChip from '../components/StatusChip.jsx';
import Tilt from '../components/Tilt.jsx';
import { ErrorBlock, Loading } from '../components/StateBlock.jsx';

function usePointerTilt() {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const onMove = (event) => {
      const box = node.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      node.style.setProperty('--tilt-x', `${(-y * 2).toFixed(2)}deg`);
      node.style.setProperty('--tilt-y', `${(x * 2.4).toFixed(2)}deg`);
    };
    const onLeave = () => {
      node.style.setProperty('--tilt-x', '0deg');
      node.style.setProperty('--tilt-y', '0deg');
    };
    node.addEventListener('pointermove', onMove);
    node.addEventListener('pointerleave', onLeave);
    return () => {
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerleave', onLeave);
    };
  }, []);
  return ref;
}

function HairlineStage() {
  const [Figure, setFigure] = useState(null);
  useEffect(() => {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (coarse || still) return;
    let alive = true;
    import('@lucasmarkes/hairline/react')
      .then((mod) => { if (alive) setFigure(() => mod.Slow); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  if (!Figure) return null;
  return (
    <div className="hairline-stage" aria-hidden="true">
      <Figure
        intensity={0.28}
        style={{
          '--hairline-plate': '#F5EFE5',
          '--hairline-hi': '#B48A5A',
          '--hairline-edge': '#D3C3B2',
          '--hairline-mid': '#C6A98F',
          '--hairline-lo': '#E5DACE',
          '--hairline-stroke': 0.8,
        }}
      />
    </div>
  );
}

export default function Home() {
  const [events, setEvents] = useState(null);
  const [domains, setDomains] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [error, setError] = useState('');
  const tilt = usePointerTilt();

  useEffect(() => {
    let alive = true;
    Promise.all([api.get('/events'), api.get('/domains'), api.get('/alerts')])
      .then(([eventData, domainData, alertData]) => {
        if (!alive) return;
        setEvents(eventData.events);
        setDomains(domainData.domains);
        setAlerts(alertData.alerts);
      })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, []);

  const upcoming = useMemo(() => {
    if (!events) return [];
    return events
      .filter((event) => event.status === 'published' && new Date(event.startsAt).getTime() > Date.now())
      .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  }, [events]);

  const fests = useMemo(() => upcoming.filter((event) => event.isInterCollege), [upcoming]);
  const featured = fests[0] ?? upcoming[0];
  const otherEvents = upcoming.filter((event) => event.id !== featured?.id).slice(0, 5);
  const gallery = useMemo(() => {
    const seen = new Set();
    const picks = [];
    for (const event of events ?? []) {
      if (event.poster && !seen.has(event.poster)) {
        seen.add(event.poster);
        picks.push(event);
      }
      if (picks.length >= 5) break;
    }
    return picks;
  }, [events]);

  return (
    <>
      <section className="hero hero--fest">
        <HairlineStage />
        <div className="container hero__grid" style={{ position: 'relative' }}>
          <div className="hero__copy">
            <p className="hero__kicker">Fest season, Bengaluru · 2026–27</p>
            <h1>One campus.<br /><em>Every fest.</em></h1>
            <p className="hero__lede">
              Culravia, Battle of Bands, Sparda and Vidyut bring visiting colleges to campus this month.
              Find every fest, book your seat and join the community that posts the next one.
            </p>
            <div className="hero__actions">
              <Link className="btn" to="/events?scope=inter_college">See the fests</Link>
              <a className="btn btn--secondary" href="#communities">Join a community</a>
            </div>
            <p className="hero__note">
              {events ? `${fests.length} inter-college fests and ${upcoming.length - fests.length} campus events open for registration.` : 'Loading the campus calendar…'}
            </p>
          </div>

          <div className="hero__mosaic">
            <Link className="hero__mosaic-main ticket" ref={tilt} to={featured ? `/events/${featured.id}` : '/events'}>
              {featured && (
                <>
                  <div className="ticket__media">
                    <Poster src={featured.poster} title={featured.title} domain={featured.domain?.name} />
                  </div>
                  <div className="ticket__body">
                    <p className="xs muted">{featured.isInterCollege ? 'Inter-college fest' : 'Next up'} · {featured.domain?.name}</p>
                    <p className="ticket__title serif">{featured.title}</p>
                    <p className="ticket__meta">
                      <span>{fmtShortDateTime(featured.startsAt)}</span>
                      <span>{featured.venue}</span>
                    </p>
                  </div>
                </>
              )}
            </Link>
            <Tilt as={Link} className="hero__mosaic-side hero__mosaic-side--a" to={fests[1] ? `/events/${fests[1].id}` : '/events'} aria-label={fests[1]?.title ?? 'More events'} max={5} lift={5}>
              <Poster src={fests[1]?.poster} title={fests[1]?.title ?? 'Fest'} domain={fests[1]?.domain?.name} />
            </Tilt>
            <Tilt as={Link} className="hero__mosaic-side hero__mosaic-side--b" to="/events" aria-label="Browse all events" max={5} lift={5}>
              <Poster src="/posters/campus-fest.jpg" title="Fest crowd" domain="Campus" />
            </Tilt>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="fests">
        <div className="container">
          <div className="section__head">
            <h2 id="fests">Inter-college fests</h2>
            <Link className="muted small" to="/events?scope=inter_college">All fests</Link>
          </div>
          {error && <ErrorBlock error={error} />}
          {!events && !error && <Loading rows={2} />}
          {fests.length === 0 && events && <p className="muted">No inter-college fests are open yet.</p>}
          <div className="fest-grid">
            {fests.slice(0, 4).map((fest, index) => {
              const deadline = deadlineInfo(fest);
              return (
                <Tilt as={Link} className={`fest-card${index === 0 ? ' fest-card--lead' : ''}`} key={fest.id} to={`/events/${fest.id}`} max={index === 0 ? 3 : 4} lift={index === 0 ? 6 : 4}>
                  <span className="fest-card__media">
                    <Poster src={fest.poster} title={fest.title} domain={fest.domain?.name} />
                    <span className="fest-card__date">{fmtDate(fest.startsAt)}</span>
                  </span>
                  <span className="fest-card__body">
                    <span className="fest-card__meta">
                      <StatusChip tone="domain">{fest.domain?.name}</StatusChip>
                      <StatusChip tone="paid">Inter-college</StatusChip>
                    </span>
                    <span className="fest-card__title serif">{fest.title}</span>
                    <span className="fest-card__summary">{fest.summary}</span>
                    <span className="fest-card__foot">
                      <span className={`deadline deadline--${deadline.tone === 'closed' ? 'closed' : 'open'}`}>
                        <span className="deadline__dot" aria-hidden="true" />{deadline.label}
                      </span>
                      <span className="xs muted">{fest.seatsLeft} seats left</span>
                    </span>
                  </span>
                </Tilt>
              );
            })}
          </div>
        </div>
      </section>

      {alerts.some((alert) => alert.kind === 'urgent_need') && (
        <section className="noticeboard" aria-label="Notices from the domain admins">
          <div className="container">
            <div className="noticeboard__card">
              <div className="noticeboard__head">
                <span className="noticeboard__pin" aria-hidden="true" />
                <h2>Notices from the domain admins</h2>
              </div>
              <ul className="noticeboard__list">
                {alerts.filter((alert) => alert.kind === 'urgent_need').slice(0, 2).map((alert) => (
                  <li key={alert.id}>
                    <Link to={alert.eventId ? `/events/${alert.eventId}` : `/domains/${alert.domainSlug}`}>
                      <span className="noticeboard__title">{alert.title}</span>
                      <span className="noticeboard__meta">{alert.domainName} · volunteers needed</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      <section className="section" id="communities" aria-labelledby="communities-title">
        <div className="container">
          <div className="section__head">
            <h2 id="communities-title">Join a community</h2>
            <span className="muted small">New events and admin calls are posted to its members</span>
          </div>
          <div className="community-tiles">
            {domains.map((domain, index) => (
              <Tilt
                as={Link}
                key={domain.id}
                className={`community-tile${domain.isMember ? ' is-member' : ''}`}
                to={`/domains/${domain.slug}`}
                max={4}
                lift={4}
                style={{ '--stagger': `${index * 70}ms` }}
              >
                <span className="community-tile__media">
                  <Poster src={domain.image} title={domain.name} domain="" />
                </span>
                <span className="community-tile__body">
                  <span className="community-tile__name serif">{domain.name}</span>
                  <span className="community-tile__blurb">{domain.blurb}</span>
                  <span className="community-tile__foot">
                    <span>{domain.memberCount} members</span>
                    <span>{domain.isMember ? 'You are in' : 'Open'}</span>
                    <span className="community-tile__arrow" aria-hidden="true">→</span>
                  </span>
                </span>
              </Tilt>
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="happening">
        <div className="container">
          <div className="section__head">
            <h2 id="happening">Also open this month</h2>
            <Link className="muted small" to="/events">All events</Link>
          </div>
          {upcoming.length > 0 ? (
            <div className="event-list">
              {otherEvents.map((event) => <EventRow key={event.id} event={event} />)}
            </div>
          ) : events ? <p className="muted">No upcoming events are published yet.</p> : null}
        </div>
      </section>

      {gallery.length > 0 && (
        <section className="section" aria-labelledby="gallery">
          <div className="container">
            <div className="section__head">
              <h2 id="gallery">Around campus</h2>
              <span className="muted small">From events this month</span>
            </div>
            <div className="gallery-strip">
              {gallery.map((event) => (
                <Tilt as={Link} key={event.id} className="gallery-strip__item" to={`/events/${event.id}`} max={6} lift={4}>
                  <Poster src={event.poster} title={event.title} domain={event.domain?.name} />
                  <span className="gallery-strip__caption">{event.title}</span>
                </Tilt>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section" id="how-it-works" aria-labelledby="how">
        <div className="container">
          <div className="section__head"><h2 id="how">How it works</h2></div>
          <div className="how-strip">
            <p><span className="serif">01</span> Find the event or fest and check its deadline.</p>
            <p><span className="serif">02</span> Register: free events confirm at once, paid ones wait for admin verification.</p>
            <p><span className="serif">03</span> Join a community so the next event reaches you.</p>
          </div>
        </div>
      </section>
    </>
  );
}
