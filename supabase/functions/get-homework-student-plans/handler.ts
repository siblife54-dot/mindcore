import { getTelegramChannelToken, loadCourseTelegramCredentials } from "../_shared/course-telegram.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { HomeworkAuthError, requireCourseOwnership, resolveAdminContext } from "../_shared/homework-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-admin-session, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Plan = { code: string; label: string; chat_id: string };
type MembershipFailure = {
  course_id: string;
  product_user_id: string;
  plan_code: string;
  bot_id: string | null;
  chat_id: string;
  telegram_http_status: number | null;
  telegram_error_code: number | null;
  description: string;
  error_type: "timeout" | "network_error" | "telegram_api_error" | "missing_binding" | "unexpected_response";
};
type MembershipContext = Pick<MembershipFailure, "course_id" | "product_user_id" | "plan_code" | "chat_id">;
type Dependencies = {
  createSupabase: () => SupabaseClient;
  fetchTelegram: typeof fetch;
  logMembershipFailure: (failure: MembershipFailure) => void;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function parsePlans(value: unknown): Plan[] | null {
  if (!Array.isArray(value) || !value.length || value.length > 3) return null;
  const codes = new Set(), chats = new Set();
  const plans: Plan[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
      Object.keys(item).some((key) => !["code", "label", "chat_id"].includes(key)) ||
      typeof item.code !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(item.code) ||
      typeof item.label !== "string" || !item.label.trim() || item.label.length > 100 ||
      typeof item.chat_id !== "string" || !/^-[1-9]\d{1,19}$/.test(item.chat_id) ||
      codes.has(item.code) || chats.has(item.chat_id)) return null;
    codes.add(item.code); chats.add(item.chat_id);
    plans.push({ code: item.code, label: item.label.trim(), chat_id: item.chat_id });
  }
  return plans;
}

// Log only descriptions from this allowlist. Telegram may echo input in other errors.
const TELEGRAM_ERROR_DESCRIPTIONS = new Map([
  ["user not found", "User not found"],
  ["participant_id_invalid", "PARTICIPANT_ID_INVALID"],
  ["user_id_invalid", "USER_ID_INVALID"],
  ["chat not found", "Chat not found"],
  ["chat_admin_required", "CHAT_ADMIN_REQUIRED"],
  ["member list is inaccessible", "Member list is inaccessible"],
  ["bot is not a member of the channel chat", "Bot is not a member of the channel"],
  ["bot was kicked from the channel chat", "Bot was removed from the channel"],
  ["unauthorized", "Telegram rejected the bot credentials"],
]);

function telegramErrorDescription(description: unknown, errorCode: number | null, httpStatus: number) {
  if (errorCode === 429 || httpStatus === 429) return "Telegram rate limit";
  if (typeof description === "string") {
    const reason = description.trim().toLowerCase().replace(/^(bad request|forbidden|unauthorized):\s*/, "");
    const known = TELEGRAM_ERROR_DESCRIPTIONS.get(reason);
    if (known) return known;
  }
  return "Telegram rejected getChatMember";
}

async function membership(deps: Dependencies, token: string | null, context: MembershipContext, userId: string) {
  let httpStatus: number | null = null;
  const botId = token?.match(/^([1-9]\d{0,19}):/)?.[1] ?? null;
  const fail = (errorType: MembershipFailure["error_type"], description: string, errorCode: number | null = null) => {
    deps.logMembershipFailure({
      ...context,
      bot_id: botId,
      telegram_http_status: httpStatus,
      telegram_error_code: errorCode,
      description,
      error_type: errorType,
    });
    return "error" as const;
  };
  if (!token) return fail("missing_binding", "No active bot mapped to this channel");

  const signal = AbortSignal.timeout(5000);
  let response: Response;
  try {
    response = await deps.fetchTelegram(`https://api.telegram.org/bot${token}/getChatMember`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: context.chat_id, user_id: userId }),
      signal,
    });
  } catch {
    return signal.aborted ? fail("timeout", "Telegram request timed out") : fail("network_error", "Telegram request failed");
  }
  httpStatus = response.status;

  let payload: {
    ok?: unknown;
    description?: unknown;
    error_code?: unknown;
    result?: { status?: string; is_member?: unknown };
  } | null;
  try {
    payload = await response.json();
  } catch (error) {
    if (signal.aborted) return fail("timeout", "Telegram response timed out");
    if (!(error instanceof SyntaxError)) return fail("network_error", "Telegram response could not be read");
    if (!response.ok) return fail("telegram_api_error", telegramErrorDescription(null, null, httpStatus));
    return fail("unexpected_response", "Telegram response is not valid JSON");
  }
  if (!response.ok || payload?.ok === false) {
    const code = payload?.error_code;
    const errorCode = typeof code === "number" && Number.isSafeInteger(code) ? code : null;
    return fail("telegram_api_error", telegramErrorDescription(payload?.description, errorCode, httpStatus), errorCode);
  }
  if (payload?.ok !== true || !payload.result) return fail("unexpected_response", "Telegram response has no membership result");
  const { status, is_member: isMember } = payload.result;
  if (status === "creator" || status === "administrator" || status === "member") return "member";
  if (status === "restricted" && typeof isMember === "boolean") return isMember ? "member" : "absent";
  if (status === "left" || status === "kicked") return "absent";
  return fail("unexpected_response", "Telegram returned an unknown or incomplete membership status");
}

