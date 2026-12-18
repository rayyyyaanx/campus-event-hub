import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useAuth } from '../context/AuthContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="auth">
      <aside className="auth__aside">
        <img src="/posters/hackday.jpg" alt="" />
        <div className="stack">
          <h2>Register once, then just show up.</h2>
          <p>A student account keeps your registrations, payment references and volunteer applications together, so you never have to hunt through screenshots again.</p>
          <p className="auth__quote">New accounts start empty. The seeded demo events stay open until their deadlines.</p>
        </div>
      </aside>

      <section className="auth__form">
        <div>
          <h1 style={{ fontSize: 'var(--text-3xl)' }}>Create a student account</h1>
          <p className="muted small" style={{ marginTop: 4 }}>Domain admins and the super admin are created by the university, not here.</p>
        </div>

        <form onSubmit={submit}>
          <TextInput label="Full name" value={form.name} onChange={(value) => setForm({ ...form, name: value })} isRequired />
          <TextInput label="Email" type="email" value={form.email} onChange={(value) => setForm({ ...form, email: value })} isRequired placeholder="you@campushub.demo" />
          <TextInput
            label="Password"
            type="password"
            value={form.password}
            onChange={(value) => setForm({ ...form, password: value })}
            isRequired
            description="At least 8 characters."
          />
          {error && <p className="notice notice--error" role="alert">{error}</p>}
          <button type="submit" className="btn" disabled={pending}>{pending ? 'Creating…' : 'Create account'}</button>
        </form>

        <p className="small muted">
          Already registered? <Link to="/login">Sign in</Link>.
        </p>
        <p className="xs muted">
          Demo note: accounts made here live in the demo database. This is not production authentication and the passwords protect nothing real.
        </p>
      </section>
    </div>
  );
}
