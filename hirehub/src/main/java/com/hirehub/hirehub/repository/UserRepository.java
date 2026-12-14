package com.hirehub.hirehub.repository;

import java.util.Optional;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.hirehub.hirehub.entity.User;
import com.hirehub.hirehub.entity.UserRole;

public interface UserRepository extends JpaRepository<User, Long> {

	Optional<User> findByEmailIgnoreCase(String email);

	boolean existsByEmailIgnoreCase(String email);

	long countByRole(UserRole role);

	List<User> findAllByOrderByIdAsc();
}
