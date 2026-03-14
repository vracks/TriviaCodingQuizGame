package com.triviaquiz.repository;

import com.triviaquiz.model.entity.DailyChallengeQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface DailyChallengeQuestionRepository extends JpaRepository<DailyChallengeQuestion, Long> {
    List<DailyChallengeQuestion> findByChallengeIdOrderByQuestionOrder(Long challengeId);

    @Query("SELECT dcq FROM DailyChallengeQuestion dcq JOIN FETCH dcq.question WHERE dcq.challenge.id = :challengeId ORDER BY dcq.questionOrder")
    List<DailyChallengeQuestion> findByChallengeIdWithQuestions(@Param("challengeId") Long challengeId);
}
