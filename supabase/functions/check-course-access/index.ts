import {
  CourseTelegramConfigurationError,
  getTelegramChannelToken,
  loadCourseTelegramCredentials,
  TelegramInitDataError,
  verifyCourseTelegramInitData,
} from "../_shared/course-telegram.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type TelegramChatMember = {
  status?: string;
  is_member?: boolean;
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

async function checkTelegramChannelMember(
  botToken: string,
  channelId: string,
  telegramUserId: number
) {
  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/getChatMember`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: channelId,
        user_id: telegramUserId,
      }),
    }
  );
  const data = await response.json();

  if (!response.ok || !data.ok) {
    return {
      ok: false as const,
      httpStatus: response.status,
      description: data?.description,
    };
  }

  const member = data.result as TelegramChatMember;
  const allowed =
    member.status === "creator" ||
    member.status === "administrator" ||
    member.status === "member" ||
    (member.status === "restricted" && member.is_member === true);

  return { ok: true as const, allowed };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ allowed: false, reason: "method_not_allowed" }, 405);
  }

  try {
    const { course_id, telegram_init_data } = await req.json();

    if (!course_id) {
      return jsonResponse({ allowed: false, reason: "course_id_required" }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        { allowed: false, reason: "supabase_secrets_not_configured" },
        500
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data: courseSettings, error: settingsError } = await supabase
      .from("course_settings")
      .select("access_mode, access_config")
      .eq("course_id", course_id)
      .maybeSingle();

    if (settingsError) {
      console.error("Course settings load error", {
        course_id,
        error: settingsError.message,
      });
      return jsonResponse(
        { allowed: false, reason: "course_settings_load_error" },
        500
      );
    }

    if (!courseSettings) {
      return jsonResponse(
        { allowed: false, reason: "course_settings_not_found" },
        404
      );
    }

    if (courseSettings.access_mode === "open") {
      return jsonResponse({ allowed: true, reason: "open_access" });
    }

    if (courseSettings.access_mode !== "telegram_channel") {
      return jsonResponse(
        { allowed: false, reason: "unsupported_access_mode" },
        400
      );
    }

    const channelId = courseSettings.access_config?.channel_id;

    if (typeof channelId !== "string" || channelId.trim() === "") {
      return jsonResponse(
        { allowed: false, reason: "telegram_channel_not_configured" },
        500
      );
    }

    if (typeof telegram_init_data !== "string" || telegram_init_data === "") {
      return jsonResponse(
        { allowed: false, reason: "telegram_auth_required" },
        401
      );
    }

    const credentials = await loadCourseTelegramCredentials(supabase, course_id).catch((error) => {
      if (error instanceof CourseTelegramConfigurationError) return null;
      throw error;
    });
    if (!credentials) {
      return jsonResponse({ allowed: false, reason: "telegram_bot_token_not_configured" }, 500);
    }

    const identity = await verifyCourseTelegramInitData(telegram_init_data, credentials).catch((error) => {
      if (error instanceof TelegramInitDataError) return error;
      throw error;
    });
    if (identity instanceof TelegramInitDataError) {
      return jsonResponse({ allowed: false, reason: identity.reason }, 401);
    }
    const telegramUserId = identity.numericTelegramUserId;
    if (telegramUserId === null || !Number.isSafeInteger(telegramUserId) || telegramUserId <= 0) {
      return jsonResponse({ allowed: false, reason: "telegram_user_not_found" }, 401);
    }
    const channelToken = getTelegramChannelToken(credentials, channelId);
    if (!channelToken) {
      return jsonResponse({ allowed: false, reason: "telegram_bot_token_not_configured" }, 500);
    }
    const membership = await checkTelegramChannelMember(channelToken, channelId.trim(), telegramUserId);

    if (!membership.ok) {
      console.error("Telegram API error", {
        course_id,
        description: membership.description,
        httpStatus: membership.httpStatus,
      });

      return jsonResponse(
        { allowed: false, reason: "telegram_api_error" },
        502
      );
    }

    if (membership.allowed) {
      return jsonResponse({
        allowed: true,
        reason: "telegram_channel_member",
        platform: "telegram",
      });
    }

    return jsonResponse({
      allowed: false,
      reason: "not_telegram_channel_member",
      platform: "telegram",
    });
  } catch (error) {
    console.error("Check course access internal error", {
      error_type: error instanceof Error ? error.name : "UnknownError",
    });

    return jsonResponse(
      { allowed: false, reason: "internal_error" },
      500
    );
  }
});
