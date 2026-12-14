package com.hirehub.hirehub.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.hirehub.hirehub.entity.Job;
import com.hirehub.hirehub.service.JobService;

@RestController
@RequestMapping("/api/jobs")
public class JobController {

	private final JobService jobService;

	public JobController(JobService jobService) {
		this.jobService = jobService;
	}

	@GetMapping
	public List<Job> getAllJobs() {
		return jobService.getAllJobs();
	}

	@GetMapping("/mine")
	@PreAuthorize("hasAnyRole('RECRUITER', 'ADMIN')")
	public List<Job> getMyJobs(Authentication authentication) {
		boolean admin = isAdmin(authentication);
		return admin ? jobService.getAllJobs() : jobService.getJobsForRecruiter(authentication.getName());
	}

	@GetMapping("/{id}")
	public Job getJobById(@PathVariable Long id) {
		return jobService.getJobById(id);
	}

	@PostMapping
	@PreAuthorize("hasAnyRole('RECRUITER', 'ADMIN')")
	public ResponseEntity<Job> createJob(@RequestBody Job job, Authentication authentication) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(jobService.createJob(job, authentication.getName(), isAdmin(authentication)));
	}

	@PutMapping("/{id}")
	@PreAuthorize("hasAnyRole('RECRUITER', 'ADMIN')")
	public Job updateJob(@PathVariable Long id, @RequestBody Job updatedJob, Authentication authentication) {
		return jobService.updateJob(id, updatedJob, authentication.getName(), isAdmin(authentication));
	}

	@DeleteMapping("/{id}")
	@PreAuthorize("hasAnyRole('RECRUITER', 'ADMIN')")
	public ResponseEntity<Void> deleteJob(@PathVariable Long id, Authentication authentication) {
		jobService.deleteJob(id, authentication.getName(), isAdmin(authentication));
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/search")
	public List<Job> searchJobs(@RequestParam String keyword) {
		return jobService.searchJobs(keyword);
	}

	private boolean isAdmin(Authentication authentication) {
		return authentication.getAuthorities().stream()
				.anyMatch(authority -> authority.getAuthority().equals("ROLE_ADMIN"));
	}
}
