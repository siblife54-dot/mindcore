const assert = require("assert");
const fs = require("fs");

const js = fs.readFileSync("app.js", "utf8");
const html = fs.readFileSync("lesson.html", "utf8");

const fetchStart = js.indexOf("async function fetchStudentHomeworks()");
const submitStart = js.indexOf("async function submitStudentHomeworkText(homework, text)");
const rulesStart = js.indexOf("var HOMEWORK_ATTACHMENT_RULES =");
const createUploadStart = js.indexOf("async function createStudentHomeworkUpload(homework, attachment)");
const putUploadStart = js.indexOf("async function uploadStudentHomeworkFile(file, upload)");
const finalizeStart = js.indexOf("async function finalizeStudentHomework(homework, text, attachments)");
const renderStart = js.indexOf("async function renderLessonHomework(lesson, homework, onHomeworkStateChanged)");
const renderEnd = js.indexOf("async function checkCourseEntryAccess()", renderStart);
const renderLessonStart = js.indexOf("async function renderLesson(lessons)");
const renderLessonEnd = js.indexOf("function pluralizeRu", renderLessonStart);
const completionStart = js.indexOf('var completeBtn = document.getElementById("completeBtn")', renderLessonStart);
const completionHandlerStart = js.indexOf('completeBtn.addEventListener("click"', completionStart);
const fetchSource = js.slice(fetchStart, renderStart);
const submitSource = js.slice(submitStart, rulesStart);
const rulesSource = js.slice(rulesStart, createUploadStart);
const createUploadSource = js.slice(createUploadStart, putUploadStart);
const putUploadSource = js.slice(putUploadStart, finalizeStart);
const finalizeSource = js.slice(finalizeStart, renderStart);
const homeworkRenderSource = js.slice(renderStart, renderEnd);
const lessonRenderSource = js.slice(renderLessonStart, renderLessonEnd);

assert(fetchStart >= 0 && submitStart > fetchStart && renderStart > submitStart);
assert(fetchSource.includes('"/functions/v1/get-student-homeworks"'));
assert(fetchSource.includes('platform: "telegram"'));
assert(fetchSource.includes("var telegramInitData = getTelegramInitData()"));
assert(fetchSource.includes("platform_auth_data: telegramInitData"));
assert(fetchSource.includes("if (isPreviewMode() || !telegramInitData) return []"));
assert(homeworkRenderSource.includes("if (isPreviewMode() || !getTelegramInitData() || !homework) return"));
assert(!homeworkRenderSource.includes("fetchStudentHomeworks()"));
assert(!homeworkRenderSource.includes("lesson.lesson_id"));
assert(!js.includes('.from("lesson_homeworks")'));
assert(!js.includes('.from("homework_submissions")'));
assert(!js.includes('.from("homework_attempts")'));
assert(!js.includes('.from("homework_attachments")'));

assert(submitSource.includes('"/functions/v1/submit-homework-attempt"'));
for (const field of ["course_id", "platform", "platform_auth_data", "homework_id", "student_text"]) {
  assert(submitSource.includes(field + ":"));
}
assert(submitSource.includes('platform: "telegram"'));
assert(submitSource.includes("course_id: getActiveCourseId()"));
assert(submitSource.includes("platform_auth_data: getTelegramInitData()"));
assert(submitSource.includes("homework_id: homework.id"));
assert(!submitSource.includes("product_user_id"));
assert(!submitSource.includes("webapp_user_id"));
assert(!submitSource.includes("submission_id"));
assert(!submitSource.includes("attempt_id"));

for (const [type, key] of Object.entries({ text: "homework.text", image: "homework.photo", file: "homework.file", video: "homework.video" })) {
  assert(homeworkRenderSource.includes(`${type}: t("${key}")`));
}

