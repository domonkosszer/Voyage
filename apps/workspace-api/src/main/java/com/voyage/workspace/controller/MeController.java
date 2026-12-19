package com.voyage.workspace.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.List;
import com.voyage.workspace.auth.Permissions;
import com.voyage.workspace.auth.UserAccount;
import com.voyage.workspace.auth.UserManagementService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@RestController
public class MeController {
    private final UserManagementService users;
    public MeController(UserManagementService users) { this.users = users; }

    @GetMapping("/api/me")
    public Map<String, Object> me(Authentication auth, HttpServletRequest request) {
        String role = auth.getAuthorities().stream().map(a -> a.getAuthority())
                .filter(a -> a.startsWith("ROLE_")).findFirst().orElseThrow().substring(5);
        CsrfToken csrf = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        return Map.of(
                "name", auth.getName(),
                "role", role,
                "permissions", Permissions.forRole(UserAccount.Role.valueOf(role)),
                "authorities", auth.getAuthorities().stream().map(a -> a.getAuthority()).toList(),
                "csrfToken", csrf.getToken()
        );
    }

    public record ChangePasswordRequest(String currentPassword, String newPassword) {}
    @PostMapping("/api/me/password")
    public void changePassword(@RequestBody ChangePasswordRequest request, Authentication auth) {
        users.changeOwnPassword(auth, request.currentPassword(), request.newPassword());
    }
}