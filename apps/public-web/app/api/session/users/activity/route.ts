import { NextResponse } from "next/server";
import { backendError, backendUrl, sessionAdmin } from "../../_auth";

export const runtime = "nodejs";
export async function GET(req: Request) {
    const auth = await sessionAdmin(req);
    if (auth instanceof NextResponse) return auth;
    if (auth.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Activity log requires Super Admin access." }, { status: 403 });
    try {
        const res = await fetch(backendUrl("api/admin/users/activity"), { headers: { cookie: auth.cookie }, redirect: "manual", cache: "no-store" });
        if (!res.ok) return backendError(res);
        const data: unknown = await res.json();
        if (!Array.isArray(data)) throw Error("Invalid activity");
        return NextResponse.json(data.map((entry: unknown) => {
            if (!entry || typeof entry !== "object") throw Error("Invalid activity");
            const item = entry as Record<string, unknown>;
            if (typeof item.actorUsername !== "string" || typeof item.targetUsername !== "string" || typeof item.action !== "string" || typeof item.occurredAt !== "string") throw Error("Invalid activity");
            return { actorUsername: item.actorUsername, targetUsername: item.targetUsername, action: item.action, occurredAt: item.occurredAt };
        }));
    } catch { return NextResponse.json({ error: "Activity log unavailable." }, { status: 503 }); }
}