assert(homeworkRenderSource.includes("try {"));
assert(homeworkRenderSource.includes("catch (error)"));
assert(homeworkRenderSource.includes("console.warn"));
assert(homeworkRenderSource.includes("submission === null || isRevisionRequested"));
assert(homeworkRenderSource.includes('type === "text" || HOMEWORK_ATTACHMENT_RULES[type]'));
assert(homeworkRenderSource.includes('class="lesson-homework__form"'));
assert(homeworkRenderSource.includes('canSubmitText ? ['));
for (const key of [
  "homework.answerPlaceholder", "homework.pending", "homework.revision", "homework.accepted",
  "homework.statusUnavailable", "homework.empty", "homework.maxFiles", "homework.emptyFile",
  "homework.unsupported", "homework.sending", "homework.preparing",
  "homework.uploading", "homework.pendingText", "homework.sendError"
]) assert(homeworkRenderSource.includes(`t("${key}"`), `Missing localized ${key}`);
assert(homeworkRenderSource.includes('submissionStatus === "pending_review"'));
assert(homeworkRenderSource.includes('submissionStatus === "accepted"'));
assert(homeworkRenderSource.includes('submissionStatus === "revision_requested"'));
assert(homeworkRenderSource.includes("escapeHtml(reviewComment)"));
assert(homeworkRenderSource.includes("escapeHtml(previousStudentText)"));
assert(homeworkRenderSource.includes("submission.latest_attempt.student_text || \"\""));
assert(!homeworkRenderSource.includes("latest_attempt.attachments"));
for (const [type, key] of Object.entries({ image: "homework.addPhoto", file: "homework.addFile", video: "homework.addVideo" })) {
  assert(rulesSource.includes(`${type}: {`));
  assert(rulesSource.includes(`actionKey: "${key}"`));
}
assert(homeworkRenderSource.includes('data-attachment-type="'));
assert(homeworkRenderSource.includes('type="file"'));
assert(homeworkRenderSource.includes(" multiple>"));
assert(homeworkRenderSource.includes("textarea ? textarea.value.trim() : \"\""));
assert(homeworkRenderSource.includes("selectedAttachments.length > 10"));
assert(homeworkRenderSource.includes("selected.file.size <= 0"));
assert(homeworkRenderSource.includes('selected.attachmentType === "video" ? "homework.videoTooLarge" : "homework.tooLarge"'));
assert(homeworkRenderSource.indexOf("selected.file.size <= 0") < homeworkRenderSource.indexOf("await createStudentHomeworkUpload(homework, attachment)"));
assert(homeworkRenderSource.includes("if (isSubmitting) return"));
assert(homeworkRenderSource.includes("if (textarea) textarea.disabled = disabled"));
assert(homeworkRenderSource.includes("input.disabled = disabled"));
assert(homeworkRenderSource.includes("submitButton.disabled = disabled"));
assert(homeworkRenderSource.includes("form.remove()"));
assert(homeworkRenderSource.includes('submission: { status: "pending_review" }'));
assert(homeworkRenderSource.includes("onHomeworkStateChanged"));
assert(homeworkRenderSource.includes("setFormDisabled(false)"));
assert(!homeworkRenderSource.includes('textarea.value = ""'));

// Client rules mirror create-homework-upload-url and remain attachment-type based.
for (const mime of [
  "image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime",
  "application/pdf", "text/plain", "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/zip"
]) assert(rulesSource.includes(`"${mime}"`));
for (const limit of ["10 * 1024 * 1024", "25 * 1024 * 1024", "300 * 1024 * 1024"])
  assert(rulesSource.includes(`maxSize: ${limit}`));
assert(homeworkRenderSource.includes("attachmentType: type"));

// Text-only stays on 5.2; attachments use create -> signed PUT -> finalize.
assert(homeworkRenderSource.includes("if (selectedAttachments.length === 0)"));
assert(homeworkRenderSource.includes("await submitStudentHomeworkText(homework, studentText)"));
assert(homeworkRenderSource.includes("await createStudentHomeworkUpload(homework, attachment)"));
assert(homeworkRenderSource.includes("await uploadStudentHomeworkFile(attachment.file, upload)"));
assert(homeworkRenderSource.includes("await finalizeStudentHomework(homework, studentText, uploadedAttachments)"));
assert(createUploadSource.includes('"/functions/v1/create-homework-upload-url"'));
assert(finalizeSource.includes('"/functions/v1/finalize-homework-attempt"'));
for (const source of [createUploadSource, finalizeSource]) {
  assert(source.includes('platform: "telegram"'));
  assert(source.includes("platform_auth_data: getTelegramInitData()"));
  assert(source.includes("headers: getStudentHomeworkHeaders()"));
}
for (const field of ["attachment_type", "file_name", "mime_type", "size_bytes"])
  assert(createUploadSource.includes(field + ":"));
