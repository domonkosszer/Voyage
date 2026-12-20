package com.voyage.workspace.auth;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.*;
import org.springframework.stereotype.Service;
import org.springframework.context.annotation.Profile;

import java.util.ArrayList;

@Service
@Profile("!dev")
public class DbUserDetailsService implements UserDetailsService {

    private final UserAccountRepository repo;

    public DbUserDetailsService(UserAccountRepository repo) {
        this.repo = repo;
    }

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        UserAccount u = repo.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("Unknown user: " + username));

        if (!u.isActive()) {
            throw new UsernameNotFoundException("User disabled: " + username);
        }

        // Spring wants ROLE_ prefix for roles
        var auth = new ArrayList<SimpleGrantedAuthority>();
        auth.add(new SimpleGrantedAuthority("ROLE_" + u.getRole().name()));
        Permissions.forRole(u.getRole()).forEach(p -> auth.add(new SimpleGrantedAuthority(p)));

        return new org.springframework.security.core.userdetails.User(
                u.getUsername(),
                u.getPasswordHash(),
                auth
        );
    }
}