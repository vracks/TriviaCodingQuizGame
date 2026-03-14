package com.triviaquiz.model.dto;

import java.util.List;
import java.util.UUID;

public record QuizResultResponse(
    UUID sessionId,
    String topicName,
    String difficulty,
    int totalQuestions,
    int correctAnswers,
    int totalScore,
    int maxStreak,
    List<AnswerSummary> answers
) {
    public record AnswerSummary(
        int questionIndex,
        String questionText,
        String selectedOption,
        String correctOption,
        boolean correct,
        int points,
        String explanation
    ) {}
}
