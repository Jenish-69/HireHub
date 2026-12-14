package com.hirehub.hirehub.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.DeleteMapping;

import com.hirehub.hirehub.dto.ApplicationStatusRequest;
import com.hirehub.hirehub.dto.ApplicationRequest;
import com.hirehub.hirehub.dto.ApplicationResponse;
import com.hirehub.hirehub.service.ApplicationService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/applications")
public class ApplicationController {

	private final ApplicationService applicationService;

	public ApplicationController(ApplicationService applicationService) {
		this.applicationService = applicationService;
	}

	@PostMapping
	@PreAuthorize("hasRole('STUDENT')")
	public ResponseEntity<ApplicationResponse> createApplication(
			@Valid @RequestBody ApplicationRequest request,
			Authentication authentication) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(applicationService.createApplication(request, authentication.getName()));
	}

	@GetMapping
	@PreAuthorize("hasAnyRole('STUDENT', 'RECRUITER', 'ADMIN')")
	public List<ApplicationResponse> getAllApplications(Authentication authentication) {
		return applicationService.getVisibleApplications(authentication.getName());
	}

	@GetMapping("/{id}")
	@PreAuthorize("hasAnyRole('STUDENT', 'RECRUITER', 'ADMIN')")
	public ApplicationResponse getApplicationById(@PathVariable Long id, Authentication authentication) {
		return applicationService.getApplicationById(id, authentication.getName());
	}

	@GetMapping("/email/{email}")
	@PreAuthorize("hasAnyRole('STUDENT', 'RECRUITER', 'ADMIN')")
	public List<ApplicationResponse> getApplicationsByEmail(
			@PathVariable String email,
			Authentication authentication) {
		return applicationService.getApplicationsByEmail(email, authentication.getName());
	}

	@PatchMapping("/{id}/status")
	@PreAuthorize("hasAnyRole('RECRUITER', 'ADMIN')")
	public ApplicationResponse updateStatus(
			@PathVariable Long id,
			@Valid @RequestBody ApplicationStatusRequest request,
			Authentication authentication) {
		boolean admin = authentication.getAuthorities().stream()
				.anyMatch(authority -> authority.getAuthority().equals("ROLE_ADMIN"));
		return applicationService.updateStatus(id, request.applicationStatus(), authentication.getName(), admin);
	}

	@DeleteMapping("/{id}")
	@PreAuthorize("hasAnyRole('STUDENT', 'ADMIN')")
	public ResponseEntity<Void> deleteApplication(@PathVariable Long id, Authentication authentication) {
		boolean admin = authentication.getAuthorities().stream()
				.anyMatch(authority -> authority.getAuthority().equals("ROLE_ADMIN"));
		applicationService.deleteApplication(id, authentication.getName(), admin);
		return ResponseEntity.noContent().build();
	}
}
