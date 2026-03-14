package com.triviaquiz.service;

import com.triviaquiz.model.entity.*;
import com.triviaquiz.model.enums.DifficultyLevel;
import com.triviaquiz.model.enums.GameMode;
import com.triviaquiz.model.enums.GameStatus;
import com.triviaquiz.repository.*;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Service
public class GameRoomService {

    private static final String GAME_PREFIX = "tqg:game:";
    private static final Duration GAME_TTL = Duration.ofMinutes(15);
    private static final int QUESTIONS_PER_GAME = 10;

    private final GameSessionRepository gameSessionRepository;
    private final GameParticipantRepository participantRepository;
    private final GameAnswerRepository answerRepository;
    private final GuestProfileRepository guestProfileRepository;
    private final QuestionRepository questionRepository;
    private final QuestionService questionService;
    private final ScoringService scoringService;
    private final EloService eloService;
    private final TopicRepository topicRepository;
    private final RedisTemplate<String, Object> redisTemplate;

    public GameRoomService(GameSessionRepository gameSessionRepository,
                           GameParticipantRepository participantRepository,
                           GameAnswerRepository answerRepository,
                           GuestProfileRepository guestProfileRepository,
                           QuestionRepository questionRepository,
                           QuestionService questionService,
                           ScoringService scoringService,
                           EloService eloService,
                           TopicRepository topicRepository,
                           RedisTemplate<String, Object> redisTemplate) {
        this.gameSessionRepository = gameSessionRepository;
        this.participantRepository = participantRepository;
        this.answerRepository = answerRepository;
        this.guestProfileRepository = guestProfileRepository;
        this.questionRepository = questionRepository;
        this.questionService = questionService;
        this.scoringService = scoringService;
        this.eloService = eloService;
        this.topicRepository = topicRepository;
        this.redisTemplate = redisTemplate;
    }

    @Transactional
    public String createRoom(UUID player1Id, UUID player2Id) {
        String roomCode = UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        // Pick a random topic and medium difficulty
        List<Topic> topics = topicRepository.findAll();
        Topic topic = topics.get(new Random().nextInt(topics.size()));
        DifficultyLevel difficulty = DifficultyLevel.MEDIUM;

        GuestProfile p1 = guestProfileRepository.findById(player1Id).orElseThrow();
        GuestProfile p2 = guestProfileRepository.findById(player2Id).orElseThrow();

        GameSession session = new GameSession();
        session.setMode(GameMode.MULTIPLAYER);
        session.setStatus(GameStatus.IN_PROGRESS);
        session.setTopic(topic);
        session.setDifficulty(difficulty);
        session.setQuestionCount(QUESTIONS_PER_GAME);
        session.setCurrentQuestionIndex(0);
        session.setRoomCode(roomCode);
        session = gameSessionRepository.save(session);

        participantRepository.save(new GameParticipant(session, p1));
        participantRepository.save(new GameParticipant(session, p2));

        // Store questions in Redis
        List<Question> questions = questionService.getRandomQuestions(topic.getId(), difficulty, QUESTIONS_PER_GAME);
        String questionsKey = GAME_PREFIX + session.getId() + ":questions";
        for (Question q : questions) {
            redisTemplate.opsForList().rightPush(questionsKey, q.getId().toString());
        }
        redisTemplate.expire(questionsKey, GAME_TTL);

        // Store room state in Redis
        String roomKey = GAME_PREFIX + session.getId();
        Map<String, String> roomState = new HashMap<>();
        roomState.put("roomCode", roomCode);
        roomState.put("sessionId", session.getId().toString());
        roomState.put("player1", player1Id.toString());
        roomState.put("player2", player2Id.toString());
        roomState.put("player1Ready", "false");
        roomState.put("player2Ready", "false");
        roomState.put("currentQuestion", "0");
        roomState.put("totalQuestions", String.valueOf(QUESTIONS_PER_GAME));
        roomState.put("topicName", topic.getDisplayName());
        roomState.put("difficulty", difficulty.name());
        redisTemplate.opsForHash().putAll(roomKey, roomState);
        redisTemplate.expire(roomKey, GAME_TTL);

        return session.getId().toString();
    }

