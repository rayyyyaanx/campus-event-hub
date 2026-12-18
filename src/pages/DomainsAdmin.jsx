import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog } from '@astryxdesign/core/Dialog';
import { api } from '../lib/api.js';
import { ErrorBlock, Loading } from '../components/StateBlock.jsx';

export default function DomainsAdmin() {
  const [domains, setDomains] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState({});
  const [confirm, setConfirm] = useState(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    api.get('/domains').then((data) => {
      setDomains(data.domains);
      setDraft(Object.fromEntries(data.domains.map((domain) => [domain.id, domain.admin?.id ?? ''])));
    }).catch((err) => setError(err.message));
    api.get('/admin/domain-admins').then((data) => setAdmins(data.admins)).catch(() => {});
  };

  useEffect(load, []);

  const assign = async () => {
    setSaving(true);
    try {
      const result = await api.patch(`/admin/domains/${confirm.id}/admin`, { adminId: Number(draft[confirm.id]) });
      setMessage(result.message);
      setConfirm(null);
      load();
    } catch (err) {
      setMessage(err.message);
      setConfirm(null);
    } finally {
      setSaving(false);
    }
  };

  if (error) return <div className="container" style={{ paddingBlock: '3rem' }}><ErrorBlock error={error} onRetry={load} /></div>;
  if (!domains) return <div className="container" style={{ paddingBlock: '3rem' }}><Loading rows={3} label="Loading domains" /></div>;

  return (
    <div className="container">
      <header className="page-head">
        <p className="xs muted">Super admin</p>
        <h1>Domains and their admins</h1>
        <p className="muted measure">
          Each domain has exactly one admin, who publishes its events and handles its payments and volunteers. Choosing a new admin moves the assignment; the previous admin loses access to that domain.
        </p>
      </header>

      {message && <p className="notice" role="status" style={{ marginBottom: 'var(--space-4)' }}>{message}</p>}

      <div className="btn-row" style={{ marginBottom: 'var(--space-4)' }}>
        <Link className="btn btn--secondary" to="/admin">Back to admin dashboard</Link>
      </div>

      <div className="panel panel--flush table-wrap">
        <table className="data">
          <thead>
            <tr><th>Domain</th><th>Events</th><th>Current admin</th><th>Assign admin</th><th /></tr>
          </thead>
          <tbody>
            {domains.map((domain) => {
              const changed = String(draft[domain.id] ?? '') !== String(domain.admin?.id ?? '');
              return (
                <tr key={domain.id}>
                  <td>
                    <p style={{ fontWeight: 500 }}>{domain.name}</p>
                    <p className="xs muted">{domain.blurb}</p>
                  </td>
                  <td className="small">{domain.eventCount}</td>
                  <td className="small">
                    {domain.admin ? (
                      <>
                        {domain.admin.name}
                        <p className="xs muted">manages {domain.name}</p>
                      </>
                    ) : (
                      <span className="muted">Unassigned</span>
                    )}
                  </td>
                  <td>
                    <label className="sr-only" htmlFor={`admin-${domain.id}`}>Admin for {domain.name}</label>
                    <select
                      id={`admin-${domain.id}`}
                      value={draft[domain.id] ?? ''}
                      onChange={(event) => setDraft({ ...draft, [domain.id]: event.target.value })}
                      style={{ padding: '0.45rem 0.6rem', border: '1px solid var(--line-strong)', borderRadius: 3, background: 'var(--paper)', minWidth: 200 }}
                    >
                      <option value="">Choose an admin</option>
                      {admins.map((admin) => (
                        <option key={admin.id} value={admin.id}>
                          {admin.name}{admin.domain_id && admin.domain_id !== domain.id ? ` (currently ${admin.domain_name})` : ''}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn--sm"
                      disabled={!changed || !draft[domain.id]}
                      onClick={() => setConfirm(domain)}
                    >
                      Save
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="xs muted" style={{ marginTop: 'var(--space-4)' }}>
        Admin assignments are stored with the domain. They never change on their own between page loads.
      </p>

      <Dialog isOpen={Boolean(confirm)} onOpenChange={(open) => !open && setConfirm(null)} width={440} purpose="required">
        <div className="stack">
          <h2 className="serif" style={{ fontSize: '1.4rem' }}>Assign this admin?</h2>
          <p className="small muted">
            {admins.find((admin) => String(admin.id) === String(draft[confirm?.id]))?.name ?? 'This account'} will manage {confirm?.name}
            {confirm?.admin ? `, replacing ${confirm.admin.name}` : ''}. Their own events and records stay where they are.
          </p>
          <div className="btn-row">
            <button type="button" className="btn" disabled={saving} onClick={assign}>Yes, assign</button>
            <button type="button" className="btn btn--secondary" onClick={() => setConfirm(null)}>Cancel</button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
