package com.hirehub.hirehub.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.hirehub.hirehub.entity.Job;
import com.hirehub.hirehub.entity.UserRole;

public interface JobRepository extends JpaRepository<Job, Long> {

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select job from Job job where job.id = :id")
	Optional<Job> findByIdForUpdate(@Param("id") Long id);

	List<Job> findByTitleContainingIgnoreCase(String title);

	List<Job> findByCompanyIgnoreCase(String company);

	List<Job> findAllByRecruiter_Id(Long recruiterId);

	@Query("select count(job.id) from Job job where job.recruiter.role = :role")
	long countJobsPostedByRole(@Param("role") UserRole role);

	@Query("""
			select job.createdAt
			from Job job
			where job.createdAt >= :start and job.createdAt < :end
			""")
	List<LocalDateTime> findCreatedAtBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

	List<Job> findTop5ByOrderByCreatedAtDesc();

	@Query("""
			select recruiter.id as recruiterId,
				   recruiter.fullName as fullName,
				   count(job.id) as jobCount
			from Job job
			join job.recruiter recruiter
			where recruiter.role = :role
			group by recruiter.id, recruiter.fullName
			order by count(job.id) desc, recruiter.fullName asc
			""")
	List<RecruiterActivityProjection> findTopRecruitersByJobCount(
			@Param("role") UserRole role,
			Pageable pageable);

	interface RecruiterActivityProjection {
		Long getRecruiterId();

		String getFullName();

		Long getJobCount();
	}
}
