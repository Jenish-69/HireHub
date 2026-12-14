package com.hirehub.hirehub.dto;

import com.hirehub.hirehub.entity.UserRole;

import jakarta.validation.constraints.NotNull;

public record UpdateUserRoleRequest(@NotNull UserRole role) {
}
