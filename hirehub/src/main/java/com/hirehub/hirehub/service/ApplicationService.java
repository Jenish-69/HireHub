package com.hirehub.hirehub.service;

import java.util.List;
import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hirehub.hirehub.dto.ApplicationRequest;
import com.hirehub.hirehub.dto.ApplicationResponse;
import com.hirehub.hirehub.entity.Application;
import com.hirehub.hirehub.entity.Job;
import com.hirehub.hirehub.entity.User;
import com.hirehub.hirehub.entity.UserRole;
import com.hirehub.hirehub.repository.ApplicationRepository;
import com.hirehub.hirehub.repository.JobRepository;
import com.hirehub.hirehub.repository.UserRepository;

import jakarta.persistence.EntityNotFoundException;

@Service
public class ApplicationService {

	private final ApplicationRepository applicationRepository;
	private final JobRepository jobRepository;
	private final UserRepository userRepository;

	public ApplicationService(
			ApplicationRepository applicationRepository,
			JobRepository jobRepository,
			UserRepository userRepository) {
		this.applicationRepository = applicationRepository;
		this.jobRepository = jobRepository;
		this.userRepository = userRepository;
	}

	@Transactional
	public ApplicationResponse createApplication(ApplicationRequest request, String applicantEmail) {
		Job job = jobRepository.findByIdForUpdate(request.jobId())
				.orElseThrow(() -> new EntityNotFoundException("Job not found with id: " + request.jobId()));
		User applicant = findUser(applicantEmail);
		if (applicationRepository.existsByJob_IdAndApplicant_Id(job.getId(), applicant.getId())
				|| applicationRepository.existsByJob_IdAndApplicantEmailIgnoreCase(job.getId(), applicant.getEmail())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "You have already applied for this job.");
		}

		Application application = new Application();
		application.setApplicantName(applicant.getFullName());
		application.setApplicantEmail(applicant.getEmail());
		application.setResumeUrl(request.resumeUrl().trim());
		application.setCoverLetter(request.coverLetter() == null ? null : request.coverLetter().trim());
		application.setJob(job);
		application.setApplicant(applicant);

		return toResponse(applicationRepository.save(application));
	}

	@Transactional(readOnly = true)
	public List<ApplicationResponse> getVisibleApplications(String actorEmail) {
		User actor = findUser(actorEmail);
		List<Application> applications = switch (actor.getRole()) {
			case ADMIN -> applicationRepository.findAllByOrderByAppliedAtDesc();
			case RECRUITER -> applicationRepository.findAllByJob_Recruiter_IdOrderByAppliedAtDesc(actor.getId());
			case STUDENT -> applicationRepository.findAllByApplicant_IdOrderByAppliedAtDesc(actor.getId());
		};
		return applications.stream()
				.map(this::toResponse)
				.toList();
	}

	@Transactional(readOnly = true)
	public ApplicationResponse getApplicationById(Long id, String actorEmail) {
		Application application = applicationRepository.findById(id)
				.orElseThrow(() -> new EntityNotFoundException("Application not found with id: " + id));
		assertCanView(application, findUser(actorEmail));
		return toResponse(application);
	}

	@Transactional(readOnly = true)
	public List<ApplicationResponse> getApplicationsByEmail(String email, String actorEmail) {
		User actor = findUser(actorEmail);
		String requestedEmail = email.trim().toLowerCase(Locale.ROOT);
		List<Application> applications = switch (actor.getRole()) {
			case ADMIN -> applicationRepository.findByApplicantEmailIgnoreCaseOrderByAppliedAtDesc(requestedEmail);
			case RECRUITER -> applicationRepository
					.findAllByJob_Recruiter_IdAndApplicantEmailIgnoreCaseOrderByAppliedAtDesc(actor.getId(), requestedEmail);
			case STUDENT -> {
				if (!actor.getEmail().equalsIgnoreCase(requestedEmail)) {
					throw new AccessDeniedException("Students can only view their own applications.");
				}
				yield applicationRepository
						.findAllByApplicant_IdAndApplicantEmailIgnoreCaseOrderByAppliedAtDesc(actor.getId(), requestedEmail);
			}
		};
		return applications.stream()
				.map(this::toResponse)
				.toList();
	}

	@Transactional
	public ApplicationResponse updateStatus(Long id, String status, String actorEmail, boolean admin) {
		Application application = findApplication(id);
		assertCanManage(application, actorEmail, admin);
		application.setApplicationStatus(status);
		return toResponse(applicationRepository.save(application));
	}

	@Transactional
	public void deleteApplication(Long id, String actorEmail, boolean admin) {
		Application application = findApplication(id);
		User actor = findUser(actorEmail);
		if (!admin && (actor.getRole() != UserRole.STUDENT
				|| application.getApplicant() == null
				|| !application.getApplicant().getId().equals(actor.getId()))) {
			throw new AccessDeniedException("You can only withdraw your own application.");
		}
		applicationRepository.delete(application);
	}

	private ApplicationResponse toResponse(Application application) {
		Job job = application.getJob();
		return new ApplicationResponse(
				application.getId(),
				application.getApplicantName(),
				application.getApplicantEmail(),
				application.getResumeUrl(),
				application.getCoverLetter(),
				application.getApplicationStatus(),
				application.getAppliedAt(),
				job.getId(),
				job.getTitle(),
				job.getCompany());
	}

	private void assertCanView(Application application, User actor) {
		if (actor.getRole() == UserRole.ADMIN) {
			return;
		}
		if (actor.getRole() == UserRole.STUDENT
				&& application.getApplicant() != null
				&& application.getApplicant().getId().equals(actor.getId())) {
			return;
		}
		if (actor.getRole() == UserRole.RECRUITER
				&& application.getJob().getRecruiter() != null
				&& application.getJob().getRecruiter().getId().equals(actor.getId())) {
			return;
		}
		throw new AccessDeniedException("You are not allowed to view this application.");
	}

	private void assertCanManage(Application application, String actorEmail, boolean admin) {
		if (admin) {
			return;
		}
		User actor = findUser(actorEmail);
		if (actor.getRole() != UserRole.RECRUITER
				|| application.getJob().getRecruiter() == null
				|| !application.getJob().getRecruiter().getId().equals(actor.getId())) {
			throw new AccessDeniedException("You can only update applications for your own job listings.");
		}
	}

	private Application findApplication(Long id) {
		return applicationRepository.findById(id)
				.orElseThrow(() -> new EntityNotFoundException("Application not found with id: " + id));
	}

	private User findUser(String email) {
		return userRepository.findByEmailIgnoreCase(email.trim().toLowerCase(Locale.ROOT))
				.orElseThrow(() -> new EntityNotFoundException("User account not found."));
	}
}
