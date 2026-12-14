import { useEffect, useState } from 'react';
import './Stats.css';

type Job = {
  company: string;
  jobType: string;
};

type PlatformStats = {
  jobs: number;
  companies: number;
  internships: number;
};

function Stats() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const loadStats = async () => {
      try {
        setLoading(true);
        setError('');
        const response = await fetch('/api/jobs', { signal: controller.signal });
        if (!response.ok) {
          throw new Error('Unable to load platform statistics.');
        }
        const jobs: Job[] = await response.json();
        if (!controller.signal.aborted) {
          setStats({
            jobs: jobs.length,
            companies: new Set(
              jobs.map((job) => job.company.trim().toLocaleLowerCase()).filter(Boolean),
            ).size,
            internships: jobs.filter((job) => job.jobType === 'Internship').length,
          });
        }
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load platform statistics.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void loadStats();
    return () => controller.abort();
  }, []);

  const value = (count: number | undefined) => (
    loading || error || count === undefined ? '—' : count.toLocaleString()
  );

  return (
    <div
      className="stats"
      role="region"
      aria-label="Live platform statistics"
      aria-busy={loading}
    >
      <div>
        <h2>{value(stats?.jobs)}</h2>
        <p>Live job listings</p>
      </div>

      <div>
        <h2>{value(stats?.companies)}</h2>
        <p>Companies hiring</p>
      </div>

      <div>
        <h2>{value(stats?.internships)}</h2>
        <p>Internships available</p>
      </div>
      {error && <p className="stats-error" role="alert">{error}</p>}
    </div>
  );
}

export default Stats;
