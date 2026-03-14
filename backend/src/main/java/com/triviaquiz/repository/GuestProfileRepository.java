package com.triviaquiz.repository;

import com.triviaquiz.model.entity.GuestProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface GuestProfileRepository extends JpaRepository<GuestProfile, UUID> {
}
