package com.triviaquiz.model.dto;

import java.util.UUID;

public record SessionResponse(
    String sessionToken,
    UUID guestId,
    String nickname,
    int eloRating
) {}
