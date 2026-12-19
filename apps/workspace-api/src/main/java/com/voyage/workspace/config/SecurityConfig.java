package com.voyage.workspace.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.http.HttpMethod;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import com.voyage.workspace.auth.CurrentUserFilter;
import com.voyage.workspace.auth.UserAccountRepository;
import org.springframework.security.web.access.intercept.AuthorizationFilter;

@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, UserAccountRepository users) throws Exception {
        http.addFilterBefore(new CurrentUserFilter(users), AuthorizationFilter.class);

        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/health", "/error", "/login", "/login-redirect").permitAll()
                .requestMatchers("/h2-console/**").hasAnyRole("ADMIN", "SUPER_ADMIN")

                // Admin-only user management
                .requestMatchers("/api/admin/users", "/api/admin/users/**").hasAnyRole("ADMIN", "SUPER_ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/me").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/me/password").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/products/**", "/api/skus/**", "/api/inventory/**", "/api/orders/**").hasAuthority("content:read")
                .requestMatchers(HttpMethod.POST, "/api/products/**", "/api/skus/**").hasAuthority("content:write")
                .requestMatchers(HttpMethod.POST, "/api/inventory/**").hasAuthority("inventory:write")
                .requestMatchers(HttpMethod.POST, "/api/orders/**").hasAuthority("orders:write")
                .requestMatchers("/api/admin/**").denyAll()

                // Everything else under /api requires login
                .requestMatchers("/api/**").denyAll()

                // Workspace should not be public
                .anyRequest().authenticated()
        );

        // IMPORTANT: For API calls, return 401 instead of redirecting to /login (HTML)
        http.exceptionHandling(ex -> ex
                .defaultAuthenticationEntryPointFor(
                        new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED),
                        request -> request.getRequestURI() != null && request.getRequestURI().startsWith("/api/")
                )
        );

        http.formLogin(form -> form
                .successHandler((request, response, authentication) -> {
                    String target = request.getParameter("redirect");
                    if (target == null) {
                        Object saved = request.getSession().getAttribute("LOGIN_REDIRECT");
                        if (saved != null) target = saved.toString();
                    }

                    boolean allowed = target != null && target.startsWith("http://localhost:3000/");
                    response.sendRedirect(allowed ? target : "http://localhost:3000/admin");
                })
        );

        http.logout(logout -> logout
                .logoutUrl("/logout")
                .invalidateHttpSession(true)
                .deleteCookies("JSESSIONID")
                .logoutSuccessUrl("http://localhost:3000/login")
                .permitAll()
        );

        http.headers(headers -> headers.frameOptions(frame -> frame.sameOrigin()));

        // Session-backed CSRF for all API mutations; /api/me exposes the token to same-origin clients.
        http.csrf(csrf -> csrf.csrfTokenRepository(new HttpSessionCsrfTokenRepository()).ignoringRequestMatchers(
                "/h2-console/**",
                "/login",
                "/logout"
        ));

        return http.build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}