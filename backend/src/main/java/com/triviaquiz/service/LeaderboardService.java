package com.triviaquiz.service;

import com.triviaquiz.model.entity.GuestProfile;
import com.triviaquiz.model.entity.LeaderboardEntry;
import com.triviaquiz.model.enums.BoardScope;
import com.triviaquiz.repository.GuestProfileRepository;
import com.triviaquiz.repository.LeaderboardEntryRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.ZSetOperations;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.temporal.WeekFields;
import java.util.*;

@Service
public class LeaderboardService {

    private static final String LB_GLOBAL = "tqg:lb:global";
    private static final String LB_WEEKLY_PREFIX = "tqg:lb:weekly:";
    private static final String LB_TOPIC_PREFIX = "tqg:lb:topic:";

    private final LeaderboardEntryRepository entryRepository;
    private final GuestProfileRepository guestProfileRepository;
    private final RedisTemplate<String, Object> redisTemplate;

    public LeaderboardService(LeaderboardEntryRepository entryRepository,
                               GuestProfileRepository guestProfileRepository,
                               RedisTemplate<String, Object> redisTemplate) {
        this.entryRepository = entryRepository;
        this.guestProfileRepository = guestProfileRepository;
        this.redisTemplate = redisTemplate;
    }

    @Transactional
    public void updateScore(UUID guestId, long score, String topicSlug) {
        GuestProfile guest = guestProfileRepository.findById(guestId)
                .orElseThrow(() -> new IllegalArgumentException("Guest not found"));
        String nickname = guest.getNickname();

        // Update Global
        updateEntry(guest, BoardScope.GLOBAL, null, null, score);
        redisTemplate.opsForZSet().incrementScore(LB_GLOBAL, guestId + ":" + nickname, score);

        // Update Weekly
        String weekKey = getCurrentWeekKey();
        updateEntry(guest, BoardScope.WEEKLY, null, weekKey, score);
        String weekRedisKey = LB_WEEKLY_PREFIX + weekKey;
        redisTemplate.opsForZSet().incrementScore(weekRedisKey, guestId + ":" + nickname, score);
        redisTemplate.expire(weekRedisKey, Duration.ofDays(8));

        // Update Topic
        if (topicSlug != null) {
            updateEntry(guest, BoardScope.TOPIC, topicSlug, null, score);
            redisTemplate.opsForZSet().incrementScore(LB_TOPIC_PREFIX + topicSlug, guestId + ":" + nickname, score);
        }
    }

    private void updateEntry(GuestProfile guest, BoardScope scope, String topicSlug, String weekKey, long score) {
        LeaderboardEntry entry = entryRepository
                .findByGuestIdAndScopeAndTopicSlugAndWeekKey(guest.getId(), scope, topicSlug, weekKey)
                .orElseGet(() -> {
                    LeaderboardEntry e = new LeaderboardEntry();
                    e.setGuest(guest);
                    e.setScope(scope);
                    e.setTopicSlug(topicSlug);
                    e.setWeekKey(weekKey);
                    return e;
                });
        entry.setScore(entry.getScore() + score);
        entry.setGamesPlayed(entry.getGamesPlayed() + 1);
        entryRepository.save(entry);
    }

    public List<Map<String, Object>> getLeaderboard(String scope, String topicSlug, int page, int size) {
        String redisKey = switch (scope) {
            case "WEEKLY" -> LB_WEEKLY_PREFIX + getCurrentWeekKey();
            case "TOPIC" -> LB_TOPIC_PREFIX + topicSlug;
            default -> LB_GLOBAL;
        };

        long start = (long) page * size;
        long end = start + size - 1;

        Set<ZSetOperations.TypedTuple<Object>> entries =
                redisTemplate.opsForZSet().reverseRangeWithScores(redisKey, start, end);

        if (entries == null || entries.isEmpty()) {
            return fallbackFromDb(scope, topicSlug, page, size);
        }

        List<Map<String, Object>> result = new ArrayList<>();
        long rank = start + 1;
        for (var entry : entries) {
            String value = entry.getValue().toString();
            String[] parts = value.split(":", 2);
            result.add(Map.of(
                    "rank", rank++,
                    "guestId", parts[0],
                    "nickname", parts.length > 1 ? parts[1] : "Unknown",
                    "score", entry.getScore().longValue()
            ));
        }
        return result;
    }

