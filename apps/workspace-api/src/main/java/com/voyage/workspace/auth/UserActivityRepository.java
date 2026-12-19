package com.voyage.workspace.auth;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserActivityRepository extends JpaRepository<UserActivity, Long> {
    List<UserActivity> findTop100ByOrderByOccurredAtDescIdDesc();
}
