import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

type Bot = { id: string; token: string };
type Credentials =
  | { mode: "legacy"; token: string }
  | { mode: "multi"; bots: Bot[]; channelBots: Map<string, Bot> };

export class CourseTelegramConfigurationError extends Error {}

export class TelegramInitDataError extends Error {
  constructor(public reason: "telegram_auth_expired" | "telegram_user_not_found") {
    super(reason);
  }
}

export async function loadCourseTelegramCredentials(supabase: SupabaseClient, courseId: string): Promise<Credentials> {
  const { data, error } = await supabase.rpc("get_course_telegram_bot_config", { p_course_id: courseId });
  if (error || !data) throw new CourseTelegramConfigurationError();
  if (data.mode === "legacy") {
    const legacy = await supabase.rpc("get_course_telegram_bot_token", { p_course_id: courseId });
    if (legacy.error || typeof legacy.data !== "string" || !legacy.data.trim()) {
      throw new CourseTelegramConfigurationError();
    }
    return { mode: "legacy", token: legacy.data };
  }

  if (data.mode !== "multi" || !Array.isArray(data.bots) || !data.bots.length ||
    data.bots.length > 8 || !Array.isArray(data.channels)) throw new CourseTelegramConfigurationError();
  const bots = new Map<string, Bot>();
  for (const bot of data.bots) {
    if (!bot || typeof bot.id !== "string" || !/^[1-9]\d*$/.test(bot.id) ||
      typeof bot.token !== "string" || !/^[1-9]\d*:[A-Za-z0-9_-]+$/.test(bot.token) ||
      !bot.token.startsWith(bot.id + ":") || bots.has(bot.id)) {
      throw new CourseTelegramConfigurationError();
    }
    bots.set(bot.id, { id: bot.id, token: bot.token });
  }
  const channelBots = new Map<string, Bot>();
  for (const channel of data.channels) {
    const bot = bots.get(channel?.bot_id);
    if (!bot || typeof channel.chat_id !== "string" || !channel.chat_id.trim() ||
      channelBots.has(channel.chat_id)) throw new CourseTelegramConfigurationError();
    channelBots.set(channel.chat_id, bot);
  }
  return { mode: "multi", bots: Array.from(bots.values()), channelBots };
}

export function getTelegramChannelToken(credentials: Credentials, channelId: string): string | null {
  if (credentials.mode === "legacy") return credentials.token;
  return credentials.channelBots.get(channelId.trim())?.token ?? null;
}

const MAX_INIT_DATA_AGE_SECONDS = 86_400;
const MAX_INIT_DATA_FUTURE_SKEW_SECONDS = 300;

async function hmacSha256(key: string | ArrayBuffer, value: string) {
  const cryptoKey = await crypto.subtle.importKey(
    "raw", typeof key === "string" ? new TextEncoder().encode(key) : key,
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  return crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(value));
}

function matchesHex(bytes: Uint8Array, hash: string) {
  const received = hash.toLowerCase();
  const expected = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  let difference = 0;
  for (let index = 0; index < expected.length; index++) {
    difference |= expected.charCodeAt(index) ^ received.charCodeAt(index);
  }
  return difference === 0;
}

export async function verifyCourseTelegramInitData(initData: string, credentials: Credentials) {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash || !/^[a-f\d]{64}$/i.test(hash)) throw new TelegramInitDataError("telegram_user_not_found");
  params.delete("hash");
  const checkString = Array.from(params.entries()).sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`).join("\n");

  const bots = credentials.mode === "legacy"
    ? [{ id: null, token: credentials.token }]
    : credentials.bots;
  const signatureMatches = await Promise.all(bots.map(async (bot) => {
    const key = await hmacSha256("WebAppData", bot.token);
    return matchesHex(new Uint8Array(await hmacSha256(key, checkString)), hash);
  }));
  const matched = bots[signatureMatches.indexOf(true)];
  if (!matched) throw new TelegramInitDataError("telegram_user_not_found");

  const authDate = Number(params.get("auth_date"));
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(authDate) || authDate <= 0 || authDate > now + MAX_INIT_DATA_FUTURE_SKEW_SECONDS ||
    now - authDate > MAX_INIT_DATA_AGE_SECONDS) throw new TelegramInitDataError("telegram_auth_expired");

  let user;
  try {
    user = JSON.parse(params.get("user") ?? "null");
  } catch {
    throw new TelegramInitDataError("telegram_user_not_found");
  }
  if (!user || !(typeof user.id === "number" || typeof user.id === "string") || !String(user.id).trim()) {
    throw new TelegramInitDataError("telegram_user_not_found");
  }
  return {
    botId: matched.id,
    platformUserId: String(user.id),
    numericTelegramUserId: typeof user.id === "number" ? user.id : null,
    firstName: typeof user.first_name === "string" ? user.first_name : "",
    lastName: typeof user.last_name === "string" ? user.last_name : "",
    username: typeof user.username === "string" ? user.username : "",
    photoUrl: typeof user.photo_url === "string" ? user.photo_url : "",
  };
}
