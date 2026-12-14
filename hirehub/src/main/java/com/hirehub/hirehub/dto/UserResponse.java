package com.hirehub.hirehub.dto;

import com.hirehub.hirehub.entity.UserRole;

public record UserResponse(Long id, String fullName, String email, UserRole role) {
}
