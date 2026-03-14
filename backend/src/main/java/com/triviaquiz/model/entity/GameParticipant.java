package com.triviaquiz.model.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "game_participants")
public class GameParticipant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private GameSession session;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "guest_id", nullable = false)
    private GuestProfile guest;

    @Column(nullable = false)
    private Integer score = 0;

    @Column(name = "elo_before")
    private Integer eloBefore;

    @Column(name = "elo_after")
    private Integer eloAfter;

    @Column(name = "is_winner")
    private Boolean isWinner;

    @Column(name = "current_streak", nullable = false)
    private Integer currentStreak = 0;

    public GameParticipant() {}

    public GameParticipant(GameSession session, GuestProfile guest) {
        this.session = session;
        this.guest = guest;
        this.eloBefore = guest.getEloRating();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public GameSession getSession() { return session; }
    public void setSession(GameSession session) { this.session = session; }
    public GuestProfile getGuest() { return guest; }
    public void setGuest(GuestProfile guest) { this.guest = guest; }
    public Integer getScore() { return score; }
    public void setScore(Integer score) { this.score = score; }
    public Integer getEloBefore() { return eloBefore; }
    public void setEloBefore(Integer eloBefore) { this.eloBefore = eloBefore; }
    public Integer getEloAfter() { return eloAfter; }
    public void setEloAfter(Integer eloAfter) { this.eloAfter = eloAfter; }
    public Boolean getIsWinner() { return isWinner; }
    public void setIsWinner(Boolean isWinner) { this.isWinner = isWinner; }
    public Integer getCurrentStreak() { return currentStreak; }
    public void setCurrentStreak(Integer currentStreak) { this.currentStreak = currentStreak; }
}
