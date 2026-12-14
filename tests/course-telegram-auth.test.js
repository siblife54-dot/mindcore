"use strict";
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const fs = require("node:fs");
const vm = require("node:vm");
const { stripTypeScriptTypes } = require("node:module");

const files = "supabase/functions/";
function moduleUrl(file, dependencies = {}) {
  let code = stripTypeScriptTypes(fs.readFileSync(files + file, "utf8"), { mode: "transform" });
  for (const [specifier, url] of Object.entries(dependencies)) {
    code = code.replace(JSON.stringify(specifier), JSON.stringify(url));
  }
  return "data:text/javascript;base64," + Buffer.from(code).toString("base64");
}

const courseId = "course_valeria";
const bots = ["101", "102", "103"].map((id) => ({ id, token: id + ":fixture" }));
const legacyToken = "201:fixture";
const channels = bots.map((bot, index) => ({ chat_id: "-100" + (index + 1), bot_id: bot.id }));
const multi = { mode: "multi", bots, channels };

function signed(token, age = 0, fields = {}) {
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000) - age),
    user: JSON.stringify({ id: 123456, first_name: "Fixture" }),
    ...fields,
  });
  const canonical = [...params].sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => key + "=" + value).join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  params.set("hash", createHmac("sha256", secret).update(canonical).digest("hex"));
  return params.toString();
}

function rpcFixture(config = multi) {
  const calls = [];
  return {
    calls,
    async rpc(name, payload) {
      assert.deepEqual(payload, { p_course_id: courseId });
      calls.push(name);
      if (name === "get_course_telegram_bot_config") return config instanceof Error
        ? { error: config } : { data: config };
      assert.equal(name, "get_course_telegram_bot_token");
      return { data: legacyToken };
    },
  };
}

function studentFixture(tables = {}) {
  const supabase = rpcFixture();
  const profiles = new Map();
  const products = new Map();
  const accessExpires = "2099-01-01T00:00:00Z";
  const courseSettings = { access_mode: "open", access_control_enabled: true, access_duration_days: 120 };
  const db = {
    courses: () => [{ course_id: courseId }],
    course_settings: () => [{ ...courseSettings, course_id: courseId }],
    webapp_users: () => [...profiles.values()],
    product_users: () => [...products.values()],
    ...tables,
  };
  supabase.from = (table) => {
    const filters = [];
    const rows = () => db[table]().filter(row => filters.every(([col, value]) => value.includes(row[col])));
    const query = {
      select: () => query,
      eq(column, value) { filters.push([column, [value]]); return query; },
      in(column, values) { filters.push([column, values]); return query; },
      order() { return query; },
      then(resolve) { resolve({ data: rows() }); },
      async maybeSingle() {
        return { data: rows()[0] ?? null };
      },
      async upsert(row, options) {
        if (table === "webapp_users") {
          assert.equal(options.onConflict, "platform,platform_user_id");
          const key = row.platform + ":" + row.platform_user_id;
          profiles.set(key, { ...row, id: "profile" });
        } else {
          assert.equal(table, "product_users");
          assert.equal(options.onConflict, "course_id,webapp_user_id");
          assert.equal(options.ignoreDuplicates, true);
          const key = row.course_id + ":" + row.webapp_user_id;
          if (!products.has(key)) products.set(key, { ...row, id: "student", access_expires_at: accessExpires });
        }
        return { error: null };
      },
    };
    return query;
  };
  return { supabase, profiles, products, courseSettings, accessExpires };
}

