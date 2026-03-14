package com.triviaquiz.service;

import com.triviaquiz.model.dto.CreateSessionRequest;
import com.triviaquiz.model.dto.SessionResponse;
import com.triviaquiz.model.entity.GuestProfile;
import com.triviaquiz.repository.GuestProfileRepository;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.HashMap;
import java.util.UUID;

@Service
public class GuestSessionService {

    private static final String SESSION_PREFIX = "tqg:session:";
    private static final Duration SESSION_TTL = Duration.ofHours(1);

    private final GuestProfileRepository guestProfileRepository;
    private final RedisTemplate<String, Object> redisTemplate;

    public GuestSessionService(GuestProfileRepository guestProfileRepository,
                               RedisTemplate<String, Object> redisTemplate) {
        this.guestProfileRepository = guestProfileRepository;
        this.redisTemplate = redisTemplate;
    }

    public SessionResponse createSession(CreateSessionRequest request) {
        UUID guestId = UUID.randomUUID();
        String sessionToken = UUID.randomUUID().toString();

        GuestProfile profile = new GuestProfile(guestId, request.nickname());
        guestProfileRepository.save(profile);

        var sessionData = new HashMap<String, String>();
        sessionData.put("guestId", guestId.toString());
        sessionData.put("nickname", request.nickname());

        String key = SESSION_PREFIX + sessionToken;
        redisTemplate.opsForHash().putAll(key, sessionData);
        redisTemplate.expire(key, SESSION_TTL);

        return new SessionResponse(sessionToken, guestId, request.nickname(), profile.getEloRating());
    }

    public UUID getGuestIdFromToken(String sessionToken) {
        String key = SESSION_PREFIX + sessionToken;
        Object guestId = redisTemplate.opsForHash().get(key, "guestId");
        if (guestId == null) {
            throw new IllegalArgumentException("Invalid or expired session");
        }
        redisTemplate.expire(key, SESSION_TTL);
        return UUID.fromString(guestId.toString());
    }

    public SessionResponse validateSession(String sessionToken) {
        String key = SESSION_PREFIX + sessionToken;
        Object guestId = redisTemplate.opsForHash().get(key, "guestId");
        if (guestId == null) {
            throw new IllegalArgumentException("Invalid or expired session");
        }
        Object nickname = redisTemplate.opsForHash().get(key, "nickname");
        redisTemplate.expire(key, SESSION_TTL);

        UUID id = UUID.fromString(guestId.toString());
        GuestProfile profile = guestProfileRepository.findById(id).orElse(null);
        int elo = profile != null ? profile.getEloRating() : 1200;

        return new SessionResponse(sessionToken, id, nickname != null ? nickname.toString() : "Guest", elo);
    }

    public void deleteSession(String sessionToken) {
        redisTemplate.delete(SESSION_PREFIX + sessionToken);
    }
}
