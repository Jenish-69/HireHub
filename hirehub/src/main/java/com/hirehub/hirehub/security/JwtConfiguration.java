package com.hirehub.hirehub.security;

import java.util.Base64;
import java.util.List;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import com.hirehub.hirehub.entity.User;
import com.hirehub.hirehub.repository.UserRepository;
import com.nimbusds.jose.jwk.source.ImmutableSecret;

@Configuration
public class JwtConfiguration {

	private static final String ISSUER = "hirehub";

	@Bean
	SecretKey jwtSecretKey(@Value("${JWT_SECRET:}") String configuredSecret) {
		if (configuredSecret.isBlank()) {
			throw new IllegalStateException("Set the JWT_SECRET environment variable to a base64-encoded key of at least 32 bytes.");
		}

		try {
			byte[] keyBytes = Base64.getDecoder().decode(configuredSecret);
			if (keyBytes.length < 32) {
				throw new IllegalStateException("JWT_SECRET must decode to at least 32 bytes.");
			}
			return new SecretKeySpec(keyBytes, "HmacSHA256");
		} catch (IllegalArgumentException ex) {
			throw new IllegalStateException("JWT_SECRET must be valid base64.", ex);
		}
	}

	@Bean
	JwtEncoder jwtEncoder(SecretKey jwtSecretKey) {
		return new NimbusJwtEncoder(new ImmutableSecret<>(jwtSecretKey));
	}

	@Bean
	JwtDecoder jwtDecoder(SecretKey jwtSecretKey, UserRepository userRepository) {
		NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(jwtSecretKey)
				.macAlgorithm(MacAlgorithm.HS256)
				.build();
		OAuth2TokenValidator<Jwt> accountValidator = jwt -> {
			User user = userRepository.findByEmailIgnoreCase(jwt.getSubject()).orElse(null);
			Object versionClaim = jwt.getClaims().get("ver");
			Object rolesClaim = jwt.getClaims().get("roles");
			List<String> expectedRoles = user == null
					? List.of()
					: List.of("ROLE_" + user.getRole().name());
			boolean versionMatches = versionClaim instanceof Number version
					&& user != null
					&& version.longValue() == user.getTokenVersion();
			boolean roleMatches = user != null
					&& rolesClaim instanceof List<?> roles
					&& roles.equals(expectedRoles);

			if (versionMatches && roleMatches) {
				return OAuth2TokenValidatorResult.success();
			}
			return OAuth2TokenValidatorResult.failure(
					new OAuth2Error("invalid_token", "The access token is no longer valid.", null));
		};
		decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
				JwtValidators.createDefaultWithIssuer(ISSUER),
				accountValidator));
		return decoder;
	}
}
