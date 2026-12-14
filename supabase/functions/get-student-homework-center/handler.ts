import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { HomeworkAuthError, resolveStudentContext } from "../_shared/homework-auth.ts";
import { corsHeaders, jsonResponse } from "../_shared/http.ts";

const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
const ERRORS: Record<string, number> = {
  invalid_request: 400,
  invalid_review_version: 400,
  course_access_denied: 403,
  submission_not_found: 404,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

function parseVersion(value: unknown): string {
  const version = typeof value === "number" && Number.isSafeInteger(value) ? String(value) : value;
  if (typeof version !== "string" || !/^(0|[1-9]\d{0,18})$/.test(version) || BigInt(version) > 9223372036854775807n) {
    throw new HomeworkAuthError("invalid_request", 400);
  }
  return version;
}

function parseOperation(input: Record<string, unknown>) {
  switch (input.action) {
    case "summary":
      return { p_action: input.action };
    case "list": {
      const limit = input.limit === undefined ? 20 : input.limit;
      const cursor = input.cursor ?? null;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 50) {
        throw new HomeworkAuthError("invalid_request", 400);
      }
      if (cursor !== null && (!isRecord(cursor) || typeof cursor.has_unread !== "boolean" ||
        typeof cursor.last_activity_at !== "string" || !TIMESTAMP.test(cursor.last_activity_at) ||
        !Number.isFinite(Date.parse(cursor.last_activity_at)) || !isUuid(cursor.submission_id))) {
        throw new HomeworkAuthError("invalid_request", 400);
      }
      return {
        p_action: input.action,
        p_limit: limit,
        p_cursor: cursor && {
          has_unread: cursor.has_unread,
          last_activity_at: cursor.last_activity_at,
          submission_id: cursor.submission_id,
        },
      };
    }
    case "detail":
    case "mark_read":
      if (!isUuid(input.submission_id)) throw new HomeworkAuthError("invalid_request", 400);
      return {
        p_action: input.action,
        p_submission_id: input.submission_id,
        ...(input.action === "mark_read" ? { p_seen_review_version: parseVersion(input.seen_review_version) } : {}),
      };
    default:
      throw new HomeworkAuthError("invalid_request", 400);
  }
}

export async function handleRequest(request: Request, createSupabase: () => SupabaseClient): Promise<Response> {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ ok: false, error: { code: "invalid_request" } }, 405);
  try {
    const input: unknown = await request.json();
    if (!isRecord(input) || typeof input.course_id !== "string" || !input.course_id.trim() ||
      typeof input.platform !== "string" ||
      typeof input.platform_auth_data !== "string" || !input.platform_auth_data ||
      "product_user_id" in input) {
      throw new HomeworkAuthError("invalid_request", 400);
    }
    const operation = parseOperation(input);
    const supabase = createSupabase();
    const context = await resolveStudentContext(supabase, {
      courseId: input.course_id.trim(),
      platform: input.platform.toLowerCase(),
      platformAuthData: input.platform_auth_data,
    });
    const { data, error } = await supabase.rpc("student_homework_center", {
      ...operation,
      p_product_user_id: context.productUserId,
      p_course_id: context.courseId,
    });
    if (error?.code === "P0001" && Object.hasOwn(ERRORS, error.message)) {
      return jsonResponse({ ok: false, error: { code: error.message } }, ERRORS[error.message]);
    }
    if ((error?.code === "22007" || error?.code === "22008") && operation.p_action === "list" && operation.p_cursor) {
      return jsonResponse({ ok: false, error: { code: "invalid_request" } }, 400);
    }
    if (error || !isRecord(data)) throw new Error("Homework center RPC failed");
    return jsonResponse({ ok: true, ...data });
  } catch (error) {
    if (error instanceof HomeworkAuthError) return jsonResponse({ ok: false, error: { code: error.code } }, error.status);
    if (error instanceof SyntaxError) return jsonResponse({ ok: false, error: { code: "invalid_request" } }, 400);
    console.error("Student homework center failed", { error_type: error instanceof Error ? error.name : "UnknownError" });
    return jsonResponse({ ok: false, error: { code: "server_error" } }, 500);
  }
}
