package com.voyage.workspace.auth;

import java.util.ArrayList;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

/** Marker for a local dev session; never backed by or written to user_account. */
public final class DevLoginUser extends User {
    private static final long serialVersionUID = 1L;

    public DevLoginUser(String encodedPassword) {
        super("admin", encodedPassword, authorities());
    }

    private static ArrayList<SimpleGrantedAuthority> authorities() {
        var result = new ArrayList<SimpleGrantedAuthority>();
        result.add(new SimpleGrantedAuthority("ROLE_ADMIN"));
        Permissions.forRole(UserAccount.Role.ADMIN)
                .forEach(permission -> result.add(new SimpleGrantedAuthority(permission)));
        return result;
    }
}