assert(createUploadSource.includes('upload.method !== "PUT"'));
assert(putUploadSource.includes("fetch(upload.url"));
assert(putUploadSource.includes('method: "PUT"'));
assert(putUploadSource.includes('headers: { "Content-Type": upload.content_type }'));
assert(putUploadSource.includes("body: file"));
assert(!putUploadSource.includes("Authorization"));
assert(!putUploadSource.includes("apikey"));
assert(!putUploadSource.includes("getTelegramInitData"));
for (const field of ["storage_path", "attachment_type", "original_name"])
  assert(finalizeSource.includes(field + ":"));
for (const field of ["mime_type", "size_bytes", "product_user_id", "webapp_user_id"])
  assert(!finalizeSource.includes(field + ":"));
assert(finalizeSource.includes('student_text: text || ""'));
for (const stage of ["create_upload_url", "upload", "finalize"])
  assert(homeworkRenderSource.includes(`homeworkStage = "${stage}"`));
const homeworkCall = js.indexOf("void renderLessonHomework(lesson, resolvedHomework", renderLessonStart);
assert(homeworkCall > completionHandlerStart && homeworkCall < renderLessonEnd);
assert(!lessonRenderSource.includes("await renderLessonHomework(lesson"));
assert.strictEqual((lessonRenderSource.match(/fetchStudentHomeworks\(\)/g) || []).length, 1);

const homeworkHost = html.indexOf('id="lessonHomeworkHost"');
assert(homeworkHost > html.indexOf('id="attachmentsWrap"'));
assert(homeworkHost < html.indexOf('class="row-actions"'));
assert(html.slice(homeworkHost, html.indexOf(">", homeworkHost)).includes("hidden"));

console.log("Student Homework UI regression assertions passed");

async function testAcceptedHomeworkComment() {
  const { runInNewContext } = require("node:vm");
  const host = { hidden: true, dataset: {} };
  const escapeHtml = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const context = {
    document: { getElementById: () => host },
    isPreviewMode: () => false,
    getTelegramInitData: () => "signed",
    HOMEWORK_ATTACHMENT_RULES: {},
    t: (key) => key,
    escapeHtml,
    escapeAttr: escapeHtml,
    console,
  };
  runInNewContext(homeworkRenderSource, context);
  const homework = {
    title: "Проверочное задание", allowed_response_types: ["text"],
    submission: { status: "accepted", latest_attempt: { review_comment: "Строка 1\n<em>Строка 2</em> & <img>" } },
  };
  await context.renderLessonHomework({}, homework);
  assert.match(host.innerHTML, /lesson-homework__status--accepted/);
  assert(host.innerHTML.includes("Строка 1\n&lt;em&gt;Строка 2&lt;/em&gt; &amp; &lt;img&gt;"));
  assert(!host.innerHTML.includes("<img>"));
  assert(!host.innerHTML.includes("lesson-homework__form"));
  for (const empty of [null, "", " \n "]) {
    homework.submission.latest_attempt.review_comment = empty;
    await context.renderLessonHomework({}, homework);
    assert(!host.innerHTML.includes("lesson-homework__review"));
  }
  console.log("Accepted homework comment is displayed as safe multiline text and omitted when empty");
}

testAcceptedHomeworkComment().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

