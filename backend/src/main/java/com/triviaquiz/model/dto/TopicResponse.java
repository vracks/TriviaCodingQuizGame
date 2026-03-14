package com.triviaquiz.model.dto;

public record TopicResponse(
    Long id,
    String slug,
    String displayName,
    String icon,
    int easyCount,
    int mediumCount,
    int hardCount
) {}
