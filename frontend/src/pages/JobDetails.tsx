
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { apiFetch, getResponseError } from '../auth/api';
import './JobDetails.css';

type ApplicationStatus = 'Applied' | 'Under Review' | 'Shortlisted' | 'Rejected';

type Job = {
  id: number;
  title: string;
  company: string;
  location: string;
  jobType: string;
  description: string;
  salary: string;
};

type StudentApplication = {
  jobId: number;
  applicationStatus: ApplicationStatus;
};

function JobDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [applicationOpen, setApplicationOpen] = useState(false);
  const [resumeUrl, setResumeUrl] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [applicationError, setApplicationError] = useState('');
  const [applicationSubmitted, setApplicationSubmitted] = useState(false);
  const [applicationStatus, setApplicationStatus] = useState<ApplicationStatus | null>(null);
  const [checkingApplication, setCheckingApplication] = useState(user?.role === 'STUDENT');
  const [applicationStatusError, setApplicationStatusError] = useState('');
  const [applicationStatusRetry, setApplicationStatusRetry] = useState(0);
  const submittingRef = useRef(false);

  useEffect(() => {
    const fetchJob = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await apiFetch(`/api/jobs/${id}`);

        if (!response.ok) {
          throw new Error('Job not found.');
        }

        const data: Job = await response.json();
        setJob(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Something went wrong.'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchJob();
  }, [id]);

  useEffect(() => {
    if (user?.role !== 'STUDENT') {
      setCheckingApplication(false);
      setApplicationStatus(null);
      setApplicationStatusError('');
      return;
    }

    let active = true;
    const checkApplication = async () => {
      setCheckingApplication(true);
      setApplicationStatus(null);
      setApplicationStatusError('');
      try {
        const response = await apiFetch('/api/applications');
        if (!response.ok) {
          throw new Error(await getResponseError(response, 'Could not check your application status.'));
        }
        const applications: StudentApplication[] = await response.json();
        const existing = applications.find((application) => application.jobId === Number(id));
        if (active) setApplicationStatus(existing?.applicationStatus ?? null);
      } catch (err) {
        if (active) {
          setApplicationStatusError(
            err instanceof Error ? err.message : 'Could not check your application status.',
          );
        }
      } finally {
        if (active) setCheckingApplication(false);
      }
    };

    void checkApplication();
    return () => {
      active = false;
    };
  }, [applicationStatusRetry, id, user?.role]);

  const submitApplication = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!job || submittingRef.current) return;

    const trimmedResumeUrl = resumeUrl.trim();
    const trimmedCoverLetter = coverLetter.trim();
    let parsedResumeUrl: URL;
    try {
      parsedResumeUrl = new URL(trimmedResumeUrl);
    } catch {
      setApplicationError('Enter a valid resume URL starting with http:// or https://.');
      return;
    }
    if (!['http:', 'https:'].includes(parsedResumeUrl.protocol)) {
      setApplicationError('Enter a valid resume URL starting with http:// or https://.');
      return;
    }
    if (trimmedResumeUrl.length > 2048) {
      setApplicationError('The resume URL must be 2048 characters or fewer.');
      return;
    }
    if (trimmedCoverLetter.length > 5000) {
      setApplicationError('The cover letter must be 5000 characters or fewer.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setApplicationError('');

    try {
      const response = await apiFetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeUrl: trimmedResumeUrl,
          coverLetter: trimmedCoverLetter,
          jobId: job.id,
        }),
      });

      if (!response.ok) {
        throw new Error(await getResponseError(response, 'Unable to submit your application.'));
      }

      const createdApplication: StudentApplication = await response.json();
      setApplicationStatus(createdApplication.applicationStatus);
      setApplicationSubmitted(true);
      setApplicationOpen(false);
    } catch (err) {
      setApplicationError(
        err instanceof Error ? err.message : 'Something went wrong while submitting.',
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="job-details-page">
        <div className="job-details-message">
          <div className="job-loading-spinner"></div>
          <h2>Loading job details...</h2>
          <p>Finding the right opportunity for you.</p>
        </div>
      </main>
    );
  }

  if (error || !job) {
    return (
      <main className="job-details-page">
        <div className="job-details-message">
          <h2>Job not found</h2>
          <p>{error || 'This opportunity may no longer be available.'}</p>
          <button
            className="job-back-button"
            onClick={() => navigate('/jobs')}
          >
            ← Back to Jobs
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="job-details-page">
      <div className="job-details-container">

        <button
          className="job-back-button"
          onClick={() => navigate('/jobs')}
        >
          <span>←</span> Back to Jobs
        </button>

        <section className="job-details-header">
          <div className="job-details-company-mark">
            {job.company.charAt(0).toUpperCase()}
          </div>

          <div className="job-details-heading">
            <span className="job-details-eyebrow">
              JOB OPPORTUNITY
            </span>
            <h1>{job.title}</h1>
            <p className="job-details-company">{job.company}</p>
          </div>

          <span className="job-details-type">{job.jobType}</span>
        </section>

        <div className="job-details-layout">

          <section className="job-details-main">

            <div className="job-info-card">
              <h2>Job Overview</h2>

              <div className="job-info-grid">
                <div className="job-info-item">
                  <span className="job-info-icon">📍</span>
                  <div>
                    <span className="job-info-label">Location</span>
                    <strong>{job.location}</strong>
                  </div>
                </div>

                <div className="job-info-item">
                  <span className="job-info-icon">💼</span>
                  <div>
                    <span className="job-info-label">Job Type</span>
                    <strong>{job.jobType}</strong>
                  </div>
                </div>

                <div className="job-info-item">
                  <span className="job-info-icon">💰</span>
                  <div>
                    <span className="job-info-label">Salary</span>
                    <strong>{job.salary || 'Not specified'}</strong>
                  </div>
                </div>

                <div className="job-info-item">
                  <span className="job-info-icon">🏢</span>
                  <div>
                    <span className="job-info-label">Company</span>
                    <strong>{job.company}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="job-description-card">
              <h2>About This Role</h2>
              <p className="job-description-text">
                {job.description || 'No job description provided.'}
              </p>
            </div>

          </section>

          <aside className="job-apply-card">
            <span className="job-apply-eyebrow">INTERESTED?</span>
            {applicationSubmitted ? (
              <div className="job-application-success" role="status">
                <h2>Application submitted</h2>
                <p>Your application for {job.title} has been received. Current status: {applicationStatus}.</p>
                <button
                  className="job-application-link"
                  type="button"
                  onClick={() => navigate('/applications')}
                >
                  View my applications
                </button>
              </div>
            ) : applicationStatus ? (
              <div className="job-application-success" role="status">
                <h2>Already applied</h2>
                <p>Your application for {job.title} is currently <strong>{applicationStatus}</strong>.</p>
                <button
                  className="job-application-link"
                  type="button"
                  onClick={() => navigate('/applications')}
                >
                  View my applications
                </button>
              </div>
            ) : applicationOpen ? (
              <>
                <h2>Apply for this role</h2>
                <p className="job-application-account">
                  Applying as {user?.fullName} ({user?.email})
                </p>
                <form className="job-application-form" onSubmit={submitApplication} aria-busy={submitting}>
                  <label>
                    Resume URL
                    <input
                      maxLength={2048}
                      placeholder="https://..."
                      required
                      type="url"
                      value={resumeUrl}
                      onChange={(event) => setResumeUrl(event.target.value)}
                      disabled={submitting}
                    />
                  </label>
                  <label>
                    Cover letter <span>(optional)</span>
                    <textarea
                      maxLength={5000}
                      rows={4}
                      value={coverLetter}
                      onChange={(event) => setCoverLetter(event.target.value)}
                      disabled={submitting}
                    />
                  </label>
                  {applicationError && (
                    <p className="job-application-error" role="alert">
                      {applicationError}
                    </p>
                  )}
                  <button className="job-apply-button" type="submit" disabled={submitting}>
                    {submitting ? 'Submitting application...' : 'Submit application'}
                    <span>→</span>
                  </button>
                  <button
                    className="job-application-cancel"
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setApplicationOpen(false);
                      setApplicationError('');
                    }}
                  >
                    Cancel
                  </button>
                </form>
              </>
            ) : (
              <>
                <h2>Ready to take the next step?</h2>
                <p>
                  Explore this opportunity and get ready to take your career
                  forward.
                </p>
                {user?.role === 'STUDENT' ? (
                  <>
                    {applicationStatusError && (
                      <p className="job-application-error" role="alert">{applicationStatusError}</p>
                    )}
                    {checkingApplication ? (
                      <p className="job-application-account" role="status">Checking your application status...</p>
                    ) : applicationStatusError ? (
                      <button
                        className="job-application-link"
                        type="button"
                        onClick={() => {
                          setApplicationStatusError('');
                          setApplicationStatusRetry((attempt) => attempt + 1);
                        }}
                      >
                        Retry status check
                      </button>
                    ) : (
                      <button
                        className="job-apply-button"
                        type="button"
                        onClick={() => setApplicationOpen(true)}
                      >
                        Apply Now
                        <span>→</span>
                      </button>
                    )}
                  </>
                ) : user ? (
                  <p className="job-application-account">
                    Applications can be submitted by student accounts.
                  </p>
                ) : (
                  <button
                    className="job-apply-button"
                    type="button"
                    onClick={() => navigate('/login', { state: { from: { pathname: `/jobs/${job.id}` } } })}
                  >
                    Sign in to apply
                    <span>→</span>
                  </button>
                )}
              </>
            )}

            <div className="job-apply-divider"></div>

            <p className="job-apply-note">
              <span>✦</span> Your next opportunity starts here.
            </p>
          </aside>

        </div>
      </div>
    </main>
  );
}

export default JobDetails;
