import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import EventRow from '../components/EventRow.jsx';
import { ErrorBlock, Empty, Loading } from '../components/StateBlock.jsx';
import { fmtLongDate } from '../lib/format.js';

const domains = [
  { slug: 'nss', name: 'NSS' },
  { slug: 'ncc', name: 'NCC' },
  { slug: 'cultural', name: 'Cultural' },
  { slug: 'sports', name: 'Sports' },
  { slug: 'technical', name: 'Technical' },
];

export default function Events() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [events, setEvents] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [error, setError] = useState('');

  const domain = params.get('domain') ?? '';
  const type = params.get('type') ?? '';
  const from = params.get('from') ?? '';
  const availability = params.get('availability') ?? '';
  const scope = params.get('scope') ?? '';
  const activeQuery = params.get('q') ?? '';

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const handle = setTimeout(() => {
      if (query !== activeQuery) update('q', query.trim());
    }, 320);
    return () => clearTimeout(handle);
  }, [query, activeQuery]);

  useEffect(() => {
    let alive = true;
    setEvents(null);
    setError('');
    const search = new URLSearchParams();
    if (activeQuery) search.set('q', activeQuery);
    if (domain) search.set('domain', domain);
    if (type) search.set('type', type);
    if (from) search.set('from', from);
    if (availability) search.set('availability', availability);
    if (scope) search.set('scope', scope);
    api.get(`/events${search.toString() ? `?${search}` : ''}`)
      .then((data) => { if (alive) setEvents(data.events); })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [activeQuery, domain, type, from, availability, scope]);

  const filterCount = useMemo(
    () => [activeQuery, domain, type, from, availability, scope].filter(Boolean).length,
    [activeQuery, domain, type, from, availability, scope],
  );

  return (
    <div className="container">
      <header className="page-head">
        <h1>Events</h1>
        <p className="muted measure">
          Every published event from the five domains. Deadlines are shown in Bengaluru time and are enforced when you register.
        </p>
      </header>

      <nav className="scope-tabs" aria-label="Event format">
        <Link className="scope-tab" to="/events" aria-current={!scope && !domain && !type && !activeQuery && !from && !availability ? 'true' : 'false'}>All events</Link>
        <Link className="scope-tab" to="/events?scope=inter_college" aria-current={scope === 'inter_college' ? 'true' : 'false'}>Inter-college fests</Link>
        <Link className="scope-tab" to="/events?scope=campus" aria-current={scope === 'campus' ? 'true' : 'false'}>Campus events</Link>
      </nav>
      <button type="button" className="btn btn--secondary filters-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((value) => !value)}>
        {filtersOpen ? 'Hide filters' : `Filters${filterCount ? ` (${filterCount})` : ''}`}
      </button>
      <div className={`panel filter-panel${filtersOpen ? ' is-open' : ''}`} style={{ marginBottom: 'var(--space-5)' }}>
        <div className="filter-grid">
          <div className="field">
            <label htmlFor="search">Search</label>
            <input
              id="search"
              type="search"
              value={query}
              placeholder="Event, venue or keyword"
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="domain">Domain</label>
            <select id="domain" value={domain} onChange={(event) => update('domain', event.target.value)}>
              <option value="">All domains</option>
              {domains.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="type">Fee</label>
            <select id="type" value={type} onChange={(event) => update('type', event.target.value)}>
              <option value="">Free and paid</option>
              <option value="free">Free</option>
              <option value="paid">Paid</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="from">From</label>
            <input id="from" type="date" value={from} onChange={(event) => update('from', event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="availability">Seats</label>
            <select id="availability" value={availability} onChange={(event) => update('availability', event.target.value)}>
              <option value="">Any state</option>
              <option value="open">Seats available</option>
              <option value="waitlist">Waitlist open</option>
              <option value="closed">Registration closed</option>
            </select>
          </div>
        </div>
        {filterCount > 0 && (
          <div className="btn-row" style={{ marginTop: 'var(--space-4)' }}>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setQuery(''); setParams(new URLSearchParams(), { replace: true }); }}>
              Clear {filterCount} {filterCount === 1 ? 'filter' : 'filters'}
            </button>
          </div>
        )}
      </div>

      {error && <ErrorBlock error={error} onRetry={() => setParams(new URLSearchParams(params), { replace: true })} />}
      {!events && !error && <Loading rows={4} label="Loading events" />}

      {events && (
        <>
          <p className="muted small" style={{ marginBottom: 'var(--space-3)' }}>
            {events.length} {events.length === 1 ? 'event' : 'events'}
          </p>
          {events.length === 0 ? (
            <Empty title="No events match those filters">
              Try a different domain, widen the date, or clear the search.
            </Empty>
          ) : (
            <div className="event-list">
              {events.map((event) => <EventRow key={event.id} event={event} />)}
            </div>
          )}
        </>
      )}

      {events && events.length > 0 && (
        <p className="xs muted" style={{ marginTop: 'var(--space-5)' }}>
          Listing generated {fmtLongDate(new Date().toISOString())} · demo data
        </p>
      )}
    </div>
  );
}
