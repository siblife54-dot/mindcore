"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "..", "admin.js"), "utf8");
const exposed = source.replace("  init();\n})();", `  globalThis.ui = {
  state, homeworkPlans, configureHomeworkPlans, homeworkPlanBadge, queueHomeworkPlans,
  renderHomeworkReviewQueue, renderHomeworkReviewDetail, loadHomeworkReviewQueue,
  loadHomeworkReviewDetail, reviewHomeworkSubmission, closeHomeworkReviewDetail,
  fetchCourseAccessSettings, clearAdminSession,
  setActiveAdminTab, renderStudentsSection, setStudentAccessDraft, saveStudentAccess
};\n})();`);
assert.notEqual(exposed, source);
const tick = () => new Promise((resolve) => setImmediate(resolve));
let count = 0;

function fixture() {
  let now = 1000, enabled = true;
  const calls = [], timers = new Map(), badges = [], accessWrites = [];
  const nodes = Object.fromEntries([
    "homeworkReviewState", "homeworkReviewQueue", "homeworkReviewDetail", "homeworkPendingBadge",
    "studentsState", "studentsTableBody", "studentsTable", "studentsPlanColumn", "studentsPagination",
    "studentsPageLabel", "studentsPagePrevious", "studentsPageNext",
    "homeworkReviewComment", "homeworkReviewError", "homeworkReviewProgress",
  ]
    .map((id) => [id, { innerHTML: "", textContent: "", hidden: true, setAttribute() {}, classList: { toggle() {} } } ]));
  const input = nodes.homeworkReviewComment;
  const reviewButtons = [{}, {}];
  input.addEventListener = (_event, listener) => { input.onInput = listener; };
  input.focus = () => { input.focused = true; };
  nodes.homeworkReviewDetail.querySelectorAll = () => reviewButtons;
  const storage = new Map([["mindcore_admin_session_token", "admin-session"]]);
  const window = {
    location: { search: "?course=course-a" }, APP_CONFIG: { supabaseUrl: "https://backend.test", supabaseAnonKey: "public-key" },
    localStorage: { getItem: (key) => storage.get(key), removeItem: (key) => storage.delete(key) },
    getSupabaseClient: () => ({ from(table) {
      if (table === "product_users") {
        let changes;
        const filters = {};
        const query = {
          update(payload) { changes = payload; return query; },
          eq(key, value) { filters[key] = value; return query; },
          select() { return query; },
          async maybeSingle() {
            accessWrites.push({ filters, changes });
            return { data: { id: filters.id, course_id: filters.course_id, ...changes }, error: null };
          },
        };
        return query;
      }
      assert.equal(table, "course_settings");
      const query = { select(fields) { assert(fields.includes("telegram_plan_detection_enabled")); return query; },
        eq() { return query; }, async maybeSingle() { return { data: { telegram_plan_detection_enabled: enabled }, error: null }; } };
      return query;
    } }),
  };
  let respond = async (body) => ({ ok: true, ...body, status: "detected", plans: [{ code: "TEMEL", label: "TEMEL" }], complete: true });
  let reviewDetail = () => ({ ok: true, submission: { submission_id: "work" }, student: { product_user_id: "same", display_name: "Ada" }, attempts: [] });
  let submitReview = () => { assert.fail("Unexpected review request"); };
  window.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({ url, options, body });
    if (url.endsWith("get-homework-student-plans")) {
      assert.deepEqual(Object.keys(body).sort(), ["course_id", "product_user_id"]);
      assert.equal(options.headers["X-Admin-Session"], "admin-session");
      const result = await respond(body, options);
      return { ok: true, json: async () => result };
    }
    if (url.endsWith("review-homework-submission")) {
      assert.equal(options.headers["X-Admin-Session"], "admin-session");
      return submitReview(body);
    }
    assert(url.endsWith("get-homework-submissions"));
    return { ok: true, json: async () => body.action === "list"
      ? { ok: true, submissions: [submission("same"), submission("same")] }
      : reviewDetail(body) };
  };
  const context = vm.createContext({ window, document: {
    getElementById: (id) => nodes[id] || null,
    querySelector: (selector) => selector === ".admin-students-table-wrap" ? nodes.studentsTable : null,
    querySelectorAll: (selector) => selector === "[data-homework-plan]" ? badges : [],
  }, URLSearchParams, AbortController, console, Intl,
  Date: class extends Date { static now() { return now; } },
  setTimeout: (fn) => { const key = {}; timers.set(key, fn); return key; }, clearTimeout: (key) => timers.delete(key) });
  for (const file of ["locales/ru.js", "locales/tr.js", "localization.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
  }
  window.MindCoreI18n = context.MindCoreI18n;
  vm.runInContext(exposed, context);
  context.ui.state.activeAdminTab = "homework";
  return { ui: context.ui, nodes, calls, badges, timers, window, accessWrites, input, reviewButtons,
    setEnabled(value) { enabled = value; }, respond(fn) { respond = fn; }, advance(ms) { now += ms; },
    reviewResponses(detail, submit) { reviewDetail = detail; submitReview = submit; },
    async idle() { for (let i = 0; i < 30 && (context.ui.homeworkPlans.active || context.ui.homeworkPlans.queue.length); i++) await tick();
      assert.equal(context.ui.homeworkPlans.active, 0); assert.equal(timers.size, 0); },
  };
}

