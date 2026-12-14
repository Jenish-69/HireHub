import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import './Jobs.css';

type JobType = string;
type JobTypeFilter = 'All' | 'Full Time' | 'Internship';
type SalaryUnit = 'lpa' | 'monthly';
type SalaryFilter =
  | 'all'
  | 'lpa-under-5'
  | 'lpa-5-10'
  | 'lpa-10-20'
  | 'lpa-20-plus'
  | 'monthly-under-25'
  | 'monthly-25-50'
  | 'monthly-50-plus';
type SortOrder = 'newest' | 'oldest' | 'salary-high' | 'salary-low';

type Job = {
  id: number;
  title: string;
  company: string;
  location: string;
  type: JobType;
  salary?: string | null;
  createdAt?: string | null;
};

type ApiJob = {
  id: number;
  title: string;
  company: string;
  location: string;
  jobType: JobType;
  salary?: string | null;
  createdAt?: string | null;
};

type SalaryRange = {
  unit: SalaryUnit;
  minimum: number;
  maximum: number;
};

const jobTypeFilters: JobTypeFilter[] = ['All', 'Full Time', 'Internship'];
const salaryFilterOptions: SalaryFilter[] = [
  'all',
  'lpa-under-5',
  'lpa-5-10',
  'lpa-10-20',
  'lpa-20-plus',
  'monthly-under-25',
  'monthly-25-50',
  'monthly-50-plus',
];
const sortOrderOptions: SortOrder[] = ['newest', 'oldest', 'salary-high', 'salary-low'];

function isSalaryFilter(value: string): value is SalaryFilter {
  return salaryFilterOptions.some((option) => option === value);
}

function isSortOrder(value: string): value is SortOrder {
  return sortOrderOptions.some((option) => option === value);
}

function parseSalaryRange(value: string | null | undefined): SalaryRange | null {
  if (!value?.trim()) return null;

  const normalized = value.toLowerCase();
  const isMonthly = /(?:per\s*month|monthly|\/\s*(?:month|mo)|\bmonth\b|\bmo\b)/.test(normalized);
  const isLpa = /\blpa\b|\blakhs?\b|\blacs?\b/.test(normalized);
  const hasRupeeCurrency =
    /\binr\b|\brs\.?\b|\brupees?\b/.test(normalized) || normalized.includes('\u20b9');
  const isAnnualRupees = !isLpa &&
    hasRupeeCurrency &&
    /(?:per\s*annum|per\s*year|annual|\/\s*year)/.test(normalized);

  let unit: SalaryUnit;
  if (isMonthly) {
    unit = 'monthly';
  } else if (isLpa || isAnnualRupees) {
    unit = 'lpa';
  } else {
    return null;
  }

  const amounts = (normalized.match(/\d+(?:,\d{2,3})*(?:\.\d+)?\s*[km]?/g) ?? [])
    .map((amount) => {
      const match = amount.match(/^([\d,]+(?:\.\d+)?)\s*([km])?$/);
      if (!match) return null;
      const numericValue = Number(match[1].replace(/,/g, ''));
      if (!Number.isFinite(numericValue)) return null;
      const multiplier = match[2] === 'k' ? 1000 : match[2] === 'm' ? 1000000 : 1;
      const scaledValue = numericValue * multiplier;
      return Number.isFinite(scaledValue) ? scaledValue : null;
    })
    .filter((amount): amount is number => amount !== null);

  if (amounts.length === 0) return null;

  const values = unit === 'lpa' && isAnnualRupees
    ? amounts.map((amount) => amount / 100000)
    : amounts;

  return {
    unit,
    minimum: Math.min(...values),
    maximum: Math.max(...values),
  };
}

function salaryMidpointInLpa(salary: SalaryRange) {
  const midpoint = (salary.minimum + salary.maximum) / 2;
  return salary.unit === 'monthly' ? (midpoint * 12) / 100000 : midpoint;
}

function matchesSalaryFilter(job: Job, filter: SalaryFilter) {
  if (filter === 'all') return true;
  const salary = parseSalaryRange(job.salary);
  if (!salary) return false;

  const midpoint = (salary.minimum + salary.maximum) / 2;
  switch (filter) {
    case 'lpa-under-5':
      return salary.unit === 'lpa' && midpoint < 5;
    case 'lpa-5-10':
      return salary.unit === 'lpa' && midpoint >= 5 && midpoint < 10;
    case 'lpa-10-20':
      return salary.unit === 'lpa' && midpoint >= 10 && midpoint < 20;
    case 'lpa-20-plus':
      return salary.unit === 'lpa' && midpoint >= 20;
    case 'monthly-under-25':
      return salary.unit === 'monthly' && midpoint < 25000;
    case 'monthly-25-50':
      return salary.unit === 'monthly' && midpoint >= 25000 && midpoint < 50000;
    case 'monthly-50-plus':
      return salary.unit === 'monthly' && midpoint >= 50000;
  }
}