async function testHomeworkNavigationBootstrap() {
  const vm = require("node:vm");
  const fetchFunction = js.slice(fetchStart, js.indexOf("async function requestStudentHomework(body)", fetchStart));
  const navigation = fs.readFileSync("student-navigation.js", "utf8");
  for (const page of [html, fs.readFileSync("index.html", "utf8")]) {
    assert(page.includes('src="./student-navigation.js"'), "Student pages share the navigation component");
  }
  assert(!fs.readFileSync("admin.html", "utf8").includes("student-navigation.js"));
  for (const lang of ["ru", "tr"]) {
    const locale = fs.readFileSync("locales/" + lang + ".js", "utf8");
    for (const key of ["title", "menu", "loading", "disabled", "error", "unavailable"]) {
      assert(locale.includes('"homework.navigation.' + key + '"'), "Missing " + lang + " navigation label: " + key);
    }
  }
  assert(navigation.includes("sheet.showModal()"), "Homework sheet should use native modal focus and inert behavior");

  let requests = [];
  let states = [];
  let responses;
  let telegram = "signed";
  const context = {
    getTelegramInitData: () => telegram,
    isPreviewMode: () => false,
    getActiveCourseId: () => "course-test",
    window: { StudentNavigation: { setInitialHomeworkSummary: (...args) => states.push(args) } },
    async requestStudentHomework(input) {
      requests.push(input);
      const response = responses.shift();
      if (response instanceof Error) throw response;
      return response;
    }
  };
  vm.runInNewContext(fetchFunction, context);
  const homeworks = [{ id: "lesson-task" }];

  for (const enabled of [true, false]) {
    requests = [];
    states = [];
    const summary = { homework_enabled: enabled, unread_count: 24 };
    responses = [{ homeworks, center_summary: summary }];
    assert.strictEqual(await context.fetchStudentHomeworks(), homeworks);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].include_center_summary, true);
    assert.deepStrictEqual(states, [["course-test", "signed", summary]]);
  }

  requests = [];
  states = [];
  responses = [new Error("summary error"), { homeworks }];
  assert.strictEqual(await context.fetchStudentHomeworks(), homeworks);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].include_center_summary, undefined);
  assert.equal(requests[1].platform_auth_data, "signed");
  assert.deepStrictEqual(states, [["course-test", "signed", null]]);

  requests = [];
  states = [];
  responses = [{ homeworks }];
  assert.strictEqual(await context.fetchStudentHomeworks(), homeworks);
  assert.equal(requests.length, 1, "A valid legacy response can be used directly");
  assert.deepStrictEqual(states, [["course-test", "signed", undefined]]);

  requests = [];
  responses = [new Error("summary error"), new Error("legacy request failed")];
  await assert.rejects(context.fetchStudentHomeworks(), /legacy request failed/);

  requests = [];
  telegram = "";
  assert.equal((await context.fetchStudentHomeworks()).length, 0);
  assert.equal(requests.length, 0);
  console.log("Homework navigation availability and compatibility tests passed");
}

testHomeworkNavigationBootstrap().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

