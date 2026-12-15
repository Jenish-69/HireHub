import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch, getResponseError } from '../auth/api';
import './AdminApplicationDetails.css';

type ApplicationDetailsData = {
  id: number;
  applicantName: string;
  applicantEmail: string;
  resumeUrl: string | null;
  coverLetter: string | null;
  applicationStatus: string | null;
  appliedAt: string | null;
  jobTitle: string;
  company: string;
};

type ApplicationStatusResponse = {
  applicationStatus: string;
};

const editableApplicationStatuses = [
  'Applied',
  'Shortlisted',
  'Rejected',
  'Interview',
  'Accepted',
];

function formatAppliedAt(value: string | null) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function getResumeHref(value: string | null) {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function AdminApplicationDetails() {
  const { id } = useParams();
  const [application, setApplication] = useState<ApplicationDetailsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [statusFeedback, setStatusFeedback] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    const loadApplication = async () => {
      if (!id || !/^\d+$/.test(id)) {
        setError('This application could not be found.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');
        const response = await apiFetch(`/api/admin/applications/${id}`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(await getResponseError(response, 'Could not load application details.'));
        }
        const data: ApplicationDetailsData = await response.json();
        if (!controller.signal.aborted) {
          setApplication(data);
          setSelectedStatus(data.applicationStatus ?? '');
          setStatusError('');
          setStatusFeedback('');
        }
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load application details.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    setApplication(null);
    void loadApplication();
    return () => controller.abort();
  }, [id, refreshKey]);

  const resumeHref = getResumeHref(application?.resumeUrl ?? null);
  const coverLetter = application?.coverLetter?.trim();

  const saveApplicationStatus = async () => {
    if (!application || !selectedStatus || savingStatus || selectedStatus === application.applicationStatus) return;
    if (!window.confirm(
      `Change the application status from "${application.applicationStatus || 'Unknown status'}" to "${selectedStatus}"?`,
    )) {
      return;
    }

    setSavingStatus(true);
    setStatusError('');
    setStatusFeedback('');
    try {
      const response = await apiFetch(`/api/applications/${application.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationStatus: selectedStatus }),
      });
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Could not update the application status.'));
      }
      const updated: ApplicationStatusResponse = await response.json();
      setApplication((current) => current
        ? { ...current, applicationStatus: updated.applicationStatus }
        : current);
      setSelectedStatus(updated.applicationStatus);
      setStatusFeedback(`Application status updated to ${updated.applicationStatus}.`);
    } catch (saveError) {
      setStatusError(saveError instanceof Error ? saveError.message : 'Could not update the application status.');
    } finally {
      setSavingStatus(false);
    }
  };

  return (
    <main className="dashboard-page admin-application-page">
      <header className="dashboard-header admin-application-header">
        <p className="dashboard-eyebrow">APPLICATION REVIEW</p>
        <h1>Application details</h1>
        <p>Review the candidate information and submitted documents.</p>
        <Link className="analytics-back-link" to="/dashboard/admin/analytics">
          Back to analytics
        </Link>
      </header>

      <div className="dashboard-content admin-application-content">
        {loading ? (
          <div className="analytics-state" role="status">
            <span className="analytics-loader" aria-hidden="true" />
            <h2>Loading application</h2>
            <p>Retrieving the submitted application details.</p>
          </div>
        ) : error ? (
          <div className="analytics-state analytics-error-state" role="alert">
            <h2>Application details are unavailable</h2>
            <p>{error}</p>
            <button
              className="dashboard-primary-button"
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
            >
              Try again
            </button>
          </div>
        ) : application ? (
          <article className="dashboard-panel admin-application-card">
            <section aria-labelledby="candidate-heading">
              <div className="admin-application-heading">
                <div>
                  <p className="dashboard-eyebrow">CANDIDATE</p>
                  <h2 id="candidate-heading">{application.applicantName || 'Name unavailable'}</h2>
                </div>
                <span className={`admin-application-status status-${(application.applicationStatus || 'unknown')
                  .toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
                  {application.applicationStatus || 'Unknown status'}
                </span>
              </div>

              <dl className="admin-application-details-grid">
                <div>
                  <dt>Email address</dt>
                  <dd>{application.applicantEmail || 'Email unavailable'}</dd>
                </div>
                <div>
                  <dt>Job title</dt>
                  <dd>{application.jobTitle || 'Job title unavailable'}</dd>
                </div>
                <div>
                  <dt>Company</dt>
                  <dd>{application.company || 'Company unavailable'}</dd>
                </div>
                <div>
                  <dt>Submitted</dt>
                  <dd>{formatAppliedAt(application.appliedAt)}</dd>
                </div>
              </dl>
            </section>

            <section className="admin-application-document" aria-labelledby="application-status-heading">
              <div>
                <p className="dashboard-eyebrow">APPLICATION MANAGEMENT</p>
                <h2 id="application-status-heading">Update application status</h2>
              </div>
              <p className="admin-application-current-status">
                Current status: <strong>{application.applicationStatus || 'Unknown status'}</strong>
              </p>
              <div className="admin-application-status-form">
                <label htmlFor="admin-application-status">New status</label>
                <select
                  id="admin-application-status"
                  disabled={savingStatus}
                  value={selectedStatus}
                  onChange={(event) => {
                    setSelectedStatus(event.target.value);
                    setStatusError('');
                    setStatusFeedback('');
                  }}
                >
                  {!selectedStatus && <option value="" disabled>Select a status</option>}
                  {application.applicationStatus
                    && !editableApplicationStatuses.includes(application.applicationStatus)
                    && <option value={application.applicationStatus}>{application.applicationStatus} (legacy)</option>}
                  {editableApplicationStatuses.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
                <button
                  className="dashboard-primary-button"
                  type="button"
                  disabled={savingStatus || !selectedStatus || selectedStatus === application.applicationStatus}
                  onClick={() => void saveApplicationStatus()}
                >
                  {savingStatus ? 'Saving status...' : 'Save status'}
                </button>
              </div>
              {statusError && <p className="admin-application-status-error" role="alert">{statusError}</p>}
              {statusFeedback && <p className="admin-application-status-success" role="status">{statusFeedback}</p>}
            </section>

            <section className="admin-application-document" aria-labelledby="resume-heading">
              <div>
                <p className="dashboard-eyebrow">DOCUMENT</p>
                <h2 id="resume-heading">Resume</h2>
              </div>
              {resumeHref ? (
                <div className="admin-application-actions">
                  <a
                    className="dashboard-primary-link"
                    href={resumeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View resume
                  </a>
                  <a
                    className="dashboard-secondary-link"
                    href={resumeHref}
                    download
                  >
                    Download resume
                  </a>
                </div>
              ) : (
                <p className="admin-application-document-empty">
                  No valid resume link is available for this application.
                </p>
              )}
            </section>

            <section className="admin-application-document" aria-labelledby="cover-letter-heading">
              <div>
                <p className="dashboard-eyebrow">SUBMITTED MESSAGE</p>
                <h2 id="cover-letter-heading">Cover letter</h2>
              </div>
              <p className="admin-application-cover-letter">
                {coverLetter || 'No cover letter provided.'}
              </p>
            </section>
          </article>
        ) : (
          <div className="analytics-state">
            <h2>Application not found</h2>
            <p>This application is no longer available.</p>
          </div>
        )}
      </div>
    </main>
  );
}

export default AdminApplicationDetails;
