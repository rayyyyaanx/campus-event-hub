import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login, demoLogin } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [demoAdmins, setDemoAdmins] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/config')
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (active && data) setDemoAdmins(data.demoAdmins !== false); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const go = (user) => {
    if (next) navigate(next);
    else if (user.role === 'student') navigate('/dashboard');
    else if (user.role === 'domain_admin') navigate('/admin');
    else navigate('/admin/domains');
  };

  const submit = async (event) => {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      go(await login(email, password));
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  const demo = async (role, domainId) => {
    setPending(true);
    setError('');
    try {
      go(await demoLogin(role, domainId));
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="auth">
      <aside className="auth__aside">
        <img src="/posters/open-mic.jpg" alt="" />
        <div className="stack">
          <h2>The whole campus, one sign-in.</h2>
          <p>Students see their registrations, payments and volunteer applications. Domain admins run their own calendar. The super admin oversees every domain.</p>
          <p className="auth__quote">Three roles, one account. Nothing is shared between domains that should not be.</p>
        </div>
      </aside>

      <section className="auth__form">
        <div>
          <h1 style={{ fontSize: 'var(--text-3xl)' }}>Sign in</h1>
          <p className="muted small" style={{ marginTop: 4 }}>Use your college email address.</p>
        </div>

        <form onSubmit={submit}>
          <TextInput label="Email" type="email" value={email} onChange={setEmail} isRequired placeholder="you@campushub.demo" />
          <TextInput label="Password" type="password" value={password} onChange={setPassword} isRequired />
          {error && <p className="notice notice--error" role="alert">{error}</p>}
          <button type="submit" className="btn" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
        </form>

        <p className="small muted">
          No account yet? <Link to="/register">Create one</Link>.
        </p>

        <div className="panel stack" style={{ gap: 'var(--space-3)' }}>
          <div>
            <p className="small" style={{ fontWeight: 500 }}>Demo accounts</p>
            <p className="xs muted">
              {demoAdmins
                ? 'This is a project demo, so three seeded accounts are one click away. Every account uses the password demo1234.'
                : 'The student demo account is one click away. Admin accounts sign in with their own email and password.'}
            </p>
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn--secondary btn--sm" disabled={pending} onClick={() => demo('student')}>Student</button>
            {demoAdmins && (
              <>
                <button type="button" className="btn btn--secondary btn--sm" disabled={pending} onClick={() => demo('domain_admin', 1)}>NSS domain admin</button>
                <button type="button" className="btn btn--secondary btn--sm" disabled={pending} onClick={() => demo('super_admin')}>Super admin</button>
              </>
            )}
          </div>
          <p className="xs muted">
            {demoAdmins
              ? 'Student demo: Aarav Nayak · NSS admin demo: Deepa Shetty · Super admin demo: Priya Raghavan. These people are fictional.'
              : 'Student demo: Aarav Nayak. These people are fictional.'}
          </p>
        </div>
      </section>
    </div>
  );
}
