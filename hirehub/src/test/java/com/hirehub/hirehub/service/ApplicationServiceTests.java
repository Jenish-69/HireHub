package com.hirehub.hirehub.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.hirehub.hirehub.dto.ApplicationRequest;
import com.hirehub.hirehub.dto.ApplicationResponse;
import com.hirehub.hirehub.entity.Application;
import com.hirehub.hirehub.entity.Job;
import com.hirehub.hirehub.entity.User;
import com.hirehub.hirehub.repository.ApplicationRepository;
import com.hirehub.hirehub.repository.JobRepository;
import com.hirehub.hirehub.repository.UserRepository;

class ApplicationServiceTests {

	private final ApplicationRepository applicationRepository = org.mockito.Mockito.mock(ApplicationRepository.class);
	private final JobRepository jobRepository = org.mockito.Mockito.mock(JobRepository.class);
	private final UserRepository userRepository = org.mockito.Mockito.mock(UserRepository.class);
	private final ApplicationService applicationService = new ApplicationService(
			applicationRepository, jobRepository, userRepository);

	@Test
	void rejectsASecondApplicationForTheSameJob() {
		Job job = new Job();
		User applicant = applicant();
		job.setId(12L);
		when(jobRepository.findByIdForUpdate(12L)).thenReturn(Optional.of(job));
		when(userRepository.findByEmailIgnoreCase("student@example.com")).thenReturn(Optional.of(applicant));
		when(applicationRepository.existsByJob_IdAndApplicant_Id(12L, applicant.getId())).thenReturn(true);

		ResponseStatusException exception = assertThrows(
				ResponseStatusException.class,
				() -> applicationService.createApplication(
						new ApplicationRequest("https://example.com/resume", null, 12L),
						"student@example.com"));

		assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
		verify(applicationRepository, never()).save(any(Application.class));
	}

	@Test
	void savesApplicationDetailsAndReturnsTheCreatedStatus() {
		Job job = new Job();
		job.setId(12L);
		job.setTitle("Software Intern");
		job.setCompany("HireHub");
		User applicant = applicant();
		when(jobRepository.findByIdForUpdate(12L)).thenReturn(Optional.of(job));
		when(userRepository.findByEmailIgnoreCase("student@example.com")).thenReturn(Optional.of(applicant));
		when(applicationRepository.existsByJob_IdAndApplicant_Id(12L, applicant.getId())).thenReturn(false);
		when(applicationRepository.existsByJob_IdAndApplicantEmailIgnoreCase(12L, applicant.getEmail()))
				.thenReturn(false);
		when(applicationRepository.save(any(Application.class)))
				.thenAnswer(invocation -> invocation.getArgument(0));

		ApplicationResponse response = applicationService.createApplication(
				new ApplicationRequest(" https://example.com/resume ", "  Cover letter  ", 12L),
				"student@example.com");

		ArgumentCaptor<Application> savedApplication = ArgumentCaptor.forClass(Application.class);
		verify(applicationRepository).save(savedApplication.capture());
		assertEquals("https://example.com/resume", savedApplication.getValue().getResumeUrl());
		assertEquals("Cover letter", savedApplication.getValue().getCoverLetter());
		assertSame(job, savedApplication.getValue().getJob());
		assertSame(applicant, savedApplication.getValue().getApplicant());
		assertEquals("Applied", response.applicationStatus());
		assertEquals(12L, response.jobId());
	}

	private User applicant() {
		User applicant = mock(User.class);
		when(applicant.getId()).thenReturn(7L);
		when(applicant.getFullName()).thenReturn("Student Name");
		when(applicant.getEmail()).thenReturn("student@example.com");
		return applicant;
	}
}
