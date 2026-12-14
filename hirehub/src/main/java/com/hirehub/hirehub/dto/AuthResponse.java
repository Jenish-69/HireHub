package com.hirehub.hirehub.dto;

public record AuthResponse(String accessToken, String tokenType, long expiresIn, UserResponse user) {
}
