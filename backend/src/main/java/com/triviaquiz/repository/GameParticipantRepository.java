package com.triviaquiz.repository;

import com.triviaquiz.model.entity.GameParticipant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface GameParticipantRepository extends JpaRepository<GameParticipant, Long> {
    Optional<GameParticipant> findBySessionIdAndGuestId(UUID sessionId, UUID guestId);
}
