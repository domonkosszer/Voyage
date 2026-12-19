package com.voyage.workspace.auth;

import jakarta.transaction.Transactional;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserManagementService {
    private final UserAccountRepository users;
    private final UserActivityRepository activity;
    private final PasswordEncoder encoder;

    public UserManagementService(UserAccountRepository users, UserActivityRepository activity, PasswordEncoder encoder) {
        this.users = users;
        this.activity = activity;
        this.encoder = encoder;
    }

    public record UserView(Long id, String username, UserAccount.Role role, boolean active, java.util.Set<String> permissions) {
        static UserView of(UserAccount user) {
            return new UserView(user.getId(), user.getUsername(), user.getRole(), user.isActive(), Permissions.forRole(user.getRole()));
        }
    }

    public List<UserView> list(Authentication actor) {
        return users.findAll().stream().filter(u -> isSuper(actor) ||
                        u.getUsername().equals(actor.getName()) ||
                        (u.getRole() != UserAccount.Role.SUPER_ADMIN && u.getRole() != UserAccount.Role.ADMIN))
                .map(UserView::of).toList();
    }

    public UserView get(Long id, Authentication actor) {
        UserAccount user = require(id);
        checkVisible(actor, user);
        return UserView.of(user);
    }

    @Transactional
    public UserView create(String username, String password, UserAccount.Role role, Authentication actor) {
        if (username == null || !username.matches("[A-Za-z0-9._-]{1,64}")) bad("invalid username");
        if (password == null || password.length() < 12 || password.length() > 256) bad("password must be 12-256 characters");
        if (role == null) bad("role required");
        checkRole(actor, role);
        if (users.findByUsername(username).isPresent()) throw new ResponseStatusException(HttpStatus.CONFLICT, "username exists");
        UserAccount user = new UserAccount();
        user.setUsername(username);
        user.setPasswordHash(encoder.encode(password));
        user.setRole(role);
        user.setActive(true);
        users.save(user);
        log(actor, user, "CREATE");
        return UserView.of(user);
    }

    @Transactional
    public UserView update(Long id, UserAccount.Role role, Boolean active, Authentication actor) {
        if (role == null && active == null) bad("role or active required");
        UserAccount user = require(id);
        checkVisible(actor, user);
        if (role != null) checkRole(actor, role);
        if (user.getUsername().equals(actor.getName()) &&
                ((active != null && !active) || (role != null && role != user.getRole()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "cannot disable or change own role");
        }
        if (user.getRole() == UserAccount.Role.SUPER_ADMIN && user.isActive() &&
                ((role != null && role != UserAccount.Role.SUPER_ADMIN) || (active != null && !active)) &&
                users.lockActiveSuperAdmins().size() <= 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "cannot remove last active super admin");
        }
        if (role != null) user.setRole(role);
        if (active != null) user.setActive(active);
        users.save(user);
        log(actor, user, "UPDATE");
        return UserView.of(user);
    }

    @Transactional
    public UserView disable(Long id, Authentication actor) { return update(id, null, false, actor); }

    @Transactional
    public void changeOwnPassword(Authentication actor, String currentPassword, String newPassword) {
        if (newPassword == null || newPassword.length() < 12 || newPassword.length() > 256) bad("password must be 12-256 characters");
        UserAccount user = users.findByUsername(actor.getName()).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (!encoder.matches(currentPassword == null ? "" : currentPassword, user.getPasswordHash()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "current password incorrect");
        user.setPasswordHash(encoder.encode(newPassword));
        users.save(user);
        log(actor, user, "PASSWORD_CHANGE");
    }

    private UserAccount require(Long id) {
        return users.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
    private boolean isSuper(Authentication auth) { return auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_SUPER_ADMIN")); }
    private void checkVisible(Authentication auth, UserAccount user) {
        if (!isSuper(auth) && !user.getUsername().equals(auth.getName()) &&
                (user.getRole() == UserAccount.Role.SUPER_ADMIN || user.getRole() == UserAccount.Role.ADMIN))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }
    private void checkRole(Authentication auth, UserAccount.Role role) {
        if ((role == UserAccount.Role.SUPER_ADMIN || role == UserAccount.Role.ADMIN) && !isSuper(auth))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }
    private void log(Authentication actor, UserAccount user, String action) {
        activity.save(new UserActivity(actor.getName(), user.getUsername(), action));
    }
    private static void bad(String message) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
}
