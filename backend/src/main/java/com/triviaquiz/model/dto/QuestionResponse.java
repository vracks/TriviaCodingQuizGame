package com.triviaquiz.model.dto;

public record QuestionResponse(
    Long questionId,
    int questionIndex,
    int totalQuestions,
    String questionText,
    String optionA,
    String optionB,
    String optionC,
    String optionD,
    String difficulty,
    int timeLimit
) {}
