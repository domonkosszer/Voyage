import { NextResponse } from "next/server";
import { createEvent, validEventId } from "@/lib/events";
import { requireAdmin } from "@/lib/admin-auth";

export async function POST(req: Request) {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    try {
        const formData = await req.formData();

        const id = String(formData.get("id") || "").trim();
        const title = String(formData.get("title") || "").trim();
        const startAtRaw = String(formData.get("startAt") || "").trim();
        const endAtRaw = String(formData.get("endAt") || "").trim();
        const location = String(formData.get("location") || "").trim();
        const excerpt = String(formData.get("excerpt") || "").trim();

        if (!validEventId(id) || !title || !Number.isFinite(Date.parse(startAtRaw)) ||
            (endAtRaw && !Number.isFinite(Date.parse(endAtRaw)))) {
            return NextResponse.json({ message: "Invalid event ID, title or date" }, { status: 400 });
        }

        const startAt = new Date(startAtRaw).toISOString();
        const endAt = endAtRaw ? new Date(endAtRaw).toISOString() : undefined;

        try {
            createEvent({
                id,
                title,
                startAt,
                endAt,
                location: location || undefined,
                excerpt: excerpt || undefined,
                status: "draft",
            });
        } catch (e) {
            if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
            return NextResponse.json({ ok: false, message: "Event ID already exists" }, { status: 409 });
        }

        // Return plain "Created" (no redirect)
        return NextResponse.json({ ok: true, message: "Created", id }, { status: 201 });
    } catch (err: any) {
        return NextResponse.json(
            { ok: false, message: err?.message || "Failed to create event" },
            { status: 500 }
        );
    }
}
