package com.triviaquiz.model.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateSessionRequest(
    @NotBlank @Size(min = 2, max = 30) String nickname
) {}
