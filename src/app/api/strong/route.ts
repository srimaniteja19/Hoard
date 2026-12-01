import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import {
  deleteStrongLog,
  getUserStrongStore,
  replaceOrSyncStrongStore,
  upsertStrongLog,
  upsertStrongProfile,
} from "@/lib/dal/strong";

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ authenticated: false, store: null });
    }
    const store = await getUserStrongStore(session.user.id);
    return NextResponse.json({ authenticated: true, store });
  } catch (error) {
    console.error("[GET /api/strong]", error);
    return NextResponse.json(
      { error: "Failed to load Strong store" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const userId = session.user.id;

    if (body.action === "upsertLog" && body.entry) {
      await upsertStrongLog(userId, body.entry);
      return NextResponse.json({ success: true });
    }

    if (body.action === "deleteLog" && body.id) {
      await deleteStrongLog(userId, String(body.id));
      return NextResponse.json({ success: true });
    }

    if (body.action === "updateProfile") {
      await upsertStrongProfile(userId, {
        start: body.start,
        saved: body.saved,
        routines: body.routines,
        profile: body.profile,
      });
      return NextResponse.json({ success: true });
    }

    if (body.action === "sync" && body.store) {
      const store = await replaceOrSyncStrongStore(
        userId,
        body.store,
        body.mode === "replace" ? "replace" : "merge"
      );
      return NextResponse.json({ success: true, store });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("[POST /api/strong]", error);
    return NextResponse.json(
      { error: "Failed to update Strong store" },
      { status: 500 }
    );
  }
}
