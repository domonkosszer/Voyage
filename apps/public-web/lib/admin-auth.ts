import { NextResponse } from "next/server.js";

/** Route-handler authorization; the admin layout does not protect API requests. */
export async function requireAdmin(req: Request): Promise<NextResponse | null> {
    if (req.method !== "GET" && req.method !== "HEAD" && !sameOrigin(req)) {
        return NextResponse.json({ error: "Cross-origin request denied" }, { status: 403 });
    }

    const backend = process.env.BACKEND_URL;
    const cookie = req.headers.get("cookie");
    if (!backend || !cookie) return unauthorized();

    try {
        const url = new URL("api/me", backend.endsWith("/") ? backend : `${backend}/`);
        if (!(["http:", "https:"].includes(url.protocol))) return unauthorized();
        const response = await fetch(url, {
            headers: { cookie },
            cache: "no-store",
            redirect: "manual",
        });
        if (!response.ok) return unauthorized();
        const me: unknown = await response.json();
        if (!isAdmin(me)) return unauthorized();
        return null;
    } catch {
        return unauthorized();
    }
}

export type CmsRole = "SUPER_ADMIN" | "ADMIN" | "EDITOR" | "AUTHOR" | "VIEWER";
export type CmsActor = { role: CmsRole; username: string };
const roles: CmsRole[] = ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR", "VIEWER"];
export function cmsActor(me: unknown): CmsActor | null {
    if (!me || typeof me !== "object") return null;
    const value = me as Record<string, unknown>;
    if (!Array.isArray(value.authorities) || typeof value.name !== "string" || !value.name.trim()) return null;
    const names = value.authorities.map((entry: unknown) => typeof entry === "string" ? entry : entry && typeof entry === "object" && "authority" in entry ? entry.authority : null);
    const matching = roles.filter(role => names.includes(`ROLE_${role}`));
    if (matching.length !== 1 || (value.role !== undefined && value.role !== matching[0])) return null;
    return { role: matching[0], username: value.name };
}
export const canManageArticles = (actor: CmsActor) => ["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(actor.role);
export const canWriteArticles = (actor: CmsActor) => canManageArticles(actor) || actor.role === "AUTHOR";
export const canEditArticle = (actor: CmsActor, article: { meta: { author?: string; published: boolean } }) =>
    canManageArticles(actor) || (actor.role === "AUTHOR" && !article.meta.published && !!article.meta.author && article.meta.author === actor.username);

/** Trust only the configured backend's /api/me, never role data from the request. */
export async function getCmsActor(cookie: string): Promise<CmsActor | null> {
    const backend = process.env.BACKEND_URL;
    if (!backend || !cookie) return null;
    try {
        const url = new URL("api/me", backend.endsWith("/") ? backend : `${backend}/`);
        if (!["http:", "https:"].includes(url.protocol)) return null;
        const response = await fetch(url, { headers: { cookie }, cache: "no-store", redirect: "manual" });
        return response.ok ? cmsActor(await response.json()) : null;
    } catch { return null; }
}
export async function authorizeArticles(req: Request, permission: "read" | "write" | "manage" = "read"):
    Promise<{ actor: CmsActor; denied?: never } | { actor?: never; denied: NextResponse }> {
    if (req.method !== "GET" && req.method !== "HEAD" && !sameOrigin(req))
        return { denied: NextResponse.json({ error: "Cross-origin request denied" }, { status: 403 }) };
    const actor = await getCmsActor(req.headers.get("cookie") ?? "");
    if (!actor) return { denied: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
    if (permission === "manage" ? !canManageArticles(actor) : permission === "write" ? !canWriteArticles(actor) : false)
        return { denied: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
    return { actor };
}

function unauthorized() {
    return NextResponse.json({ error: "Admin authorization required" }, { status: 401 });
}

export function isAdmin(me: unknown): boolean {
    if (!me || typeof me !== "object" || !("authorities" in me)) return false;
    const authorities = me.authorities;
    return Array.isArray(authorities) && authorities.some((value: unknown) => {
        const authority = typeof value === "string" ? value : value && typeof value === "object" && "authority" in value ? value.authority : null;
        return authority === "ROLE_ADMIN" || authority === "ROLE_SUPER_ADMIN";
    });
}

/** Never use X-Forwarded-Host/Forwarded: clients can spoof these headers. */
export function sameOrigin(req: Request): boolean {
    const origin = req.headers.get("origin");
    // Reject missing/null origins for mutations, including browser requests from opaque origins.
    if (!origin || origin === "null") return false;
    try {
        const supplied = new URL(origin);
        if (!(["https:", "http:"].includes(supplied.protocol)) ||
            supplied.origin !== origin || supplied.username || supplied.password) return false;

        // An explicitly configured public origin is authoritative behind reverse proxies.
        const configured = process.env.PUBLIC_WEB_URL;
        if (configured) {
            const expected = new URL(configured);
            return supplied.origin === expected.origin;
        }

        // Without configuration, compare against the request host, never proxy forwarding headers.
        // Require Host to match the URL authority too, so a spoofed Host cannot override it.
        const host = req.headers.get("host");
        const url = new URL(req.url);
        if (!host || host !== url.host || !(["http:", "https:"].includes(url.protocol))) return false;
        return supplied.origin === url.origin;
    } catch {
        return false;
    }
}
