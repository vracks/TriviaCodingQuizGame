package com.triviaquiz.model.dto;

public record AnswerResultResponse(
    boolean correct,
    String correctOption,
    String explanation,
    int pointsEarned,
    int totalScore,
    int streak
) {}
