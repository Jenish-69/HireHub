package com.hirehub.hirehub.dto;

import java.time.LocalDateTime;
import java.util.List;

public record AdminAnalyticsResponse(
		long totalStudents,
		long totalRecruiters,
		long totalJobs,
		long jobsPostedByRecruiters,
		long totalApplications,
		long shortlistedApplications,
		long acceptedApplications,
		int months,
		List<StatusCount> applicationStatuses,
		List<MonthlyActivity> monthlyActivity,
		List<PopularJob> popularJobs,
		List<RecruiterActivity> topRecruiters,
		List<RecentJob> recentJobs,
		List<RecentApplication> recentApplications) {

	public record StatusCount(String status, long count) {
	}

	public record MonthlyActivity(String month, long applicationSubmissions, long jobPostings) {
	}

	public record PopularJob(Long jobId, String title, String company, String location, long applicationCount) {
	}

	public record RecruiterActivity(Long recruiterId, String fullName, long jobCount) {
	}

	public record RecentJob(Long jobId, String title, String company, String location, LocalDateTime createdAt) {
	}

	public record RecentApplication(
			Long applicationId,
			String jobTitle,
			String company,
			String applicationStatus,
			LocalDateTime appliedAt) {
	}
}
