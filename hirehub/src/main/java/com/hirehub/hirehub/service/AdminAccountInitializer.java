package com.hirehub.hirehub.service;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.hirehub.hirehub.entity.User;
import com.hirehub.hirehub.entity.UserRole;
import com.hirehub.hirehub.repository.UserRepository;

@Component
@Profile("!local")
public class AdminAccountInitializer implements CommandLineRunner {

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final String adminEmail;
	private final String adminPassword;

	public AdminAccountInitializer(
			UserRepository userRepository,
			PasswordEncoder passwordEncoder,
			@Value("${HIREHUB_ADMIN_EMAIL:}") String adminEmail,
			@Value("${HIREHUB_ADMIN_PASSWORD:}") String adminPassword) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.adminEmail = adminEmail.trim();
		this.adminPassword = adminPassword;
	}

	@Override
	public void run(String... args) {
		if (adminEmail.isBlank() && adminPassword.isBlank()) {
			return;
		}
		if (adminEmail.isBlank() || adminPassword.isBlank()) {
			throw new IllegalStateException("Set both HIREHUB_ADMIN_EMAIL and HIREHUB_ADMIN_PASSWORD to bootstrap an administrator.");
		}
		if (adminPassword.length() < 10
				|| adminPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
			throw new IllegalStateException("The bootstrap administrator password must be at least 10 characters and no more than 72 UTF-8 bytes.");
		}

		String normalizedEmail = adminEmail.toLowerCase(Locale.ROOT);
		User existing = userRepository.findByEmailIgnoreCase(normalizedEmail).orElse(null);
		if (existing != null) {
			if (existing.getRole() != UserRole.ADMIN) {
				throw new IllegalStateException("The configured bootstrap administrator email belongs to a non-administrator account.");
			}
			return;
		}

		User admin = new User();
		admin.setFullName("HireHub Administrator");
		admin.setEmail(normalizedEmail);
		admin.setPasswordHash(passwordEncoder.encode(adminPassword));
		admin.setRole(UserRole.ADMIN);
		admin.setTokenVersion(0);
		userRepository.save(admin);
	}
}
