package com.triviaquiz.service;

import com.triviaquiz.model.dto.AnswerResultResponse;
import com.triviaquiz.model.dto.QuestionResponse;
import com.triviaquiz.model.dto.SubmitAnswerRequest;
import com.triviaquiz.model.entity.*;
import com.triviaquiz.model.enums.DifficultyLevel;
import com.triviaquiz.repository.*;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class DailyChallengeService {

    private static final String DAILY_COMPLETED_PREFIX = "tqg:daily:";
    private static final String DAILY_SESSION_PREFIX = "tqg:daily-session:";
    private static final Duration SESSION_TTL = Duration.ofMinutes(30);

    private final DailyChallengeRepository challengeRepository;
    private final DailyChallengeQuestionRepository challengeQuestionRepository;
    private final DailyChallengeCompletionRepository completionRepository;
    private final QuestionService questionService;
    private final QuestionRepository questionRepository;
    private final TopicRepository topicRepository;
    private final GuestProfileRepository guestProfileRepository;
    private final ScoringService scoringService;
    private final RedisTemplate<String, Object> redisTemplate;

    public DailyChallengeService(DailyChallengeRepository challengeRepository,
                                  DailyChallengeQuestionRepository challengeQuestionRepository,
                                  DailyChallengeCompletionRepository completionRepository,
                                  QuestionService questionService,
                                  QuestionRepository questionRepository,
                                  TopicRepository topicRepository,
                                  GuestProfileRepository guestProfileRepository,
                                  ScoringService scoringService,
                                  RedisTemplate<String, Object> redisTemplate) {
        this.challengeRepository = challengeRepository;
        this.challengeQuestionRepository = challengeQuestionRepository;
        this.completionRepository = completionRepository;
        this.questionService = questionService;
        this.questionRepository = questionRepository;
        this.topicRepository = topicRepository;
        this.guestProfileRepository = guestProfileRepository;
        this.scoringService = scoringService;
        this.redisTemplate = redisTemplate;
    }

    @Transactional
    public DailyChallenge generateChallenge(LocalDate date) {
        if (challengeRepository.findByChallengeDate(date).isPresent()) {
            return challengeRepository.findByChallengeDate(date).get();
        }

        List<Topic> topics = topicRepository.findAll();
        Topic topic = topics.get(date.getDayOfYear() % topics.size());

        DifficultyLevel difficulty = switch (date.getDayOfYear() % 3) {
            case 0 -> DifficultyLevel.EASY;
            case 1 -> DifficultyLevel.MEDIUM;
            default -> DifficultyLevel.HARD;
        };

        DailyChallenge challenge = new DailyChallenge();
        challenge.setChallengeDate(date);
        challenge.setTopic(topic);
        challenge.setDifficulty(difficulty);
        challenge.setQuestionCount(10);
        challenge = challengeRepository.save(challenge);

        List<Question> questions = questionService.getRandomQuestions(topic.getId(), difficulty, 10);
        for (int i = 0; i < questions.size(); i++) {
            DailyChallengeQuestion dcq = new DailyChallengeQuestion();
            dcq.setChallenge(challenge);
            dcq.setQuestion(questions.get(i));
            dcq.setQuestionOrder(i);
            challengeQuestionRepository.save(dcq);
        }

        return challenge;
    }

    public DailyChallenge getTodayChallenge() {
        LocalDate today = LocalDate.now();
        return challengeRepository.findByChallengeDate(today)
                .orElseGet(() -> generateChallenge(today));
    }

    public boolean hasCompletedToday(UUID guestId) {
        String key = DAILY_COMPLETED_PREFIX + LocalDate.now() + ":completed";
        return Boolean.TRUE.equals(redisTemplate.opsForSet().isMember(key, guestId.toString()));
    }

    // --- Session-based game play methods ---

    private String sessionKey(UUID guestId) {
        return DAILY_SESSION_PREFIX + LocalDate.now() + ":" + guestId;
    }

    @Transactional
    public String startSession(UUID guestId) {
        if (hasCompletedToday(guestId)) {
            throw new IllegalStateException("Already completed today's challenge");
        }

        DailyChallenge challenge = getTodayChallenge();
        List<DailyChallengeQuestion> dcQuestions =
                challengeQuestionRepository.findByChallengeIdWithQuestions(challenge.getId());

        if (dcQuestions.isEmpty()) {
            throw new IllegalStateException("No questions available for today's challenge");
        }

        String key = sessionKey(guestId);

        // Store question IDs as a list in Redis
        String questionsKey = key + ":questions";
        redisTemplate.delete(questionsKey);
        for (DailyChallengeQuestion dcq : dcQuestions) {
            redisTemplate.opsForList().rightPush(questionsKey, dcq.getQuestion().getId().toString());
        }
        redisTemplate.expire(questionsKey, SESSION_TTL);

        // Store session state: index, score, streak, challengeId
        redisTemplate.opsForHash().putAll(key, Map.of(
                "index", "0",
                "score", "0",
                "streak", "0",
                "correctCount", "0",
                "challengeId", challenge.getId().toString(),
                "difficulty", challenge.getDifficulty().name(),
                "questionCount", String.valueOf(dcQuestions.size())
        ));
        redisTemplate.expire(key, SESSION_TTL);

        return guestId.toString();
    }

    public QuestionResponse getCurrentQuestion(UUID guestId) {
        String key = sessionKey(guestId);
        Map<Object, Object> state = redisTemplate.opsForHash().entries(key);
        if (state.isEmpty()) {
            throw new IllegalStateException("No active daily challenge session");
        }

        int index = Integer.parseInt(state.get("index").toString());
        int questionCount = Integer.parseInt(state.get("questionCount").toString());
        String difficulty = state.get("difficulty").toString();

        String questionsKey = key + ":questions";
        Object questionIdObj = redisTemplate.opsForList().index(questionsKey, index);
        if (questionIdObj == null) {
            throw new IllegalStateException("No more questions");
        }

        Long questionId = Long.parseLong(questionIdObj.toString());
        Question question = questionRepository.findById(questionId)
                .orElseThrow(() -> new IllegalStateException("Question not found"));

        int timeLimit = switch (DifficultyLevel.valueOf(difficulty)) {
            case EASY -> 20;
            case MEDIUM -> 25;
            case HARD -> 30;
        };

        return new QuestionResponse(
                question.getId(),
                index,
                questionCount,
                question.getQuestionText(),
                question.getOptionA(),
                question.getOptionB(),
                question.getOptionC(),
                question.getOptionD(),
                difficulty,
                timeLimit
        );
    }

    @Transactional
    public AnswerResultResponse submitAnswer(UUID guestId, SubmitAnswerRequest request) {
        String key = sessionKey(guestId);
        Map<Object, Object> state = redisTemplate.opsForHash().entries(key);
        if (state.isEmpty()) {
            throw new IllegalStateException("No active daily challenge session");
        }

        int index = Integer.parseInt(state.get("index").toString());
        int score = Integer.parseInt(state.get("score").toString());
        int streak = Integer.parseInt(state.get("streak").toString());
        int correctCount = Integer.parseInt(state.get("correctCount").toString());
        int questionCount = Integer.parseInt(state.get("questionCount").toString());
        String difficulty = state.get("difficulty").toString();
        Long challengeId = Long.parseLong(state.get("challengeId").toString());

        String questionsKey = key + ":questions";
        Long questionId = Long.parseLong(redisTemplate.opsForList().index(questionsKey, index).toString());
        Question question = questionRepository.findById(questionId)
                .orElseThrow(() -> new IllegalStateException("Question not found"));

        boolean correct = question.getCorrectOption().equals(request.selectedOption());
        streak = correct ? streak + 1 : 0;
        if (correct) correctCount++;

        int points = scoringService.calculatePoints(
                DifficultyLevel.valueOf(difficulty), request.responseMs(), correct ? streak : 0, correct);
        score += points;

        int nextIndex = index + 1;

        // Update Redis state
        redisTemplate.opsForHash().putAll(key, Map.of(
                "index", String.valueOf(nextIndex),
                "score", String.valueOf(score),
                "streak", String.valueOf(streak),
                "correctCount", String.valueOf(correctCount)
        ));

        // If this was the last question, record the completion
        if (nextIndex >= questionCount) {
            recordCompletion(guestId, challengeId, score, correctCount);
        }

        return new AnswerResultResponse(
                correct,
                question.getCorrectOption(),
                question.getExplanation(),
                points,
                score,
                streak
        );
    }

    @Transactional
    public void recordCompletion(UUID guestId, Long challengeId, int score, int correctAnswers) {
        GuestProfile guest = guestProfileRepository.findById(guestId)
                .orElseThrow(() -> new IllegalArgumentException("Guest not found"));

        DailyChallenge challenge = challengeRepository.findById(challengeId)
                .orElseThrow(() -> new IllegalArgumentException("Challenge not found"));

        DailyChallengeCompletion completion = new DailyChallengeCompletion();
        completion.setChallenge(challenge);
        completion.setGuest(guest);
        completion.setScore(score);
        completion.setCorrectAnswers(correctAnswers);
        completionRepository.save(completion);

        // Mark as completed in Redis
        String completedKey = DAILY_COMPLETED_PREFIX + LocalDate.now() + ":completed";
        redisTemplate.opsForSet().add(completedKey, guestId.toString());
        redisTemplate.expire(completedKey, Duration.ofDays(2));
    }

    public Map<String, Object> getResults(UUID guestId) {
        String key = sessionKey(guestId);
        Map<Object, Object> state = redisTemplate.opsForHash().entries(key);
        if (state.isEmpty()) {
            throw new IllegalStateException("No daily challenge session found");
        }

        int score = Integer.parseInt(state.get("score").toString());
        int correctCount = Integer.parseInt(state.get("correctCount").toString());
        int questionCount = Integer.parseInt(state.get("questionCount").toString());

        DailyChallenge challenge = getTodayChallenge();
        int currentStreak = calculateStreak(guestId);
        int bestStreak = getBestStreak(guestId);

        return Map.of(
                "score", score,
                "correctAnswers", correctCount,
                "totalQuestions", questionCount,
                "currentStreak", currentStreak,
                "bestStreak", bestStreak,
                "topicName", challenge.getTopic().getDisplayName()
        );
    }

    public int calculateStreak(UUID guestId) {
        List<DailyChallengeCompletion> completions = completionRepository.findRecentByGuestId(guestId);
        if (completions.isEmpty()) return 0;

        int streak = 0;
        LocalDate expectedDate = LocalDate.now();

        for (DailyChallengeCompletion c : completions) {
            LocalDate completionDate = c.getChallenge().getChallengeDate();
            if (completionDate.equals(expectedDate)) {
                streak++;
                expectedDate = expectedDate.minusDays(1);
            } else if (completionDate.equals(expectedDate.minusDays(1)) && streak == 0) {
                expectedDate = completionDate;
                streak++;
                expectedDate = expectedDate.minusDays(1);
            } else {
                break;
            }
        }
        return streak;
    }

    public int getBestStreak(UUID guestId) {
        List<DailyChallengeCompletion> completions = completionRepository.findRecentByGuestId(guestId);
        if (completions.isEmpty()) return 0;

        int best = 0;
        int current = 0;
        LocalDate expectedDate = null;

        for (DailyChallengeCompletion c : completions) {
            LocalDate date = c.getChallenge().getChallengeDate();
            if (expectedDate == null || date.equals(expectedDate)) {
                current++;
                expectedDate = date.minusDays(1);
            } else {
                best = Math.max(best, current);
                current = 1;
                expectedDate = date.minusDays(1);
            }
        }
        return Math.max(best, current);
    }
}