    public void markReady(String sessionId, UUID playerId) {
        String roomKey = GAME_PREFIX + sessionId;
        String p1 = (String) redisTemplate.opsForHash().get(roomKey, "player1");
        if (playerId.toString().equals(p1)) {
            redisTemplate.opsForHash().put(roomKey, "player1Ready", "true");
        } else {
            redisTemplate.opsForHash().put(roomKey, "player2Ready", "true");
        }
    }

    public boolean areBothReady(String sessionId) {
        String roomKey = GAME_PREFIX + sessionId;
        String p1Ready = (String) redisTemplate.opsForHash().get(roomKey, "player1Ready");
        String p2Ready = (String) redisTemplate.opsForHash().get(roomKey, "player2Ready");
        return "true".equals(p1Ready) && "true".equals(p2Ready);
    }

    public Map<String, Object> getCurrentQuestion(String sessionId) {
        String roomKey = GAME_PREFIX + sessionId;
        String indexStr = (String) redisTemplate.opsForHash().get(roomKey, "currentQuestion");
        int index = Integer.parseInt(indexStr);

        String questionsKey = GAME_PREFIX + sessionId + ":questions";
        Object qIdObj = redisTemplate.opsForList().index(questionsKey, index);
        if (qIdObj == null) return null;

        Long questionId = Long.parseLong(qIdObj.toString());
        Question q = questionRepository.findById(questionId).orElse(null);
        if (q == null) return null;

        String totalStr = (String) redisTemplate.opsForHash().get(roomKey, "totalQuestions");

        Map<String, Object> result = new HashMap<>();
        result.put("questionId", q.getId());
        result.put("questionIndex", index);
        result.put("totalQuestions", Integer.parseInt(totalStr));
        result.put("questionText", q.getQuestionText());
        result.put("optionA", q.getOptionA());
        result.put("optionB", q.getOptionB());
        result.put("optionC", q.getOptionC());
        result.put("optionD", q.getOptionD());
        result.put("timeLimit", 20);
        return result;
    }

    @Transactional
    public Map<String, Object> processAnswer(String sessionId, UUID playerId, String selectedOption, int responseMs) {
        String roomKey = GAME_PREFIX + sessionId;
        String indexStr = (String) redisTemplate.opsForHash().get(roomKey, "currentQuestion");
        int index = Integer.parseInt(indexStr);

        String questionsKey = GAME_PREFIX + sessionId + ":questions";
        Long questionId = Long.parseLong(redisTemplate.opsForList().index(questionsKey, index).toString());
        Question question = questionRepository.findById(questionId).orElseThrow();

        UUID sessionUuid = UUID.fromString(sessionId);
        GameParticipant participant = participantRepository.findBySessionIdAndGuestId(sessionUuid, playerId)
                .orElseThrow();

        boolean correct = question.getCorrectOption().equals(selectedOption);
        int streak = correct ? participant.getCurrentStreak() + 1 : 0;
        participant.setCurrentStreak(streak);

        DifficultyLevel diff = DifficultyLevel.valueOf(
                (String) redisTemplate.opsForHash().get(roomKey, "difficulty"));
        int points = scoringService.calculatePoints(diff, responseMs, correct ? streak : 0, correct);
        participant.setScore(participant.getScore() + points);

        GameAnswer answer = new GameAnswer();
        answer.setParticipant(participant);
        answer.setQuestion(question);
        answer.setQuestionIndex(index);
        answer.setSelectedOption(selectedOption);
        answer.setIsCorrect(correct);
        answer.setResponseMs(responseMs);
        answer.setPoints(points);
        answerRepository.save(answer);
        participantRepository.save(participant);

        Map<String, Object> result = new HashMap<>();
        result.put("playerId", playerId.toString());
        result.put("correct", correct);
        result.put("correctOption", question.getCorrectOption());
        result.put("points", points);
        result.put("totalScore", participant.getScore());
        result.put("explanation", question.getExplanation());
        return result;
    }

