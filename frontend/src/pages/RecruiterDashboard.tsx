import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, getResponseError } from '../auth/api';
import { useAuth } from '../auth/useAuth';
import './Dashboard.css';

type JobType = 'Full Time' | 'Internship' | 'Part Time';

type Job = {
  id: number;
  title: string;
  company: string;
  location: string;
  jobType: JobType;
  description: string;
  salary: string | null;
  createdAt?: string | null;
};

type JobDraft = Omit<Job, 'id'>;

type ApplicationStatus = 'Applied' | 'Under Review' | 'Shortlisted' | 'Rejected';

type Application = {
  id: number;
  jobId: number;
  applicantName: string | null;
  applicantEmail: string | null;
  resumeUrl: string | null;
  coverLetter: string | null;
  applicationStatus: ApplicationStatus | null;
  appliedAt: string | null;
};

type ApplicationFilter = 'All statuses' | ApplicationStatus;

const applicationStatuses: ApplicationStatus[] = [
  'Applied',
  'Under Review',
  'Shortlisted',
  'Rejected',
];

const applicationFilters: ApplicationFilter[] = ['All statuses', ...applicationStatuses];

const emptyDraft: JobDraft = {
  title: '',
  company: '',
  location: '',
  jobType: 'Full Time',
  description: '',
  salary: '',
};

function formatAppliedAt(value: string | null | undefined) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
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

function validateJobDraft(job: JobDraft) {
  const requiredFields = [
    { label: 'Job title', value: job.title },
    { label: 'Company', value: job.company },
    { label: 'Location', value: job.location },
    { label: 'Description', value: job.description },
  ];
  const missingField = requiredFields.find(({ value }) => !value);
  if (missingField) return `${missingField.label} is required.`;

  const lengthLimits = [
    { label: 'Job title', value: job.title, maxLength: 200 },
    { label: 'Company', value: job.company, maxLength: 200 },
    { label: 'Location', value: job.location, maxLength: 200 },
    { label: 'Description', value: job.description, maxLength: 10000 },
    { label: 'Salary', value: job.salary ?? '', maxLength: 100 },
  ];
  const tooLongField = lengthLimits.find(({ value, maxLength }) => value.length > maxLength);
  if (tooLongField) {
    return `${tooLongField.label} must be ${tooLongField.maxLength} characters or fewer.`;
  }

  return '';
}

