package com.triviaquiz.model.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "daily_challenge_questions")
public class DailyChallengeQuestion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "challenge_id", nullable = false)
    private DailyChallenge challenge;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(name = "question_order", nullable = false)
    private Integer questionOrder;

    public DailyChallengeQuestion() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public DailyChallenge getChallenge() { return challenge; }
    public void setChallenge(DailyChallenge challenge) { this.challenge = challenge; }
    public Question getQuestion() { return question; }
    public void setQuestion(Question question) { this.question = question; }
    public Integer getQuestionOrder() { return questionOrder; }
    public void setQuestionOrder(Integer questionOrder) { this.questionOrder = questionOrder; }
}
