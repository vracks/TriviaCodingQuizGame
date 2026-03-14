package com.triviaquiz.repository;

import com.triviaquiz.model.entity.GameAnswer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface GameAnswerRepository extends JpaRepository<GameAnswer, Long> {
    List<GameAnswer> findByParticipantIdOrderByQuestionIndex(Long participantId);

    @Query("SELECT a FROM GameAnswer a JOIN FETCH a.question WHERE a.participant.id = :participantId ORDER BY a.questionIndex")
    List<GameAnswer> findByParticipantIdWithQuestionOrderByQuestionIndex(Long participantId);
}
