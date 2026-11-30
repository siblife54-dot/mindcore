import {
  getTelegramChannelToken,
  loadCourseTelegramCredentials,
  TelegramInitDataError,
  verifyCourseTelegramInitData,
} from "../_shared/course-telegram.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export type HomeworkAuthErrorCode =
  | "invalid_request"
  | "unsupported_platform"
  | "platform_auth_not_implemented"
  | "invalid_platform_auth"
  | "course_not_found"
  | "course_access_denied"
  | "invalid_admin_session"
  | "server_error";

export class HomeworkAuthError extends Error {
  constructor(public code: HomeworkAuthErrorCode, public status: number) {
    super(code);
    this.name = "HomeworkAuthError";
  }
}

export type AdminContext = { accountId: string | number };

/** Authenticate a plaintext admin token without exposing its hash to callers. */
export async function resolveAdminContext(
  supabase: SupabaseClient,
  sessionToken: string,
): Promise<AdminContext> {
  if (!sessionToken || sessionToken.length > 500) {
    throw new HomeworkAuthError("invalid_admin_session", 401);
  }

  const { data: tokenHash, error: hashError } = await supabase.rpc(
    "hash_admin_session_token",
    { p_token: sessionToken },
  );
  if (hashError || typeof tokenHash !== "string" || !tokenHash) {
    throw new HomeworkAuthError("server_error", 500);
  }

  const { data: session, error: sessionError } = await supabase
    .from("admin_sessions")
    .select("account_id, expires_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (sessionError) throw new HomeworkAuthError("server_error", 500);
  if (
    !session || session.revoked_at ||
    new Date(session.expires_at).getTime() <= Date.now()
  ) {
    throw new HomeworkAuthError("invalid_admin_session", 401);
  }

  const { data: account, error: accountError } = await supabase
    .from("accounts")
    .select("id, status")
    .eq("id", session.account_id)
    .maybeSingle();
  if (accountError) throw new HomeworkAuthError("server_error", 500);
  if (!account || account.status !== "active") {
    throw new HomeworkAuthError("course_access_denied", 403);
  }
  return { accountId: account.id };
}

/** Authorize a course only after deriving the trusted account from a session. */
export async function requireCourseOwnership(
  supabase: SupabaseClient,
  courseId: string,
  accountId: string | number,
) {
  const { data, error } = await supabase
    .from("courses")
    .select("course_id")
    .eq("course_id", courseId)
    .eq("account_id", accountId)
    .maybeSingle();
  if (error) throw new HomeworkAuthError("server_error", 500);
  if (!data) throw new HomeworkAuthError("course_access_denied", 403);
  return data;
}

export type StudentContext = {
  courseId: string;
  webappUserId: string;
  productUserId: string;
  platform: "telegram";
  platformUserId: string;
};

type TelegramChatMember = { status?: string; is_member?: boolean };

async function requireTelegramChannelMembership(
  botToken: string,
  channelId: string,
  platformUserId: string,
) {
  const telegramUserId = Number(platformUserId);
  if (!Number.isSafeInteger(telegramUserId) || telegramUserId <= 0) {
    throw new HomeworkAuthError("invalid_platform_auth", 401);
  }

  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${botToken}/getChatMember`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: channelId, user_id: telegramUserId }),
    });
  } catch (_error) {
    throw new HomeworkAuthError("server_error", 502);
  }

  let payload: { ok?: boolean; result?: TelegramChatMember };
  try {
    payload = await response.json();
  } catch (_error) {
    throw new HomeworkAuthError("server_error", 502);
  }
  if (!response.ok || payload.ok !== true || !payload.result) {
    throw new HomeworkAuthError("server_error", 502);
  }
  const member = payload.result;
  const allowed = member.status === "creator" || member.status === "administrator" ||
    member.status === "member" ||
    (member.status === "restricted" && member.is_member === true);
  if (!allowed) throw new HomeworkAuthError("course_access_denied", 403);
}

export async function resolveStudentContext(
  supabase: SupabaseClient,
  input: { courseId: string; platform: string; platformAuthData: string },
): Promise<StudentContext> {
  if (input.platform === "vk" || input.platform === "max") {
    throw new HomeworkAuthError("platform_auth_not_implemented", 501);
  }
  if (input.platform !== "telegram") {
    throw new HomeworkAuthError("unsupported_platform", 400);
  }

  const { data: course, error: courseError } = await supabase
    .from("courses").select("course_id, title")
    .eq("course_id", input.courseId).maybeSingle();
  if (courseError) throw new HomeworkAuthError("server_error", 500);
  if (!course) throw new HomeworkAuthError("course_not_found", 404);

  const credentials = await loadCourseTelegramCredentials(supabase, input.courseId);
  const identity = await verifyCourseTelegramInitData(input.platformAuthData, credentials).catch((error) => {
    if (error instanceof TelegramInitDataError) throw new HomeworkAuthError("invalid_platform_auth", 401);
    throw error;
  });

  const { data: settings, error: settingsError } = await supabase
    .from("course_settings")
    .select("access_mode, access_config, access_control_enabled, access_duration_days")
    .eq("course_id", input.courseId).maybeSingle();
  if (settingsError) throw new HomeworkAuthError("server_error", 500);
  if (!settings) throw new HomeworkAuthError("course_not_found", 404);
  if (settings.access_mode === "telegram_channel") {
    const channelId = settings.access_config?.channel_id;
    if (typeof channelId !== "string" || !channelId.trim()) {
      throw new HomeworkAuthError("server_error", 500);
    }
    const channelToken = getTelegramChannelToken(credentials, channelId);
    if (!channelToken) throw new HomeworkAuthError("server_error", 500);
    await requireTelegramChannelMembership(channelToken, channelId, identity.platformUserId);
  } else if (settings.access_mode !== "open") {
    throw new HomeworkAuthError("course_access_denied", 403);
  }

  const now = new Date();
  const displayName = [identity.firstName, identity.lastName].filter(Boolean).join(" ") ||
    identity.username || `Telegram ${identity.platformUserId}`;

  const { error: userUpsertError } = await supabase.from("webapp_users").upsert({
    platform: "telegram",
    platform_user_id: identity.platformUserId,
    telegram_id: identity.platformUserId,
    first_name: identity.firstName,
    last_name: identity.lastName,
    username: identity.username,
    display_name: displayName,
    avatar_url: identity.photoUrl,
    last_seen_at: now.toISOString(),
    metadata: { source: "homework_auth" },
  }, { onConflict: "platform,platform_user_id" });
  if (userUpsertError) throw new HomeworkAuthError("server_error", 500);
  const { data: webappUser, error: userError } = await supabase
    .from("webapp_users").select("id")
    .eq("platform", "telegram").eq("platform_user_id", identity.platformUserId)
    .maybeSingle();
  if (userError || !webappUser) throw new HomeworkAuthError("server_error", 500);

  let { data: productUser, error: productError } = await supabase
    .from("product_users").select("id, status, access_expires_at")
    .eq("course_id", input.courseId).eq("webapp_user_id", webappUser.id)
    .maybeSingle();
  if (productError) throw new HomeworkAuthError("server_error", 500);

  if (!productUser) {
    const duration = Number(settings.access_duration_days);
    const expiresAt = settings.access_control_enabled === true
      ? new Date(now.getTime() + (Number.isFinite(duration) && duration > 0 ? duration : 120) * 86_400_000).toISOString()
      : null;
    const { error: insertError } = await supabase.from("product_users").upsert({
      course_id: input.courseId,
      webapp_user_id: webappUser.id,
      course_title: course.title ?? "",
      user_display_name: displayName,
      status: "active",
      access_started_at: now.toISOString(),
      access_expires_at: expiresAt,
      last_seen_at: now.toISOString(),
      metadata: { source: "homework_auth", platform: "telegram" },
    }, { onConflict: "course_id,webapp_user_id", ignoreDuplicates: true });
    if (insertError) throw new HomeworkAuthError("server_error", 500);
    const result = await supabase.from("product_users")
      .select("id, status, access_expires_at")
      .eq("course_id", input.courseId).eq("webapp_user_id", webappUser.id).maybeSingle();
    productUser = result.data;
    productError = result.error;
    if (productError || !productUser) throw new HomeworkAuthError("server_error", 500);
  }

  if (productUser.status !== "active" ||
    (settings.access_control_enabled === true &&
      (!productUser.access_expires_at || new Date(productUser.access_expires_at).getTime() <= now.getTime()))) {
    throw new HomeworkAuthError("course_access_denied", 403);
  }
  return {
    courseId: input.courseId,
    webappUserId: webappUser.id,
    productUserId: productUser.id,
    platform: "telegram",
    platformUserId: identity.platformUserId,
  };
}
