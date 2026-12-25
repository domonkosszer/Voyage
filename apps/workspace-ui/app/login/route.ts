import { NextRequest } from "next/server";

const loginUrl = "http://localhost:8080/login";

// Spring matches the literal "?error". Next's external rewrites turn it into "?error=".
export function GET(request: NextRequest) {
  const suffix = request.nextUrl.searchParams.has("error") ? "?error" : "";
  return fetch(loginUrl + suffix, {
    headers: { cookie: request.headers.get("cookie") ?? "" },
    cache: "no-store",
    redirect: "manual",
  });
}

export async function POST(request: NextRequest) {
  const response = await fetch(loginUrl, {
    method: "POST",
    headers: {
      cookie: request.headers.get("cookie") ?? "",
      "content-type": "application/x-www-form-urlencoded",
    },
    body: await request.text(),
    redirect: "manual",
  });
  if (response.status !== 302) return response;

  // Spring's default success target is the public CMS. Inventory lives at this origin's root.
  const target = new URL(response.headers.get("location") ?? "/login?error", loginUrl);
  const headers = new Headers({ Location: target.pathname === "/login" ? "/login?error" : "/" });
  for (const cookie of response.headers.getSetCookie()) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 302, headers });
}
