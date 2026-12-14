package com.hirehub.hirehub.service;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hirehub.hirehub.dto.AuthResponse;
import com.hirehub.hirehub.dto.LoginRequest;
import com.hirehub.hirehub.dto.RegisterRequest;
import com.hirehub.hirehub.dto.UserResponse;
import com.hirehub.hirehub.entity.User;
import com.hirehub.hirehub.entity.UserRole;
import com.hirehub.hirehub.repository.UserRepository;

@Service
public class AuthService {

	private static final Duration TOKEN_LIFETIME = Duration.ofMinutes(30);

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final JwtEncoder jwtEncoder;
	private final String dummyPasswordHash;

	public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtEncoder jwtEncoder) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.jwtEncoder = jwtEncoder;
		this.dummyPasswordHash = passwordEncoder.encode(UUID.randomUUID().toString());
	}

	@Transactional
	public AuthResponse register(RegisterRequest request) {
		if (request.role() == UserRole.ADMIN) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrator accounts must be provisioned by an administrator.");
		}
		validateBcryptPasswordLength(request.password());

		String email = normalizeEmail(request.email());
		if (userRepository.existsByEmailIgnoreCase(email)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
		}

		User user = new User();
		user.setFullName(request.fullName().trim());
		user.setEmail(email);
		user.setPasswordHash(passwordEncoder.encode(request.password()));
		user.setRole(request.role());
		user.setTokenVersion(0);
		return issueToken(userRepository.save(user));
	}

	@Transactional(readOnly = true)
	public AuthResponse login(LoginRequest request) {
		String email = normalizeEmail(request.email());
		User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
		String hash = user == null ? dummyPasswordHash : user.getPasswordHash();
		boolean passwordMatches = passwordEncoder.matches(request.password(), hash);
		if (user == null || !passwordMatches || !isWithinBcryptLimit(request.password())) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
		}
		return issueToken(user);
	}

	@Transactional(readOnly = true)
	public UserResponse getCurrentUser(String email) {
		return toUserResponse(findUser(email));
	}

	@Transactional
	public void logout(String email) {
		User user = findUser(email);
		user.setTokenVersion(user.getTokenVersion() + 1);
		userRepository.save(user);
	}

	private AuthResponse issueToken(User user) {
		Instant issuedAt = Instant.now();
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.issuer("hirehub")
				.issuedAt(issuedAt)
				.expiresAt(issuedAt.plus(TOKEN_LIFETIME))
				.subject(user.getEmail())
				.claim("roles", List.of("ROLE_" + user.getRole().name()))
				.claim("ver", user.getTokenVersion())
				.build();
		String token = jwtEncoder.encode(JwtEncoderParameters.from(
				JwsHeader.with(MacAlgorithm.HS256).build(),
				claims)).getTokenValue();
		return new AuthResponse(token, "Bearer", TOKEN_LIFETIME.toSeconds(), toUserResponse(user));
	}

	private User findUser(String email) {
		return userRepository.findByEmailIgnoreCase(normalizeEmail(email))
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User account not found."));
	}

	private UserResponse toUserResponse(User user) {
		return new UserResponse(user.getId(), user.getFullName(), user.getEmail(), user.getRole());
	}

	private String normalizeEmail(String email) {
		return email.trim().toLowerCase(Locale.ROOT);
	}

	private void validateBcryptPasswordLength(String password) {
		if (!isWithinBcryptLimit(password)) {
			throw new ResponseStatusException(
					HttpStatus.BAD_REQUEST,
					"Password must not exceed 72 UTF-8 bytes.");
		}
	}

	private boolean isWithinBcryptLimit(String password) {
		return password.getBytes(StandardCharsets.UTF_8).length <= 72;
	}
}
