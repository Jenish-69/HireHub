import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import './Navbar.css';

function Navbar() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [logoutError, setLogoutError] = useState('');

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await signOut();
      navigate('/', { replace: true });
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Unable to sign out.');
      navigate('/', { replace: true });
    }
  };

  return (
    <>
      <nav className="site-nav">
        <Link className="site-nav-brand" to="/">HireHub</Link>
        <div className="site-nav-links">
          <Link to="/">Home</Link>
          <Link to="/jobs">Find Jobs</Link>
          {user?.role === 'STUDENT' && <Link to="/dashboard/student">Student dashboard</Link>}
          {user?.role === 'RECRUITER' && <Link to="/dashboard/recruiter">Recruiter dashboard</Link>}
          {user?.role === 'ADMIN' && (
            <>
              <Link to="/dashboard/admin">Admin dashboard</Link>
              <Link to="/dashboard/admin/analytics">Analytics</Link>
            </>
          )}
        </div>
        <div className="site-nav-actions">
          {user ? (
            <>
              <span className="site-nav-user">
                {user.fullName} <small>{user.role.toLowerCase()}</small>
              </span>
              <button type="button" onClick={handleLogout}>Sign out</button>
            </>
          ) : (
            <>
              <Link to="/login">Sign in</Link>
              <Link className="site-nav-register" to="/register">Create account</Link>
            </>
          )}
        </div>
      </nav>
      {logoutError && <p className="site-nav-error" role="alert">{logoutError}</p>}
    </>
  );
}

export default Navbar;
