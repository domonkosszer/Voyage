# Workspace API RBAC / user management

Role permissions (role-derived; no changes to existing user accounts or password hashes):
- SUPER_ADMIN, ADMIN: content:read, content:write, inventory:write, orders:write, users:manage.
- EDITOR, AUTHOR: content:read, content:write.
- VIEWER: content:read.
- WORKER (legacy): content:read, content:write, inventory:write, orders:write.

`GET /api/me` (authenticated) returns `name`, `role`, `permissions`, `authorities` and `csrfToken`. Send `csrfToken` as `X-CSRF-TOKEN` with the same JSESSIONID on unsafe API requests. Server-side Next proxies must fetch/forward token and session; direct legacy API writes without a CSRF token now return 403. CSRF remains exempt for login/logout and H2 console; configure production login/logout/console and cookie policy separately. Backend APIs not explicitly mapped to a capability fail closed.

`/api/admin/users` requires ADMIN or SUPER_ADMIN. GET list and `/{id}` return only public fields (never hashes); POST creates with `{username,password,role}` (12-256 character password); PATCH `/{id}` accepts `{role?,active?}`; POST `/{id}/disable` and DELETE `/{id}` are reversible soft disables. An ADMIN can manage non-admin accounts, but cannot see or alter another ADMIN or any SUPER_ADMIN account or assign those roles. Self-disable and self-role changes are rejected. Active SUPER_ADMIN rows are locked during demotion/disable and last-active-super-admin removal is rejected. `GET /api/admin/users/activity` is SUPER_ADMIN-only, latest 100 account actions. `POST /api/me/password` requires `{currentPassword,newPassword}` and never changes password implicitly. Changes to role/status take effect on the next API request, including existing sessions. User-management changes and their activity records commit in the same transaction.

No SUPER_ADMIN is bootstrapped or promoted by this change. Existing ADMIN accounts retain their role and management of non-admin accounts. An explicit, separately authorized bootstrap procedure is needed before SUPER_ADMIN-only operations can be used. Existing V1 migration is unchanged; V2 creates only the activity table. Tests use isolated in-memory H2 and never open the file-backed application database. The dev-only seed creates an ADMIN only if `VOYAGE_DEV_ADMIN_PASSWORD` (12+ characters) is explicitly set and no `admin` row already exists; no known/default password is accepted. The H2 console is off by default and requires `VOYAGE_H2_CONSOLE_ENABLED=true` to enable for local debugging.

Build system is Gradle (`./gradlew test`); this module has no `pom.xml`, so `mvn test` is not applicable.
