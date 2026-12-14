import { Link } from 'react-router-dom';
import './Footer.css';

function Footer() {
  return (
    <footer className="footer">
      <h2>HireHub</h2>

      <p>
        Connecting talent with opportunities.
      </p>

      <nav aria-label="Footer navigation">
        <Link to="/">Home</Link>
        <Link to="/jobs">Jobs</Link>
        <Link to="/login">Sign in</Link>
        <Link to="/register">Create account</Link>
      </nav>

      <p className="copyright">
        © 2026 HireHub. All rights reserved.
      </p>
    </footer>
  );
}

export default Footer;