function getTimestamp(value: string | null | undefined) {
  if (!value) return null;
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? null : timestamp;
}

function formatDate(value: string | null | undefined) {
  const timestamp = getTimestamp(value);
  if (timestamp === null) return null;
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(timestamp);
}

function JobCard({ job }: { job: Job }) {
  const navigate = useNavigate();
  const companyInitial = job.company.trim().charAt(0).toUpperCase() || '?';
  const postedDate = formatDate(job.createdAt);

  return (
    <article className="jobs-card">
      <div className="jobs-card-heading">
        <div className="jobs-company-mark" aria-hidden="true">
          {companyInitial}
        </div>
        <span className="jobs-type">{job.type}</span>
      </div>
      <h2>{job.title}</h2>
      <p className="jobs-company">{job.company}</p>
      <p className="jobs-location">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 18s6-5.3 6-10a6 6 0 1 0-12 0c0 4.7 6 10 6 10Z" />
          <circle cx="10" cy="8" r="2" />
        </svg>
        {job.location || 'Location not specified'}
      </p>
      {(job.salary || postedDate) && (
        <p className="jobs-card-meta">
          {job.salary && <span>{job.salary}</span>}
          {postedDate && <span>Posted {postedDate}</span>}
        </p>
      )}
      <button
        className="jobs-details-button"
        type="button"
        onClick={() => navigate(`/jobs/${job.id}`)}
      >
        View Details
        <span aria-hidden="true">→</span>
      </button>
    </article>
  );
}