async function testHomeworkCenterTransport() {
  const vm = require("node:vm");
  const start = js.indexOf("async function requestStudentHomeworkCenter(");
  const end = js.indexOf("async function createStudentHomeworkUpload(", start);
  const calls = [];
  const controller = new AbortController();
  let telegram = "signed";
  const context = {
    AbortController, setTimeout, clearTimeout, URL,
    getTelegramInitData: () => telegram,
    isPreviewMode: () => false,
    getActiveCourseId: () => "course-test",
    getConfig: () => ({ supabaseUrl: "https://supabase.example/", supabaseAnonKey: "anon" }),
    getStudentHomeworkHeaders: () => ({ apikey: "anon", Authorization: "Bearer anon" }),
    async fetch(url, options) {
      calls.push({ url, ...options });
      return result;
    }
  };
  const cursor = { submission_id: "0123", has_unread: false, last_activity_at: "2026-12-10T10:00:00.123456Z" };
  const page = {
    ok: true, homework_enabled: true,
    counts: { total: 34, pending_review: 3, accepted: 28, revision_requested: 3, unread: 4 },
    submissions: [{ submission_id: "0123", has_unread: true }],
    next_cursor: cursor,
  };
  let result = { ok: true, json: async () => page };
  vm.runInNewContext(js.slice(start, end), context);
  assert.strictEqual(await context.fetchStudentHomeworkList("course-test", cursor, controller.signal), page);
  assert.equal(calls[0].url, "https://supabase.example/functions/v1/get-student-homework-center");
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].headers.Authorization, "Bearer anon");
  assert(calls[0].signal instanceof AbortSignal);
  assert.deepStrictEqual(JSON.parse(calls[0].body), {
    action: "list", course_id: "course-test", platform: "telegram", platform_auth_data: "signed", cursor,
  });

  await assert.rejects(context.fetchStudentHomeworkList("other-course", null, controller.signal), /context unavailable/);
  assert.equal(calls.length, 1, "Course mismatch must fail before sending the request");

  result = { ok: false, status: 500 };
  await assert.rejects(context.fetchStudentHomeworkList("course-test", null, controller.signal), /HTTP 500/);
  result = { ok: true, json: async () => ({ ...page, counts: undefined }) };
  await assert.rejects(context.fetchStudentHomeworkList("course-test", null, controller.signal), /Invalid homework list/);
  result = { ok: true, json: async () => ({ ...page, next_cursor: null, submissions: [] }) };
  assert.equal((await context.fetchStudentHomeworkList("course-test", null, controller.signal)).submissions.length, 0);

  const detail = {
    ok: true, submission_id: "0123", lesson: { slug: "lesson-1" }, homework: { is_enabled: true },
    attempts: [{ attempt_number: 2, attachments: [{ id: "file-1" }] }],
    review_version: "9007199254740999", seen_review_version: "9007199254740998", has_unread: true,
  };
  result = { ok: true, json: async () => detail };
  assert.strictEqual(await context.fetchStudentHomeworkDetail("course-test", "0123", controller.signal), detail);
  assert.equal(JSON.parse(calls.at(-1).body).action, "detail");
  await assert.rejects(context.fetchStudentHomeworkDetail("course-test", "wrong-id", controller.signal), /Invalid homework detail/);
  result = { ok: true, json: async () => ({ ...detail, review_version: 9007199254740999 }) };
  await assert.rejects(context.fetchStudentHomeworkDetail("course-test", "0123", controller.signal), /Invalid homework detail/);
  result = { ok: false, status: 404 };
  await assert.rejects(context.fetchStudentHomeworkDetail("course-test", "0123", controller.signal), { status: 404 });

  const summary = { ok: true, homework_enabled: true, unread_count: 101 };
  result = { ok: true, json: async () => summary };
  assert.strictEqual(await context.fetchStudentHomeworkSummary("course-test", controller.signal), summary);
  assert.equal(JSON.parse(calls.at(-1).body).action, "summary");
  result = { ok: true, json: async () => ({ ...summary, unread_count: null }) };
  await assert.rejects(context.fetchStudentHomeworkSummary("course-test", controller.signal), /Invalid homework summary/);

  const shownVersion = "9007199254740999";
  const read = { ok: true, submission_id: "0123", review_version: "9007199254741000", seen_review_version: shownVersion, has_unread: true };
  result = { ok: true, json: async () => read };
  assert.strictEqual(await context.markStudentHomeworkRead("course-test", "0123", shownVersion, controller.signal), read);
  assert.deepStrictEqual(JSON.parse(calls.at(-1).body), {
    action: "mark_read", submission_id: "0123", seen_review_version: shownVersion, course_id: "course-test",
    platform: "telegram", platform_auth_data: "signed"
  });
  await assert.rejects(context.markStudentHomeworkRead("course-test", "other-id", shownVersion, controller.signal), /Invalid homework read/);
  result = { ok: true, json: async () => { telegram = "new-session"; return read; } };
  await assert.rejects(context.markStudentHomeworkRead("course-test", "0123", shownVersion, controller.signal), /Invalid homework center/);
  telegram = "signed";
  result = { ok: true, json: async () => ({
    ok: true, attachment: { id: "file-1", url: "https://storage.example/path?signature=fake", expires_in: 300 },
  }) };
  const attachment = await context.fetchStudentHomeworkAttachment("course-test", "file-1", controller.signal);
  assert.equal(attachment.url, "https://storage.example/path?signature=fake");
  assert(calls.at(-1).url.endsWith("/get-student-homework-attachment-url"));
  assert.equal(JSON.parse(calls.at(-1).body).attachment_id, "file-1");
  for (const url of ["javascript:alert(1)", "https://user:pass@storage.example/path"]) {
    result = { ok: true, json: async () => ({ ok: true, attachment: { id: "file-1", url, expires_in: 300 } }) };
    await assert.rejects(context.fetchStudentHomeworkAttachment("course-test", "file-1", controller.signal), /Invalid homework attachment URL/);
  }

  for (const pageSource of [html, fs.readFileSync("index.html", "utf8")]) {
    assert(pageSource.indexOf('src="./student-homework-list.js"') >= 0);
    assert(pageSource.indexOf('src="./student-homework-list.js"') < pageSource.indexOf('src="./student-navigation.js"'));
    assert(pageSource.indexOf('src="./student-homework-detail.js"') > pageSource.indexOf('src="./student-homework-list.js"'));
    assert(pageSource.indexOf('src="./student-homework-detail.js"') < pageSource.indexOf('src="./student-navigation.js"'));
  }
  console.log("Homework center transport, cursor and course isolation tests passed");
}

