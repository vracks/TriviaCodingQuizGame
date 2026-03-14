package com.triviaquiz.service;

import com.triviaquiz.model.enums.DifficultyLevel;
import org.springframework.stereotype.Service;

@Service
public class ScoringService {

    private static final int TIME_LIMIT_MS = 30_000;
    private static final int MAX_TIME_BONUS = 50;
    private static final int MAX_STREAK_BONUS = 50;
    private static final int STREAK_BONUS_PER = 10;

    public int calculatePoints(DifficultyLevel difficulty, int responseMs, int streak, boolean correct) {
        if (!correct) return 0;

        int base = switch (difficulty) {
            case EASY -> 100;
            case MEDIUM -> 200;
            case HARD -> 300;
        };

        int timeBonus = 0;
        if (responseMs < TIME_LIMIT_MS) {
            double ratio = 1.0 - ((double) responseMs / TIME_LIMIT_MS);
            timeBonus = (int) (MAX_TIME_BONUS * ratio);
        }

        int streakBonus = Math.min(streak * STREAK_BONUS_PER, MAX_STREAK_BONUS);

        return base + timeBonus + streakBonus;
    }
}