function Jobs() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get('search') ?? '');
  const [activeType, setActiveType] = useState<JobTypeFilter>('All');
  const [selectedLocation, setSelectedLocation] = useState('All Locations');
  const [salaryFilter, setSalaryFilter] = useState<SalaryFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchJobs = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await fetch('/api/jobs');
        if (!response.ok) {
          throw new Error('Unable to fetch jobs from the server.');
        }

        const data: ApiJob[] = await response.json();
        setJobs(data.map((job) => ({
          id: job.id,
          title: job.title,
          company: job.company,
          location: job.location,
          type: job.jobType,
          salary: job.salary,
          createdAt: job.createdAt,
        })));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong.');
      } finally {
        setLoading(false);
      }
    };

    void fetchJobs();
  }, []);

  const locations = useMemo(() => {
    const uniqueLocations = new Map<string, string>();
    jobs.forEach((job) => {
      const location = job.location.trim();
      if (location) uniqueLocations.set(location.toLocaleLowerCase(), location);
    });
    return [...uniqueLocations.values()].sort((first, second) => first.localeCompare(second));
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const searchTerm = query.trim().toLocaleLowerCase();
    const locationFilter = selectedLocation.toLocaleLowerCase();

    const matchingJobs = jobs.filter((job) => {
      const matchesSearch =
        job.title.toLocaleLowerCase().includes(searchTerm) ||
        job.company.toLocaleLowerCase().includes(searchTerm);
      const matchesType = activeType === 'All' || job.type === activeType;
      const matchesLocation =
        selectedLocation === 'All Locations' ||
        job.location.trim().toLocaleLowerCase() === locationFilter;

      return matchesSearch &&
        matchesType &&
        matchesLocation &&
        matchesSalaryFilter(job, salaryFilter);
    });

    return matchingJobs.sort((first, second) => {
      if (sortOrder === 'newest' || sortOrder === 'oldest') {
        const firstDate = getTimestamp(first.createdAt);
        const secondDate = getTimestamp(second.createdAt);
        if (firstDate === null && secondDate === null) return 0;
        if (firstDate === null) return 1;
        if (secondDate === null) return -1;
        return sortOrder === 'newest' ? secondDate - firstDate : firstDate - secondDate;
      }

      const firstSalary = first.salary ? parseSalaryRange(first.salary) : null;
      const secondSalary = second.salary ? parseSalaryRange(second.salary) : null;
      if (firstSalary === null && secondSalary === null) return 0;
      if (firstSalary === null) return 1;
      if (secondSalary === null) return -1;
      const salaryDifference = salaryMidpointInLpa(firstSalary) - salaryMidpointInLpa(secondSalary);
      return sortOrder === 'salary-high' ? -salaryDifference : salaryDifference;
    });
  }, [jobs, query, activeType, selectedLocation, salaryFilter, sortOrder]);

  const hasActiveFilters = Boolean(
    query ||
    activeType !== 'All' ||
    selectedLocation !== 'All Locations' ||
    salaryFilter !== 'all' ||
    sortOrder !== 'newest',
  );

  const updateSearch = (value: string) => {
    setQuery(value);
    const nextParams = new URLSearchParams(searchParams);
    if (value.trim()) {
      nextParams.set('search', value.trim());
    } else {
      nextParams.delete('search');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const clearAllFilters = () => {
    updateSearch('');
    setActiveType('All');
    setSelectedLocation('All Locations');
    setSalaryFilter('all');
    setSortOrder('newest');
  };

  return (
    <main className="jobs-page">
      <header className="jobs-hero">
        <p className="jobs-eyebrow">YOUR NEXT OPPORTUNITY STARTS HERE</p>
        <h1>Find a job you’ll love</h1>
        <p className="jobs-intro">
          Explore exciting jobs and internships from teams building the future.
        </p>
        <label className="jobs-search">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="8.8" cy="8.8" r="5.8" />
            <path d="m13.2 13.2 4 4" />
          </svg>
          <span className="jobs-visually-hidden">Search job titles or companies</span>
          <input
            type="search"
            placeholder="Search job titles or companies"
            value={query}
            onChange={(event) => updateSearch(event.target.value)}
          />
          {query && (
            <button
              className="jobs-search-clear"
              type="button"
              aria-label="Clear search"
              onClick={() => updateSearch('')}
            >
              Clear
            </button>
          )}
        </label>
      </header>

      <section className="jobs-results" aria-label="Job listings">
        <div className="jobs-toolbar">
          <div className="jobs-toolbar-heading">
            <div>
              <h2>Explore opportunities</h2>
              <p aria-live="polite">
                {loading ? 'Loading positions...' : `${filteredJobs.length} ${filteredJobs.length === 1 ? 'position' : 'positions'} available`}
              </p>
            </div>
            <button
              className="jobs-clear-filters"
              type="button"
              disabled={!hasActiveFilters}
              onClick={clearAllFilters}
            >
              Clear all filters
            </button>
          </div>

          <div className="jobs-filter-controls">
            <label className="jobs-select-control">
              <span>Location</span>
              <select
                value={selectedLocation}
                onChange={(event) => setSelectedLocation(event.target.value)}
              >
                <option>All Locations</option>
                {locations.map((location) => <option key={location}>{location}</option>)}
              </select>
            </label>

            <label className="jobs-select-control">
              <span>Salary range</span>
              <select
                value={salaryFilter}
                onChange={(event) => {
                  const value = event.target.value;
                  if (isSalaryFilter(value)) setSalaryFilter(value);
                }}
              >
                <option value="all">All salaries</option>
                <option value="lpa-under-5">Under INR 5 LPA</option>
                <option value="lpa-5-10">INR 5-10 LPA</option>
                <option value="lpa-10-20">INR 10-20 LPA</option>
                <option value="lpa-20-plus">INR 20+ LPA</option>
                <option value="monthly-under-25">Under INR 25k/month (internships)</option>
                <option value="monthly-25-50">INR 25k-50k/month (internships)</option>
                <option value="monthly-50-plus">INR 50k+/month (internships)</option>
              </select>
            </label>

            <label className="jobs-select-control">
              <span>Sort by</span>
              <select
                value={sortOrder}
                onChange={(event) => {
                  const value = event.target.value;
                  if (isSortOrder(value)) setSortOrder(value);
                }}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="salary-high">Salary: high to low</option>
                <option value="salary-low">Salary: low to high</option>
              </select>
            </label>
          </div>

          <div className="jobs-type-filter" role="group" aria-label="Filter by job type">
            <span>Job type</span>
            <div className="jobs-filters">
              {jobTypeFilters.map((filter) => (
                <button
                  className={`jobs-filter${activeType === filter ? ' is-active' : ''}`}
                  key={filter}
                  type="button"
                  aria-pressed={activeType === filter}
                  onClick={() => setActiveType(filter)}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="jobs-empty">
            <h3>Loading opportunities...</h3>
            <p>Please wait while we fetch the latest jobs.</p>
          </div>
        ) : error ? (
          <div className="jobs-empty" role="alert">
            <h3>Couldn’t load jobs</h3>
            <p>{error}</p>
          </div>
        ) : filteredJobs.length > 0 ? (
          <div className="jobs-grid">
            {filteredJobs.map((job) => <JobCard key={job.id} job={job} />)}
          </div>
        ) : (
          <div className="jobs-empty">
            <h3>No matching opportunities</h3>
            <p>Try adjusting your search or filters to see more jobs.</p>
            {hasActiveFilters && (
              <button className="jobs-empty-clear" type="button" onClick={clearAllFilters}>
                Clear all filters
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

export default Jobs;
