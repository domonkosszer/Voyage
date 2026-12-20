package com.voyage.workspace.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import org.springframework.web.filter.OncePerRequestFilter;

/** Re-evaluate session identity against the database before every API authorization decision. */
public class CurrentUserFilter extends OncePerRequestFilter {
    private final UserAccountRepository users;
    public CurrentUserFilter(UserAccountRepository users) { this.users = users; }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getPrincipal())) {
            // Local dev sessions are backed by an environment variable, not an account row.
            if (auth.getPrincipal() instanceof DevLoginUser) {
                // DB-backed account management and password changes are not meaningful here.
                String path = request.getRequestURI();
                if (path.equals("/api/me/password") || path.equals("/api/admin/users")
                        || path.startsWith("/api/admin/users/")) {
                    response.sendError(HttpServletResponse.SC_FORBIDDEN);
                    return;
                }
                chain.doFilter(request, response);
                return;
            }
            var user = users.findByUsername(auth.getName());
            if (user.isEmpty() || !user.get().isActive()) {
                SecurityContextHolder.clearContext();
                if (request.getSession(false) != null) request.getSession(false).invalidate();
                response.sendError(HttpServletResponse.SC_UNAUTHORIZED);
                return;
            }
            var role = user.get().getRole();
            var authorities = new java.util.ArrayList<SimpleGrantedAuthority>();
            authorities.add(new SimpleGrantedAuthority("ROLE_" + role.name()));
            Permissions.forRole(role).forEach(p -> authorities.add(new SimpleGrantedAuthority(p)));
            SecurityContextHolder.getContext().setAuthentication(
                    new UsernamePasswordAuthenticationToken(auth.getPrincipal(), auth.getCredentials(), authorities));
        }
        chain.doFilter(request, response);
    }
}