async function testHomeworkCycle(telegram, auth) {
  const homeworkId = "11111111-1111-4111-8111-111111111111";
  const attachmentId = "22222222-2222-4222-8222-222222222222";
  const submissions = [];
  const attempts = [];
  const attachments = [];
  const storage = new Map();
  const uploadExpirations = [];
  const { supabase, profiles, products } = studentFixture({
    lessons: () => [{ id: 1, course_id: courseId }],
    lesson_homeworks: () => [{ id: homeworkId, lesson_id: 1, is_enabled: true,
      allowed_response_types: ["text", "file", "video"], unlock_rule: "after_approval" }],
    homework_submissions: () => submissions,
    homework_attempts: () => [...attempts].reverse(),
    homework_attachments: () => attachments,
  });
  const configurationRpc = supabase.rpc;
  supabase.rpc = async (name, payload) => {
    if (name === "student_homework_center") {
      assert.deepEqual(JSON.parse(JSON.stringify(payload)), {
        p_action: "summary", p_product_user_id: "student", p_course_id: courseId,
      });
      return { data: { homework_enabled: true, unread_count: 0 } };
    }
    if (!["submit_homework_attempt", "submit_homework_attempt_with_attachments"].includes(name)) {
      return configurationRpc(name, payload);
    }
    assert.equal(payload.p_homework_id, homeworkId);
    assert.equal(payload.p_product_user_id, "student");
    if (!submissions.length) {
      submissions.push({ id: "submission", homework_id: homeworkId, product_user_id: "student" });
    } else {
      assert.equal(submissions[0].status, "revision_requested");
    }
    submissions[0].status = "pending_review";
    const attempt = { id: "attempt-" + (attempts.length + 1), attempt_number: attempts.length + 1,
      submission_id: "submission", student_text: payload.p_student_text, status: "pending_review" };
    attempts.push(attempt);
    for (const attachment of payload.p_attachments ?? []) {
      assert(storage.has(attachment.storage_path));
      attachments.push({ ...attachment, id: attachmentId, attempt_id: attempt.id });
    }
    return { data: { submission_id: "submission", attempt_id: attempt.id, attempt_number: attempt.attempt_number, status: attempt.status } };
  };
  class StorageCommand {
    constructor(input) { this.input = input; }
  }
  class CopyObjectCommand extends StorageCommand {}
  class DeleteObjectCommand extends StorageCommand {}
  class S3Client {
    async send(command) {
      const { Key, CopySource } = command.input;
      if (command instanceof CopyObjectCommand) {
        storage.set(Key, storage.get(decodeURIComponent(CopySource).split("/").slice(1).join("/")));
        return {};
      }
      if (command instanceof DeleteObjectCommand) {
        storage.delete(Key);
        return {};
      }
      assert(storage.has(Key), "HEAD must reference an existing object");
      return storage.get(Key);
    }
  }
  async function endpoint(name) {
    let handler;
    const code = fs.readFileSync(files + name + "/index.ts", "utf8").replace(/^import[\s\S]*? from "[^"]+";/gm, "");
    const http = ["get-student-homeworks", "submit-homework-attempt"].includes(name)
      ? await import(moduleUrl(name + "/http.ts")) : {};
    vm.runInNewContext(stripTypeScriptTypes(code, { mode: "transform" }), {
      ...telegram, ...auth, ...http, Response, crypto,
      Deno: { env: { get: () => "fixture" }, serve(fn) { handler = fn; } },
      createClient: () => supabase,
      S3Client, CopyObjectCommand, DeleteObjectCommand, HeadObjectCommand: StorageCommand,
      GetObjectCommand: StorageCommand, PutObjectCommand: StorageCommand,
      getSignedUrl: async (_client, _command, { expiresIn }) => {
        if (name === "create-homework-upload-url") uploadExpirations.push(expiresIn);
        return "https://storage.example.test/signed";
      },
      console: { log() {}, info() {}, warn() {}, error() {} },
    });
    return (bot, payload = {}) => handler(new Request("https://example.test", {
      method: "POST", body: JSON.stringify({
        course_id: courseId, platform: "telegram", platform_auth_data: signed(bot.token), ...payload,
      }),
    }));
  }
  const read = await endpoint("get-student-homeworks");
  const submit = await endpoint("submit-homework-attempt");
  const upload = await endpoint("create-homework-upload-url");
  const finalize = await endpoint("finalize-homework-attempt");
  const attachment = await endpoint("get-student-homework-attachment-url");
  let response = await read(bots[0]);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).homeworks[0].submission, null);
  response = await read(bots[0], { include_center_summary: true });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).center_summary, { homework_enabled: true, unread_count: 0 });

  response = await submit(bots[1], { homework_id: homeworkId, student_text: "First attempt" });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).attempt_number, 1);
  submissions[0].status = "revision_requested";
  attempts[0].status = "revision_requested";
  response = await read(bots[2]);
  assert.equal((await response.json()).homeworks[0].submission.status, "revision_requested");

  response = await upload(bots[0], {
    homework_id: homeworkId, attachment_type: "file", mime_type: "application/pdf", file_name: "revision.pdf", size_bytes: 20,
  });
  assert.equal(response.status, 200);
  const { upload: uploadDetails } = await response.json();
  assert.equal(uploadDetails.max_size_bytes, 25 * 1024 * 1024);
  assert.equal(uploadDetails.expires_in, 300);
  storage.set(uploadDetails.storage_path, { ContentType: "application/pdf", ContentLength: 20 });

  response = await finalize(bots[2], {
    homework_id: homeworkId, student_text: "", attachments: [
      { storage_path: uploadDetails.storage_path, attachment_type: "file", original_name: "revision.pdf" },
    ],
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).attempt_number, 2);
  assert(!storage.has(uploadDetails.storage_path));
  response = await attachment(bots[1], { attachment_id: attachmentId });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).attachment.original_name, "revision.pdf");

  const videoLimit = 314572800;
  const video = { homework_id: homeworkId, attachment_type: "video", mime_type: "video/mp4", file_name: "revision.mp4" };
  submissions[0].status = "revision_requested";
  response = await upload(bots[0], { ...video, size_bytes: videoLimit + 1 });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, "file_too_large");
  assert.deepEqual(uploadExpirations, [300], "An oversized file must not get a signed URL");

  response = await upload(bots[0], { ...video, size_bytes: videoLimit });
  assert.equal(response.status, 200);
  const { upload: videoUpload } = await response.json();
  assert.equal(videoUpload.max_size_bytes, videoLimit);
  assert.equal(videoUpload.expires_in, 7200);
  assert.deepEqual(uploadExpirations, [300, 7200]);

  const videoSubmission = {
    homework_id: homeworkId, student_text: "", attachments: [
      { storage_path: videoUpload.storage_path, attachment_type: "video", original_name: video.file_name },
    ],
  };
  const videoMetadata = { ContentType: "video/mp4", ContentLength: videoLimit + 1 };
  storage.set(videoUpload.storage_path, videoMetadata);
  response = await finalize(bots[2], videoSubmission);
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, "file_too_large");
  assert.equal(attempts.length, 2, "An oversized storage object must not create an attempt");

  videoMetadata.ContentLength = videoLimit;
  response = await finalize(bots[2], videoSubmission);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).attempt_number, 3);
  assert.equal(attachments.at(-1).size_bytes, videoLimit);

  submissions[0].status = "accepted";
  attempts.at(-1).status = "accepted";
  response = await read(bots[0]);
  assert.equal((await response.json()).homeworks[0].submission.latest_attempt.status, "accepted");
  response = await read({ token: legacyToken });
  assert.equal(response.status, 401);
  assert.equal(profiles.size, 1);
  assert.equal(products.size, 1);
}

