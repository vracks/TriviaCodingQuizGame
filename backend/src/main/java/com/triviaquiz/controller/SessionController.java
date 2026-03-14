package com.triviaquiz.controller;

import com.triviaquiz.model.dto.CreateSessionRequest;
import com.triviaquiz.model.dto.SessionResponse;
import com.triviaquiz.service.GuestSessionService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/sessions")
public class SessionController {

    private final GuestSessionService sessionService;

    public SessionController(GuestSessionService sessionService) {
        this.sessionService = sessionService;
    }

    @PostMapping
    public ResponseEntity<SessionResponse> createSession(@Valid @RequestBody CreateSessionRequest request) {
        return ResponseEntity.ok(sessionService.createSession(request));
    }

    @GetMapping("/me")
    public ResponseEntity<SessionResponse> validateSession(@RequestHeader("X-Session-Token") String token) {
        return ResponseEntity.ok(sessionService.validateSession(token));
    }

    @DeleteMapping
    public ResponseEntity<Void> deleteSession(@RequestHeader("X-Session-Token") String token) {
        sessionService.deleteSession(token);
        return ResponseEntity.noContent().build();
    }
}
