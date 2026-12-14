import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, getResponseError } from '../auth/api';
import { useAuth } from '../auth/useAuth';
import type { User, UserRole } from '../auth/auth';
import './Dashboard.css';

type Job = {
  id: number;
  title: string;
  company: string;
  location: string;
};

type Application = {
  id: number;
  jobId: number;
  applicantName: string;
  applicantEmail: string;
  jobTitle: string;
  company: string;
  applicationStatus: string;
};

function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyKey, setBusyKey] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setLoadError('');
      const [usersResponse, jobsResponse, applicationsResponse] = await Promise.all([
        apiFetch('/api/admin/users'),
        apiFetch('/api/jobs/mine'),
        apiFetch('/api/applications'),
      ]);
      const responses = [usersResponse, jobsResponse, applicationsResponse];
      const failedResponse = responses.find((response) => !response.ok);
      if (failedResponse) {
        throw new Error(await getResponseError(failedResponse, 'Unable to load platform data.'));
      }

      const userData: User[] = await usersResponse.json();
      const jobData: Job[] = await jobsResponse.json();
      const applicationData: Application[] = await applicationsResponse.json();
      setUsers(userData);
      setJobs(jobData);
      setApplications(applicationData);
    } catch (loadError) {
      setLoadError(loadError instanceof Error ? loadError.message : 'Unable to load platform data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const studentCount = useMemo(
    () => users.filter((target) => target.role === 'STUDENT').length,
    [users],
  );
  const recruiterCount = useMemo(
    () => users.filter((target) => target.role === 'RECRUITER').length,
    [users],
  );
  const applicationCountsByJob = useMemo(() => {
    const counts = new Map<number, number>();
    for (const application of applications) {
      counts.set(application.jobId, (counts.get(application.jobId) ?? 0) + 1);
    }
    return counts;
  }, [applications]);

  const updateRole = async (target: User, role: UserRole) => {
    if (role === target.role) return;
    if (!window.confirm(
      `Change ${target.fullName}'s role from ${target.role.toLowerCase()} to ${role.toLowerCase()}? This changes their access and revokes their current session.`,
    )) {
      return;
    }
    setBusyKey(`user-${target.id}`);
    setError('');
    setFeedback('');
    try {
      const response = await apiFetch(`/api/admin/users/${target.id}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Could not update this account role.'));
      }
      setUsers((current) => current.map((item) => item.id === target.id ? { ...item, role } : item));
      setFeedback(`Updated ${target.fullName}'s role to ${role.toLowerCase()}.`);
    } catch (roleError) {
      setError(roleError instanceof Error ? roleError.message : 'Could not update this account role.');
    } finally {
      setBusyKey('');
    }
  };

  const deleteUser = async (target: User) => {
    if (!window.confirm(`Delete the account for ${target.fullName}? Existing jobs and applications will remain on the platform.`)) {
      return;
    }
    setBusyKey(`user-${target.id}`);
    setError('');
    setFeedback('');
    try {
      const response = await apiFetch(`/api/admin/users/${target.id}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Could not delete this account.'));
      }
      setUsers((current) => current.filter((item) => item.id !== target.id));
      setFeedback(`Deleted ${target.fullName}'s account.`);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete this account.');
    } finally {
      setBusyKey('');
    }
  };

  const deleteJob = async (job: Job) => {
    if (!window.confirm(`Delete "${job.title}"? Listings with applications are protected from deletion.`)) {
      return;
    }
    setBusyKey(`job-${job.id}`);
    setError('');
    setFeedback('');
    try {
      const response = await apiFetch(`/api/jobs/${job.id}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Could not delete this job.'));
      }
      setJobs((current) => current.filter((item) => item.id !== job.id));
      setFeedback(`Deleted "${job.title}".`);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete this job.');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <p className="dashboard-eyebrow">PLATFORM ADMINISTRATION</p>
        <h1>HireHub dashboard</h1>
        <p>Manage accounts, job listings, and submitted applications.</p>
        <nav className="admin-dashboard-links" aria-label="Admin dashboard navigation">
          <Link className="dashboard-secondary-link" to="/dashboard/admin/analytics">View platform analytics</Link>
          <Link className="dashboard-secondary-link" to="/dashboard/jobs">Create or manage job listings</Link>
          <Link className="dashboard-secondary-link" to="/applications">Review all applications</Link>
        </nav>
      </header>

      <div className="dashboard-content admin-dashboard">
        {error && <p className="dashboard-error" role="alert">{error}</p>}
        {feedback && <p className="dashboard-success" role="status">{feedback}</p>}
        {loadError && (
          <div className="dashboard-empty-state" role="alert">
            <h3>Platform data could not be loaded</h3>
            <p>{loadError}</p>
            <button className="dashboard-primary-button" type="button" onClick={() => void loadDashboard()}>
              Try again
            </button>
          </div>
        )}

        <section className="dashboard-stat-grid admin-stat-grid" aria-label="Platform totals">
          <div className="dashboard-stat admin-stat-students">
            <strong>{loading || loadError ? '—' : studentCount}</strong>
            <span>Students</span>
          </div>
          <div className="dashboard-stat admin-stat-recruiters">
            <strong>{loading || loadError ? '—' : recruiterCount}</strong>
            <span>Recruiters</span>
          </div>
          <div className="dashboard-stat admin-stat-jobs">
            <strong>{loading || loadError ? '—' : jobs.length}</strong>
            <span>Job listings</span>
          </div>
          <div className="dashboard-stat admin-stat-applications">
            <strong>{loading || loadError ? '—' : applications.length}</strong>
            <span>Applications</span>
          </div>
        </section>

        <section className="dashboard-panel" aria-labelledby="accounts-title">
          <div className="dashboard-panel-heading">
            <div>
              <p className="dashboard-eyebrow">ACCOUNT ACCESS</p>
              <h2 id="accounts-title">Platform users</h2>
            </div>
          </div>
          {loading ? (
            <p className="dashboard-muted" role="status">Loading users...</p>
          ) : loadError ? (
            <p className="dashboard-muted">User data is unavailable until the dashboard can reload.</p>
          ) : users.length === 0 ? (
            <div className="dashboard-empty-state">
              <h3>No registered users</h3>
              <p>Accounts will appear here when students and recruiters register.</p>
            </div>
          ) : (
            <div className="dashboard-table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr><th>Name</th><th>Role</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {users.map((target) => (
                    <tr key={target.id}>
                      <td><strong>{target.fullName}</strong><small>{target.email}</small></td>
                      <td>
                        <select
                          className="dashboard-select"
                          aria-label={`Role for ${target.fullName}`}
                          disabled={target.id === currentUser?.id || busyKey === `user-${target.id}`}
                          value={target.role}
                          onChange={(event) => {
                            const nextRole = event.target.value;
                            if (nextRole === 'STUDENT' || nextRole === 'RECRUITER' || nextRole === 'ADMIN') {
                              void updateRole(target, nextRole);
                            }
                          }}
                        >
                          <option value="STUDENT">Student</option>
                          <option value="RECRUITER">Recruiter</option>
                          <option value="ADMIN">Admin</option>
                        </select>
                      </td>
                      <td>
                        <button
                          className="dashboard-danger-button"
                          type="button"
                          disabled={target.id === currentUser?.id || busyKey === `user-${target.id}`}
                          onClick={() => void deleteUser(target)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="dashboard-panel" aria-labelledby="jobs-title">
          <div className="dashboard-panel-heading">
            <div>
              <p className="dashboard-eyebrow">OPPORTUNITIES</p>
              <h2 id="jobs-title">Job listings</h2>
            </div>
          </div>
          {loading ? (
            <p className="dashboard-muted" role="status">Loading jobs...</p>
          ) : loadError ? (
            <p className="dashboard-muted">Job data is unavailable until the dashboard can reload.</p>
          ) : jobs.length === 0 ? (
            <div className="dashboard-empty-state">
              <h3>No job listings</h3>
              <p>New platform opportunities will appear here after they are posted.</p>
            </div>
          ) : (
            <div className="dashboard-table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr><th>Role</th><th>Company</th><th>Location</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {jobs.map((job) => (
                    <tr key={job.id}>
                      <td>
                        <strong>{job.title}</strong>
                        <small>
                          {applicationCountsByJob.get(job.id) ?? 0}{' '}
                          {(applicationCountsByJob.get(job.id) ?? 0) === 1 ? 'application' : 'applications'}
                        </small>
                      </td>
                      <td>{job.company}</td>
                      <td>{job.location}</td>
                      <td>
                        <button
                          className="dashboard-danger-button"
                          type="button"
                          disabled={busyKey === `job-${job.id}`}
                          onClick={() => void deleteJob(job)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default AdminDashboard;
