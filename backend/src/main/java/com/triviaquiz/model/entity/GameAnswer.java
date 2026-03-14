package com.triviaquiz.model.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "game_answers")
public class GameAnswer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "participant_id", nullable = false)
    private GameParticipant participant;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(name = "question_index", nullable = false)
    private Integer questionIndex;

    @Column(name = "selected_option", columnDefinition = "CHAR(1)")
    @JdbcTypeCode(SqlTypes.CHAR)
    private String selectedOption;

    @Column(name = "is_correct", nullable = false)
    private Boolean isCorrect;

    @Column(name = "response_ms")
    private Integer responseMs;

    @Column(nullable = false)
    private Integer points = 0;

    public GameAnswer() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public GameParticipant getParticipant() { return participant; }
    public void setParticipant(GameParticipant participant) { this.participant = participant; }
    public Question getQuestion() { return question; }
    public void setQuestion(Question question) { this.question = question; }
    public Integer getQuestionIndex() { return questionIndex; }
    public void setQuestionIndex(Integer questionIndex) { this.questionIndex = questionIndex; }
    public String getSelectedOption() { return selectedOption; }
    public void setSelectedOption(String selectedOption) { this.selectedOption = selectedOption; }
    public Boolean getIsCorrect() { return isCorrect; }
    public void setIsCorrect(Boolean isCorrect) { this.isCorrect = isCorrect; }
    public Integer getResponseMs() { return responseMs; }
    public void setResponseMs(Integer responseMs) { this.responseMs = responseMs; }
    public Integer getPoints() { return points; }
    public void setPoints(Integer points) { this.points = points; }
}
