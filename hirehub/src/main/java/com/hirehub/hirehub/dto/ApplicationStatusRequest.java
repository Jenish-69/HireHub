package com.hirehub.hirehub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record ApplicationStatusRequest(
		@NotBlank @Pattern(regexp = "Applied|Under Review|Shortlisted|Rejected|Interview|Accepted") String applicationStatus) {
}
