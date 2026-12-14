package com.hirehub.hirehub.dto;

import java.time.LocalDateTime;

public record ApplicationResponse(
		Long id,
		String applicantName,
		String applicantEmail,
		String resumeUrl,
		String coverLetter,
		String applicationStatus,
		LocalDateTime appliedAt,
		Long jobId,
		String jobTitle,
		String company) {
}