testHomeworkCenterTransport().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

async function testHomeworkReadOrdering() {
  const { runInNewContext } = require("node:vm");
  const source = fs.readFileSync("student-navigation.js", "utf8");
  const context = { window: {}, document: { hidden: true } };
  const exposed = source.replace("  window.StudentNavigation =", `
  window.testReviewDisplayed = function (current, options, list) {
    homeworkContext = current;
    homeworkListOptions = options;
    homeworkList = list;
    return function (detail) { return reviewDisplayed(current, detail); };
  };
  window.StudentNavigation =`);
  assert.notEqual(exposed, source);
  runInNewContext(exposed, context);
  const current = {
    courseId: "course-test", authData: "signed", controller: new AbortController(),
    readStates: new Map(), marks: new Map()
  };
  const requests = [];
  const changes = [];
  let authData = current.authData;
  const showReview = context.window.testReviewDisplayed(current, {
    getCourseId: () => current.courseId,
    getAuthData: () => authData,
    markRead: (courseId, id, version, signal) => new Promise((resolve) => {
      requests.push({ courseId, id, version, signal, resolve });
    })
  }, { updateUnread: (id, unread) => { changes.push([id, unread]); } });
  const oldVersion = "9007199254740999";
  const newVersion = "9007199254741000";
  const older = { submission_id: "work", review_version: oldVersion, seen_review_version: "0", has_unread: true };
  const newer = { ...older, review_version: newVersion };
  const oldResponse = showReview(older);
  const duplicate = showReview(older);
  assert.equal(requests.length, 1);
  const newResponse = showReview(newer);
  assert.deepStrictEqual(requests.map((request) => request.version), [oldVersion, newVersion]);

  requests[1].resolve({ ...newer, has_unread: false, seen_review_version: newVersion });
  assert.equal((await newResponse).has_unread, false);
  requests[0].resolve({ ...newer, has_unread: true, seen_review_version: oldVersion });
  assert.equal((await oldResponse).has_unread, false);
  assert.equal((await duplicate).seen_review_version, newVersion);
  assert(changes.length > 0);
  assert(changes.every(([id, unread]) => id === "work" && unread === false));
  assert.equal(current.marks.size, 0);

  authData = "other-session";
  assert.equal(await showReview({ ...newer, submission_id: "different-work" }), undefined);
  assert.equal(requests.length, 2);
  console.log("Homework read acknowledgements are deduplicated and applied without regressing across versions or sessions");
}

testHomeworkReadOrdering().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

const homeworkDetailCss = fs.readFileSync("styles.css", "utf8");
const homeworkDetailSource = fs.readFileSync("student-homework-detail.js", "utf8");
assert.match(homeworkDetailCss, /\.student-homework-detail__heading > p\s*\{[^}]*overflow-wrap:\s*anywhere/);
assert.match(homeworkDetailCss, /\.student-homework-detail__file\s*\{[^}]*minmax\(0, 1fr\)/);
assert.match(homeworkDetailCss, /\.student-homework-detail__file-info\s*\{[^}]*overflow-wrap:\s*anywhere/);
assert.match(homeworkDetailCss, /\.student-homework-detail__answer p,\s*\.student-homework-detail__comment p\s*\{[^}]*overflow-wrap:\s*anywhere/);
assert.match(homeworkDetailSource, /student-homework-detail__resubmit btn btn-primary", t\("homework\.detail\.resubmit"\)/);
const resubmitRule = homeworkDetailCss.match(/body \.student-homework-sheet \.student-homework-detail__resubmit\s*\{([^}]+)\}/)?.[1];
assert.match(resubmitRule, /background: var\(--homework-resubmit-bg, var\(--accent\)\)/);
assert.match(resubmitRule, /color: var\(--homework-resubmit-text, var\(--bg\)\)/);
assert.match(homeworkDetailCss, /\.student-homework-detail__resubmit:focus-visible\s*\{[^}]*outline:/);

