package com.voyage.workspace.auth;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "user_activity")
public class UserActivity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 64)
    private String actorUsername;
    @Column(nullable = false, length = 64)
    private String targetUsername;
    @Column(nullable = false, length = 32)
    private String action;
    @Column(nullable = false)
    private Instant occurredAt;

    protected UserActivity() {}
    public UserActivity(String actorUsername, String targetUsername, String action) {
        this.actorUsername = actorUsername;
        this.targetUsername = targetUsername;
        this.action = action;
        this.occurredAt = Instant.now();
    }
    public Long getId() { return id; }
    public String getActorUsername() { return actorUsername; }
    public String getTargetUsername() { return targetUsername; }
    public String getAction() { return action; }
    public Instant getOccurredAt() { return occurredAt; }
}
