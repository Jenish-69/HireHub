package com.hirehub.hirehub.repository;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.hirehub.hirehub.entity.Application;

public interface ApplicationRepository extends JpaRepository<Application, Long> {

	List<Application> findAllByOrderByAppliedAtDesc();

	List<Application> findByApplicantEmailIgnoreCaseOrderByAppliedAtDesc(String applicantEmail);

	List<Application> findAllByApplicant_IdOrderByAppliedAtDesc(Long applicantId);

	List<Application> findAllByJob_Recruiter_IdOrderByAppliedAtDesc(Long recruiterId);

	List<Application> findAllByJob_Recruiter_IdAndApplicantEmailIgnoreCaseOrderByAppliedAtDesc(
			Long recruiterId, String applicantEmail);

	List<Application> findAllByApplicant_IdAndApplicantEmailIgnoreCaseOrderByAppliedAtDesc(
			Long applicantId, String applicantEmail);

	boolean existsByJob_Id(Long jobId);

	boolean existsByJob_IdAndApplicant_Id(Long jobId, Long applicantId);

	boolean existsByJob_IdAndApplicantEmailIgnoreCase(Long jobId, String applicantEmail);

	@Query("""
			select application.applicationStatus as status, count(application.id) as count
			from Application application
			group by application.applicationStatus
			""")
	List<StatusCountProjection> countApplicationsByStatus();

	@Query("""
			select application.appliedAt
			from Application application
			where application.appliedAt >= :start and application.appliedAt < :end
			""")
	List<LocalDateTime> findAppliedAtBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

	List<Application> findTop5ByOrderByAppliedAtDesc();

	@Query("""
			select job.id as jobId,
				   job.title as title,
				   job.company as company,
				   job.location as location,
				   count(application.id) as applicationCount
			from Application application
			join application.job job
			group by job.id, job.title, job.company, job.location
			order by count(application.id) desc, job.title asc
			""")
	List<PopularJobProjection> findMostAppliedJobs(Pageable pageable);

	interface StatusCountProjection {
		String getStatus();

		Long getCount();
	}

	interface PopularJobProjection {
		Long getJobId();

		String getTitle();

		String getCompany();

		String getLocation();

		Long getApplicationCount();
	}
}
