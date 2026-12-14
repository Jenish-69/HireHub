package com.hirehub.hirehub.service;

import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.hirehub.hirehub.dto.AdminAnalyticsResponse;
import com.hirehub.hirehub.dto.AdminAnalyticsResponse.MonthlyActivity;
import com.hirehub.hirehub.dto.AdminAnalyticsResponse.PopularJob;
import com.hirehub.hirehub.dto.AdminAnalyticsResponse.RecentApplication;
import com.hirehub.hirehub.dto.AdminAnalyticsResponse.RecentJob;
import com.hirehub.hirehub.dto.AdminAnalyticsResponse.RecruiterActivity;
import com.hirehub.hirehub.dto.AdminAnalyticsResponse.StatusCount;
import com.hirehub.hirehub.entity.Application;
import com.hirehub.hirehub.entity.Job;
import com.hirehub.hirehub.entity.UserRole;
import com.hirehub.hirehub.repository.ApplicationRepository;
import com.hirehub.hirehub.repository.JobRepository;
import com.hirehub.hirehub.repository.UserRepository;

@Service
@Transactional(readOnly = true)
public class AdminAnalyticsService {

	private static final int RECENT_ACTIVITY_LIMIT = 5;
	private static final List<String> STATUS_ORDER = List.of(
			"Applied", "Under Review", "Interview", "Shortlisted", "Accepted", "Rejected");

	private final UserRepository userRepository;
	private final JobRepository jobRepository;
	private final ApplicationRepository applicationRepository;

	public AdminAnalyticsService(
			UserRepository userRepository,
			JobRepository jobRepository,
			ApplicationRepository applicationRepository) {
		this.userRepository = userRepository;
		this.jobRepository = jobRepository;
		this.applicationRepository = applicationRepository;
	}

	public AdminAnalyticsResponse getAnalytics(int months) {
		YearMonth currentMonth = YearMonth.now();
		YearMonth firstMonth = currentMonth.minusMonths(months - 1L);
		LocalDateTime start = firstMonth.atDay(1).atStartOfDay();
		LocalDateTime end = currentMonth.plusMonths(1).atDay(1).atStartOfDay();

		Map<YearMonth, Long> monthlyApplications = countByMonth(
				applicationRepository.findAppliedAtBetween(start, end));
		Map<YearMonth, Long> monthlyJobs = countByMonth(jobRepository.findCreatedAtBetween(start, end));

		List<MonthlyActivity> monthlyActivity = new ArrayList<>(months);
		for (int monthOffset = 0; monthOffset < months; monthOffset++) {
			YearMonth month = firstMonth.plusMonths(monthOffset);
			monthlyActivity.add(new MonthlyActivity(
					month.toString(),
					monthlyApplications.getOrDefault(month, 0L),
					monthlyJobs.getOrDefault(month, 0L)));
		}

		Map<String, Long> statusCounts = countByStatus();
		List<StatusCount> applicationStatuses = statusCounts.entrySet().stream()
				.map(entry -> new StatusCount(entry.getKey(), entry.getValue()))
				.sorted(Comparator
						.comparingInt((StatusCount status) -> statusOrderIndex(status.status()))
						.thenComparing(StatusCount::status, String.CASE_INSENSITIVE_ORDER))
				.toList();

		List<PopularJob> popularJobs = applicationRepository
				.findMostAppliedJobs(PageRequest.of(0, RECENT_ACTIVITY_LIMIT))
				.stream()
				.map(job -> new PopularJob(
						job.getJobId(),
						job.getTitle(),
						job.getCompany(),
						job.getLocation(),
						valueOrZero(job.getApplicationCount())))
				.toList();

		List<RecruiterActivity> topRecruiters = jobRepository
				.findTopRecruitersByJobCount(UserRole.RECRUITER, PageRequest.of(0, RECENT_ACTIVITY_LIMIT))
				.stream()
				.map(recruiter -> new RecruiterActivity(
						recruiter.getRecruiterId(),
						recruiter.getFullName(),
						valueOrZero(recruiter.getJobCount())))
				.toList();

		List<RecentJob> recentJobs = jobRepository.findTop5ByOrderByCreatedAtDesc()
				.stream()
				.map(this::toRecentJob)
				.toList();

		List<RecentApplication> recentApplications = applicationRepository.findTop5ByOrderByAppliedAtDesc()
				.stream()
				.map(this::toRecentApplication)
				.toList();

		return new AdminAnalyticsResponse(
				userRepository.countByRole(UserRole.STUDENT),
				userRepository.countByRole(UserRole.RECRUITER),
				jobRepository.count(),
				jobRepository.countJobsPostedByRole(UserRole.RECRUITER),
				applicationRepository.count(),
				statusCount(statusCounts, "Shortlisted"),
				statusCount(statusCounts, "Accepted"),
				months,
				applicationStatuses,
				monthlyActivity,
				popularJobs,
				topRecruiters,
				recentJobs,
				recentApplications);
	}

	private Map<String, Long> countByStatus() {
		Map<String, Long> counts = new LinkedHashMap<>();
		for (ApplicationRepository.StatusCountProjection status : applicationRepository.countApplicationsByStatus()) {
			String label = canonicalStatus(status.getStatus());
			counts.merge(label, valueOrZero(status.getCount()), Long::sum);
		}
		return counts;
	}

	private String canonicalStatus(String status) {
		if (status == null || status.isBlank()) {
			return "Unknown";
		}
		String normalized = status.trim();
		return STATUS_ORDER.stream()
				.filter(known -> known.equalsIgnoreCase(normalized))
				.findFirst()
				.orElse(normalized);
	}

	private int statusOrderIndex(String status) {
		int index = STATUS_ORDER.indexOf(status);
		return index < 0 ? STATUS_ORDER.size() : index;
	}

	private long statusCount(Map<String, Long> statusCounts, String expectedStatus) {
		return statusCounts.entrySet().stream()
				.filter(entry -> entry.getKey().equalsIgnoreCase(expectedStatus))
				.mapToLong(Map.Entry::getValue)
				.sum();
	}

	private Map<YearMonth, Long> countByMonth(List<LocalDateTime> timestamps) {
		Map<YearMonth, Long> counts = new HashMap<>();
		for (LocalDateTime timestamp : timestamps) {
			if (timestamp != null) {
				counts.merge(YearMonth.from(timestamp), 1L, Long::sum);
			}
		}
		return counts;
	}

	private RecentJob toRecentJob(Job job) {
		return new RecentJob(job.getId(), job.getTitle(), job.getCompany(), job.getLocation(), job.getCreatedAt());
	}

	private RecentApplication toRecentApplication(Application application) {
		Job job = application.getJob();
		return new RecentApplication(
				application.getId(),
				job.getTitle(),
				job.getCompany(),
				application.getApplicationStatus(),
				application.getAppliedAt());
	}

	private long valueOrZero(Long value) {
		return value == null ? 0L : value;
	}
}
