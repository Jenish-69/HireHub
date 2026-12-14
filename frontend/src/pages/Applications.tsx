import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { apiFetch, getResponseError } from '../auth/api';
import type { UserRole } from '../auth/auth';
import './Applications.css';

type ApplicationStatus = 'Applied' | 'Under Review' | 'Shortlisted' | 'Rejected';
type StatusFilter = 'All statuses' | ApplicationStatus;

type Application = {
  id: number;
  applicantName: string;
  applicantEmail: string;
  resumeUrl: string;
  coverLetter: string | null;
  jobId: number;
  jobTitle: string;
  company: string;
  applicationStatus: ApplicationStatus;
  appliedAt: string;
};

const statusFilters: StatusFilter[] = [
  'All statuses',
  'Applied',
  'Under Review',
  'Shortlisted',
  'Rejected',
];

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

function ApplicationCard({
  application,
  role,
  busy,
  onStatusChange,
  onDelete,
}: {
  application: Application;
  role: UserRole;
  busy: boolean;
  onStatusChange: (application: Application, status: ApplicationStatus) => void;
  onDelete: (application: Application) => void;
}) {
  const statusClass = application.applicationStatus.toLowerCase().replaceAll(' ', '-');

  return (
    <article className="application-card">
      <div className="application-company-mark" aria-hidden="true">
        {application.company.charAt(0).toUpperCase()}
      </div>
      <div className="application-card-content">
        <div className="application-card-heading">
          <div>
            <h2>{application.jobTitle}</h2>
            <p className="application-company">{application.company}</p>
            <p className="application-applicant">
              {application.applicantName} · {application.applicantEmail}
            </p>
          </div>
          <span className={`application-status application-status-${statusClass}`}>
            {application.applicationStatus}
          </span>
        </div>
        <p className="application-date">
          <span>Applied on</span> {formatAppliedAt(application.appliedAt)}
        </p>
        <div className="application-resources">
          <a href={application.resumeUrl} target="_blank" rel="noreferrer">
            View resume
          </a>
          {application.coverLetter && (
            <details>
              <summary>Cover letter</summary>
              <p>{application.coverLetter}</p>
            </details>
          )}
        </div>
        <div className="application-management-actions">
          {role === 'STUDENT' ? (
            <button
              className="application-withdraw-button"
              type="button"
              disabled={busy}
              onClick={() => onDelete(application)}
            >
              Withdraw application
            </button>
          ) : (
            <label>
              Status
              <select
                disabled={busy}
                value={application.applicationStatus}
                onChange={(event) => {
                  const nextStatus = statusFilters.find((status) => status === event.target.value);
                  if (nextStatus && nextStatus !== 'All statuses') {
                    onStatusChange(application, nextStatus);
                  }
                }}
              >
                {statusFilters.filter((status) => status !== 'All statuses').map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </label>
          )}
          {role === 'ADMIN' && (
            <button
              className="application-withdraw-button"
              type="button"
              disabled={busy}
              onClick={() => onDelete(application)}
            >
              Delete application
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function Applications() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [activeFilter, setActiveFilter] = useState<StatusFilter>('All statuses');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyApplicationId, setBusyApplicationId] = useState<number | null>(null);

  useEffect(() => {
    const fetchApplications = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await apiFetch('/api/applications');
        if (!response.ok) {
          throw new Error('Unable to fetch applications from the server.');
        }

        const data: Application[] = await response.json();
        setApplications(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong.');
      } finally {
        setLoading(false);
      }
    };

    fetchApplications();
  }, []);

  const filteredApplications = useMemo(
    () => applications.filter(
      (application) =>
        activeFilter === 'All statuses' || application.applicationStatus === activeFilter,
    ),
    [applications, activeFilter],
  );

  const changeStatus = async (application: Application, applicationStatus: ApplicationStatus) => {
    setBusyApplicationId(application.id);
    setError('');
    try {
      const response = await apiFetch(`/api/applications/${application.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationStatus }),
      });
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Could not update application status.'));
      }
      setApplications((current) => current.map((item) =>
        item.id === application.id ? { ...item, applicationStatus } : item,
      ));
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not update application status.');
    } finally {
      setBusyApplicationId(null);
    }
  };

  const deleteApplication = async (application: Application) => {
    const actionLabel = user?.role === 'STUDENT' ? 'withdraw this application' : 'delete this application';
    if (!window.confirm(`Are you sure you want to ${actionLabel}?`)) return;

    setBusyApplicationId(application.id);
    setError('');
    try {
      const response = await apiFetch(`/api/applications/${application.id}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Could not remove this application.'));
      }
      setApplications((current) => current.filter((item) => item.id !== application.id));
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not remove this application.');
    } finally {
      setBusyApplicationId(null);
    }
  };

  return (
    <main className="applications-page">
      <header className="applications-header">
        <p className="applications-eyebrow">
          {user?.role === 'ADMIN' ? 'PLATFORM MANAGEMENT' : 'YOUR CAREER DASHBOARD'}
        </p>
        <h1>
          {user?.role === 'ADMIN'
            ? 'Platform Applications'
            : user?.role === 'RECRUITER'
              ? 'Applications for Your Jobs'
              : 'My Applications'}
        </h1>
        <p className="applications-description">
          {user?.role === 'STUDENT'
            ? 'Track and manage your job applications.'
            : 'Review applications within your authorized scope.'}
        </p>
      </header>

      <section className="applications-content" aria-label="Your job applications">
        {error && <p className="applications-error" role="alert">{error}</p>}
        <div className="applications-toolbar">
          <div>
            <h2>Application activity</h2>
            <p>
              {filteredApplications.length}{' '}
              {filteredApplications.length === 1 ? 'application' : 'applications'}
            </p>
          </div>
          <div className="applications-filters" aria-label="Filter applications by status">
            {statusFilters.map((filter) => (
              <button
                className={`application-filter${activeFilter === filter ? ' is-active' : ''}`}
                key={filter}
                type="button"
                aria-pressed={activeFilter === filter}
                onClick={() => setActiveFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="applications-empty" role="status">
            <h3>Loading applications...</h3>
            <p>Please wait while we retrieve your application activity.</p>
          </div>
        ) : error ? (
          <div className="applications-empty" role="alert">
            <h3>Couldn't load applications</h3>
            <p>{error}</p>
          </div>
        ) : filteredApplications.length > 0 ? (
          <div className="applications-list">
            {filteredApplications.map((application) => (
              <ApplicationCard
                application={application}
                busy={busyApplicationId === application.id}
                key={application.id}
                role={user?.role ?? 'STUDENT'}
                onStatusChange={(item, status) => void changeStatus(item, status)}
                onDelete={(item) => void deleteApplication(item)}
              />
            ))}
          </div>
        ) : (
          <div className="applications-empty">
            <h3>
              {applications.length === 0
                ? 'No applications yet'
                : 'No applications in this status'}
            </h3>
            <p>
              {applications.length === 0
                ? 'Explore available opportunities and apply to get started.'
                : 'Choose another filter to see your applications.'}
            </p>
            {applications.length === 0 && (
              <button
                className="applications-browse-button"
                type="button"
                onClick={() => navigate('/jobs')}
              >
                Browse jobs
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

export default Applications;
