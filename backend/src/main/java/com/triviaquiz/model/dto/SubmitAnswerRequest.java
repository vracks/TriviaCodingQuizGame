package com.triviaquiz.model.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record SubmitAnswerRequest(
    @NotBlank @Pattern(regexp = "[ABCD]") String selectedOption,
    int responseMs
) {}
