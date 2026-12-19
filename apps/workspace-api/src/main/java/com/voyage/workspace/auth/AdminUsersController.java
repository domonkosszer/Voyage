package com.voyage.workspace.auth;

import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/users")
public class AdminUsersController {
    private final UserManagementService service;
    private final UserActivityRepository activity;

    public AdminUsersController(UserManagementService service, UserActivityRepository activity) {
        this.service = service;
        this.activity = activity;
    }

    public record CreateUserRequest(String username, String password, UserAccount.Role role) {}
    public record UpdateUserRequest(UserAccount.Role role, Boolean active) {}
    public record PasswordRequest(String currentPassword, String newPassword) {}

    @GetMapping
    public List<UserManagementService.UserView> list(Authentication actor) { return service.list(actor); }

    @GetMapping("/{id}")
    public UserManagementService.UserView get(@PathVariable Long id, Authentication actor) { return service.get(id, actor); }

    @GetMapping("/activity")
    public List<UserActivity> activity(Authentication actor) {
        if (actor.getAuthorities().stream().noneMatch(a -> a.getAuthority().equals("ROLE_SUPER_ADMIN")))
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN);
        return activity.findTop100ByOrderByOccurredAtDescIdDesc();
    }

    @PostMapping
    public UserManagementService.UserView create(@RequestBody CreateUserRequest req, Authentication actor) {
        return service.create(req.username(), req.password(), req.role(), actor);
    }

    @PatchMapping("/{id}")
    public UserManagementService.UserView update(@PathVariable Long id, @RequestBody UpdateUserRequest req, Authentication actor) {
        return service.update(id, req.role(), req.active(), actor);
    }

    @PostMapping("/{id}/disable")
    public UserManagementService.UserView disable(@PathVariable Long id, Authentication actor) { return service.disable(id, actor); }

    /** DELETE is soft-delete: no account or credentials are removed. */
    @DeleteMapping("/{id}")
    public UserManagementService.UserView delete(@PathVariable Long id, Authentication actor) { return service.disable(id, actor); }
}
