package com.triviaquiz.websocket;

import com.triviaquiz.model.entity.GuestProfile;
import com.triviaquiz.repository.GuestProfileRepository;
import com.triviaquiz.service.GameRoomService;
import com.triviaquiz.service.GuestSessionService;
import com.triviaquiz.service.MatchmakingService;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.*;

@Controller
public class MatchmakingHandler {

    private final MatchmakingService matchmakingService;
    private final GameRoomService gameRoomService;
    private final GuestSessionService sessionService;
    private final GuestProfileRepository guestProfileRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(2);
    private final ConcurrentHashMap<String, ScheduledFuture<?>> searchTasks = new ConcurrentHashMap<>();

    public MatchmakingHandler(MatchmakingService matchmakingService,
                               GameRoomService gameRoomService,
                               GuestSessionService sessionService,
                               GuestProfileRepository guestProfileRepository,
                               SimpMessagingTemplate messagingTemplate) {
        this.matchmakingService = matchmakingService;
        this.gameRoomService = gameRoomService;
        this.sessionService = sessionService;
        this.guestProfileRepository = guestProfileRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @MessageMapping("/matchmaking/join")
    public void joinMatchmaking(@Header("simpSessionAttributes") Map<String, Object> attrs,
                                 @Header("X-Session-Token") String token) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        GuestProfile profile = guestProfileRepository.findById(guestId).orElseThrow();

        matchmakingService.joinQueue(guestId, profile.getEloRating(), profile.getNickname());

        long position = matchmakingService.getQueuePosition(guestId, profile.getNickname());
        messagingTemplate.convertAndSendToUser(
                token, "/queue/matchmaking",
                Map.of("type", "QUEUED", "position", position));

        // Start polling for match
        final int[] attempt = {0};
        ScheduledFuture<?> task = scheduler.scheduleAtFixedRate(() -> {
            attempt[0]++;
            String[] match = matchmakingService.findMatch(
                    guestId, profile.getEloRating(), profile.getNickname(), attempt[0]);

            if (match != null) {
                UUID opponentId = UUID.fromString(match[0]);
                String opponentNickname = match.length > 1 ? match[1] : "Unknown";
                GuestProfile opponent = guestProfileRepository.findById(opponentId).orElse(null);

                String roomId = gameRoomService.createRoom(guestId, opponentId);

                // Notify both players
                messagingTemplate.convertAndSendToUser(
                        token, "/queue/matchmaking",
                        Map.of("type", "MATCHED", "roomId", roomId,
                                "opponent", Map.of("nickname", opponentNickname,
                                        "elo", opponent != null ? opponent.getEloRating() : 1200)));

                // Cancel the search task
                ScheduledFuture<?> f = searchTasks.remove(guestId.toString());
                if (f != null) f.cancel(false);
            }
        }, 2, 2, TimeUnit.SECONDS);

        searchTasks.put(guestId.toString(), task);

        // Auto-cancel after 60 seconds
        scheduler.schedule(() -> {
            ScheduledFuture<?> f = searchTasks.remove(guestId.toString());
            if (f != null && !f.isCancelled()) {
                f.cancel(false);
                matchmakingService.leaveQueue(guestId, profile.getNickname());
                messagingTemplate.convertAndSendToUser(
                        token, "/queue/matchmaking",
                        Map.of("type", "TIMEOUT"));
            }
        }, 60, TimeUnit.SECONDS);
    }

    @MessageMapping("/matchmaking/cancel")
    public void cancelMatchmaking(@Header("X-Session-Token") String token) {
        UUID guestId = sessionService.getGuestIdFromToken(token);
        GuestProfile profile = guestProfileRepository.findById(guestId).orElseThrow();

        matchmakingService.leaveQueue(guestId, profile.getNickname());
        ScheduledFuture<?> task = searchTasks.remove(guestId.toString());
        if (task != null) task.cancel(false);

        messagingTemplate.convertAndSendToUser(
                token, "/queue/matchmaking",
                Map.of("type", "CANCELLED"));
    }
}