async function testHomeworkCenter(authUrl) {
  const { handleRequest } = await import(moduleUrl("get-student-homework-center/handler.ts", {
    "../_shared/homework-auth.ts": authUrl,
    "../_shared/http.ts": moduleUrl("_shared/http.ts"),
  }));
  const fixture = studentFixture();
  const fixtureRpc = fixture.supabase.rpc;
  const calls = [];
  const submissionId = "44444444-4444-4444-8444-444444444444";
  let result = { data: { homework_enabled: true, unread_count: 1 } };
  fixture.supabase.rpc = async (name, payload) => {
    if (name !== "student_homework_center") return fixtureRpc(name, payload);
    calls.push(payload);
    assert.equal(payload.p_course_id, courseId);
    assert.equal(payload.p_product_user_id, "student");
    return result;
  };
  async function request(payload, bot = bots[0]) {
    const response = await handleRequest(new Request("https://example.test", {
      method: "POST", body: JSON.stringify({
        course_id: courseId, platform: "telegram", platform_auth_data: signed(bot.token), ...payload,
      }),
    }), () => fixture.supabase);
    return [response.status, await response.json()];
  }
  for (const bot of bots) {
    assert.deepEqual(await request({ action: "summary" }, bot), [200, { ok: true, homework_enabled: true, unread_count: 1 }]);
  }
  assert.equal(calls.length, 3);
  assert.equal(fixture.supabase.calls.length, 3, "one credential lookup per request");

  result = { data: { submissions: [], next_cursor: null } };
  const cursor = { last_activity_at: "2026-12-14T00:00:00.012345+00:00", submission_id: submissionId, has_unread: true };
  assert.equal((await request({ action: "list", limit: 10, cursor }))[0], 200);
  assert.deepEqual(calls.at(-1).p_cursor, cursor, "cursor retains database microseconds");
  assert.equal(calls.at(-1).p_limit, 10);
  result = { data: { submission_id: submissionId, attempts: [], review_version: "9007199254740993" } };
  assert.equal((await request({ action: "detail", submission_id: submissionId }))[1].review_version, "9007199254740993");
  result = { data: { review_version: "9007199254740994", seen_review_version: "9007199254740993", has_unread: true } };
  assert.deepEqual(await request({ action: "mark_read", submission_id: submissionId, seen_review_version: "9007199254740993" }),
    [200, { ok: true, ...result.data }]);
  assert.equal(calls.at(-1).p_seen_review_version, "9007199254740993");
  assert.equal((await request({ action: "mark_read", submission_id: submissionId, seen_review_version: 1 }))[0], 200);
  assert.equal(calls.at(-1).p_seen_review_version, "1");

  const callCount = calls.length;
  for (const [payload, status] of [
    [{ action: "detail", submission_id: "bad" }, 400],
    [{ action: "summary", product_user_id: "another-student" }, 400],
    [{ action: "summary", platform_auth_data: signed("999:unconfigured") }, 401],
    [{ action: "summary", course_id: "other-course" }, 404],
    [{ action: "list", limit: 51 }, 400],
    [{ action: "list", cursor: { ...cursor, last_activity_at: "invalid" } }, 400],
    [{ action: "mark_read", submission_id: submissionId, seen_review_version: "9223372036854775808" }, 400],
  ]) assert.equal((await request(payload))[0], status);
  const product = [...fixture.products.values()][0];
  product.access_expires_at = "2020-01-01T00:00:00Z";
  assert.deepEqual(await request({ action: "summary" }), [403, { ok: false, error: { code: "course_access_denied" } }]);
  product.access_expires_at = fixture.accessExpires;
  fixture.courseSettings.access_mode = "telegram_channel";
  fixture.courseSettings.access_config = { channel_id: channels[0].chat_id };
  const previousFetch = globalThis.fetch;
  let membershipChecks = 0;
  try {
    globalThis.fetch = async (url) => {
      membershipChecks += 1;
      assert.equal(url, `https://api.telegram.org/bot${bots[0].token}/getChatMember`);
      return Response.json({ ok: true, result: { status: "left" } });
    };
    assert.equal((await request({ action: "summary" }, bots[2]))[0], 403);
    assert.equal(membershipChecks, 1);
  } finally {
    globalThis.fetch = previousFetch;
    fixture.courseSettings.access_mode = "open";
  }
  assert.equal(calls.length, callCount, "unauthorized and invalid requests never reach the center RPC");
  result = { error: { code: "P0001", message: "submission_not_found" } };
  for (const action of ["detail", "mark_read"]) {
    assert.deepEqual(await request({ action, submission_id: submissionId, seen_review_version: 1 }),
      [404, { ok: false, error: { code: "submission_not_found" } }]);
  }
  result = { error: { code: "P0001", message: "invalid_review_version" } };
  assert.equal((await request({ action: "mark_read", submission_id: submissionId, seen_review_version: 5 }))[0], 400);
  result = { error: { code: "XX000", message: "private storage/key" } };
  assert.deepEqual(await request({ action: "summary" }), [500, { ok: false, error: { code: "server_error" } }]);
}

