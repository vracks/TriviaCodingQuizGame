package com.triviaquiz.controller;

import com.triviaquiz.model.dto.*;
import com.triviaquiz.service.GuestSessionService;
import com.triviaquiz.service.QuizService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/quiz-sessions")
public class QuizController {

    private final QuizService quizService;
    private final GuestSessionService sessionService;

    public QuizController(QuizService quizService, GuestSessionService sessionService) {
        this.quizService = quizService;
        this.sessionService = sessionService;
    }

    @PostMapping
    public ResponseEntity<Map<String, String>> startQuiz(
            @RequestHeader("X-Session-Token") String token,
            @Valid @RequestBody StartQuizRequest request) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        UUID sessionId = quizService.startQuiz(guestId, request);
        return ResponseEntity.ok(Map.of("sessionId", sessionId.toString()));
    }

    @GetMapping("/{id}/questions/current")
    public ResponseEntity<QuestionResponse> getCurrentQuestion(
            @RequestHeader("X-Session-Token") String token,
            @PathVariable UUID id) {
        sessionService.getGuestIdFromToken(token); // validate session
        return ResponseEntity.ok(quizService.getCurrentQuestion(id));
    }

    @PostMapping("/{id}/answers")
    public ResponseEntity<AnswerResultResponse> submitAnswer(
            @RequestHeader("X-Session-Token") String token,
            @PathVariable UUID id,
            @Valid @RequestBody SubmitAnswerRequest request) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        return ResponseEntity.ok(quizService.submitAnswer(id, guestId, request));
    }

    @GetMapping("/{id}/results")
    public ResponseEntity<QuizResultResponse> getResults(
            @RequestHeader("X-Session-Token") String token,
            @PathVariable UUID id) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        return ResponseEntity.ok(quizService.getResults(id, guestId));
    }
}
