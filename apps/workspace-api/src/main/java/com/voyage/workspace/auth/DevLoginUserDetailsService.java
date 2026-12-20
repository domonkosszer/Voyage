package com.voyage.workspace.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/** Development-only login. The password is supplied at startup; no account is stored in H2. */
@Service
@Profile("dev")
public class DevLoginUserDetailsService implements UserDetailsService {
    private final String encodedPassword;

    public DevLoginUserDetailsService(
            @Value("${VOYAGE_DEV_LOGIN_PASSWORD:}") String password,
            PasswordEncoder encoder) {
        // Fail closed when no sufficiently strong local-only password was configured.
        encodedPassword = password.length() >= 12 ? encoder.encode(password) : null;
    }

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        if (!"admin".equals(username) || encodedPassword == null) {
            throw new UsernameNotFoundException("Development login unavailable");
        }
        return new DevLoginUser(encodedPassword);
    }
}
