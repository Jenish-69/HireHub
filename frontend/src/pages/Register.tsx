import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import type { AuthResponse, UserRole } from '../auth/auth';
import { getResponseError } from '../auth/api';
import './Login.css';

function Register() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Exclude<UserRole, 'ADMIN'>>('STUDENT');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, password, role }),
      });
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Unable to create your account.'));
      }

      const auth: AuthResponse = await response.json();
      signIn(auth);
      navigate(role === 'STUDENT' ? '/dashboard/student' : '/dashboard/recruiter', { replace: true });
    } catch (registrationError) {
      setError(
        registrationError instanceof Error
          ? registrationError.message
          : 'Unable to create your account.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="register-heading">
        <Link className="login-brand" to="/" aria-label="HireHub home">
          <span className="login-brand-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M4 8.5h16v11H4z" />
              <path d="M9 8.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v2.5M4 12h16M10 12v2h4v-2" />
            </svg>
          </span>
          <span>Hire<span className="login-brand-accent">Hub</span></span>
        </Link>

        <div className="login-heading">
          <h1 id="register-heading">Create your account</h1>
          <p>Join HireHub and find your next opportunity.</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="login-field">
            <label htmlFor="register-name">Full name</label>
            <input
              autoComplete="name"
              id="register-name"
              maxLength={150}
              required
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </div>
          <div className="login-field">
            <label htmlFor="register-email">Email address</label>
            <input
              autoComplete="email"
              id="register-email"
              maxLength={254}
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="login-field">
            <label htmlFor="register-role">Account type</label>
            <select
              id="register-role"
              value={role}
              onChange={(event) => {
                if (event.target.value === 'STUDENT' || event.target.value === 'RECRUITER') {
                  setRole(event.target.value);
                }
              }}
            >
              <option value="STUDENT">Student</option>
              <option value="RECRUITER">Recruiter</option>
            </select>
          </div>
          <div className="login-field">
            <label htmlFor="register-password">Password</label>
            <input
              autoComplete="new-password"
              id="register-password"
              maxLength={72}
              minLength={10}
              required
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby="register-password-help"
            />
            <p className="login-help" id="register-password-help">
              Use at least 10 characters.
            </p>
          </div>
          {error && <p className="login-error login-server-error" role="alert">{error}</p>}
          <button className="login-submit" type="submit" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="login-signup">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}

export default Register;
