import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './FeaturedJobs.css';

type Job = {
  id: number;
  title: string;
  company: string;
  location: string;
  jobType: string;
};

function FeaturedJobs() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const loadFeaturedJobs = async () => {
      try {
        setLoading(true);
        setError('');
        const response = await fetch('/api/jobs', { signal: controller.signal });
        if (!response.ok) {
          throw new Error('Unable to load featured opportunities.');
        }
        const data: Job[] = await response.json();
        if (!controller.signal.aborted) setJobs(data.slice(0, 3));
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load featured opportunities.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void loadFeaturedJobs();
    return () => controller.abort();
  }, []);

  return (
    <section className="featured-jobs">
      <h2>Featured Jobs</h2>
      <p>Explore opportunities from top companies.</p>

      {loading ? (
        <p className="featured-jobs-state" role="status">Loading featured opportunities...</p>
      ) : error ? (
        <p className="featured-jobs-state" role="alert">{error}</p>
      ) : jobs.length === 0 ? (
        <p className="featured-jobs-state">No opportunities are available right now.</p>
      ) : (
        <div className="job-list">
          {jobs.map((job) => (
            <article className="job-card" key={job.id}>
              <h3>{job.title}</h3>
              <p>{job.company}</p>
              <p>{job.location} · {job.jobType}</p>
              <button type="button" onClick={() => navigate(`/jobs/${job.id}`)}>
                View Details
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default FeaturedJobs;
