import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import type { AuthResponse, UserRole } from '../auth/auth';
import { getResponseError } from '../auth/api';
import './Login.css';

type LoginErrors = {
  email?: string;
  password?: string;
};

function roleLandingPage(role: UserRole) {
  if (role === 'STUDENT') return '/dashboard/student';
  return role === 'RECRUITER' ? '/dashboard/recruiter' : '/dashboard/admin';
}

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, user } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={roleLandingPage(user.role)} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: LoginErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) nextErrors.password = 'Please enter your password.';
    setErrors(nextErrors);
    setServerError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Unable to sign in.'));
      }

      const auth: AuthResponse = await response.json();
      signIn(auth);
      const state = location.state as { from?: { pathname?: string } } | null;
      const returnPath = state?.from?.pathname;
      const destination =
        returnPath?.startsWith('/') && !returnPath.startsWith('//')
          ? returnPath
          : roleLandingPage(auth.user.role);
      navigate(destination, { replace: true });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="login-heading">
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
          <h1 id="login-heading">Welcome Back</h1>
          <p>Sign in to continue your career journey.</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="login-field">
            <label htmlFor="login-email">Email address</label>
            <input
              autoComplete="email"
              id="login-email"
              name="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'login-email-error' : undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                if (errors.email) setErrors((current) => ({ ...current, email: undefined }));
              }}
            />
            {errors.email && (
              <p className="login-error" id="login-email-error" role="alert">
                {errors.email}
              </p>
            )}
          </div>

          <div className="login-field">
            <label htmlFor="login-password">Password</label>
            <div className="login-password-wrap">
              <input
                autoComplete="current-password"
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (errors.password) setErrors((current) => ({ ...current, password: undefined }));
                }}
              />
              <button
                className="login-password-toggle"
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {errors.password && (
              <p className="login-error" id="login-password-error" role="alert">
                {errors.password}
              </p>
            )}
          </div>

          {serverError && <p className="login-error login-server-error" role="alert">{serverError}</p>}

          <button className="login-submit" type="submit" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="login-signup">
          Don&apos;t have an account? <Link to="/register">Create one</Link>
        </p>
      </section>
    </main>
  );
}

export default Login;
