const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("node:vm");
const { stripTypeScriptTypes } = require("node:module");
const root = path.join(__dirname, "..", "supabase", "functions");
const read = (fn, file) => fs.readFileSync(path.join(root, fn, file), "utf8");
const student = read("get-student-homeworks", "index.ts");
const admin = read("get-homework-submissions", "index.ts");
const studentHttp = read("get-student-homeworks", "http.ts");
const adminHttp = read("get-homework-submissions", "http.ts");

// The public preflight establishes course existence and progression rules.
const courseLookup = student.indexOf('.from("courses")');
const lessonsLookup = student.indexOf('.from("lessons")');
const homeworkLookup = student.indexOf('.from("lesson_homeworks")');
const emptyLessons = student.indexOf('if (!lessonIds.length)');
const emptyHomeworks = student.indexOf('if (!homeworkIds.length)');
const studentAuth = student.indexOf("context ??= await resolveStudentContext");
assert(courseLookup > 0 && courseLookup < lessonsLookup, "Course existence must be checked first");
assert(student.includes('if (!courseResult.data) throw new HomeworkAuthError("course_not_found", 404)'));
assert(lessonsLookup < emptyLessons && emptyLessons < homeworkLookup,
  "A course without lessons must return before reading or authorizing Homework");
assert(homeworkLookup < emptyHomeworks && emptyHomeworks < studentAuth,
  "Zero enabled Homework must return before student authorization");
assert.strictEqual(student.match(/\.from\("lesson_homeworks"\)/g)?.length, 1,
  "The enabled Homework preflight result must be reused after authorization");
assert(student.indexOf('.eq("is_enabled", true)') < studentAuth,
  "Only an enabled Homework may trigger student authorization");

async function testProgressionRules() {
  const lessons = ["intro", "optional", "approval", "submission", "disabled", "unknown"];
  const homeworks = [
    { lesson_id: "optional", is_enabled: true, unlock_rule: "independent" },
    { lesson_id: "approval", is_enabled: true, unlock_rule: "after_approval" },
    { lesson_id: "submission", is_enabled: true, unlock_rule: "after_submission" },
    { lesson_id: "disabled", is_enabled: false, unlock_rule: "after_approval" },
    { lesson_id: "unknown", is_enabled: true, unlock_rule: "future_rule" },
    { lesson_id: "other-course", is_enabled: true, unlock_rule: "after_approval" },
  ];
  const rowsByTable = {
    courses: [{ course_id: "test" }],
    lessons: lessons.map((id) => ({ id, course_id: "test" })),
    lesson_homeworks: homeworks,
  };
  let handler;
  class HomeworkAuthError extends Error {
    constructor(code, status) {
      super(code);
      this.code = code;
      this.status = status;
    }
  }
  vm.runInNewContext(stripTypeScriptTypes(student.replace(/^import .*;$/gm, "")), {
    Deno: { serve: (serve) => { handler = serve; }, env: { get: () => "test" } },
    HomeworkAuthError,
    jsonResponse: (body, status = 200) => Response.json(body, { status }),
    resolveStudentContext: () => assert.fail("progression rules do not require student authentication"),
    createClient: () => ({
      from(table) {
        let rows = rowsByTable[table];
        assert(rows, "progression rules must not query submissions");
        const query = {
          select() { return query; },
          eq(column, value) {
            rows = rows.filter((row) => row[column] === value);
            return table === "lessons" ? { data: rows } : query;
          },
          in(column, values) {
            rows = rows.filter((row) => values.includes(row[column]));
            return query;
          },
          async maybeSingle() { return { data: rows[0] ?? null }; },
          async order() { return { data: rows }; },
        };
        return query;
      },
    }),
  });
  const response = await handler(new Request("https://example.test", {
    method: "POST",
    body: JSON.stringify({ course_id: "test", mode: "progression_rules", include_center_summary: true }),
  }));
  assert.equal(response.status, 200);
  assert.deepStrictEqual(await response.json(), {
    ok: true,
    manual_completion_lesson_ids: ["intro", "optional", "disabled"],
  });
}

testProgressionRules().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

