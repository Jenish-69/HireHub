package com.hirehub.hirehub.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.hirehub.hirehub.dto.AdminAnalyticsResponse;
import com.hirehub.hirehub.service.AdminAnalyticsService;

@RestController
@RequestMapping("/api/admin/analytics")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAnalyticsController {

	private static final int MAX_MONTHS = 24;

	private final AdminAnalyticsService adminAnalyticsService;

	public AdminAnalyticsController(AdminAnalyticsService adminAnalyticsService) {
		this.adminAnalyticsService = adminAnalyticsService;
	}

	@GetMapping
	public AdminAnalyticsResponse getAnalytics(@RequestParam(defaultValue = "6") int months) {
		if (months < 1 || months > MAX_MONTHS) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Months must be between 1 and 24.");
		}
		return adminAnalyticsService.getAnalytics(months);
	}
}
