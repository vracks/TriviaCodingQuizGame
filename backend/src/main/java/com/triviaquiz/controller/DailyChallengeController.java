package com.triviaquiz.controller;

import com.triviaquiz.model.dto.AnswerResultResponse;
import com.triviaquiz.model.dto.QuestionResponse;
import com.triviaquiz.model.dto.SubmitAnswerRequest;
import com.triviaquiz.model.entity.DailyChallenge;
import com.triviaquiz.service.DailyChallengeService;
import com.triviaquiz.service.GuestSessionService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/daily-challenge")
public class DailyChallengeController {

    private final DailyChallengeService dailyChallengeService;
    private final GuestSessionService sessionService;

    public DailyChallengeController(DailyChallengeService dailyChallengeService,
                                     GuestSessionService sessionService) {
        this.dailyChallengeService = dailyChallengeService;
        this.sessionService = sessionService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getTodayChallenge(
            @RequestHeader("X-Session-Token") String token) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        DailyChallenge challenge = dailyChallengeService.getTodayChallenge();
        boolean completed = dailyChallengeService.hasCompletedToday(guestId);
        int currentStreak = dailyChallengeService.calculateStreak(guestId);
        int bestStreak = dailyChallengeService.getBestStreak(guestId);

        return ResponseEntity.ok(Map.of(
                "challengeId", challenge.getId(),
                "date", challenge.getChallengeDate().toString(),
                "topicName", challenge.getTopic().getDisplayName(),
                "difficulty", challenge.getDifficulty().name(),
                "questionCount", challenge.getQuestionCount(),
                "alreadyCompleted", completed,
                "currentStreak", currentStreak,
                "bestStreak", bestStreak
        ));
    }

    @PostMapping("/start")
    public ResponseEntity<Map<String, String>> startChallenge(
            @RequestHeader("X-Session-Token") String token) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        String sessionId = dailyChallengeService.startSession(guestId);
        return ResponseEntity.ok(Map.of("sessionId", sessionId));
    }

    @GetMapping("/questions/current")
    public ResponseEntity<QuestionResponse> getCurrentQuestion(
            @RequestHeader("X-Session-Token") String token) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        return ResponseEntity.ok(dailyChallengeService.getCurrentQuestion(guestId));
    }

    @PostMapping("/answers")
    public ResponseEntity<AnswerResultResponse> submitAnswer(
            @RequestHeader("X-Session-Token") String token,
            @Valid @RequestBody SubmitAnswerRequest request) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        return ResponseEntity.ok(dailyChallengeService.submitAnswer(guestId, request));
    }

    @GetMapping("/results")
    public ResponseEntity<Map<String, Object>> getResults(
            @RequestHeader("X-Session-Token") String token) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        return ResponseEntity.ok(dailyChallengeService.getResults(guestId));
    }
}
