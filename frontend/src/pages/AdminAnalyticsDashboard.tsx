import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, getResponseError } from '../auth/api';
import './AdminAnalyticsDashboard.css';

type DateRange = 3 | 6 | 12;

type StatusCount = {
  status: string;
  count: number;
};

type MonthlyActivity = {
  month: string;
  applicationSubmissions: number;
  jobPostings: number;
};

type PopularJob = {
  jobId: number;
  title: string;
  company: string;
  location: string;
  applicationCount: number;
};

type RecruiterActivity = {
  recruiterId: number;
  fullName: string;
  jobCount: number;
};

type RecentJob = {
  jobId: number;
  title: string;
  company: string;
  location: string;
  createdAt: string | null;
};

type RecentApplication = {
  applicationId: number;
  jobTitle: string;
  company: string;
  applicationStatus: string | null;
  appliedAt: string | null;
};

type AnalyticsData = {
  totalStudents: number;
  totalRecruiters: number;
  totalJobs: number;
  jobsPostedByRecruiters: number;
  totalApplications: number;
  shortlistedApplications: number;
  acceptedApplications: number;
  months: number;
  applicationStatuses: StatusCount[];
  monthlyActivity: MonthlyActivity[];
  popularJobs: PopularJob[];
  topRecruiters: RecruiterActivity[];
  recentJobs: RecentJob[];
  recentApplications: RecentApplication[];
};

const dateRanges: DateRange[] = [3, 6, 12];

function parseDateRange(value: string): DateRange | null {
  return dateRanges.find((range) => String(range) === value) ?? null;
}

