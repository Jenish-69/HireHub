package com.hirehub.hirehub.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.hirehub.hirehub.dto.ApplicationResponse;
import com.hirehub.hirehub.service.ApplicationService;

@RestController
@RequestMapping("/api/admin/applications")
@PreAuthorize("hasRole('ADMIN')")
public class AdminApplicationController {

	private final ApplicationService applicationService;

	public AdminApplicationController(ApplicationService applicationService) {
		this.applicationService = applicationService;
	}

	@GetMapping("/{id}")
	public ApplicationResponse getApplicationDetails(
			@PathVariable Long id,
			Authentication authentication) {
		return applicationService.getApplicationById(id, authentication.getName());
	}
}
