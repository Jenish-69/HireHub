package com.hirehub.hirehub.service;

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
@Profile("local")
public class LocalAdminAccountInitializer implements CommandLineRunner {

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final String adminEmail;
	private final String adminPassword;

	public LocalAdminAccountInitializer(
			UserRepository userRepository,
			PasswordEncoder passwordEncoder,
			@Value("${hirehub.local-admin.email}") String adminEmail,
			@Value("${hirehub.local-admin.password}") String adminPassword) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.adminEmail = adminEmail.trim().toLowerCase(Locale.ROOT);
		this.adminPassword = adminPassword;
	}

	@Override
	public void run(String... args) {
		User admin = userRepository.findByEmailIgnoreCase(adminEmail).orElse(null);
		if (admin == null) {
			admin = new User();
			admin.setFullName("HireHub Administrator");
			admin.setEmail(adminEmail);
			admin.setRole(UserRole.ADMIN);
			admin.setTokenVersion(0);
		} else if (admin.getRole() != UserRole.ADMIN) {
			throw new IllegalStateException("The local administrator email belongs to a non-administrator account.");
		} else if (passwordEncoder.matches(adminPassword, admin.getPasswordHash())) {
			return;
		} else {
			admin.setTokenVersion(admin.getTokenVersion() + 1);
		}

		admin.setPasswordHash(passwordEncoder.encode(adminPassword));
		userRepository.save(admin);
	}
}
