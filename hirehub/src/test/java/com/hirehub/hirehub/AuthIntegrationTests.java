package com.hirehub.hirehub;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.hirehub.hirehub.dto.RegisterRequest;
import com.hirehub.hirehub.entity.Application;
import com.hirehub.hirehub.entity.Job;
import com.hirehub.hirehub.entity.User;
import com.hirehub.hirehub.entity.UserRole;
import com.hirehub.hirehub.repository.ApplicationRepository;
import com.hirehub.hirehub.repository.JobRepository;
import com.hirehub.hirehub.repository.UserRepository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
class AuthIntegrationTests {

	private static final String TEST_JWT_SECRET = createTestSecret();

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JsonMapper objectMapper;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Autowired
	private JobRepository jobRepository;

	@Autowired
	private ApplicationRepository applicationRepository;

	private String emailPrefix;

	@DynamicPropertySource
	static void configureJwtSecret(DynamicPropertyRegistry registry) {
		registry.add("JWT_SECRET", () -> TEST_JWT_SECRET);
	}

	@BeforeEach
	void setUp() {
		emailPrefix = "auth-test-" + UUID.randomUUID();
	}

	@AfterEach
	void cleanUp() {
		User[] users = {
				findTestUser("student"),
				findTestUser("other-student"),
				findTestUser("recruiter"),
				findTestUser("other-recruiter"),
				findTestUser("admin")
		};
		for (User user : users) {
			if (user == null) continue;
			List<Application> jobApplications = applicationRepository
					.findAllByJob_Recruiter_IdOrderByAppliedAtDesc(user.getId());
			applicationRepository.deleteAll(jobApplications);
			List<Job> ownedJobs = jobRepository.findAllByRecruiter_Id(user.getId());
			jobRepository.deleteAll(ownedJobs);
			List<Application> userApplications = applicationRepository
					.findAllByApplicant_IdOrderByAppliedAtDesc(user.getId());
			applicationRepository.deleteAll(userApplications);
			userRepository.delete(user);
		}
	}

