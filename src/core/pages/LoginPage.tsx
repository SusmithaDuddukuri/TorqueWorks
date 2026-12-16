import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Icon } from '../ui/Icon';
import { DEMO_EMAIL, DEMO_PASSWORD, useAuth } from '../auth';
import { useDocTitle } from '../hooks';

export function LoginPage() {
  useDocTitle('Sign in');
  const { user, login, loginDemo } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(DEMO_EMAIL);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (user) return <Navigate to="/" replace />;

  function submit(e: FormEvent) {
    e.preventDefault();
    const err = login(email, password);
    if (err) setError(err);
    else navigate('/', { replace: true });
  }

  return (
    <div className="login">
      <div className="login-card">
        <div className="brand login-brand">
          <span className="brand-mark">
            <Icon name="wrench" size={22} />
          </span>
          <span>
            TorqueWorks
            <small>Repair shop network operations</small>
          </span>
        </div>
        <h1>Sign in</h1>
        <form onSubmit={submit}>
          <div className="form-field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
          <button className="btn full" type="submit">
            Sign in
          </button>
        </form>
        <div className="demo-box">
          <p>
            Demo credentials: <code>{DEMO_EMAIL}</code> / <code>{DEMO_PASSWORD}</code>
          </p>
          <div className="row-gap wrap">
            {(['Operations Admin', 'Analyst', 'Field Engineer'] as const).map((r) => (
              <button
                key={r}
                className="btn btn-ghost"
                onClick={() => {
                  loginDemo(r);
                  navigate('/', { replace: true });
                }}
              >
                Continue as {r}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