(async () => {
  const telegramUrl = moduleUrl("_shared/course-telegram.ts");
  const telegram = await import(telegramUrl);
  const { getTelegramChannelToken, loadCourseTelegramCredentials, verifyCourseTelegramInitData,
    TelegramInitDataError, CourseTelegramConfigurationError } = telegram;
  const authUrl = moduleUrl("_shared/homework-auth.ts", {
    "../_shared/course-telegram.ts": telegramUrl,
  });
  const auth = await import(authUrl);
  const { resolveStudentContext } = auth;
  const rpc = rpcFixture();
  const credentials = await loadCourseTelegramCredentials(rpc, courseId);
  for (const [index, bot] of bots.entries()) {
    const identity = await verifyCourseTelegramInitData(signed(bot.token, 0, { bot_id: "999" }), credentials);
    assert.equal(identity.botId, bot.id);
    assert.equal(identity.platformUserId, "123456");
    assert.equal(getTelegramChannelToken(credentials, channels[index].chat_id), bot.token);
  }
  assert.equal(getTelegramChannelToken(credentials, "-1009"), null);
  assert.deepEqual(rpc.calls, ["get_course_telegram_bot_config"]);
  const invalid = [
    signed(legacyToken), signed("999:unconfigured"), signed(bots[0].token, 86_401),
    signed(bots[0].token, -301), signed(bots[0].token, 0, { user: "not-json" }),
    signed(bots[0].token) + "&extra=tampered",
  ];
  for (const data of invalid) {
    await assert.rejects(verifyCourseTelegramInitData(data, credentials), TelegramInitDataError);
  }
  for (const config of [
    { mode: "multi", bots: [], channels: [] },
    { mode: "multi", bots: [{ id: "101", token: "999:misbound" }], channels: [] },
    { ...multi, bots: [bots[0], bots[0]] },
    { ...multi, channels: [{ chat_id: "-1001", bot_id: "999" }] },
    { ...multi, channels: [channels[0], channels[0]] },
    {},
    new Error("RPC unavailable"),
  ]) {
    const invalidRpc = rpcFixture(config);
    await assert.rejects(loadCourseTelegramCredentials(invalidRpc, courseId), CourseTelegramConfigurationError);
    assert.deepEqual(invalidRpc.calls, ["get_course_telegram_bot_config"]);
  }
  const disabledBot = await loadCourseTelegramCredentials(rpcFixture({
    ...multi, bots: bots.slice(1), channels: channels.slice(1),
  }), courseId);
  await assert.rejects(verifyCourseTelegramInitData(signed(bots[0].token), disabledBot), TelegramInitDataError);

  const legacy = rpcFixture({ mode: "legacy" });
  const legacyCredentials = await loadCourseTelegramCredentials(legacy, courseId);
  assert.deepEqual(legacy.calls, ["get_course_telegram_bot_config", "get_course_telegram_bot_token"]);
  assert.equal(getTelegramChannelToken(legacyCredentials, "-1001"), legacyToken);
  assert.equal((await verifyCourseTelegramInitData(signed(legacyToken), legacyCredentials)).platformUserId, "123456");
  await assert.rejects(verifyCourseTelegramInitData(signed(bots[0].token), legacyCredentials), TelegramInitDataError);

  const fixture = studentFixture();
  const resolve = (bot) => resolveStudentContext(fixture.supabase, {
    courseId, platform: "telegram", platformAuthData: signed(bot.token),
  });
  const results = await Promise.all(bots.map(resolve));
  assert(results.every(result => result.productUserId === "student" && result.platformUserId === "123456"));
  assert.equal(fixture.profiles.size, 1);
  assert.equal(fixture.products.size, 1);
  const existing = fixture.products.values().next().value;
  assert.equal(existing.access_expires_at, fixture.accessExpires);
  assert.equal((await resolve(bots[1])).productUserId, "student");
  assert.equal(fixture.products.values().next().value, existing);
  existing.access_expires_at = "2020-01-01T00:00:00Z";
  await assert.rejects(resolve(bots[2]), { code: "course_access_denied", status: 403 });
  existing.access_expires_at = fixture.accessExpires;
  existing.status = "blocked";
  await assert.rejects(resolve(bots[0]), { code: "course_access_denied", status: 403 });

  existing.status = "active";
  fixture.courseSettings.access_mode = "telegram_channel";
  fixture.courseSettings.access_config = { channel_id: channels[0].chat_id };
  const previousFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, `https://api.telegram.org/bot${bots[0].token}/getChatMember`);
      assert.deepEqual(JSON.parse(options.body), { chat_id: channels[0].chat_id, user_id: 123456 });
      return Response.json({ ok: true, result: { status: "member" } });
    };
    assert.equal((await resolve(bots[2])).productUserId, "student",
      "The owner of the channel credential can differ from the signing bot");
    globalThis.fetch = async () => Response.json({ ok: true, result: { status: "left" } });
    await assert.rejects(resolve(bots[2]), { code: "course_access_denied", status: 403 });
  } finally {
    globalThis.fetch = previousFetch;
  }
  await testHomeworkCycle(telegram, auth);
  await testHomeworkCenter(authUrl);
  console.log("Student homework center HTTP contract and authorization passed");
  console.log("Homework Edge Function cycle passed, including the video boundary (314572800 bytes)");
  console.log("Course Telegram auth passed: three signing keys, legacy and rollback, channel checks and stable student identity");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
