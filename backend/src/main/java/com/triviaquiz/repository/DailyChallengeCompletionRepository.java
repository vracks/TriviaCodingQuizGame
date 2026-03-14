package com.triviaquiz.repository;

import com.triviaquiz.model.entity.DailyChallengeCompletion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DailyChallengeCompletionRepository extends JpaRepository<DailyChallengeCompletion, Long> {
    Optional<DailyChallengeCompletion> findByChallengeIdAndGuestId(Long challengeId, UUID guestId);

    @Query("SELECT c FROM DailyChallengeCompletion c WHERE c.guest.id = :guestId ORDER BY c.challenge.challengeDate DESC")
    List<DailyChallengeCompletion> findRecentByGuestId(@Param("guestId") UUID guestId);
}
