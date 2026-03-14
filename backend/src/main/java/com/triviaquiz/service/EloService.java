package com.triviaquiz.service;

import org.springframework.stereotype.Service;

@Service
public class EloService {

    private static final int K_FACTOR = 32;

    public int[] calculateNewRatings(int playerElo, int opponentElo, boolean playerWon) {
        double expectedPlayer = 1.0 / (1.0 + Math.pow(10, (opponentElo - playerElo) / 400.0));
        double expectedOpponent = 1.0 - expectedPlayer;

        double actualPlayer = playerWon ? 1.0 : 0.0;
        double actualOpponent = playerWon ? 0.0 : 1.0;

        int newPlayerElo = (int) Math.round(playerElo + K_FACTOR * (actualPlayer - expectedPlayer));
        int newOpponentElo = (int) Math.round(opponentElo + K_FACTOR * (actualOpponent - expectedOpponent));

        return new int[]{ newPlayerElo, newOpponentElo };
    }
}
