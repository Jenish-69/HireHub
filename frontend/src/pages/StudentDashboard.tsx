import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, getResponseError } from '../auth/api';
import { useAuth } from '../auth/useAuth';
import './Dashboard.css';

type Application = {
  id: number;
  jobId: number;
  jobTitle: string;
  company: string;
  applicationStatus: string;
  appliedAt: string;
  resumeUrl: string;
};

const RECENT_APPLICATION_LIMIT = 5;
const applicationProgressStages = ['Applied', 'Under Review', 'Shortlisted', 'Interview', 'Accepted'];
const applicationStatusMessages: Record<string, string> = {
  applied: 'Your application has been submitted successfully.',
  'under review': 'Your application is under review.',
  shortlisted: 'Congratulations! Your application has been shortlisted.',
  rejected: 'Your application was not selected for this position.',
  interview: 'You have progressed to the interview stage.',
  accepted: 'Congratulations! You have been selected for this position.',
};

function formatAppliedAt(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(date);
}

function StudentDashboard() {
  const { user } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [withdrawingId, setWithdrawingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadApplications = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const response = await apiFetch('/api/applications');
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Could not load your applications.'));
      }
      const data: Application[] = await response.json();
      setApplications(data);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load your applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const applicationStats = useMemo(
    () => [
      { key: 'total', label: 'Total applications', count: applications.length },
      {
        key: 'pending',
        label: 'Pending applications',
        count: applications.filter(
          (application) => application.applicationStatus === 'Applied'
            || application.applicationStatus === 'Under Review',
        ).length,
      },
      {
        key: 'shortlisted',
        label: 'Shortlisted',
        count: applications.filter((application) => application.applicationStatus === 'Shortlisted').length,
      },
      {
        key: 'interview',
        label: 'Interview',
        count: applications.filter((application) => application.applicationStatus === 'Interview').length,
      },
      {
        key: 'accepted',
        label: 'Accepted',
        count: applications.filter((application) => application.applicationStatus === 'Accepted').length,
      },
      {
        key: 'rejected',
        label: 'Rejected',
        count: applications.filter((application) => application.applicationStatus === 'Rejected').length,
      },
    ],
    [applications],
  );

  const recentApplications = useMemo(
    () => [...applications]
      .sort((left, right) => new Date(right.appliedAt).getTime() - new Date(left.appliedAt).getTime())
      .slice(0, RECENT_APPLICATION_LIMIT),
    [applications],
  );

  const withdrawApplication = async (application: Application) => {
    if (!window.confirm(`Withdraw your application for ${application.jobTitle}?`)) return;

    setWithdrawingId(application.id);
    setError('');
    setFeedback('');
    try {
      const response = await apiFetch(`/api/applications/${application.id}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Could not withdraw this application.'));
      }
      setApplications((current) => current.filter((item) => item.id !== application.id));
      setFeedback(`Your application for ${application.jobTitle} was withdrawn.`);
    } catch (withdrawError) {
      setError(withdrawError instanceof Error ? withdrawError.message : 'Could not withdraw this application.');
    } finally {
      setWithdrawingId(null);
    }
  };

  return (
    <main className="dashboard-page student-dashboard">
      <header className="dashboard-header student-dashboard-header">
        <p className="dashboard-eyebrow">STUDENT WORKSPACE</p>
        <h1>Welcome back, {user?.fullName}</h1>
        <p>Keep track of your opportunities and what happens next.</p>
        <Link className="dashboard-primary-link" to="/jobs">Browse available jobs</Link>
      </header>

      <div className="dashboard-content">
        {error && applications.length > 0 && <p className="dashboard-error" role="alert">{error}</p>}
        {feedback && <p className="dashboard-success" role="status">{feedback}</p>}

        <section className="student-application-summary" aria-labelledby="student-summary-title">
          <div className="student-summary-heading">
            <p className="dashboard-eyebrow">APPLICATION OVERVIEW</p>
            <h2 id="student-summary-title">Your progress at a glance</h2>
          </div>
          <div className="dashboard-stat-grid student-stat-grid" aria-label="Application statistics">
            {applicationStats.map(({ key, label, count }) => (
              <div className={`dashboard-stat student-stat-card student-stat-${key}`} key={key}>
                <strong>{loading ? '—' : count}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="dashboard-panel" aria-labelledby="student-applications-title">
          <div className="dashboard-panel-heading">
            <div>
              <p className="dashboard-eyebrow">YOUR LATEST ACTIVITY</p>
              <h2 id="student-applications-title">Recently applied jobs</h2>
            </div>
            <Link className="dashboard-text-button" to="/jobs">Find another job</Link>
          </div>

          {loading ? (
            <p className="dashboard-muted" role="status">Loading your applications...</p>
          ) : error && applications.length === 0 ? (
            <div className="dashboard-empty-state">
              <h3>Applications could not be loaded</h3>
              <p>{error}</p>
              <button className="dashboard-primary-button" type="button" onClick={() => void loadApplications()}>
                Try again
              </button>
            </div>
          ) : applications.length === 0 ? (
            <div className="dashboard-empty-state">
              <h3>Your next opportunity is waiting</h3>
              <p>You have not applied to any jobs yet. Explore open roles and your application activity will appear here.</p>
              <Link className="dashboard-primary-link" to="/jobs">Explore jobs</Link>
            </div>
          ) : (
            <div className="student-application-list">
              {recentApplications.map((application) => {
                const status = application.applicationStatus?.trim() || 'Unknown status';
                const normalizedStatus = status.toLowerCase();
                const isRejected = normalizedStatus === 'rejected';
                const messageStatusClass = normalizedStatus === 'rejected'
                  ? 'is-rejected'
                  : normalizedStatus === 'accepted' || normalizedStatus === 'shortlisted'
                    ? 'is-positive'
                    : normalizedStatus === 'interview'
                      ? 'is-interview'
                      : normalizedStatus === 'under review' ? 'is-review' : '';
                const progressIndex = applicationProgressStages.findIndex(
                  (stage) => stage.toLowerCase() === normalizedStatus,
                );
                const statusMessage = applicationStatusMessages[normalizedStatus]
                  ?? 'Your application status is being updated.';

                return (
                  <article className={`student-application-card${isRejected ? ' is-rejected' : ''}`} key={application.id}>
                    <div className="student-application-mark" aria-hidden="true">
                      {application.company.charAt(0).toUpperCase()}
                    </div>
                    <div className="student-application-details">
                      <div className="student-application-heading">
                        <div>
                          <Link className="student-job-title" to={`/jobs/${application.jobId}`}>
                            {application.jobTitle}
                          </Link>
                          <p>{application.company}</p>
                        </div>
                        <span className={`student-status-badge status-${normalizedStatus.replace(/[^a-z0-9]+/g, '-') || 'unknown'}`}>
                          {status}
                        </span>
                      </div>
                      <div className="student-application-meta">
                        <span>Applied {formatAppliedAt(application.appliedAt)}</span>
                        <a href={application.resumeUrl} target="_blank" rel="noreferrer">View resume</a>
                      </div>
                      <p className={`student-application-status-message ${messageStatusClass}`} role="status">
                        {statusMessage}
                      </p>
                      <p className="student-application-current-stage">
                        Current stage: <strong>{status}</strong>
                      </p>
                      <ol
                        className={`student-application-progress${isRejected ? ' is-rejected' : ''}${normalizedStatus === 'accepted' ? ' is-accepted' : ''}`}
                        aria-label={`Application progress: ${status}`}
                      >
                        {applicationProgressStages.map((stage, index) => {
                          const isComplete = isRejected
                            ? index === 0
                            : progressIndex >= 0 && index < progressIndex;
                          const isCurrent = !isRejected && index === progressIndex;
                          return (
                            <li
                              className={[
                                'student-progress-stage',
                                isComplete ? 'is-complete' : '',
                                isCurrent ? 'is-current' : '',
                              ].filter(Boolean).join(' ')}
                              key={stage}
                              aria-current={isCurrent ? 'step' : undefined}
                            >
                              <span>{stage}</span>
                            </li>
                          );
                        })}
                      </ol>
                      <button
                        className="dashboard-text-button student-withdraw-button"
                        type="button"
                        disabled={withdrawingId === application.id}
                        onClick={() => void withdrawApplication(application)}
                      >
                        {withdrawingId === application.id ? 'Withdrawing...' : 'Withdraw application'}
                      </button>
                    </div>
                  </article>
                );
              })}
              {applications.length > RECENT_APPLICATION_LIMIT && (
                <Link className="dashboard-text-button student-all-applications-link" to="/applications">
                  View all {applications.length} applications
                </Link>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default StudentDashboard;
