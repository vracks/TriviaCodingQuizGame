package com.triviaquiz.repository;

import com.triviaquiz.model.entity.Question;
import com.triviaquiz.model.enums.DifficultyLevel;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {

    @Query("SELECT COUNT(q) FROM Question q WHERE q.topic.id = :topicId AND q.difficulty = :difficulty AND q.isActive = true")
    long countByTopicAndDifficulty(@Param("topicId") Long topicId, @Param("difficulty") DifficultyLevel difficulty);

    @Query(value = "SELECT * FROM questions WHERE topic_id = :topicId AND difficulty = :difficulty AND is_active = true ORDER BY RANDOM() LIMIT :limit", nativeQuery = true)
    List<Question> findRandomQuestions(@Param("topicId") Long topicId, @Param("difficulty") String difficulty, @Param("limit") int limit);
}