function submission(id) { return { submission_id: "work-" + id, student: { product_user_id: id, display_name: "Ada" }, latest_attempt: {} }; }

function student(id, status = "active") {
  return {
    productUser: { id, course_id: "course-a", status, user_display_name: "Ученик " + id },
    webappUser: { username: id, platform: "telegram" },
  };
}

function showStudents(f, students, selected = null) {
  f.ui.state.students = students;
  f.ui.state.studentsLoaded = true;
  f.ui.state.selectedStudentKey = selected;
  for (const item of students) f.ui.state.studentFormAnswers[item.productUser.id] = { loaded: true, forms: [] };
  f.ui.setActiveAdminTab("students");
}

function planCalls(f) {
  return f.calls.filter(call => call.url.endsWith("student-plans"));
}

(async () => {
  // Exercise the existing settings read, list/detail loaders and actual renderers.
  for (const [code, label] of [["TEMEL", "TEMEL"], ["YAKIN", "YAKIN"], ["OZEL", "ÖZEL"]]) {
    const f = fixture();
    f.respond(async (body) => ({ ok: true, ...body, status: "detected", complete: true, plans: [{ code, label: code }] }));
    await f.ui.fetchCourseAccessSettings();
    await f.ui.loadHomeworkReviewQueue(); await f.idle();
    f.ui.renderHomeworkReviewQueue();
    assert(f.nodes.homeworkReviewQueue.innerHTML.includes(">" + label + "</span>"));
    f.ui.state.activeAdminTab = "homework";
    await f.ui.loadHomeworkReviewDetail("work"); await f.idle(); f.ui.renderHomeworkReviewDetail();
    assert(f.nodes.homeworkReviewDetail.innerHTML.includes(">" + label + "</span>"));
    assert.equal(f.calls.filter((call) => call.url.endsWith("student-plans")).length, 1, "List duplicates and detail share one lookup");
    for (let i = 0; i < 4; i++) { f.ui.renderHomeworkReviewQueue(); f.ui.renderHomeworkReviewDetail(); }
    assert.equal(planCalls(f).length, 1, "Renders never issue requests");
    showStudents(f, [student("same")], "same");
    assert.equal(f.nodes.studentsTableBody.innerHTML.split(">" + label + "</span>").length - 1, 2);
    assert.equal(planCalls(f).length, 1, "Students reuses the Homework result");
    count++;
  }
  for (const flag of [false, undefined, "true"]) {
    const f = fixture(); f.setEnabled(flag); await f.ui.fetchCourseAccessSettings();
    await f.ui.loadHomeworkReviewQueue();
    assert.equal(f.ui.homeworkPlanBadge({ product_user_id: "same" }), "");
    assert(!f.nodes.homeworkReviewQueue.innerHTML.includes("data-homework-plan"));
    showStudents(f, [student("same")], "same");
    assert.equal(f.nodes.studentsPlanColumn.hidden, true);
    assert(!f.nodes.studentsTableBody.innerHTML.includes("data-homework-plan"));
    assert(f.nodes.studentsTableBody.innerHTML.includes('colspan="7"'));
    assert.equal(planCalls(f).length, 0);
    count++;
  }
  const warningText = "Членство в указанном тарифе подтверждено. Проверка остальных тарифов не завершена";
  const temel = { code: "TEMEL", label: "TEMEL" };
  const yakin = { code: "YAKIN", label: "YAKIN" };
  for (const [result, label, warned = false] of [
    [{ status: "ambiguous", complete: true, plans: [temel, yakin] }, "Несколько тарифов"],
    [{ status: "telegram_error", complete: false, plans: [temel], ambiguous: false }, "TEMEL", true],
    [{ status: "telegram_error", complete: false, plans: [temel, yakin], ambiguous: true }, "Несколько тарифов", true],
    [{ status: "no_membership", complete: true, plans: [] }, "Тариф не определён"],
    [{ status: "identity_unavailable" }, "Telegram не подтверждён"],
    [{ status: "telegram_error", complete: false, plans: [] }, "Ошибка проверки"],
    [{ status: "detected", plans: [temel] }, "Ошибка проверки"],
    [{ status: "detected", complete: true, plans: [null] }, "Ошибка проверки"],
    [{ status: "telegram_error", complete: false, plans: [null] }, "Ошибка проверки"],
    [{ status: "telegram_error", complete: false, plans: [{ label: "<Внешний тариф>" }] }, "&lt;Внешний тариф&gt;", true],
    [{ status: "disabled" }, ""],
  ]) {
    const f = fixture();
    f.respond(async (body) => ({ ok: true, ...body, ...result }));
    await f.ui.fetchCourseAccessSettings();
    await f.ui.loadHomeworkReviewQueue(); await f.idle(); f.ui.renderHomeworkReviewQueue();
    f.ui.state.activeAdminTab = "homework";
    await f.ui.loadHomeworkReviewDetail("work"); await f.idle(); f.ui.renderHomeworkReviewDetail();
    const badge = f.ui.homeworkPlanBadge({ product_user_id: "same" });
    for (const markup of [badge, f.nodes.homeworkReviewQueue.innerHTML, f.nodes.homeworkReviewDetail.innerHTML]) {
      assert(label ? markup.includes(">" + label) : markup.includes('data-homework-plan="same" hidden'));
      assert.equal(markup.includes("data-homework-plan-warning"), warned);
      assert.equal(markup.includes(warningText), warned);
      if (warned) assert(markup.includes('aria-expanded="false" aria-label="' + warningText + '"'));
    }
    showStudents(f, [student("same")], "same");
    assert.equal(f.nodes.studentsPlanColumn.hidden, false);
    assert.equal(f.nodes.studentsPlanColumn.textContent, "Тариф");
    const studentsMarkup = f.nodes.studentsTableBody.innerHTML;
    assert(studentsMarkup.includes('colspan="8"'));
    assert(studentsMarkup.indexOf("@same") < studentsMarkup.indexOf("admin-students-plan-cell"));
    assert(studentsMarkup.indexOf("admin-students-plan-cell") < studentsMarkup.indexOf("admin-student-status"));
    assert.equal(studentsMarkup.split('data-homework-plan="same"').length - 1, 2);
    assert.equal(studentsMarkup.split("data-homework-plan-warning").length - 1, warned ? 2 : 0);
    assert.equal(studentsMarkup.split(label ? ">" + label : 'data-homework-plan="same" hidden').length - 1, 2);
    assert.equal(planCalls(f).length, 1);
    count++;
  }

  const paged = fixture(), pageRequests = [];
  paged.ui.configureHomeworkPlans("course-a", true);
  paged.respond(body => new Promise(resolve => pageRequests.push(() =>
    resolve({ ok: true, ...body, status: "detected", complete: true, plans: [{ code: "Custom" }] }))));
  showStudents(paged, Array.from({ length: 28 }, (_, index) => student("id-" + index, index === 27 ? "blocked" : "active")));
  assert.equal(paged.nodes.studentsPageLabel.textContent, "Страница 1 из 2");
  assert.equal(paged.nodes.studentsPagePrevious.disabled, true);
  assert.equal(paged.nodes.studentsPageNext.disabled, false);
  assert.equal((paged.nodes.studentsTableBody.innerHTML.match(/class="admin-students-row/g) || []).length, 25);
  assert.deepEqual(planCalls(paged).map(call => call.body.product_user_id), ["id-0", "id-1", "id-2"]);
  paged.ui.state.studentsPage = 2;
  paged.ui.renderStudentsSection();
  assert.equal(paged.nodes.studentsPageLabel.textContent, "Страница 2 из 2");
  assert.equal(paged.nodes.studentsPageNext.disabled, true);
  assert(!paged.nodes.studentsTableBody.innerHTML.includes("@id-24"));
  assert.deepEqual(Array.from(paged.ui.homeworkPlans.queue, entry => entry.studentId), ["id-25", "id-26", "id-27"]);
  paged.ui.state.studentsSearch = "id-27";
  paged.ui.state.studentsStatusFilter = "blocked";
  paged.ui.renderStudentsSection();
  assert.equal(paged.ui.state.studentsPage, 1);
  assert.equal(paged.nodes.studentsPagination.hidden, true);
  assert.deepEqual(Array.from(paged.ui.homeworkPlans.queue, entry => entry.studentId), ["id-27"]);
  pageRequests.splice(0).forEach(finish => finish()); await tick();
  assert.deepEqual(planCalls(paged).map(call => call.body.product_user_id), ["id-0", "id-1", "id-2", "id-27"]);
  pageRequests.splice(0).forEach(finish => finish()); await paged.idle();
  paged.ui.state.studentsStatusFilter = "active";
  paged.ui.renderStudentsSection();
  assert.equal(paged.nodes.studentsTableBody.innerHTML, "");
  assert.equal(paged.nodes.studentsPagination.hidden, true);
  assert.equal(paged.nodes.studentsState.hidden, false);
  count++;

  const shared = fixture();
  shared.ui.configureHomeworkPlans("course-a", true);
  let resolveShared;
  shared.respond(body => new Promise(resolve => {
    resolveShared = () => resolve({ ok: true, ...body, status: "detected", complete: true, plans: [{ code: "Custom" }] });
  }));
  showStudents(shared, [student("same")], "same");
  assert.equal(planCalls(shared).length, 1);
  assert(shared.nodes.studentsTableBody.innerHTML.includes("Ученик same"), "The list renders before Telegram responds");
  shared.ui.setActiveAdminTab("homework"); await tick();
  assert.equal(planCalls(shared).length, 1, "An in-flight student lookup is shared with Homework");
  resolveShared(); await shared.idle();
  shared.ui.setActiveAdminTab("students");
  assert.equal(planCalls(shared).length, 1, "Returning to students reuses the completed response");
  assert.equal(shared.nodes.studentsTableBody.innerHTML.split(">Custom</span>").length - 1, 2);
  count++;

  const draft = fixture();
  draft.ui.configureHomeworkPlans("course-a", true);
  let resolveDraft;
  draft.respond(body => new Promise(resolve => {
    resolveDraft = () => resolve({ ok: true, ...body, status: "detected", complete: true, plans: [{ code: "Custom" }] });
  }));
  showStudents(draft, [student("same")], "same");
  draft.ui.setStudentAccessDraft("same", { isOpen: false, date: "2099-01-03" });
  draft.ui.renderStudentsSection();
  const before = draft.nodes.studentsTableBody.innerHTML;
  const badges = [1, 2].map(() => ({ innerHTML: "", hidden: true, getAttribute: () => "same" }));
  draft.badges.push(...badges);
  resolveDraft(); await draft.idle();
  assert(badges.every(badge => badge.innerHTML === "Custom" && !badge.hidden));
  assert.equal(draft.nodes.studentsTableBody.innerHTML, before, "A lookup must not rerender profile inputs");
  assert.equal(draft.ui.state.studentAccessDrafts.same.date, "2099-01-03");
  await draft.ui.saveStudentAccess("same");
  assert.deepEqual(draft.accessWrites[0].filters, { id: "same", course_id: "course-a" });
  assert.equal(draft.accessWrites[0].changes.status, "blocked");
  assert(draft.accessWrites[0].changes.access_expires_at.includes("2099-01-03"));
  assert(draft.nodes.studentsTableBody.innerHTML.includes("Изменения сохранены"));
  assert.equal(planCalls(draft).length, 1);
  count++;

  const background = fixture();
  background.ui.configureHomeworkPlans("course-a", true);
  background.ui.state.activeAdminTab = "students";
  await background.ui.loadHomeworkReviewQueue();
  assert.equal(planCalls(background).length, 0, "A background refresh of homework counts does not check tariffs");
  count++;

  const signedOut = fixture(), oldSession = [];
  signedOut.ui.configureHomeworkPlans("course-a", true);
  signedOut.respond(body => new Promise(resolve => oldSession.push(() =>
    resolve({ ok: true, ...body, status: "detected", complete: true, plans: [{ code: "Custom" }] }))));
  showStudents(signedOut, ["one", "two", "three", "four"].map(id => student(id)));
  signedOut.ui.clearAdminSession();
  oldSession.splice(0).forEach(finish => finish()); await signedOut.idle();
  assert.equal(signedOut.ui.homeworkPlans.cache.size, 0);
  assert.equal(planCalls(signedOut).length, 3, "Signing out must discard pending checks in the shared queue");
  assert.equal(signedOut.ui.homeworkPlanBadge({ product_user_id: "one" }), "");
  count++;

  // Bounded concurrency; queued work is cancelled on course switch, stale responses ignored.
  const f = fixture(), pending = [];
  f.ui.configureHomeworkPlans("course-a", true);
  f.respond((body) => new Promise((resolve) => pending.push(() => resolve({ ok: true, ...body, status: "detected", complete: true, plans: [{ code: "TEMEL" }] }))));
  f.ui.queueHomeworkPlans([1, 2, 3, 4, 5].map((id) => ({ product_user_id: String(id) })));
  assert.equal(pending.length, 3); assert.equal(f.ui.homeworkPlans.queue.length, 2);
  pending.shift()(); await tick(); assert.equal(f.calls.length, 4);
  const oldBadge = { textContent: "TEMEL", hidden: false, getAttribute: () => "1" }; f.badges.push(oldBadge);
  f.window.location.search = "?course=course-b"; f.ui.configureHomeworkPlans("course-b", false);
  assert.equal(oldBadge.hidden, true); assert.equal(f.ui.homeworkPlanBadge({ product_user_id: "1" }), "");
  pending.splice(0).forEach((resolve) => resolve()); await f.idle();
  assert.equal(f.calls.length, 4, "Old queued students must not start after switch"); assert.equal(f.ui.homeworkPlans.cache.size, 0); count++;
  f.ui.configureHomeworkPlans("course-b", true);
  f.ui.queueHomeworkPlans([{ product_user_id: "1" }]);
  assert.equal(f.calls.length, 5, "The same student ID in another course needs its own lookup");
  pending.shift()(); await f.idle();
  assert(f.ui.homeworkPlanBadge({ product_user_id: "1" }).includes("TEMEL")); count++;

  const cached = fixture(); cached.ui.configureHomeworkPlans("course-a", true);
  cached.ui.queueHomeworkPlans([{ product_user_id: "one" }]); await cached.idle();
  cached.ui.queueHomeworkPlans([{ product_user_id: "one" }]); assert.equal(cached.calls.length, 1);
  cached.advance(300001); cached.ui.queueHomeworkPlans([{ product_user_id: "one" }]); await cached.idle();
  assert.equal(cached.calls.length, 2, "Expired results are refreshed on load"); count++;

  const broken = fixture(); await broken.ui.fetchCourseAccessSettings();
  broken.respond(async () => { throw new Error("network failure"); });
  await broken.ui.loadHomeworkReviewQueue(); await broken.idle();
  assert.equal(broken.ui.state.homeworkQueueError, null);
  broken.ui.state.activeAdminTab = "homework"; await broken.ui.loadHomeworkReviewDetail("work");
  assert.equal(broken.ui.state.homeworkDetailError, null);
  assert(broken.ui.homeworkPlanBadge({ product_user_id: "same" }).includes("Ошибка проверки")); count++;

  const timedOut = fixture(); timedOut.ui.configureHomeworkPlans("course-a", true);
  timedOut.respond((body, options) => new Promise((resolve, reject) => options.signal.addEventListener("abort", () => reject(new Error("timeout")))));
  timedOut.ui.queueHomeworkPlans([{ product_user_id: "one" }]);
  [...timedOut.timers.values()].forEach((abort) => abort()); await timedOut.idle();
  assert(timedOut.ui.homeworkPlanBadge({ product_user_id: "one" }).includes("Ошибка проверки")); count++;

  const mismatched = fixture(); mismatched.ui.configureHomeworkPlans("course-a", true);
  mismatched.respond(async (body) => ({ ok: true, ...body, course_id: "another-course", status: "detected", complete: true, plans: [{ code: "TEMEL" }] }));
  mismatched.ui.queueHomeworkPlans([{ product_user_id: "one" }]); await mismatched.idle();
  assert(mismatched.ui.homeworkPlanBadge({ product_user_id: "one" }).includes("Ошибка проверки")); count++;

  const editing = fixture(); editing.ui.configureHomeworkPlans("course-a", true);
  editing.nodes.homeworkReviewDetail.innerHTML = "unsaved review comment";
  const badge = { textContent: "", hidden: true, getAttribute: () => "one" }; editing.badges.push(badge);
  editing.ui.queueHomeworkPlans([{ product_user_id: "one" }]); await editing.idle();
  assert.equal(badge.innerHTML, "TEMEL"); assert.equal(editing.nodes.homeworkReviewDetail.innerHTML, "unsaved review comment");
  editing.ui.clearAdminSession(); assert.equal(editing.ui.homeworkPlans.cache.size, 0); assert.equal(badge.hidden, true); count++;

  const review = fixture();
  review.ui.configureHomeworkPlans("course-a", true);
  let resolvePlan;
  review.respond(body => new Promise(resolve => {
    resolvePlan = () => resolve({ ok: true, ...body, status: "detected", complete: true, plans: [{ code: "OZEL" }] });
  }));
  const messages = [];
  let attemptNumber = 1;
  const attemptId = (id) => id + "-" + attemptNumber;
  review.reviewResponses(({ submission_id }) => ({
    ok: true, submission: { submission_id, status: "pending_review" },
    student: { product_user_id: submission_id }, attempts: [{
      id: attemptId(submission_id), status: "pending_review", attempt_number: attemptNumber,
    }],
  }), body => new Promise(resolve => messages.push({
    body, finish(ok = true, id = attemptId(body.submission_id)) {
      resolve({ ok, json: async () => ({ ok, submission_id: body.submission_id, attempt_id: id }) });
    },
  })));
  const editComment = (comment) => { review.input.value = comment; review.input.onInput(); };

  await review.ui.loadHomeworkReviewDetail("one");
  editComment(" \n ");
  await review.ui.reviewHomeworkSubmission("request_revision");
  assert.equal(messages.length, 0);
  assert.equal(review.input.focused, true);
  assert.equal(review.nodes.homeworkReviewError.hidden, false);
  const acceptEmpty = review.ui.reviewHomeworkSubmission("accept");
  assert.equal(messages[0].body.review_comment, null);
  messages[0].finish(); await acceptEmpty;
  assert.equal(review.ui.state.homeworkReviewDraft, null);

  await review.ui.loadHomeworkReviewDetail("one");
  const original = "Первая строка\n<img src=x> & вторая строка";
  editComment(original);
  const plan = { hidden: true, getAttribute: () => "one" };
  review.badges.push(plan);
  resolvePlan(); await review.idle();
  assert.equal(plan.innerHTML, "ÖZEL");
  assert.equal(review.input.value, original);
  review.ui.renderHomeworkReviewDetail();
  assert.equal(review.input.value, original);
  assert(!review.nodes.homeworkReviewDetail.innerHTML.includes(original));

  const acceptFull = review.ui.reviewHomeworkSubmission("accept");
  await review.ui.reviewHomeworkSubmission("request_revision");
  assert.equal(messages.length, 2);
  assert.deepEqual(messages[1].body, { submission_id: "one", action: "accept", review_comment: original });
  assert(review.reviewButtons.every(button => button.disabled));
  assert.equal(review.nodes.homeworkReviewProgress.hidden, false);
  messages[1].finish(false); await acceptFull;
  assert.equal(review.input.value, original);
  assert.equal(review.nodes.homeworkReviewError.hidden, false);
  assert(review.reviewButtons.every(button => !button.disabled));
  const revise = review.ui.reviewHomeworkSubmission("request_revision");
  assert.equal(messages[2].body.review_comment, original);
  assert.equal(messages[2].body.action, "request_revision");

  await review.ui.loadHomeworkReviewDetail("two");
  resolvePlan(); await review.idle();
  assert.equal(review.input.value, "");
  editComment("Текст для второго ученика");
  messages[2].finish(true, "one-1"); await revise;
  assert.equal(review.ui.state.homeworkDetail.submission.submission_id, "two");
  assert.equal(review.input.value, "Текст для второго ученика");
  const late = review.ui.reviewHomeworkSubmission("accept");
  review.window.location.search = "?course=course-b";
  review.ui.configureHomeworkPlans("course-b", false);
  await review.ui.loadHomeworkReviewDetail("two");
  assert.equal(review.input.value, "");
  editComment("Текст для другого курса");
  messages[3].finish(false); await late;
  assert.equal(review.nodes.homeworkReviewError.hidden, true);
  assert.equal(review.input.value, "Текст для другого курса");

  attemptNumber = 2;
  await review.ui.loadHomeworkReviewDetail("two");
  assert.equal(review.input.value, "");
  editComment("Текст второй попытки");
  const mismatch = review.ui.reviewHomeworkSubmission("accept");
  messages[4].finish(true, "two-3"); await mismatch;
  assert.match(review.nodes.homeworkReviewError.textContent, /другой попытке/);
  assert(review.reviewButtons.every(button => button.disabled));
  review.ui.closeHomeworkReviewDetail();
  assert.equal(review.ui.state.homeworkReviewDraft, null);
  console.log("Admin Homework review draft, retry and race scenarios passed");
  console.log(`Admin Homework plan badges: ${count} runtime scenarios passed`);
})().catch((error) => { console.error(error); process.exitCode = 1; });
