package com.triviaquiz.service;

import com.triviaquiz.model.dto.TopicResponse;
import com.triviaquiz.model.entity.Question;
import com.triviaquiz.model.entity.Topic;
import com.triviaquiz.model.enums.DifficultyLevel;
import com.triviaquiz.repository.QuestionRepository;
import com.triviaquiz.repository.TopicRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class QuestionService {

    private final TopicRepository topicRepository;
    private final QuestionRepository questionRepository;

    public QuestionService(TopicRepository topicRepository, QuestionRepository questionRepository) {
        this.topicRepository = topicRepository;
        this.questionRepository = questionRepository;
    }

    public List<TopicResponse> getAllTopicsWithCounts() {
        List<Topic> topics = topicRepository.findAll();
        return topics.stream()
                .sorted((a, b) -> a.getSortOrder().compareTo(b.getSortOrder()))
                .map(t -> new TopicResponse(
                        t.getId(),
                        t.getSlug(),
                        t.getDisplayName(),
                        t.getIcon(),
                        (int) questionRepository.countByTopicAndDifficulty(t.getId(), DifficultyLevel.EASY),
                        (int) questionRepository.countByTopicAndDifficulty(t.getId(), DifficultyLevel.MEDIUM),
                        (int) questionRepository.countByTopicAndDifficulty(t.getId(), DifficultyLevel.HARD)
                ))
                .toList();
    }

    public List<Question> getRandomQuestions(Long topicId, DifficultyLevel difficulty, int count) {
        return questionRepository.findRandomQuestions(topicId, difficulty.name(), count);
    }
}
