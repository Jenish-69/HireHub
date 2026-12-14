package com.hirehub.hirehub.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import com.hirehub.hirehub.entity.User;
import com.hirehub.hirehub.entity.UserRole;
import com.hirehub.hirehub.repository.UserRepository;

class LocalAdminAccountInitializerTests {

	private static final String ADMIN_EMAIL = "admin@hirehub.com";
	private static final String LOCAL_PASSWORD = "123";

	private final UserRepository userRepository = org.mockito.Mockito.mock(UserRepository.class);
	private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

	@Test
	void createsLocalAdminWithBcryptPassword() {
		when(userRepository.findByEmailIgnoreCase(ADMIN_EMAIL)).thenReturn(Optional.empty());
		when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

		initializer().run();

		ArgumentCaptor<User> savedUser = ArgumentCaptor.forClass(User.class);
		verify(userRepository).save(savedUser.capture());
		User admin = savedUser.getValue();
		assertEquals(ADMIN_EMAIL, admin.getEmail());
		assertEquals(UserRole.ADMIN, admin.getRole());
		assertTrue(passwordEncoder.matches(LOCAL_PASSWORD, admin.getPasswordHash()));
		assertNotEquals(LOCAL_PASSWORD, admin.getPasswordHash());
	}

	@Test
	void resetsAnExistingLocalAdminPasswordAndRevokesOldTokens() {
		User existing = new User();
		existing.setFullName("Existing Administrator");
		existing.setEmail(ADMIN_EMAIL);
		existing.setPasswordHash(passwordEncoder.encode("outdated-password"));
		existing.setRole(UserRole.ADMIN);
		existing.setTokenVersion(4);
		when(userRepository.findByEmailIgnoreCase(ADMIN_EMAIL)).thenReturn(Optional.of(existing));
		when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

		initializer().run();

		verify(userRepository).save(existing);
		assertTrue(passwordEncoder.matches(LOCAL_PASSWORD, existing.getPasswordHash()));
		assertNotEquals(LOCAL_PASSWORD, existing.getPasswordHash());
		assertEquals(5, existing.getTokenVersion());
	}

	private LocalAdminAccountInitializer initializer() {
		return new LocalAdminAccountInitializer(
				userRepository,
				passwordEncoder,
				ADMIN_EMAIL,
				LOCAL_PASSWORD);
	}
}