function RecruiterDashboard() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [applicationFilter, setApplicationFilter] = useState<ApplicationFilter>('All statuses');
  const [draft, setDraft] = useState<JobDraft>(emptyDraft);
  const [editingJobId, setEditingJobId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingJobId, setDeletingJobId] = useState<number | null>(null);
  const [updatingApplicationId, setUpdatingApplicationId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState('');
  const savingRef = useRef(false);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setLoadError('');
      const [jobsResponse, applicationsResponse] = await Promise.all([
        apiFetch('/api/jobs/mine'),
        apiFetch('/api/applications'),
      ]);
      if (!jobsResponse.ok) {
        throw new Error(await getResponseError(jobsResponse, 'Could not load your job listings.'));
      }
      if (!applicationsResponse.ok) {
        throw new Error(await getResponseError(applicationsResponse, 'Could not load your applicants.'));
      }
      const jobData: Job[] = await jobsResponse.json();
      const applicationData: Application[] = await applicationsResponse.json();
      setJobs(jobData);
      setApplications(applicationData);
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : 'Could not load recruiter data.';
      setLoadError(message);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const applicantsByJob = useMemo(() => {
    const grouped = new Map<number, Application[]>();
    for (const application of applications) {
      const current = grouped.get(application.jobId) ?? [];
      current.push(application);
      grouped.set(application.jobId, current);
    }
    return grouped;
  }, [applications]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingRef.current) return;
    const normalizedDraft: JobDraft = {
      title: draft.title.trim(),
      company: draft.company.trim(),
      location: draft.location.trim(),
      jobType: draft.jobType,
      description: draft.description.trim(),
      salary: draft.salary?.trim() || '',
    };
    const validationError = validateJobDraft(normalizedDraft);
    if (validationError) {
      setError(validationError);
      setFeedback('');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError('');
    setFeedback('');

    try {
      const response = await apiFetch(
        editingJobId === null ? '/api/jobs' : `/api/jobs/${editingJobId}`,
        {
          method: editingJobId === null ? 'POST' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(normalizedDraft),
        },
      );
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Could not save this job listing.'));
      }
      setFeedback(editingJobId === null ? 'Job listing published.' : 'Job listing updated.');
      setDraft(emptyDraft);
      setEditingJobId(null);
      await loadDashboard();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this job listing.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const startEditing = (job: Job) => {
    setDraft({
      title: job.title,
      company: job.company,
      location: job.location,
      jobType: job.jobType,
      description: job.description,
      salary: job.salary ?? '',
    });
    setEditingJobId(job.id);
    setFeedback('');
    setError('');
  };

  const deleteJob = async (id: number) => {
    const job = jobs.find((item) => item.id === id);
    if (!job || !window.confirm(`Delete "${job.title}"? This cannot be undone.`)) return;

    setDeletingJobId(id);
    setError('');
    setFeedback('');
    try {
      const response = await apiFetch(`/api/jobs/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Could not delete this job listing.'));
      }
      setJobs((current) => current.filter((job) => job.id !== id));
      setApplications((current) => current.filter((application) => application.jobId !== id));
      setFeedback('Job listing deleted.');
      if (editingJobId === id) {
        setEditingJobId(null);
        setDraft(emptyDraft);
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete this job listing.');
    } finally {
      setDeletingJobId(null);
    }
  };

  const updateApplicationStatus = async (application: Application, applicationStatus: ApplicationStatus) => {
    setUpdatingApplicationId(application.id);
    setError('');
    setFeedback('');
    const applicantName = application.applicantName?.trim() || 'Applicant';
    const jobTitle = jobs.find((job) => job.id === application.jobId)?.title;
    try {
      const response = await apiFetch(`/api/applications/${application.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationStatus }),
      });
      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Could not update this application.'));
      }
      setApplications((current) => current.map((item) =>
        item.id === application.id ? { ...item, applicationStatus } : item,
      ));
      setFeedback(
        `Status updated to ${applicationStatus} for ${applicantName}${jobTitle ? ` on ${jobTitle}` : ''}.`,
      );
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : 'Could not update this application.');
    } finally {
      setUpdatingApplicationId(null);
    }
  };

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <p className="dashboard-eyebrow">{user?.role === 'ADMIN' ? 'PLATFORM OPPORTUNITIES' : 'RECRUITER WORKSPACE'}</p>
        <h1>{user?.role === 'ADMIN' ? 'Manage platform jobs' : `Welcome back, ${user?.fullName ?? 'Recruiter'}`}</h1>
        <p>{user?.role === 'ADMIN'
          ? 'Manage platform listings and review applicants.'
          : 'Create and maintain job listings, then review candidates for each role.'}</p>
      </header>

      <div className="dashboard-content recruiter-dashboard">
        {error && error !== loadError && <p className="dashboard-error recruiter-feedback" role="alert">{error}</p>}
        {feedback && <p className="dashboard-success recruiter-feedback" role="status">{feedback}</p>}

        <section className="dashboard-stat-grid recruiter-stat-grid" aria-label="Recruiter summary">
          <div className="dashboard-stat">
            <strong>{loading ? '—' : jobs.length}</strong>
            <span>Total jobs posted</span>
          </div>
          <div className="dashboard-stat">
            <strong>{loading ? '—' : applications.length}</strong>
            <span>Applications received</span>
          </div>
        </section>
        <section className="dashboard-panel" aria-labelledby="job-form-title">
          <div className="dashboard-panel-heading">
            <div>
              <p className="dashboard-eyebrow">{editingJobId === null ? 'NEW LISTING' : 'EDIT LISTING'}</p>
              <h2 id="job-form-title">
                {editingJobId === null ? 'Publish a job' : 'Update job details'}
              </h2>
            </div>
          </div>

          <form className="dashboard-form" onSubmit={handleSubmit}>
            <label>
              Job title
              <input
                maxLength={200}
                required
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              />
            </label>
            <label>
              Company
              <input
                maxLength={200}
                required
                value={draft.company}
                onChange={(event) => setDraft({ ...draft, company: event.target.value })}
              />
            </label>
            <label>
              Location
              <input
                maxLength={200}
                required
                value={draft.location}
                onChange={(event) => setDraft({ ...draft, location: event.target.value })}
              />
            </label>
            <label>
              Job type
              <select
                value={draft.jobType}
                onChange={(event) => {
                  const nextType = event.target.value;
                  if (nextType === 'Full Time' || nextType === 'Internship' || nextType === 'Part Time') {
                    setDraft({ ...draft, jobType: nextType });
                  }
                }}
              >
                <option>Full Time</option>
                <option>Internship</option>
                <option>Part Time</option>
              </select>
            </label>
            <label className="dashboard-form-wide">
              Description
              <textarea
                maxLength={10000}
                required
                rows={5}
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              />
            </label>
            <label>
              Salary <span>(optional)</span>
              <input
                maxLength={100}
                value={draft.salary ?? ''}
                onChange={(event) => setDraft({ ...draft, salary: event.target.value })}
              />
            </label>
            <div className="dashboard-form-actions dashboard-form-wide">
              <button className="dashboard-primary-button" type="submit" disabled={saving}>
                {saving ? 'Saving...' : editingJobId === null ? 'Publish listing' : 'Save changes'}
              </button>
              {editingJobId !== null && (
                <button
                  className="dashboard-text-button"
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setEditingJobId(null);
                    setDraft(emptyDraft);
                    setError('');
                    setFeedback('');
                  }}
                >
                  Cancel edit
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="dashboard-panel" aria-labelledby="listings-title">
          <div className="dashboard-panel-heading">
            <div>
              <p className="dashboard-eyebrow">YOUR LISTINGS</p>
              <h2 id="listings-title">{jobs.length} {jobs.length === 1 ? 'job' : 'jobs'}</h2>
            </div>
            <label className="recruiter-application-filter">
              Filter applicants
              <select
                value={applicationFilter}
                onChange={(event) => {
                  const nextFilter = applicationFilters.find((filter) => filter === event.target.value);
                  if (nextFilter) setApplicationFilter(nextFilter);
                }}
              >
                {applicationFilters.map((filter) => (
                  <option key={filter} value={filter}>
                    {filter}
                    {filter === 'All statuses'
                      ? ` (${applications.length})`
                      : ` (${applications.filter((application) => application.applicationStatus === filter).length})`}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {loading ? (
            <p className="dashboard-muted" role="status">Loading your listings...</p>
          ) : loadError ? (
            <div className="dashboard-empty-state">
              <h3>Your recruiter data could not be loaded</h3>
              <p>{loadError}</p>
              <button className="dashboard-primary-button" type="button" onClick={() => void loadDashboard()}>
                Try again
              </button>
            </div>
          ) : jobs.length === 0 ? (
            <div className="dashboard-empty-state">
              <h3>No job listings yet</h3>
              <p>Publish your first role using the form above to start receiving applications.</p>
            </div>
          ) : (
            <div className="dashboard-list">
              {jobs.map((job) => {
                const jobApplicants = applicantsByJob.get(job.id) ?? [];
                const filteredApplicants = applicationFilter === 'All statuses'
                  ? jobApplicants
                  : jobApplicants.filter((application) => application.applicationStatus === applicationFilter);
                return (
                  <article className="dashboard-list-item recruiter-job-listing" key={job.id}>
                    <div className="recruiter-job-listing-content">
                      <div className="recruiter-job-heading">
                        <div>
                          <h3>{job.title}</h3>
                          <p>{job.company} · {job.location} · {job.jobType}</p>
                        </div>
                        <span className="recruiter-listing-status">Public listing</span>
                      </div>
                      <div className="recruiter-listing-meta">
                        <span>{jobApplicants.length} {jobApplicants.length === 1 ? 'application' : 'applications'}</span>
                        {job.createdAt && <span>Posted {formatAppliedAt(job.createdAt)}</span>}
                      </div>
                      <Link to={`/jobs/${job.id}`}>View public listing</Link>
                      <details className="recruiter-applicant-details">
                        <summary>
                          Applicants
                          <span className="recruiter-applicant-count">
                            {applicationFilter === 'All statuses'
                              ? jobApplicants.length
                              : `${filteredApplicants.length}/${jobApplicants.length}`}
                          </span>
                        </summary>
                        {jobApplicants.length === 0 ? (
                          <p className="dashboard-muted">No applicants for this listing yet. New applications will appear here.</p>
                        ) : filteredApplicants.length === 0 ? (
                          <p className="dashboard-muted">
                            No applicants for this listing have the “{applicationFilter}” status.
                          </p>
                        ) : (
                          <div className="recruiter-applicant-list">
                            {filteredApplicants.map((application) => {
                              const applicantName = application.applicantName?.trim() || 'Applicant name unavailable';
                              const applicantEmail = application.applicantEmail?.trim();
                              const resumeHref = getResumeHref(application.resumeUrl);
                              const coverLetter = application.coverLetter?.trim();
                              const status = application.applicationStatus?.trim() || '';
                              const statusLabel = status || 'Unknown status';

                              return (
                                <article className="recruiter-applicant-card" key={application.id}>
                                  <div className="recruiter-applicant-heading">
                                    <div>
                                      <strong>{applicantName}</strong>
                                      {applicantEmail ? (
                                        <a href={`mailto:${applicantEmail}`}>{applicantEmail}</a>
                                      ) : (
                                        <span className="recruiter-applicant-unavailable">Email unavailable</span>
                                      )}
                                    </div>
                                    <span className={`recruiter-status-badge status-${status.toLowerCase().replaceAll(' ', '-') || 'unknown'}`}>
                                      {statusLabel}
                                    </span>
                                  </div>
                                  <div className="recruiter-applicant-meta">
                                    {resumeHref ? (
                                      <a href={resumeHref} target="_blank" rel="noreferrer">View resume</a>
                                    ) : (
                                      <span>Resume unavailable</span>
                                    )}
                                    <span>Applied {formatAppliedAt(application.appliedAt)}</span>
                                  </div>
                                  {coverLetter && (
                                    <details className="recruiter-cover-letter">
                                      <summary>Cover letter</summary>
                                      <p>{coverLetter}</p>
                                    </details>
                                  )}
                                  <label className="recruiter-status-control">
                                    Update status
                                    <select
                                      aria-label={`Update status for ${applicantName}`}
                                      disabled={updatingApplicationId === application.id}
                                      value={application.applicationStatus ?? ''}
                                      onChange={(event) => {
                                        const nextStatus = applicationStatuses.find(
                                          (next) => next === event.target.value,
                                        );
                                        if (nextStatus && nextStatus !== application.applicationStatus) {
                                          void updateApplicationStatus(application, nextStatus);
                                        }
                                      }}
                                    >
                                      {!application.applicationStatus && (
                                        <option value="" disabled>Unknown status</option>
                                      )}
                                      {applicationStatuses.map((nextStatus) => (
                                        <option key={nextStatus} value={nextStatus}>{nextStatus}</option>
                                      ))}
                                    </select>
                                  </label>
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </details>
                    </div>
                    <div className="dashboard-item-actions">
                      <button
                        className="dashboard-text-button"
                        type="button"
                        disabled={saving || deletingJobId !== null}
                        onClick={() => startEditing(job)}
                      >
                        Edit
                      </button>
                      <button
                        className="dashboard-danger-button"
                        type="button"
                        disabled={deletingJobId !== null || saving}
                        onClick={() => void deleteJob(job.id)}
                      >
                        {deletingJobId === job.id ? 'Deleting...' : 'Delete'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default RecruiterDashboard;