export async function handleRequest(request: Request, deps: Dependencies): Promise<Response> {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ ok: false, error: { code: "invalid_request" } }, 405);
  try {
    const sessionToken = request.headers.get("X-Admin-Session");
    if (!sessionToken) throw new HomeworkAuthError("invalid_admin_session", 401);
    const input = await request.json();
    if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).some((key) => !["course_id", "product_user_id"].includes(key)) ||
      typeof input.course_id !== "string" || !input.course_id.trim() || input.course_id.length > 200 ||
      typeof input.product_user_id !== "string" || !UUID.test(input.product_user_id)) {
      throw new HomeworkAuthError("invalid_request", 400);
    }
    const courseId = input.course_id.trim();
    const supabase = deps.createSupabase();
    const admin = await resolveAdminContext(supabase, sessionToken);
    await requireCourseOwnership(supabase, courseId, admin.accountId);
    const settings = await supabase.from("course_settings").select("telegram_plan_detection_enabled")
      .eq("course_id", courseId).maybeSingle();
    if (settings.error) throw new HomeworkAuthError("server_error", 500);
    const base = { course_id: courseId, product_user_id: input.product_user_id };
    if (settings.data?.telegram_plan_detection_enabled !== true) {
      return json({ ok: true, ...base, status: "disabled", plans: [], ambiguous: false });
    }

    const student = await supabase.from("product_users").select("id, webapp_user_id")
      .eq("id", input.product_user_id).eq("course_id", courseId).maybeSingle();
    if (student.error) throw new HomeworkAuthError("server_error", 500);
    if (!student.data) return json({ ok: false, error: { code: "student_not_found" } }, 404);
    const profile = await supabase.from("webapp_users").select("platform, platform_user_id, telegram_id")
      .eq("id", student.data.webapp_user_id).maybeSingle();
    if (profile.error) throw new HomeworkAuthError("server_error", 500);
    const userId = String(profile.data?.platform_user_id ?? "");
    if (profile.data?.platform !== "telegram" || !/^[1-9]\d*$/.test(userId) ||
      !Number.isSafeInteger(Number(userId)) ||
      (profile.data.telegram_id != null && String(profile.data.telegram_id) !== userId)) {
      return json({ ok: true, ...base, status: "identity_unavailable", plans: [], ambiguous: false });
    }
    const integration = await supabase.from("course_integrations").select("telegram_plan_channels")
      .eq("course_id", courseId).maybeSingle();
    if (integration.error) throw new HomeworkAuthError("server_error", 500);
    const channels = parsePlans(integration.data?.telegram_plan_channels);
    if (!channels) return json({ ok: false, error: { code: "configuration_error" } }, 409);
    const credentials = await loadCourseTelegramCredentials(supabase, courseId);
    const checks = await Promise.all(channels.map((plan) =>
      membership(deps, getTelegramChannelToken(credentials, plan.chat_id), {
        ...base, plan_code: plan.code, chat_id: plan.chat_id,
      }, userId)));
    const plans = channels.filter((_, index) => checks[index] === "member")
      .map(({ code, label }) => ({ code, label }));
    const complete = !checks.includes("error");
    return json({ ok: true, ...base,
      status: !complete ? "telegram_error" : plans.length > 1 ? "ambiguous" : plans.length ? "detected" : "no_membership",
      plans, ambiguous: plans.length > 1, complete, checked_at: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof SyntaxError) return json({ ok: false, error: { code: "invalid_request" } }, 400);
    if (error instanceof HomeworkAuthError) return json({ ok: false, error: { code: error.code } }, error.status);
    return json({ ok: false, error: { code: "server_error" } }, 500);
  }
}
