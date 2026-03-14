package com.triviaquiz.service;

import com.triviaquiz.model.dto.*;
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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class QuizService {

    private static final String GAME_PREFIX = "tqg:game:";
    private static final String GAME_QUESTIONS_PREFIX = "tqg:game:";
    private static final Duration GAME_TTL = Duration.ofMinutes(15);

    private final GameSessionRepository gameSessionRepository;
    private final GameParticipantRepository participantRepository;
    private final GameAnswerRepository answerRepository;
    private final GuestProfileRepository guestProfileRepository;
    private final QuestionRepository questionRepository;
    private final QuestionService questionService;
    private final ScoringService scoringService;
    private final TopicRepository topicRepository;
    private final LeaderboardService leaderboardService;
    private final RedisTemplate<String, Object> redisTemplate;

    public QuizService(GameSessionRepository gameSessionRepository,
                       GameParticipantRepository participantRepository,
                       GameAnswerRepository answerRepository,
                       GuestProfileRepository guestProfileRepository,
                       QuestionRepository questionRepository,
                       QuestionService questionService,
                       ScoringService scoringService,
                       TopicRepository topicRepository,
                       LeaderboardService leaderboardService,
                       RedisTemplate<String, Object> redisTemplate) {
        this.gameSessionRepository = gameSessionRepository;
        this.participantRepository = participantRepository;
        this.answerRepository = answerRepository;
        this.guestProfileRepository = guestProfileRepository;
        this.questionRepository = questionRepository;
        this.questionService = questionService;
        this.scoringService = scoringService;
        this.topicRepository = topicRepository;
        this.leaderboardService = leaderboardService;
        this.redisTemplate = redisTemplate;
    }

    @Transactional
    public UUID startQuiz(UUID guestId, StartQuizRequest request) {
        Topic topic = topicRepository.findById(request.topicId())
                .orElseThrow(() -> new IllegalArgumentException("Topic not found"));
        GuestProfile guest = guestProfileRepository.findById(guestId)
                .orElseThrow(() -> new IllegalArgumentException("Guest not found"));

        List<Question> questions = questionService.getRandomQuestions(
                request.topicId(), request.difficulty(), request.questionCount());

        if (questions.size() < request.questionCount()) {
            throw new IllegalArgumentException("Not enough questions available for this topic/difficulty");
        }

        GameSession session = new GameSession();
        session.setMode(GameMode.SOLO);
        session.setStatus(GameStatus.IN_PROGRESS);
        session.setTopic(topic);
        session.setDifficulty(request.difficulty());
        session.setQuestionCount(request.questionCount());
        session.setCurrentQuestionIndex(0);
        session = gameSessionRepository.save(session);

        GameParticipant participant = new GameParticipant(session, guest);
        participantRepository.save(participant);

        // Store question IDs in Redis for fast retrieval
        String questionsKey = GAME_QUESTIONS_PREFIX + session.getId() + ":questions";
        for (Question q : questions) {
            redisTemplate.opsForList().rightPush(questionsKey, q.getId().toString());
        }
        redisTemplate.expire(questionsKey, GAME_TTL);

        return session.getId();
    }

    public QuestionResponse getCurrentQuestion(UUID sessionId) {
        GameSession session = gameSessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Quiz session not found"));

        if (session.getStatus() != GameStatus.IN_PROGRESS) {
            throw new IllegalStateException("Quiz is not in progress");
        }

        int index = session.getCurrentQuestionIndex();
        String questionsKey = GAME_QUESTIONS_PREFIX + sessionId + ":questions";
        Object questionIdObj = redisTemplate.opsForList().index(questionsKey, index);

        if (questionIdObj == null) {
            throw new IllegalStateException("No more questions available");
        }

        Long questionId = Long.parseLong(questionIdObj.toString());
        Question question = questionRepository.findById(questionId)
                .orElseThrow(() -> new IllegalStateException("Question not found"));

        int timeLimit = switch (session.getDifficulty()) {
            case EASY -> 20;
            case MEDIUM -> 25;
            case HARD -> 30;
        };

        return new QuestionResponse(
                question.getId(),
                index,
                session.getQuestionCount(),
                question.getQuestionText(),
                question.getOptionA(),
                question.getOptionB(),
                question.getOptionC(),
                question.getOptionD(),
                session.getDifficulty().name(),
                timeLimit
        );
    }

    @Transactional
    public AnswerResultResponse submitAnswer(UUID sessionId, UUID guestId, SubmitAnswerRequest request) {
        GameSession session = gameSessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Quiz session not found"));

        if (session.getStatus() != GameStatus.IN_PROGRESS) {
            throw new IllegalStateException("Quiz is not in progress");
        }

        GameParticipant participant = participantRepository.findBySessionIdAndGuestId(sessionId, guestId)
                .orElseThrow(() -> new IllegalArgumentException("Not a participant in this quiz"));

        int index = session.getCurrentQuestionIndex();
        String questionsKey = GAME_QUESTIONS_PREFIX + sessionId + ":questions";
        Long questionId = Long.parseLong(redisTemplate.opsForList().index(questionsKey, index).toString());
        Question question = questionRepository.findById(questionId)
                .orElseThrow(() -> new IllegalStateException("Question not found"));

        boolean correct = question.getCorrectOption().equals(request.selectedOption());

        int streak = correct ? participant.getCurrentStreak() + 1 : 0;
        participant.setCurrentStreak(streak);

        int points = scoringService.calculatePoints(
                session.getDifficulty(), request.responseMs(), correct ? streak : 0, correct);
        participant.setScore(participant.getScore() + points);

        GameAnswer answer = new GameAnswer();
        answer.setParticipant(participant);
        answer.setQuestion(question);
        answer.setQuestionIndex(index);
        answer.setSelectedOption(request.selectedOption());
        answer.setIsCorrect(correct);
        answer.setResponseMs(request.responseMs());
        answer.setPoints(points);
        answerRepository.save(answer);

        // Advance to next question or complete quiz
        int nextIndex = index + 1;
        if (nextIndex >= session.getQuestionCount()) {
            session.setStatus(GameStatus.COMPLETED);
            session.setCompletedAt(Instant.now());
            participant.setIsWinner(true);

            // Update guest profile stats
            GuestProfile guest = participant.getGuest();
            guest.setGamesPlayed(guest.getGamesPlayed() + 1);
            guest.setTotalScore(guest.getTotalScore() + participant.getScore());
            guest.setLastSeenAt(Instant.now());
            guestProfileRepository.save(guest);

            // Update leaderboards
            leaderboardService.updateScore(guestId, participant.getScore(), session.getTopic().getSlug());
        } else {
            session.setCurrentQuestionIndex(nextIndex);
        }

        participantRepository.save(participant);
        gameSessionRepository.save(session);

        return new AnswerResultResponse(
                correct,
                question.getCorrectOption(),
                question.getExplanation(),
                points,
                participant.getScore(),
                streak
        );
    }

    @Transactional(readOnly = true)
    public QuizResultResponse getResults(UUID sessionId, UUID guestId) {
        GameSession session = gameSessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Quiz session not found"));

        if (session.getStatus() != GameStatus.COMPLETED) {
            throw new IllegalStateException("Quiz is not completed yet");
        }

        GameParticipant participant = participantRepository.findBySessionIdAndGuestId(sessionId, guestId)
                .orElseThrow(() -> new IllegalArgumentException("Not a participant in this quiz"));

        List<GameAnswer> answers = answerRepository.findByParticipantIdOrderByQuestionIndex(participant.getId());

        int correctCount = (int) answers.stream().filter(GameAnswer::getIsCorrect).count();
        int maxStreak = 0;
        int currentStreak = 0;
        for (GameAnswer a : answers) {
            if (a.getIsCorrect()) {
                currentStreak++;
                maxStreak = Math.max(maxStreak, currentStreak);
            } else {
                currentStreak = 0;
            }
        }

        List<QuizResultResponse.AnswerSummary> summaries = new ArrayList<>();
        for (GameAnswer a : answers) {
            Question q = a.getQuestion();
            summaries.add(new QuizResultResponse.AnswerSummary(
                    a.getQuestionIndex(),
                    q.getQuestionText(),
                    a.getSelectedOption(),
                    q.getCorrectOption(),
                    a.getIsCorrect(),
                    a.getPoints(),
                    q.getExplanation()
            ));
        }

        return new QuizResultResponse(
                sessionId,
                session.getTopic().getDisplayName(),
                session.getDifficulty().name(),
                session.getQuestionCount(),
                correctCount,
                participant.getScore(),
                maxStreak,
                summaries
        );
    }
}
