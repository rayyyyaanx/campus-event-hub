import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { initials } from '../lib/format.js';

export default function SiteHeader() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!user) { setUnread(0); return; }
    let alive = true;
    import('../lib/api.js').then(({ api }) => api.get('/notifications'))
      .then((data) => { if (alive) setUnread(data.unread); })
      .catch(() => {});
    return () => { alive = false; };
  }, [user, location.pathname]);

  const dashboardPath = user?.role === 'super_admin'
    ? '/admin/domains'
    : user?.role === 'domain_admin'
      ? '/admin'
      : '/dashboard';

  const signOut = async () => {
    await logout();
    setOpen(false);
    navigate('/');
  };

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link to="/" className="wordmark" onClick={() => setOpen(false)}>
          <span className="wordmark__name">Campus Event Hub</span>
          <span className="wordmark__place">St. Joseph&rsquo;s University, Bengaluru</span>
        </Link>

        <nav className={`site-nav${open ? ' site-nav--open' : ''}`} aria-label="Main">
          <NavLink to="/events" end onClick={() => setOpen(false)}>Events</NavLink>
          <Link to="/#communities" onClick={() => setOpen(false)}>Communities</Link>
          <Link to="/events?type=paid" onClick={() => setOpen(false)}>Paid events</Link>
          <Link to="/#how-it-works" onClick={() => setOpen(false)}>How it works</Link>
          {user && <NavLink to={dashboardPath} onClick={() => setOpen(false)}>Dashboard</NavLink>}
          {!user && <Link className="nav-auth" to="/login" onClick={() => setOpen(false)}>Sign in</Link>}
          {!user && <Link className="nav-auth" to="/register" onClick={() => setOpen(false)}>Create account</Link>}
          {user && <button type="button" className="nav-auth nav-auth--button" onClick={signOut}>Sign out</button>}
        </nav>

        <div className="header-actions">
          {user ? (
            <>
              {unread > 0 && (
                <Link to={user.role === 'student' ? '/dashboard#notifications' : '/admin#notifications'} className="bell" aria-label={`${unread} unread notifications`}>
                  Alerts<span className="bell__count">{unread}</span>
                </Link>
              )}
              <Link to={dashboardPath} className="chip" title={`Signed in as ${user.name}`}>
                {initials(user.name)} · {user.role === 'student' ? 'Student' : user.role === 'domain_admin' ? 'Domain admin' : 'Super admin'}
              </Link>
              <button type="button" className="btn btn--secondary btn--sm" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn--secondary btn--sm">Sign in</Link>
              <Link to="/register" className="btn btn--sm">Create account</Link>
            </>
          )}
          <button
            type="button"
            className="btn btn--secondary btn--sm nav-toggle"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            Menu
          </button>
        </div>
      </div>
    </header>
  );
}
