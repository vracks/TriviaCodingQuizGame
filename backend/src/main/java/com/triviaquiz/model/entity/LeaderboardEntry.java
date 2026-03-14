package com.triviaquiz.model.entity;

import com.triviaquiz.model.enums.BoardScope;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "leaderboard_entries", indexes = {
    @Index(name = "idx_lb_scope_score", columnList = "scope, score DESC")
})
public class LeaderboardEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "guest_id", nullable = false)
    private GuestProfile guest;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private BoardScope scope;

    @Column(name = "topic_slug", length = 50)
    private String topicSlug;

    @Column(name = "week_key", length = 10)
    private String weekKey;

    @Column(nullable = false)
    private Long score = 0L;

    @Column(name = "games_played", nullable = false)
    private Integer gamesPlayed = 0;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    protected void onUpdate() { this.updatedAt = Instant.now(); }

    public LeaderboardEntry() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public GuestProfile getGuest() { return guest; }
    public void setGuest(GuestProfile guest) { this.guest = guest; }
    public BoardScope getScope() { return scope; }
    public void setScope(BoardScope scope) { this.scope = scope; }
    public String getTopicSlug() { return topicSlug; }
    public void setTopicSlug(String topicSlug) { this.topicSlug = topicSlug; }
    public String getWeekKey() { return weekKey; }
    public void setWeekKey(String weekKey) { this.weekKey = weekKey; }
    public Long getScore() { return score; }
    public void setScore(Long score) { this.score = score; }
    public Integer getGamesPlayed() { return gamesPlayed; }
    public void setGamesPlayed(Integer gamesPlayed) { this.gamesPlayed = gamesPlayed; }
    public Instant getUpdatedAt() { return updatedAt; }
}
