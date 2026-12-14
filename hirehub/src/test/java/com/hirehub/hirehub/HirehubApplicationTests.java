package com.hirehub.hirehub;

import java.security.SecureRandom;
import java.util.Base64;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

@SpringBootTest
class HirehubApplicationTests {

	private static final String TEST_JWT_SECRET = createTestSecret();

	@DynamicPropertySource
	static void configureJwtSecret(DynamicPropertyRegistry registry) {
		registry.add("JWT_SECRET", () -> TEST_JWT_SECRET);
	}

	@Test
	void contextLoads() {
	}

	private static String createTestSecret() {
		byte[] secret = new byte[32];
		new SecureRandom().nextBytes(secret);
		return Base64.getEncoder().encodeToString(secret);
	}
}