// Enabled Homework remains authenticated, course-scoped, student-scoped and batched.
const submissionQuery = student.indexOf('.from("homework_submissions")');
assert(studentAuth < submissionQuery, "No submission or Homework response is allowed before authorization");
assert(student.indexOf("context.courseId !== courseId") > studentAuth);
assert(!student.includes("input.product_user_id"));
assert(student.includes('.eq("product_user_id", context.productUserId)'));
assert(student.includes('.eq("course_id", courseId)'));
assert(student.includes('.eq("is_enabled", true)'));
assert(student.includes('.in("homework_id", homeworkIds)'));
assert(student.includes('.in("submission_id", submissionIds)'));
assert(!/for\s*\([^)]*homework[^)]*\)[\s\S]{0,300}await supabase/.test(student), "No per-homework query is allowed");
assert(student.includes("submission: null"));

// Admin identity and ownership precede course-scoped service-role reads.
assert(admin.includes('request.headers.get("X-Admin-Session")'));
assert(admin.indexOf("resolveAdminContext") < admin.indexOf('.from("lessons")'));
assert(admin.indexOf("requireCourseOwnership") < admin.indexOf('.from("lessons")'));
assert(!admin.includes("input.account_id"));
assert(admin.includes('.eq("course_id", courseId)'));
const emptyBoundary = admin.indexOf('if (!homeworkIds.length)');
const adminSubmissionQuery = admin.indexOf('.from("homework_submissions")');
assert(emptyBoundary > 0 && emptyBoundary < adminSubmissionQuery, "Empty course boundary must return before querying submissions");
assert(admin.includes('action === "detail"\n        ? jsonResponse({ ok: false, error: { code: "submission_not_found" } }, 404)'));
assert(admin.includes(': jsonResponse({ ok: true, submissions: [] })'));
assert(!admin.includes('.in("homework_id", [])'));
assert(admin.includes('query = query.in("homework_id", homeworkIds)'));
assert(admin.includes('query.eq("status", status as string)'));
assert(admin.includes('query.eq("id", input.submission_id as string)'));
assert(admin.includes('.order("attempt_number", { ascending: action === "detail" })'));
assert(admin.includes('.order("created_at", { ascending: true })'));
assert(admin.includes('.order("updated_at", { ascending: false })'));

for (const source of [student, admin]) {
  assert(source.includes('request.method === "OPTIONS"'));
  assert(source.includes('error: { code: "server_error" }'));
  assert(!source.match(/console\.(?:log|error|warn)\([^\n]*(?:platform_auth_data|sessionToken|serviceKey|key)/));
}
for (const header of ["authorization", "x-client-info", "apikey", "content-type"]) {
  assert(studentHttp.includes(header)); assert(adminHttp.includes(header));
}
assert(adminHttp.includes("x-admin-session"));

const sharedAuth = read("_shared", "homework-auth.ts");
for (const fn of ["get-student-homeworks", "get-homework-submissions"])
  assert.strictEqual(read(fn, "homework-auth.ts"), sharedAuth, `${fn} auth helper must be synchronized`);
console.log("Homework read Edge Function static checks passed");

// Private attachment GET URLs preserve authentication order, trusted ownership and short expiry.
const studentAttachment = read("get-student-homework-attachment-url", "index.ts");
const adminAttachment = read("get-admin-homework-attachment-url", "index.ts");
const studentAttachmentRead = studentAttachment.indexOf('.from("homework_attachments")');
const adminAttachmentRead = adminAttachment.indexOf('.from("homework_attachments")');
assert(studentAttachment.indexOf("const context = await resolveStudentContext") < studentAttachmentRead);
assert(!studentAttachment.includes("input.storage_path"));
assert(studentAttachment.includes("String(submission.product_user_id) !== context.productUserId"));
assert(studentAttachment.includes("new GetObjectCommand({ Bucket: bucket, Key: attachment.storage_path })"));
assert(studentAttachment.includes("{ expiresIn: EXPIRES_IN }") && studentAttachment.includes("const EXPIRES_IN = 300"));
assert(adminAttachment.indexOf("const context = await resolveAdminContext") < adminAttachmentRead);
assert(adminAttachment.includes("String(course.account_id) !== String(context.accountId)"));
assert(!adminAttachment.includes("input.storage_path"));
assert(adminAttachment.includes("new GetObjectCommand({ Bucket: bucket, Key: attachment.storage_path })"));
assert(adminAttachment.includes("{ expiresIn: EXPIRES_IN }") && adminAttachment.includes("const EXPIRES_IN = 300"));
