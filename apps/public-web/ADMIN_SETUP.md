# VOYAGE Office / admin integration

This branch implements the internal CMS; it is **not deployed**. The existing main-site redesign lives in a separate worktree/branch and must be merged deliberately. `/admin` is not linked in the public navigation.

## Dependencies and storage

- `apps/workspace-api`: Spring session authentication and H2 accounts. Existing `user_account` usernames and password hashes are not migrated, reset, or copied. Apply the additive Flyway migration **after a backup and an inspection of the deployed schema and Flyway history**; see `../workspace-api/DB_BOOTSTRAP.md` and `RBAC.md`.
- `apps/public-web`: Next.js admin UI and guarded content APIs. Articles remain Markdown files: legacy posts in `public/content/posts` and new posts in `content/posts` (override with `POSTS_DIR`). The blog renders published articles on demand. Existing legacy articles are treated as published unless explicitly marked otherwise; editing one migrates it out of `public`.
- Managed media defaults to `public/media/library` (override with `MEDIA_LIBRARY_DIR`), is served by `/api/media/[id]`, and requires persistent storage on the web server. Existing public files are shown read-only. Uploaded managed media is currently images (JPEG/PNG/WebP), not videos or documents. Do not run multiple web replicas against separate local disks; use one persistent shared volume or migrate content to shared storage/database first.

## Configuration

- Start a compatible Spring API using a backed-up existing DB. Its production profile and DB connection must be configured independently. Do **not** run test/bootstrap commands against the existing DB. A fresh H2 database contains no account until explicitly provisioned; the dev-only seed now requires `VOYAGE_DEV_ADMIN_PASSWORD` of at least 12 characters and does not overwrite an existing `admin` user. Never set that env var in production.
- Set `BACKEND_URL` on Next.js to the **server-side** Spring base URL; the public browser does not directly call Spring for CMS operations.
- Set `PUBLIC_WEB_URL` on Next.js to the canonical browser origin, e.g. `https://example.com` (no path). This is required behind reverse proxies so same-origin write checks work. Do not trust an arbitrary forwarded Host header as the canonical origin. Serve over HTTPS, use secure session cookies, and ensure the reverse proxy forwards the original Cookie and does not expose Spring/H2 directly.
- Configure `POSTS_DIR` and `MEDIA_LIBRARY_DIR` as persistent writable directories with backups. For existing posts, ensure the original `public/content/posts` tree is retained until migration is planned. Avoid deploying Next as an immutable read-only filesystem if you intend to write content.

## Capabilities and limits

- Admin and Super Admin can manage articles, updates, and media. Editor can manage/publish articles and managed media. Author can create and edit only their own unpublished drafts, then submit for review; Viewer can read permitted content. Legacy unowned articles cannot be claimed by Authors. Account management is restricted to Admin and Super Admin; an Admin cannot grant or modify Admin/Super Admin privileges. Settings currently expose account details and password changes, not arbitrary global site configuration.
- No existing Admin was promoted to Super Admin. Assigning the initial Super Admin requires an explicitly authorized, backed-up procedure after the owner identifies the account. Until then Super Admin-only activity controls and elevation are unavailable.
- Article editor uses Markdown with formatting controls and a live rendered preview. It is **not a full visual WYSIWYG**. Raw HTML and executable MDX components are not supported. SEO title/description, categories, publication dates, cover images, draft/published status, and editing/deletion are implemented.
- “Posts & Updates” is a category-filtered article view. Published updates appear on `/blog`. This branch does not make updates appear in the separate, unmerged homepage's `In Progress` section; that integration must be done when the branches are joined.
- Individual permission overrides are **not** implemented: capabilities are role-derived. User activity currently logs account create/update/password changes, not every content/media operation. Production storage, deployment and migration of an unknown real database have not been verified.

## Verification performed

- Next production build and 15 Node tests; Spring Gradle tests (including Flyway fresh-H2 migration, HTTP health and credential-preservation checks).
- An isolated, temporary Spring H2 instance and Next app exercised actual login, anonymous denials, Admin/Author/Viewer article publishing boundaries, hidden drafts and public published content, account disable revoking an existing session, CSRF denial, and media upload/read/delete. Disposable services, test files, and credential were removed after testing; no live account database was used.
- Browser-reviewed login and admin dashboard at 390px and 1440px. This was a local-only test preview, **not a production deployment**.
