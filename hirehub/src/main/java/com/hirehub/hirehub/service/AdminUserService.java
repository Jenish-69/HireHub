package com.hirehub.hirehub.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hirehub.hirehub.dto.UserResponse;
import com.hirehub.hirehub.entity.Application;
import com.hirehub.hirehub.entity.Job;
import com.hirehub.hirehub.entity.User;
import com.hirehub.hirehub.entity.UserRole;
import com.hirehub.hirehub.repository.ApplicationRepository;
import com.hirehub.hirehub.repository.JobRepository;
import com.hirehub.hirehub.repository.UserRepository;

import jakarta.persistence.EntityNotFoundException;

@Service
public class AdminUserService {

	private final UserRepository userRepository;
	private final JobRepository jobRepository;
	private final ApplicationRepository applicationRepository;

	public AdminUserService(
			UserRepository userRepository,
			JobRepository jobRepository,
			ApplicationRepository applicationRepository) {
		this.userRepository = userRepository;
		this.jobRepository = jobRepository;
		this.applicationRepository = applicationRepository;
	}

	@Transactional(readOnly = true)
	public List<UserResponse> getAllUsers() {
		return userRepository.findAllByOrderByIdAsc().stream().map(this::toResponse).toList();
	}

	@Transactional
	public UserResponse updateRole(Long id, UserRole role) {
		User user = getUser(id);
		if (user.getRole() == UserRole.ADMIN
				&& role != UserRole.ADMIN
				&& userRepository.countByRole(UserRole.ADMIN) <= 1) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The last administrator cannot be demoted.");
		}
		if (user.getRole() != role) {
			user.setRole(role);
			user.setTokenVersion(user.getTokenVersion() + 1);
		}
		return toResponse(userRepository.save(user));
	}

	@Transactional
	public void deleteUser(Long id, String actorEmail) {
		User user = getUser(id);
		if (user.getEmail().equalsIgnoreCase(actorEmail)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Administrators cannot delete their own account.");
		}
		if (user.getRole() == UserRole.ADMIN && userRepository.countByRole(UserRole.ADMIN) <= 1) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The last administrator cannot be deleted.");
		}

		List<Job> ownedJobs = jobRepository.findAllByRecruiter_Id(id);
		ownedJobs.forEach(job -> job.setRecruiter(null));
		jobRepository.saveAll(ownedJobs);

		List<Application> applications = applicationRepository.findAllByApplicant_IdOrderByAppliedAtDesc(id);
		applications.forEach(application -> application.setApplicant(null));
		applicationRepository.saveAll(applications);

		userRepository.delete(user);
	}

	private User getUser(Long id) {
		return userRepository.findById(id)
				.orElseThrow(() -> new EntityNotFoundException("User not found with id: " + id));
	}

	private UserResponse toResponse(User user) {
		return new UserResponse(user.getId(), user.getFullName(), user.getEmail(), user.getRole());
	}
}
