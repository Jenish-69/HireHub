package com.hirehub.hirehub.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record ApplicationRequest(
		@NotBlank
		@Pattern(regexp = "https?://\\S+", message = "Resume URL must start with http:// or https://")
		@Size(max = 2048) String resumeUrl,
		@Size(max = 5000) String coverLetter,
		@NotNull @Positive Long jobId) {
}
