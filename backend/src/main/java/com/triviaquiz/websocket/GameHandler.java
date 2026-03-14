package com.triviaquiz.websocket;

import com.triviaquiz.service.GameRoomService;
import com.triviaquiz.service.GuestSessionService;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.*;

@Controller
public class GameHandler {

    private final GameRoomService gameRoomService;
    private final GuestSessionService sessionService;
    private final SimpMessagingTemplate messagingTemplate;
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(2);
    private final ConcurrentHashMap<String, ConcurrentHashMap<String, Map<String, Object>>> roundAnswers = new ConcurrentHashMap<>();

    public GameHandler(GameRoomService gameRoomService,
                       GuestSessionService sessionService,
                       SimpMessagingTemplate messagingTemplate) {
        this.gameRoomService = gameRoomService;
        this.sessionService = sessionService;
        this.messagingTemplate = messagingTemplate;
    }

    @MessageMapping("/game/{roomId}/ready")
    public void playerReady(@DestinationVariable String roomId,
                            @Header("X-Session-Token") String token) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        gameRoomService.markReady(roomId, guestId);

        if (gameRoomService.areBothReady(roomId)) {
            Map<String, String> state = gameRoomService.getRoomState(roomId);
            messagingTemplate.convertAndSend("/topic/game/" + roomId,
                    Map.of("type", "GAME_START",
                            "totalQuestions", state.get("totalQuestions"),
                            "topicName", state.get("topicName"),
                            "difficulty", state.get("difficulty")));

            // Send first question after a short delay
            scheduler.schedule(() -> sendQuestion(roomId), 2, TimeUnit.SECONDS);
        }
    }

    @MessageMapping("/game/{roomId}/answer")
    public void submitAnswer(@DestinationVariable String roomId,
                             @Header("X-Session-Token") String token,
                             @Payload Map<String, Object> payload) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        String selectedOption = (String) payload.get("selectedOption");
        int responseMs = payload.get("responseMs") instanceof Integer
                ? (Integer) payload.get("responseMs")
                : Integer.parseInt(payload.get("responseMs").toString());

        Map<String, Object> result = gameRoomService.processAnswer(roomId, guestId, selectedOption, responseMs);

        // Track answers for this round
        roundAnswers.computeIfAbsent(roomId, k -> new ConcurrentHashMap<>());
        roundAnswers.get(roomId).put(guestId.toString(), result);

        Map<String, String> state = gameRoomService.getRoomState(roomId);
        String p1 = state.get("player1");
        String p2 = state.get("player2");

        // Check if both players answered
        ConcurrentHashMap<String, Map<String, Object>> answers = roundAnswers.get(roomId);
        if (answers.containsKey(p1) && answers.containsKey(p2)) {
            // Send round results
            messagingTemplate.convertAndSend("/topic/game/" + roomId,
                    Map.of("type", "ROUND_RESULT",
                            "player1Result", answers.get(p1),
                            "player2Result", answers.get(p2)));

            roundAnswers.remove(roomId);

            // Check if game is over
            if (gameRoomService.isLastQuestion(roomId)) {
                scheduler.schedule(() -> {
                    Map<String, Object> finalResult = gameRoomService.finalizeGame(roomId);
                    finalResult.put("type", "GAME_OVER");
                    messagingTemplate.convertAndSend("/topic/game/" + roomId, finalResult);
                }, 3, TimeUnit.SECONDS);
            } else {
                gameRoomService.advanceQuestion(roomId);
                scheduler.schedule(() -> sendQuestion(roomId), 3, TimeUnit.SECONDS);
            }
        }
    }

    private void sendQuestion(String roomId) {
        Map<String, Object> question = gameRoomService.getCurrentQuestion(roomId);
        if (question != null) {
            question.put("type", "QUESTION");
            messagingTemplate.convertAndSend("/topic/game/" + roomId, question);

            // Auto-advance after timeout (20s + 3s buffer)
            scheduler.schedule(() -> {
                ConcurrentHashMap<String, Map<String, Object>> answers = roundAnswers.get(roomId);
                if (answers != null) {
                    Map<String, String> state = gameRoomService.getRoomState(roomId);
                    // Force-submit for players who didn't answer
                    if (!answers.containsKey(state.get("player1"))) {
                        gameRoomService.processAnswer(roomId, UUID.fromString(state.get("player1")), "A", 20000);
                        answers.put(state.get("player1"), Map.of("correct", false, "points", 0, "totalScore", 0));
                    }
                    if (!answers.containsKey(state.get("player2"))) {
                        gameRoomService.processAnswer(roomId, UUID.fromString(state.get("player2")), "A", 20000);
                        answers.put(state.get("player2"), Map.of("correct", false, "points", 0, "totalScore", 0));
                    }
                }
            }, 23, TimeUnit.SECONDS);
        }
    }
}