    public void advanceQuestion(String sessionId) {
        String roomKey = GAME_PREFIX + sessionId;
        redisTemplate.opsForHash().increment(roomKey, "currentQuestion", 1);
    }

    public boolean isLastQuestion(String sessionId) {
        String roomKey = GAME_PREFIX + sessionId;
        int current = Integer.parseInt((String) redisTemplate.opsForHash().get(roomKey, "currentQuestion"));
        int total = Integer.parseInt((String) redisTemplate.opsForHash().get(roomKey, "totalQuestions"));
        return current + 1 >= total;
    }

    @Transactional
    public Map<String, Object> finalizeGame(String sessionId) {
        UUID sessionUuid = UUID.fromString(sessionId);
        GameSession session = gameSessionRepository.findById(sessionUuid).orElseThrow();
        session.setStatus(GameStatus.COMPLETED);
        session.setCompletedAt(Instant.now());
        gameSessionRepository.save(session);

        String roomKey = GAME_PREFIX + sessionId;
        String p1Id = (String) redisTemplate.opsForHash().get(roomKey, "player1");
        String p2Id = (String) redisTemplate.opsForHash().get(roomKey, "player2");

        GameParticipant p1 = participantRepository.findBySessionIdAndGuestId(sessionUuid, UUID.fromString(p1Id)).orElseThrow();
        GameParticipant p2 = participantRepository.findBySessionIdAndGuestId(sessionUuid, UUID.fromString(p2Id)).orElseThrow();

        boolean p1Wins = p1.getScore() >= p2.getScore();
        p1.setIsWinner(p1Wins);
        p2.setIsWinner(!p1Wins);

        // ELO calculation
        int[] newElos = eloService.calculateNewRatings(p1.getEloBefore(), p2.getEloBefore(), p1Wins);
        p1.setEloAfter(newElos[0]);
        p2.setEloAfter(newElos[1]);
        participantRepository.save(p1);
        participantRepository.save(p2);

        // Update guest profiles
        GuestProfile g1 = p1.getGuest();
        GuestProfile g2 = p2.getGuest();
        g1.setEloRating(newElos[0]);
        g1.setGamesPlayed(g1.getGamesPlayed() + 1);
        if (p1Wins) g1.setGamesWon(g1.getGamesWon() + 1);
        g1.setTotalScore(g1.getTotalScore() + p1.getScore());

        g2.setEloRating(newElos[1]);
        g2.setGamesPlayed(g2.getGamesPlayed() + 1);
        if (!p1Wins) g2.setGamesWon(g2.getGamesWon() + 1);
        g2.setTotalScore(g2.getTotalScore() + p2.getScore());

        guestProfileRepository.save(g1);
        guestProfileRepository.save(g2);

        Map<String, Object> result = new HashMap<>();
        result.put("winner", p1Wins ? p1Id : p2Id);
        result.put("player1", Map.of(
                "id", p1Id, "nickname", g1.getNickname(),
                "score", p1.getScore(), "eloChange", newElos[0] - p1.getEloBefore()));
        result.put("player2", Map.of(
                "id", p2Id, "nickname", g2.getNickname(),
                "score", p2.getScore(), "eloChange", newElos[1] - p2.getEloBefore()));
        return result;
    }

    public Map<String, String> getRoomState(String sessionId) {
        String roomKey = GAME_PREFIX + sessionId;
        Map<Object, Object> entries = redisTemplate.opsForHash().entries(roomKey);
        Map<String, String> result = new HashMap<>();
        entries.forEach((k, v) -> result.put(k.toString(), v.toString()));
        return result;
    }
}
