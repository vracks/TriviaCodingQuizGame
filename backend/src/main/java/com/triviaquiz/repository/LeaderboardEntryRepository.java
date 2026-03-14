package com.triviaquiz.repository;

import com.triviaquiz.model.entity.LeaderboardEntry;
import com.triviaquiz.model.enums.BoardScope;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface LeaderboardEntryRepository extends JpaRepository<LeaderboardEntry, Long> {
    Page<LeaderboardEntry> findByScopeOrderByScoreDesc(BoardScope scope, Pageable pageable);

    Page<LeaderboardEntry> findByScopeAndTopicSlugOrderByScoreDesc(BoardScope scope, String topicSlug, Pageable pageable);

    Page<LeaderboardEntry> findByScopeAndWeekKeyOrderByScoreDesc(BoardScope scope, String weekKey, Pageable pageable);

    Optional<LeaderboardEntry> findByGuestIdAndScopeAndTopicSlugAndWeekKey(
            UUID guestId, BoardScope scope, String topicSlug, String weekKey);
}
