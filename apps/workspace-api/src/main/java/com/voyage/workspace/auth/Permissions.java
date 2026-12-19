package com.voyage.workspace.auth;

import java.util.Set;

/** Explicit capabilities; WORKER retains its historical authenticated read/write API access. */
public final class Permissions {
    private Permissions() {}
    public static final String CONTENT_READ = "content:read";
    public static final String CONTENT_WRITE = "content:write";
    public static final String INVENTORY_WRITE = "inventory:write";
    public static final String ORDERS_WRITE = "orders:write";
    public static final String USERS_MANAGE = "users:manage";

    public static Set<String> forRole(UserAccount.Role role) {
        return switch (role) {
            case SUPER_ADMIN, ADMIN -> Set.of(CONTENT_READ, CONTENT_WRITE, INVENTORY_WRITE, ORDERS_WRITE, USERS_MANAGE);
            case EDITOR, AUTHOR -> Set.of(CONTENT_READ, CONTENT_WRITE);
            case VIEWER -> Set.of(CONTENT_READ);
            case WORKER -> Set.of(CONTENT_READ, CONTENT_WRITE, INVENTORY_WRITE, ORDERS_WRITE);
        };
    }
}