function assertHomeworkActionContrast() {
  const themeClasses = [
    "dark-premium", "light-clean", "fitness-power", "soft-women", "business-black",
    "wow-glass", "matcha-aesthetic", "emerald-gold", "minimal-beige"
  ];
  const rules = [...homeworkDetailCss.matchAll(/^([^\n{}]+)\{([^{}]*)\}/gm)];
  const fromHex = (color) => color.slice(1).match(/../g).map((value) => parseInt(value, 16) / 255);
  const luminance = (rgb) => rgb.reduce((sum, channel, index) => {
    const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);

  for (const theme of themeClasses) {
    const tokens = {};
    const themeClass = ".theme-" + theme;
    for (const [, statement, body] of rules) {
      const selector = statement.trim();
      const group = selector.match(/^body:is\(([^)]+)\)$/)?.[1].split(/,\s*/);
      if ([":root", themeClass, "body" + themeClass].includes(selector) || group?.includes(themeClass)) {
        for (const [, name, value] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) tokens[name] = value.trim();
      }
    }

    function colors(token) {
      const value = tokens[token];
      const ref = value.match(/^var\((--[\w-]+)\)$/);
      if (ref) return colors(ref[1]);
      const mix = value.match(/^color-mix\(in srgb, var\((--[\w-]+)\) (\d+)%, var\((--[\w-]+)\)\)$/);
      if (mix) {
        const [left] = colors(mix[1]);
        const [right] = colors(mix[3]);
        const weight = Number(mix[2]) / 100;
        return [left.map((channel, index) => channel * weight + right[index] * (1 - weight))];
      }
      const hex = value.match(/#[\da-f]{6}\b/gi);
      assert(hex, `Unsupported resubmission color ${value}`);
      return hex.map(fromHex);
    }

    const [foreground] = colors(tokens["--homework-resubmit-text"] ? "--homework-resubmit-text" : "--bg");
    const backgrounds = colors(tokens["--homework-resubmit-bg"] ? "--homework-resubmit-bg" : "--accent");
    for (const background of backgrounds) {
      const [low, high] = [luminance(foreground), luminance(background)].sort((left, right) => left - right);
      assert((high + 0.05) / (low + 0.05) >= 4.5, `Homework resubmission contrast in ${theme}`);
    }
  }
}

assertHomeworkActionContrast();
console.log("Homework titles wrap and resubmission colors pass contrast in all theme palettes");

async function testHomeworkListRefresh() {
  const { runInNewContext } = require("node:vm");
  class ListElement {
    constructor(tag) {
      this.tag = tag;
      this.children = [];
      this.dataset = {};
      this.classList = { add() {} };
      this.listeners = {};
    }
    append(...children) {
      children.forEach((child) => {
        if (child.tag === "fragment") this.children.push(...child.children);
        else this.children.push(child);
      });
    }
    prepend(child) { this.children.unshift(child); }
    replaceChildren(...children) { this.children = children; }
    setAttribute() {}
    removeAttribute() {}
    addEventListener(name, handler) { this.listeners[name] = handler; }
  }
  const window = { addEventListener() {}, MindCoreI18n: { getLanguage: () => "ru", t: (key) => key } };
  const document = {
    createElement: (tag) => new ListElement(tag),
    createElementNS: (_namespace, tag) => new ListElement(tag),
    createDocumentFragment: () => new ListElement("fragment")
  };
  runInNewContext(fs.readFileSync("student-homework-list.js", "utf8"), { window, document, AbortController });

  const root = new ListElement("div");
  const course = { courseId: "course" };
  const requests = [];
  const appliedCounts = [];
  let active = course;
  let replacements = 0;
  const list = window.StudentHomeworkList.create(root, {
    isContext: (context) => context === active,
    onContextChange() {},
    onPageStart() {},
    onPage: (_, page) => appliedCounts.push(page.counts.unread),
    preservePosition: (replace) => { replacements++; replace(); },
    loadPage: (courseId, cursor, signal) => new Promise((resolve, reject) => {
      requests.push({ courseId, cursor, signal, resolve, reject });
    })
  });
  const [, cards, feedback, action] = root.children;
  const record = (id, unread = false) => ({ submission_id: id, has_unread: unread, lesson_title: id });
  const first = record("first", true);
  const second = record("second");
  const third = record("third");
  const next = (row) => ({ submission_id: row.submission_id, has_unread: row.has_unread });
  const page = (row, cursor, unread = 1) => ({
    homework_enabled: true, counts: { total: 3, pending_review: 1, accepted: 2, revision_requested: 0, unread },
    submissions: [row], next_cursor: cursor
  });
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  const respond = async (data) => { requests.at(-1).resolve(data); await tick(); };
  const labels = () => cards.children.map((item) => item.children[0].dataset.submissionId);

  list.open(course);
  await respond(page(first, next(first)));
  action.listeners.click();
  await respond(page(second, next(second)));
  const saved = cards.children.slice();
  const unchanged = list.refresh(true);
  assert.equal(requests.at(-1).cursor, null);
  assert(feedback.hidden && !action.disabled);
  await respond(page({ ...first }, next(first)));
  assert.deepEqual(requests.at(-1).cursor, next(first));
  await respond(page({ ...second }, next(second)));
  await unchanged;
  assert.deepEqual(cards.children, saved);
  assert.equal(replacements, 0);

  // The unread work moves between pages while all counters remain identical.
  const reordered = list.refresh(true);
  const newlyUnread = { ...second, has_unread: true };
  const nowRead = { ...first, has_unread: false };
  await respond(page(newlyUnread, next(newlyUnread)));
  assert.deepEqual(requests.at(-1).cursor, next(newlyUnread));
  await respond(page(nowRead, next(nowRead)));
  await reordered;
  assert.deepEqual(labels(), ["second", "first"]);
  assert.equal(list.getCard("second").dataset.hasUnread, "true");
  assert.equal(replacements, 1);

  const failure = list.refresh(true);
  await respond(page(newlyUnread, next(newlyUnread)));
  requests.at(-1).reject(new Error("network error"));
  await failure;
  assert.deepEqual(labels(), ["second", "first"]);
  assert(feedback.hidden && !action.disabled);
  action.listeners.click();
  assert.equal(requests.at(-1).cursor, null, "Verify the cursor before loading more after a failed refresh");
  await respond(page(newlyUnread, next(newlyUnread)));
  await respond(page(nowRead, next(nowRead)));
  assert.deepEqual(requests.at(-1).cursor, next(nowRead));
  await respond(page(third, null));
  assert.deepEqual(labels(), ["second", "first", "third"]);

  const oldRefresh = list.refresh(true);
  const oldRequest = requests.at(-1);
  const currentRefresh = list.refresh(false);
  assert(oldRequest.signal.aborted);
  oldRequest.resolve(page(record("stale"), null, 0));
  await oldRefresh;
  assert.equal(appliedCounts.at(-1), 1);
  await respond(page(newlyUnread, next(newlyUnread)));
  await respond(page(nowRead, next(nowRead)));
  await respond(page(third, null));
  await currentRefresh;
  assert.deepEqual(labels(), ["second", "first", "third"]);

  const previousCourse = list.refresh(true);
  const courseRequest = requests.at(-1);
  active = { courseId: "other" };
  list.open(active);
  assert(courseRequest.signal.aborted);
  courseRequest.resolve(page(first, null));
  await previousCourse;
  const other = record("other");
  await respond(page(other, next(other)));
  assert.deepEqual(labels(), ["other"]);

  action.listeners.click();
  const pagination = requests.at(-1);
  await list.refresh(true);
  assert.equal(requests.at(-1), pagination, "Wait for the ongoing pagination request instead of duplicating it");
  const later = record("later");
  await respond(page(later, null));
  assert.equal(requests.at(-1).cursor, null, "Revalidate the loaded range after pagination settles");
  await respond(page(other, next(other)));
  await respond(page(later, null));
  assert.deepEqual(labels(), ["other", "later"]);
  console.log("Homework refresh preserves pages and cursors, handles same-count reorders and ignores stale requests");
}

testHomeworkListRefresh().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
