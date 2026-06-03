/**
 * POST /api/sync/:vendor
 * Triggers a connector sync. Protected — requires an authenticated admin session.
 *
 * Valid vendors: anthropic | chatgpt | copilot | projects
 *
 * For chatgpt, send a multipart/form-data body with a "file" field containing the CSV.
 * For all others, send an empty POST (or JSON body with optional { start, end } date strings).
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

const ALLOWED_DOMAIN = "wildlifeprotectionsolutions.org";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ vendor: string }> }
) {
  // Auth guard — must be signed in with a WPS email
  const session = await auth();
  if (!session?.user?.email?.endsWith(`@${ALLOWED_DOMAIN}`)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { vendor } = await params;

  try {
    switch (vendor) {
      case "anthropic": {
        const body = await req.json().catch(() => ({}));
        const { sync } = await import("@/connectors/anthropic");
        const result = await sync(body.start, body.end);
        return NextResponse.json({ vendor, ...result });
      }

      case "chatgpt": {
        const formData = await req.formData();
        const file = formData.get("file");
        if (!file || typeof file === "string") {
          return NextResponse.json({ error: "No CSV file provided" }, { status: 400 });
        }
        const csvText = await (file as File).text();
        const { sync } = await import("@/connectors/chatgpt");
        const result = await sync(csvText);
        return NextResponse.json({ vendor, ...result });
      }

      case "copilot": {
        const { sync } = await import("@/connectors/copilot");
        const result = await sync();
        return NextResponse.json({ vendor, ...result });
      }

      case "projects": {
        const { sync } = await import("@/connectors/projects");
        const result = await sync();
        return NextResponse.json({ vendor, ...result });
      }

      default:
        return NextResponse.json({ error: `Unknown vendor: ${vendor}` }, { status: 400 });
    }
  } catch (err) {
    console.error(`[sync/${vendor}]`, err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
