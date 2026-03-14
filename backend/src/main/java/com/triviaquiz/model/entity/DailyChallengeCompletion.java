package com.triviaquiz.model.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "daily_challenge_completions",
       uniqueConstraints = @UniqueConstraint(columnNames = {"challenge_id", "guest_id"}))
public class DailyChallengeCompletion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "challenge_id", nullable = false)
    private DailyChallenge challenge;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "guest_id", nullable = false)
    private GuestProfile guest;

    @Column(nullable = false)
    private Integer score = 0;

    @Column(name = "correct_answers", nullable = false)
    private Integer correctAnswers = 0;

    @Column(name = "completed_at", nullable = false)
    private Instant completedAt;

    @PrePersist
    protected void onCreate() { this.completedAt = Instant.now(); }

    public DailyChallengeCompletion() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public DailyChallenge getChallenge() { return challenge; }
    public void setChallenge(DailyChallenge challenge) { this.challenge = challenge; }
    public GuestProfile getGuest() { return guest; }
    public void setGuest(GuestProfile guest) { this.guest = guest; }
    public Integer getScore() { return score; }
    public void setScore(Integer score) { this.score = score; }
    public Integer getCorrectAnswers() { return correctAnswers; }
    public void setCorrectAnswers(Integer correctAnswers) { this.correctAnswers = correctAnswers; }
    public Instant getCompletedAt() { return completedAt; }
}