function formatMonth(value: string) {
  const date = new Date(`${value}-01T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { month: 'short' }).format(date);
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function statusClass(status: string) {
  return status.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function AdminAnalyticsDashboard() {
  const [months, setMonths] = useState<DateRange>(6);
  const [refreshKey, setRefreshKey] = useState(0);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    const loadAnalytics = async () => {
      try {
        setLoading(true);
        setError('');
        const response = await apiFetch(`/api/admin/analytics?months=${months}`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(await getResponseError(response, 'Could not load platform analytics.'));
        }
        const data: AnalyticsData = await response.json();
        if (!controller.signal.aborted) setAnalytics(data);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load platform analytics.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void loadAnalytics();
    return () => controller.abort();
  }, [months, refreshKey]);

  const totalStatusCount = analytics?.applicationStatuses.reduce((total, item) => total + item.count, 0) ?? 0;
  const monthlyMaximum = Math.max(
    1,
    ...(analytics?.monthlyActivity.flatMap((item) => [item.applicationSubmissions, item.jobPostings]) ?? []),
  );
  const summaryCards = analytics ? [
    { label: 'Registered students', value: analytics.totalStudents, detail: 'Student accounts', accent: 'blue' },
    { label: 'Recruiters', value: analytics.totalRecruiters, detail: 'Recruiter accounts', accent: 'violet' },
    { label: 'Job listings', value: analytics.totalJobs, detail: 'All platform listings', accent: 'cyan' },
    { label: 'Applications', value: analytics.totalApplications, detail: 'Submitted applications', accent: 'indigo' },
    { label: 'Shortlisted', value: analytics.shortlistedApplications, detail: 'Current recorded status', accent: 'green' },
    { label: 'Accepted', value: analytics.acceptedApplications, detail: 'Current recorded status', accent: 'amber' },
  ] : [];

  return (
    <main className="dashboard-page admin-analytics-page">
      <header className="dashboard-header analytics-header">
        <p className="dashboard-eyebrow">PLATFORM INSIGHTS</p>
        <h1>Admin analytics</h1>
        <p>Understand platform growth, application outcomes, and recruiter activity.</p>
        <div className="analytics-header-actions">
          <label className="analytics-range-control">
            <span>Trend period</span>
            <select
              value={months}
              onChange={(event) => {
                const nextRange = parseDateRange(event.target.value);
                if (nextRange !== null) setMonths(nextRange);
              }}
            >
              <option value="3">Last 3 months</option>
              <option value="6">Last 6 months</option>
              <option value="12">Last 12 months</option>
            </select>
          </label>
          <Link className="analytics-back-link" to="/dashboard/admin">Admin overview</Link>
        </div>
      </header>

      <div className="dashboard-content analytics-content">
        {loading ? (
          <div className="analytics-state" role="status">
            <span className="analytics-loader" aria-hidden="true" />
            <h2>Loading platform analytics</h2>
            <p>Gathering current platform activity.</p>
          </div>
        ) : error ? (
          <div className="analytics-state analytics-error-state" role="alert">
            <h2>Analytics are unavailable</h2>
            <p>{error}</p>
            <button
              className="dashboard-primary-button"
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
            >
              Try again
            </button>
          </div>
        ) : analytics ? (
          <>
            <section className="analytics-kpi-grid" aria-label="Platform key metrics">
              {summaryCards.map((card) => (
                <article className={`analytics-kpi-card accent-${card.accent}`} key={card.label}>
                  <span className="analytics-kpi-label">{card.label}</span>
                  <strong>{card.value.toLocaleString()}</strong>
                  <span className="analytics-kpi-detail">{card.detail}</span>
                </article>
              ))}
            </section>

            <section className="analytics-main-grid">
              <article className="dashboard-panel analytics-panel" aria-labelledby="status-chart-title">
                <div className="analytics-panel-heading">
                  <div>
                    <p className="dashboard-eyebrow">APPLICATION OUTCOMES</p>
                    <h2 id="status-chart-title">Applications by status</h2>
                  </div>
                  <span className="analytics-total-pill">{analytics.totalApplications.toLocaleString()} total</span>
                </div>
                {analytics.applicationStatuses.length === 0 ? (
                  <p className="analytics-empty">No application status data yet.</p>
                ) : (
                  <div className="analytics-status-list">
                    {analytics.applicationStatuses.map((item) => {
                      const percentage = totalStatusCount === 0 ? 0 : (item.count / totalStatusCount) * 100;
                      return (
                        <div className="analytics-status-row" key={item.status}>
                          <div className="analytics-status-label">
                            <span>{item.status}</span>
                            <strong>{item.count.toLocaleString()} <small>{percentage.toFixed(1)}%</small></strong>
                          </div>
                          <div
                            className="analytics-progress-track"
                            role="img"
                            aria-label={`${item.status}: ${item.count} applications, ${percentage.toFixed(1)} percent`}
                          >
                            <span
                              className={`analytics-progress-fill status-${statusClass(item.status)}`}
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>

              <article className="dashboard-panel analytics-panel" aria-labelledby="recruiters-title">
                <div className="analytics-panel-heading">
                  <div>
                    <p className="dashboard-eyebrow">HIRING ACTIVITY</p>
                    <h2 id="recruiters-title">Top recruiters</h2>
                  </div>
                  <span className="analytics-total-pill">{analytics.jobsPostedByRecruiters.toLocaleString()} recruiter jobs</span>
                </div>
                {analytics.topRecruiters.length === 0 ? (
                  <p className="analytics-empty">No recruiters have published a job listing yet.</p>
                ) : (
                  <ol className="analytics-ranked-list">
                    {analytics.topRecruiters.map((recruiter, index) => (
                      <li key={recruiter.recruiterId}>
                        <span className="analytics-rank">{String(index + 1).padStart(2, '0')}</span>
                        <span className="analytics-ranked-name">{recruiter.fullName}</span>
                        <strong>{recruiter.jobCount} {recruiter.jobCount === 1 ? 'job' : 'jobs'}</strong>
                      </li>
                    ))}
                  </ol>
                )}
              </article>
            </section>

            <article className="dashboard-panel analytics-panel analytics-trend-panel" aria-labelledby="monthly-trend-title">
              <div className="analytics-panel-heading">
                <div>
                  <p className="dashboard-eyebrow">PLATFORM GROWTH</p>
                  <h2 id="monthly-trend-title">Monthly activity</h2>
                  <p className="analytics-panel-subtitle">Applications and job postings over the selected period.</p>
                </div>
                <div className="analytics-chart-legend">
                  <span><i className="legend-applications" /> Applications</span>
                  <span><i className="legend-jobs" /> Job postings</span>
                </div>
              </div>
              {analytics.monthlyActivity.length === 0 ? (
                <p className="analytics-empty">No monthly activity data available.</p>
              ) : (
                <div className="analytics-monthly-chart" role="img" aria-label="Monthly application and job posting totals">
                  {analytics.monthlyActivity.map((item) => (
                    <div className="analytics-month-column" key={item.month}>
                      <div className="analytics-bars">
                        <div className="analytics-bar-group">
                          <span className="analytics-bar-value">{item.applicationSubmissions}</span>
                          <span
                            className="analytics-bar analytics-bar-applications"
                            style={{ height: `${Math.max(3, (item.applicationSubmissions / monthlyMaximum) * 120)}px` }}
                          />
                        </div>
                        <div className="analytics-bar-group">
                          <span className="analytics-bar-value">{item.jobPostings}</span>
                          <span
                            className="analytics-bar analytics-bar-jobs"
                            style={{ height: `${Math.max(3, (item.jobPostings / monthlyMaximum) * 120)}px` }}
                          />
                        </div>
                      </div>
                      <span className="analytics-month-label">{formatMonth(item.month)}</span>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <section className="analytics-main-grid analytics-lower-grid">
              <article className="dashboard-panel analytics-panel" aria-labelledby="popular-jobs-title">
                <div className="analytics-panel-heading">
                  <div>
                    <p className="dashboard-eyebrow">CANDIDATE INTEREST</p>
                    <h2 id="popular-jobs-title">Most-applied jobs</h2>
                  </div>
                </div>
                {analytics.popularJobs.length === 0 ? (
                  <p className="analytics-empty">No applications have been submitted yet.</p>
                ) : (
                  <ol className="analytics-popular-list">
                    {analytics.popularJobs.map((job, index) => (
                      <li key={job.jobId}>
                        <span className="analytics-rank">{String(index + 1).padStart(2, '0')}</span>
                        <div className="analytics-popular-job">
                          <strong>{job.title}</strong>
                          <span>{job.company} · {job.location}</span>
                        </div>
                        <span className="analytics-application-count">
                          {job.applicationCount} {job.applicationCount === 1 ? 'application' : 'applications'}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </article>

              <article className="dashboard-panel analytics-panel" aria-labelledby="recent-jobs-title">
                <div className="analytics-panel-heading">
                  <div>
                    <p className="dashboard-eyebrow">LATEST OPPORTUNITIES</p>
                    <h2 id="recent-jobs-title">Recently posted jobs</h2>
                  </div>
                </div>
                {analytics.recentJobs.length === 0 ? (
                  <p className="analytics-empty">No job listings have been posted yet.</p>
                ) : (
                  <ul className="analytics-activity-list">
                    {analytics.recentJobs.map((job) => (
                      <li key={job.jobId}>
                        <span className="analytics-activity-dot jobs-dot" aria-hidden="true" />
                        <div>
                          <strong>{job.title}</strong>
                          <span>{job.company} · {job.location}</span>
                        </div>
                        <time>{formatDateTime(job.createdAt)}</time>
                      </li>
                    ))}
                  </ul>
                )}
              </article>

              <article className="dashboard-panel analytics-panel analytics-recent-applications" aria-labelledby="recent-applications-title">
                <div className="analytics-panel-heading">
                  <div>
                    <p className="dashboard-eyebrow">LATEST CANDIDATE ACTIVITY</p>
                    <h2 id="recent-applications-title">Recently submitted applications</h2>
                  </div>
                </div>
                {analytics.recentApplications.length === 0 ? (
                  <p className="analytics-empty">No applications have been submitted yet.</p>
                ) : (
                  <ul className="analytics-activity-list">
                    {analytics.recentApplications.map((application) => (
                      <li key={application.applicationId}>
                        <Link
                          className="analytics-application-link"
                          to={`/dashboard/admin/applications/${application.applicationId}`}
                          aria-label={`View application details for ${application.jobTitle} at ${application.company}`}
                        >
                          <span className="analytics-activity-dot applications-dot" aria-hidden="true" />
                          <div>
                            <strong>{application.jobTitle}</strong>
                            <span>{application.company} · {application.applicationStatus || 'Unknown status'}</span>
                          </div>
                          <time>{formatDateTime(application.appliedAt)}</time>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}

export default AdminAnalyticsDashboard;