	@Test
	void registrationAndLoginIssueSafeRevocableTokens() throws Exception {
		String password = "HireHub-test-pass-934!";
		MvcResult registration = mockMvc.perform(post("/api/auth/register")
						.contentType(MediaType.APPLICATION_JSON)
						.content(registerRequest("student", password, UserRole.STUDENT)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.accessToken").isNotEmpty())
				.andExpect(jsonPath("$.user.role").value("STUDENT"))
				.andExpect(jsonPath("$.user.passwordHash").doesNotExist())
				.andExpect(jsonPath("$.password").doesNotExist())
				.andReturn();

		JsonNode response = objectMapper.readTree(registration.getResponse().getContentAsString());
		String token = response.path("accessToken").asText();
		User account = userRepository.findByEmailIgnoreCase(email("student")).orElseThrow();
		org.junit.jupiter.api.Assertions.assertTrue(
				userRepository.findByEmailIgnoreCase(email("student"))
						.map(user -> org.springframework.security.crypto.bcrypt.BCrypt
								.checkpw(password, user.getPasswordHash()))
						.orElse(false));
		org.junit.jupiter.api.Assertions.assertNotEquals(password, account.getPasswordHash());

		mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.email").value(email("student")))
				.andExpect(jsonPath("$.passwordHash").doesNotExist());

		MvcResult login = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(Map.of("email", email("student"), "password", password))))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.user.passwordHash").doesNotExist())
				.andReturn();
		String loginToken = objectMapper.readTree(login.getResponse().getContentAsString())
				.path("accessToken").asText();
		mockMvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token))
				.andExpect(status().isNoContent());
		mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + loginToken))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(post("/api/auth/register")
						.contentType(MediaType.APPLICATION_JSON)
						.content(registerRequest("admin-attempt", password, UserRole.ADMIN)))
				.andExpect(status().isForbidden());
	}

	@Test
	void endpointsEnforceRolesAndApplicationOwnership() throws Exception {
		String recruiterToken = register("recruiter", UserRole.RECRUITER);
		String otherRecruiterToken = register("other-recruiter", UserRole.RECRUITER);
		String studentToken = register("student", UserRole.STUDENT);
		String otherStudentToken = register("other-student", UserRole.STUDENT);
		mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(Map.of(
								"email", email("recruiter"),
								"password", "HireHub-test-pass-934!"))))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.user.role").value("RECRUITER"));

		String jobJson = objectMapper.writeValueAsString(Map.of(
				"title", "Integration Test Role",
				"company", "HireHub Test",
				"location", "Remote",
				"jobType", "Full Time",
				"description", "A test posting",
				"salary", "Not specified"));
		MvcResult createdJob = mockMvc.perform(post("/api/jobs")
						.header("Authorization", "Bearer " + recruiterToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(jobJson))
				.andExpect(status().isCreated())
				.andReturn();
		long jobId = objectMapper.readTree(createdJob.getResponse().getContentAsString()).path("id").asLong();

		mockMvc.perform(get("/api/jobs/search").param("keyword", "Integration Test"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(jobId));

		mockMvc.perform(post("/api/jobs")
						.header("Authorization", "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(jobJson))
				.andExpect(status().isForbidden());

		String updatedJobJson = objectMapper.writeValueAsString(Map.of(
				"title", "Updated Integration Test Role",
				"company", "HireHub Test",
				"location", "Remote",
				"jobType", "Full Time",
				"description", "An updated test posting",
				"salary", "Not specified"));
		mockMvc.perform(put("/api/jobs/" + jobId)
						.header("Authorization", "Bearer " + recruiterToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(updatedJobJson))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Updated Integration Test Role"));

		mockMvc.perform(put("/api/jobs/" + jobId)
						.header("Authorization", "Bearer " + otherRecruiterToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(jobJson))
				.andExpect(status().isForbidden());
		mockMvc.perform(delete("/api/jobs/" + jobId)
						.header("Authorization", "Bearer " + otherRecruiterToken))
				.andExpect(status().isForbidden());
		mockMvc.perform(get("/api/jobs/mine")
						.header("Authorization", "Bearer " + recruiterToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(jobId));
		mockMvc.perform(get("/api/jobs/mine")
						.header("Authorization", "Bearer " + otherRecruiterToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$").isEmpty());
		mockMvc.perform(get("/api/jobs/mine")
						.header("Authorization", "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		String applicationJson = objectMapper.writeValueAsString(Map.of(
				"resumeUrl", "https://example.test/resume",
				"coverLetter", "Please consider my application.",
				"jobId", jobId));
		MvcResult createdApplication = mockMvc.perform(post("/api/applications")
						.header("Authorization", "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(applicationJson))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.applicantEmail").value(email("student")))
				.andExpect(jsonPath("$.resumeUrl").value("https://example.test/resume"))
				.andExpect(jsonPath("$.coverLetter").value("Please consider my application."))
				.andExpect(jsonPath("$.applicationStatus").value("Applied"))
				.andReturn();
		long applicationId = objectMapper.readTree(createdApplication.getResponse().getContentAsString())
				.path("id").asLong();

		mockMvc.perform(delete("/api/jobs/" + jobId)
						.header("Authorization", "Bearer " + recruiterToken))
				.andExpect(status().isConflict());

		mockMvc.perform(post("/api/applications")
						.header("Authorization", "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content(applicationJson))
				.andExpect(status().isConflict());

		mockMvc.perform(get("/api/applications/" + applicationId)
						.header("Authorization", "Bearer " + otherStudentToken))
				.andExpect(status().isForbidden());
		mockMvc.perform(get("/api/admin/applications/" + applicationId)
						.header("Authorization", "Bearer " + studentToken))
				.andExpect(status().isForbidden());
		mockMvc.perform(get("/api/admin/applications/" + applicationId)
						.header("Authorization", "Bearer " + recruiterToken))
				.andExpect(status().isForbidden());
		mockMvc.perform(get("/api/applications")
						.header("Authorization", "Bearer " + studentToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].id").value(applicationId))
				.andExpect(jsonPath("$[0].resumeUrl").value("https://example.test/resume"))
				.andExpect(jsonPath("$[0].coverLetter").value("Please consider my application."))
				.andExpect(jsonPath("$[0].applicationStatus").value("Applied"));
		mockMvc.perform(get("/api/applications")
						.header("Authorization", "Bearer " + otherStudentToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$").isEmpty());
		mockMvc.perform(get("/api/applications/email/" + email("student"))
						.header("Authorization", "Bearer " + otherStudentToken))
				.andExpect(status().isForbidden());
		mockMvc.perform(delete("/api/applications/" + applicationId)
						.header("Authorization", "Bearer " + otherStudentToken))
				.andExpect(status().isForbidden());
		mockMvc.perform(patch("/api/applications/" + applicationId + "/status")
						.header("Authorization", "Bearer " + otherRecruiterToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"applicationStatus\":\"Under Review\"}"))
				.andExpect(status().isForbidden());
		mockMvc.perform(patch("/api/applications/" + applicationId + "/status")
						.header("Authorization", "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"applicationStatus\":\"Rejected\"}"))
				.andExpect(status().isForbidden());
		mockMvc.perform(patch("/api/applications/" + applicationId + "/status")
						.header("Authorization", "Bearer " + recruiterToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"applicationStatus\":\"Under Review\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.applicationStatus").value("Under Review"));
		mockMvc.perform(get("/api/applications")
						.header("Authorization", "Bearer " + recruiterToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(applicationId));
		mockMvc.perform(patch("/api/applications/" + applicationId + "/status")
						.header("Authorization", "Bearer " + recruiterToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"applicationStatus\":\"Shortlisted\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.applicationStatus").value("Shortlisted"));
		mockMvc.perform(patch("/api/applications/" + applicationId + "/status")
						.header("Authorization", "Bearer " + recruiterToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"applicationStatus\":\"Rejected\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.applicationStatus").value("Rejected"));
		mockMvc.perform(patch("/api/applications/" + applicationId + "/status")
						.header("Authorization", "Bearer " + recruiterToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"applicationStatus\":\"Interview\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.applicationStatus").value("Interview"));
		mockMvc.perform(patch("/api/applications/" + applicationId + "/status")
						.header("Authorization", "Bearer " + recruiterToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"applicationStatus\":\"Accepted\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.applicationStatus").value("Accepted"));
		mockMvc.perform(get("/api/applications")
						.header("Authorization", "Bearer " + recruiterToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].applicationStatus").value("Accepted"))
				.andExpect(jsonPath("$[0].jobId").value(jobId));
		mockMvc.perform(get("/api/applications")
						.header("Authorization", "Bearer " + studentToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].applicationStatus").value("Accepted"));
		mockMvc.perform(patch("/api/applications/" + applicationId + "/status")
						.header("Authorization", "Bearer " + recruiterToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"applicationStatus\":\"Unsupported\"}"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(patch("/api/applications/" + applicationId + "/status")
						.header("Authorization", "Bearer " + recruiterToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"applicationStatus\":\"Under Review\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.applicationStatus").value("Under Review"));
		mockMvc.perform(get("/api/applications")
						.header("Authorization", "Bearer " + otherRecruiterToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$").isEmpty());
		mockMvc.perform(get("/api/admin/users")
						.header("Authorization", "Bearer " + studentToken))
				.andExpect(status().isForbidden());
		mockMvc.perform(get("/api/admin/analytics")
						.header("Authorization", "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		String adminToken = createAdminAndLogin();
		mockMvc.perform(get("/api/admin/applications/" + applicationId)
						.header("Authorization", "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.applicantName").value("Test student"))
				.andExpect(jsonPath("$.applicantEmail").value(email("student")))
				.andExpect(jsonPath("$.jobTitle").value("Updated Integration Test Role"))
				.andExpect(jsonPath("$.company").value("HireHub Test"))
				.andExpect(jsonPath("$.resumeUrl").value("https://example.test/resume"))
				.andExpect(jsonPath("$.coverLetter").value("Please consider my application."))
				.andExpect(jsonPath("$.applicationStatus").value("Under Review"))
				.andExpect(jsonPath("$.appliedAt").isNotEmpty());
		long shortlistedCount = countApplicationStatus("Shortlisted");
		long acceptedCount = countApplicationStatus("Accepted");
		mockMvc.perform(get("/api/admin/analytics")
						.header("Authorization", "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalStudents").value(userRepository.countByRole(UserRole.STUDENT)))
				.andExpect(jsonPath("$.totalRecruiters").value(userRepository.countByRole(UserRole.RECRUITER)))
				.andExpect(jsonPath("$.totalJobs").value(jobRepository.count()))
				.andExpect(jsonPath("$.totalApplications").value(applicationRepository.count()))
				.andExpect(jsonPath("$.shortlistedApplications").value(shortlistedCount))
				.andExpect(jsonPath("$.acceptedApplications").value(acceptedCount))
				.andExpect(jsonPath("$.monthlyActivity.length()").value(6))
				.andExpect(jsonPath("$.applicationStatuses").isArray())
				.andExpect(jsonPath("$.popularJobs").isArray())
				.andExpect(jsonPath("$.topRecruiters").isArray())
				.andExpect(jsonPath("$.recentApplications[0].applicantEmail").doesNotExist());
		mockMvc.perform(get("/api/admin/analytics?months=25")
						.header("Authorization", "Bearer " + adminToken))
				.andExpect(status().isBadRequest());
		mockMvc.perform(get("/api/admin/users")
						.header("Authorization", "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].passwordHash").doesNotExist());
		mockMvc.perform(patch("/api/applications/" + applicationId + "/status")
						.header("Authorization", "Bearer " + adminToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"applicationStatus\":\"Accepted\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.applicationStatus").value("Accepted"));
		mockMvc.perform(get("/api/admin/applications/" + applicationId)
						.header("Authorization", "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.applicationStatus").value("Accepted"));
		mockMvc.perform(get("/api/applications")
						.header("Authorization", "Bearer " + recruiterToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].applicationStatus").value("Accepted"));
		mockMvc.perform(get("/api/applications")
						.header("Authorization", "Bearer " + studentToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].applicationStatus").value("Accepted"));
		mockMvc.perform(get("/api/admin/analytics")
						.header("Authorization", "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.acceptedApplications").value(countApplicationStatus("Accepted")));
		mockMvc.perform(delete("/api/applications/" + applicationId)
						.header("Authorization", "Bearer " + studentToken))
				.andExpect(status().isNoContent());
		mockMvc.perform(delete("/api/jobs/" + jobId)
						.header("Authorization", "Bearer " + recruiterToken))
				.andExpect(status().isNoContent());
	}

	@Test
	void jobBrowsingIsPublicButApplicationsRequireAuthentication() throws Exception {
		mockMvc.perform(get("/api/jobs")).andExpect(status().isOk());
		mockMvc.perform(get("/api/applications")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/admin/analytics")).andExpect(status().isUnauthorized());
	}

	private String register(String suffix, UserRole role) throws Exception {
		MvcResult result = mockMvc.perform(post("/api/auth/register")
						.contentType(MediaType.APPLICATION_JSON)
						.content(registerRequest(suffix, "HireHub-test-pass-934!", role)))
				.andExpect(status().isCreated())
				.andReturn();
		return objectMapper.readTree(result.getResponse().getContentAsString())
				.path("accessToken").asText();
	}

	private String createAdminAndLogin() throws Exception {
		User admin = new User();
		admin.setFullName("Test Administrator");
		admin.setEmail(email("admin"));
		admin.setPasswordHash(passwordEncoder.encode("HireHub-test-pass-934!"));
		admin.setRole(UserRole.ADMIN);
		admin.setTokenVersion(0);
		userRepository.save(admin);

		MvcResult result = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(Map.of(
								"email", email("admin"),
								"password", "HireHub-test-pass-934!"))))
				.andExpect(status().isOk())
				.andReturn();
		return objectMapper.readTree(result.getResponse().getContentAsString())
				.path("accessToken").asText();
	}

	private String registerRequest(String suffix, String password, UserRole role) throws Exception {
		RegisterRequest request = new RegisterRequest(
				"Test " + suffix,
				email(suffix),
				password,
				role);
		return objectMapper.writeValueAsString(request);
	}

	private User findTestUser(String suffix) {
		if (emailPrefix == null) return null;
		return userRepository.findByEmailIgnoreCase(email(suffix)).orElse(null);
	}

	private String email(String suffix) {
		return emailPrefix + "-" + suffix + "@example.test";
	}

	private long countApplicationStatus(String expectedStatus) {
		return applicationRepository.countApplicationsByStatus().stream()
				.filter(status -> status.getStatus() != null
						&& status.getStatus().trim().equalsIgnoreCase(expectedStatus))
				.mapToLong(status -> status.getCount() == null ? 0L : status.getCount())
				.sum();
	}

	private static String createTestSecret() {
		byte[] secret = new byte[32];
		new SecureRandom().nextBytes(secret);
		return Base64.getEncoder().encodeToString(secret);
	}
}
