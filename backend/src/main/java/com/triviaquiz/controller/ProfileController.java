package com.triviaquiz.controller;

import com.triviaquiz.model.entity.GuestProfile;
import com.triviaquiz.repository.GuestProfileRepository;
import com.triviaquiz.service.DailyChallengeService;
import com.triviaquiz.service.GuestSessionService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/profile")
public class ProfileController {

    private final GuestSessionService sessionService;
    private final GuestProfileRepository guestProfileRepository;
    private final DailyChallengeService dailyChallengeService;

    public ProfileController(GuestSessionService sessionService,
                              GuestProfileRepository guestProfileRepository,
                              DailyChallengeService dailyChallengeService) {
        this.sessionService = sessionService;
        this.guestProfileRepository = guestProfileRepository;
        this.dailyChallengeService = dailyChallengeService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getProfile(
            @RequestHeader("X-Session-Token") String token) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        GuestProfile profile = guestProfileRepository.findById(guestId)
                .orElseThrow(() -> new IllegalArgumentException("Profile not found"));
        int currentStreak = dailyChallengeService.calculateStreak(guestId);
        int bestStreak = dailyChallengeService.getBestStreak(guestId);

        double winRate = profile.getGamesPlayed() > 0
                ? (double) profile.getGamesWon() / profile.getGamesPlayed() * 100
                : 0;

        Map<String, Object> result = new HashMap<>();
        result.put("guestId", profile.getId().toString());
        result.put("nickname", profile.getNickname());
        result.put("eloRating", profile.getEloRating());
        result.put("gamesPlayed", profile.getGamesPlayed());
        result.put("gamesWon", profile.getGamesWon());
        result.put("totalScore", profile.getTotalScore());
        result.put("winRate", winRate);
        result.put("currentStreak", currentStreak);
        result.put("bestStreak", bestStreak);
        return ResponseEntity.ok(result);
    }
}
