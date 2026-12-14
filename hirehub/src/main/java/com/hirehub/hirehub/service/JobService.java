package com.hirehub.hirehub.service;

import java.util.List;
import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hirehub.hirehub.repository.ApplicationRepository;
import com.hirehub.hirehub.entity.Job;
import com.hirehub.hirehub.entity.User;
import com.hirehub.hirehub.repository.JobRepository;
import com.hirehub.hirehub.repository.UserRepository;

@Service
public class JobService {

	private final JobRepository jobRepository;
	private final ApplicationRepository applicationRepository;
	private final UserRepository userRepository;

	public JobService(
			JobRepository jobRepository,
			ApplicationRepository applicationRepository,
			UserRepository userRepository) {
		this.jobRepository = jobRepository;
		this.applicationRepository = applicationRepository;
		this.userRepository = userRepository;
	}

	public List<Job> getAllJobs() {
		return jobRepository.findAll();
	}

	public List<Job> getJobsForRecruiter(String recruiterEmail) {
		User recruiter = findUser(recruiterEmail);
		return jobRepository.findAllByRecruiter_Id(recruiter.getId());
	}

	public Job getJobById(Long id) {
		return jobRepository.findById(id)
				.orElseThrow(() -> new EntityNotFoundException("Job not found with id: " + id));
	}

	@Transactional
	public Job createJob(Job job, String recruiterEmail, boolean admin) {
		job.setId(null);
		job.setRecruiter(admin ? null : findUser(recruiterEmail));
		return jobRepository.save(job);
	}

	@Transactional
	public Job updateJob(Long id, Job updatedJob, String actorEmail, boolean admin) {
		Job existingJob = getJobById(id);
		assertCanManage(existingJob, actorEmail, admin);
		existingJob.setTitle(updatedJob.getTitle());
		existingJob.setCompany(updatedJob.getCompany());
		existingJob.setLocation(updatedJob.getLocation());
		existingJob.setJobType(updatedJob.getJobType());
		existingJob.setDescription(updatedJob.getDescription());
		existingJob.setSalary(updatedJob.getSalary());
		return jobRepository.save(existingJob);
	}

	@Transactional
	public void deleteJob(Long id, String actorEmail, boolean admin) {
		Job job = getJobById(id);
		assertCanManage(job, actorEmail, admin);
		if (applicationRepository.existsByJob_Id(id)) {
			throw new ResponseStatusException(
					HttpStatus.CONFLICT,
					"Jobs with submitted applications cannot be deleted.");
		}
		jobRepository.delete(job);
	}

	public List<Job> searchJobs(String keyword) {
		return jobRepository.findByTitleContainingIgnoreCase(keyword);
	}

	private void assertCanManage(Job job, String actorEmail, boolean admin) {
		if (admin) {
			return;
		}
		User owner = job.getRecruiter();
		if (owner == null || !owner.getEmail().equalsIgnoreCase(actorEmail)) {
			throw new AccessDeniedException("You can only manage your own job listings.");
		}
	}

	private User findUser(String email) {
		return userRepository.findByEmailIgnoreCase(email.trim().toLowerCase(Locale.ROOT))
				.orElseThrow(() -> new EntityNotFoundException("Recruiter account not found."));
	}
}
