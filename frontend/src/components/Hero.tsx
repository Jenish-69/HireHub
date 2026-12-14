import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import './Hero.css';

function Hero() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const searchJobs = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const search = query.trim();
    navigate(search ? `/jobs?search=${encodeURIComponent(search)}` : '/jobs');
  };

  return (
    <section className="home-hero">
      <h1>
        Find Your <span>Dream Job</span>
      </h1>

      <p>
        Discover exciting jobs and internships.
        Take the next step in your career with HireHub.
      </p>

      <form className="home-hero-search" onSubmit={searchJobs}>
        <input
          aria-label="Job title or keyword"
          type="search"
          placeholder="Job title or keyword"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />

        <button type="submit">Search Jobs</button>
      </form>
    </section>
  );
}

export default Hero;
