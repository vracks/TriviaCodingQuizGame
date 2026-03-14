package com.triviaquiz.controller;

import com.triviaquiz.service.GuestSessionService;
import com.triviaquiz.service.LeaderboardService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/leaderboards")
public class LeaderboardController {

    private final LeaderboardService leaderboardService;
    private final GuestSessionService sessionService;

    public LeaderboardController(LeaderboardService leaderboardService,
                                  GuestSessionService sessionService) {
        this.leaderboardService = leaderboardService;
        this.sessionService = sessionService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getLeaderboard(
            @RequestParam(defaultValue = "GLOBAL") String scope,
            @RequestParam(required = false) String topicSlug,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        List<Map<String, Object>> entries = leaderboardService.getLeaderboard(scope, topicSlug, page, size);
        long totalEntries = leaderboardService.getTotalEntries(scope, topicSlug);
        int totalPages = Math.max(1, (int) Math.ceil((double) totalEntries / size));

        return ResponseEntity.ok(Map.of(
                "entries", entries,
                "currentPage", page,
                "totalPages", totalPages
        ));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> getMyRank(
            @RequestHeader("X-Session-Token") String token) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        Map<String, Object> ranks = leaderboardService.getPlayerRanks(guestId);
        return ResponseEntity.ok(ranks);
    }
}
