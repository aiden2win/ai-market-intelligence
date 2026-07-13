import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdminRequest } from "@/lib/adminAuth";
import { publishDue } from "@/lib/pipeline";
import { rejectItem, restoreItem } from "@/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("publish_now") }),
  z.object({ action: z.literal("reject_item"), itemId: z.number().int().positive() }),
  z.object({ action: z.literal("restore_item"), itemId: z.number().int().positive() }),
]);

/** POST /api/admin/actions — 관리자 수동 작업 (발행/뉴스 비공개/복구) */
export async function POST(request: NextRequest) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let parsed;
  try {
    parsed = actionSchema.safeParse(await request.json());
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_action" }, { status: 422 });
  }

  try {
    switch (parsed.data.action) {
      case "publish_now": {
        // 수동 발행도 검증(ready 상태)을 통과한 배치만 발행된다
        const result = await publishDue({ force: true });
        return NextResponse.json({ ok: true, result });
      }
      case "reject_item": {
        await rejectItem(parsed.data.itemId);
        return NextResponse.json({ ok: true });
      }
      case "restore_item": {
        // edition 발행 여부에 따라 published 또는 ready로 복구 (원자적 발행 원칙 유지)
        const restoredTo = await restoreItem(parsed.data.itemId);
        if (!restoredTo) {
          return NextResponse.json({ ok: false, error: "item_not_restorable" }, { status: 409 });
        }
        return NextResponse.json({ ok: true, restoredTo });
      }
    }
  } catch (error) {
    console.error("[admin] action failed:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ ok: false, error: "action_failed" }, { status: 500 });
  }
}
