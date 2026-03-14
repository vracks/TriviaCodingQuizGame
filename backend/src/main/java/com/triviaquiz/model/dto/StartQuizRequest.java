package com.triviaquiz.model.dto;

import com.triviaquiz.model.enums.DifficultyLevel;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record StartQuizRequest(
    @NotNull Long topicId,
    @NotNull DifficultyLevel difficulty,
    @Min(5) @Max(20) int questionCount
) {}
