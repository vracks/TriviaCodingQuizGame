package com.triviaquiz.service;

import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Set;
import java.util.UUID;

@Service
public class MatchmakingService {

    private static final String QUEUE_KEY = "tqg:matchmaking:queue";
    private static final String ENTRY_PREFIX = "tqg:matchmaking:entry:";

    private final RedisTemplate<String, Object> redisTemplate;

    public MatchmakingService(RedisTemplate<String, Object> redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    public void joinQueue(UUID guestId, int eloRating, String nickname) {
        String member = guestId + ":" + nickname;
        redisTemplate.opsForZSet().add(QUEUE_KEY, member, eloRating);
        // Sentinel key for abandonment detection
        redisTemplate.opsForValue().set(ENTRY_PREFIX + guestId, "active", Duration.ofSeconds(30));
    }

    public void leaveQueue(UUID guestId, String nickname) {
        String member = guestId + ":" + nickname;
        redisTemplate.opsForZSet().remove(QUEUE_KEY, member);
        redisTemplate.delete(ENTRY_PREFIX + guestId);
    }

    public String[] findMatch(UUID guestId, int eloRating, String nickname, int searchWidthExpansion) {
        int eloRange = 100 + (searchWidthExpansion * 50);
        eloRange = Math.min(eloRange, 500);

        double minElo = eloRating - eloRange;
        double maxElo = eloRating + eloRange;

        Set<Object> candidates = redisTemplate.opsForZSet()
                .rangeByScore(QUEUE_KEY, minElo, maxElo);

        if (candidates == null) return null;

        String self = guestId + ":" + nickname;
        for (Object candidate : candidates) {
            String candidateStr = candidate.toString();
            if (!candidateStr.startsWith(guestId.toString())) {
                // Found a match - remove both from queue
                redisTemplate.opsForZSet().remove(QUEUE_KEY, self);
                redisTemplate.opsForZSet().remove(QUEUE_KEY, candidateStr);
                redisTemplate.delete(ENTRY_PREFIX + guestId);

                String[] parts = candidateStr.split(":", 2);
                redisTemplate.delete(ENTRY_PREFIX + parts[0]);

                return parts; // [opponentGuestId, opponentNickname]
            }
        }
        return null;
    }

    public long getQueuePosition(UUID guestId, String nickname) {
        String member = guestId + ":" + nickname;
        Long rank = redisTemplate.opsForZSet().rank(QUEUE_KEY, member);
        return rank != null ? rank + 1 : 0;
    }
}