    private List<Map<String, Object>> fallbackFromDb(String scope, String topicSlug, int page, int size) {
        BoardScope boardScope = BoardScope.valueOf(scope);
        Page<LeaderboardEntry> entries;

        if (boardScope == BoardScope.TOPIC && topicSlug != null) {
            entries = entryRepository.findByScopeAndTopicSlugOrderByScoreDesc(boardScope, topicSlug, PageRequest.of(page, size));
        } else if (boardScope == BoardScope.WEEKLY) {
            entries = entryRepository.findByScopeAndWeekKeyOrderByScoreDesc(boardScope, getCurrentWeekKey(), PageRequest.of(page, size));
        } else {
            entries = entryRepository.findByScopeOrderByScoreDesc(boardScope, PageRequest.of(page, size));
        }

        List<Map<String, Object>> result = new ArrayList<>();
        long rank = (long) page * size + 1;
        for (LeaderboardEntry e : entries) {
            result.add(Map.of(
                    "rank", rank++,
                    "guestId", e.getGuest().getId().toString(),
                    "nickname", e.getGuest().getNickname(),
                    "score", e.getScore()
            ));
        }
        return result;
    }

    public long getTotalEntries(String scope, String topicSlug) {
        String redisKey = switch (scope) {
            case "WEEKLY" -> LB_WEEKLY_PREFIX + getCurrentWeekKey();
            case "TOPIC" -> LB_TOPIC_PREFIX + topicSlug;
            default -> LB_GLOBAL;
        };

        Long size = redisTemplate.opsForZSet().zCard(redisKey);
        if (size != null && size > 0) return size;

        // Fallback to DB count
        BoardScope boardScope = BoardScope.valueOf(scope);
        if (boardScope == BoardScope.TOPIC && topicSlug != null) {
            return entryRepository.findByScopeAndTopicSlugOrderByScoreDesc(boardScope, topicSlug, PageRequest.of(0, 1)).getTotalElements();
        } else if (boardScope == BoardScope.WEEKLY) {
            return entryRepository.findByScopeAndWeekKeyOrderByScoreDesc(boardScope, getCurrentWeekKey(), PageRequest.of(0, 1)).getTotalElements();
        }
        return entryRepository.findByScopeOrderByScoreDesc(boardScope, PageRequest.of(0, 1)).getTotalElements();
    }

    public Map<String, Object> getPlayerRanks(UUID guestId) {
        GuestProfile guest = guestProfileRepository.findById(guestId).orElse(null);
        if (guest == null) return Map.of("globalRank", 0, "weeklyRank", 0, "globalScore", 0, "weeklyScore", 0);

        String member = guestId + ":" + guest.getNickname();

        Long globalRank = redisTemplate.opsForZSet().reverseRank(LB_GLOBAL, member);
        Double globalScore = redisTemplate.opsForZSet().score(LB_GLOBAL, member);

        String weekKey = LB_WEEKLY_PREFIX + getCurrentWeekKey();
        Long weeklyRank = redisTemplate.opsForZSet().reverseRank(weekKey, member);
        Double weeklyScore = redisTemplate.opsForZSet().score(weekKey, member);

        return Map.of(
                "globalRank", globalRank != null ? globalRank + 1 : 0,
                "weeklyRank", weeklyRank != null ? weeklyRank + 1 : 0,
                "globalScore", globalScore != null ? globalScore.longValue() : 0,
                "weeklyScore", weeklyScore != null ? weeklyScore.longValue() : 0
        );
    }

    private String getCurrentWeekKey() {
        LocalDate now = LocalDate.now();
        int year = now.getYear();
        int week = now.get(WeekFields.ISO.weekOfWeekBasedYear());
        return year + ":" + String.format("%02d", week);
    }
}
