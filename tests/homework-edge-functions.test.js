const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..", "supabase", "functions");
const read = (fn, file) => fs.readFileSync(path.join(root, fn, file), "utf8");
const submit = read("submit-homework-attempt", "index.ts");
const review = read("review-homework-submission", "index.ts");
const submissions = read("get-homework-submissions", "index.ts");
const submitHttp = read("submit-homework-attempt", "http.ts");
const reviewHttp = read("review-homework-submission", "http.ts");
const uploadPath = path.join(root, "create-homework-upload-url", "index.ts");
assert(fs.existsSync(uploadPath), "Upload URL function must exist");
const upload = fs.readFileSync(uploadPath, "utf8");
const finalizePath = path.join(root, "finalize-homework-attempt", "index.ts");
assert(fs.existsSync(finalizePath), "Finalize function must exist");
const finalize = fs.readFileSync(finalizePath, "utf8");

assert(submit.indexOf("resolveStudentContext") < submit.indexOf('supabase.rpc("submit_homework_attempt"'));
assert(submit.includes("p_product_user_id: context.productUserId"));
assert(!submit.includes("input.product_user_id"), "Client product_user_id must never be read");
assert(review.indexOf("resolveAdminContext") < review.indexOf('supabase.rpc("review_homework_submission"'));
assert(review.includes("p_account_id: context.accountId"));
assert(!review.includes("input.account_id"), "Client account_id must never be read");
assert(submit.includes('request.method === "OPTIONS"'));
assert(review.includes('request.method === "OPTIONS"'));
assert(reviewHttp.toLowerCase().includes("x-admin-session"));
for (const header of ["authorization", "x-client-info", "apikey", "content-type"]) assert(reviewHttp.includes(header));
for (const code of ["student_text_required", "text_response_not_allowed", "homework_course_mismatch", "homework_not_found", "homework_disabled", "submission_pending_review", "submission_already_accepted", "homework_invariant_error"]) assert(submitHttp.includes(code));
for (const code of ["invalid_review_action", "review_comment_required", "course_forbidden", "submission_not_found", "submission_not_pending"]) assert(reviewHttp.includes(code));
assert(!submit.match(/console\.error\([^\n]*(platform_auth_data|initData)/));
assert(!review.match(/console\.error\([^\n]*(sessionToken|X-Admin-Session)/));

// Submission detail exposes safe attachment metadata only after course ownership is established.
const ownershipCheck = submissions.indexOf("requireCourseOwnership(supabase, courseId, context.accountId)");
const attachmentRead = submissions.indexOf('.from("homework_attachments")');
assert(ownershipCheck > 0 && attachmentRead > ownershipCheck,
  "Attachment metadata must only be read after admin ownership checks");
assert(submissions.includes('.select(fields.attachment).in("attempt_id", attemptIds)'),
  "Detail must load all attachment metadata with one attempt-ID query");
assert.strictEqual((submissions.match(/\.from\("homework_attachments"\)/g) ?? []).length, 1,
  "Attachments must not be queried once per attempt");
assert(submissions.includes('if (action === "detail")'), "Attachment loading must be detail-only");
assert(!submissions.includes("input.attempt_id"), "Client attempt_id must never be read");
assert(!submissions.includes("input.product_user_id"), "Client product_user_id must never be read");
assert(!submissions.includes("input.account_id"), "Client account_id must never be read");
for (const field of ["id", "attachment_type", "original_name", "mime_type", "size_bytes", "created_at"]) {
  assert(submissions.includes(`${field}: row.${field}`), `Public attachments must contain ${field}`);
}
const publicAttachmentStart = submissions.indexOf("function publicAttachment");
const publicAttachmentEnd = submissions.indexOf("\n}", publicAttachmentStart);
const publicAttachment = submissions.slice(publicAttachmentStart, publicAttachmentEnd);
assert(!publicAttachment.includes("storage_path"), "Public attachments must not expose storage_path");
assert(!publicAttachment.includes("attempt_id"), "Public attachments must not expose attempt_id");
assert(submissions.includes("attachments: (attachmentsByAttempt.get(attempt.id) ?? []).map(publicAttachment)"),
  "Every detail attempt must receive an attachments array, including an empty array when none exist");
assert(submissions.includes("latest_attempt: publicAttempt(latest)"), "List response contract must remain attachment-free");

// Presigned upload URLs are issued only from authenticated, course-scoped server state.
for (const fn of ["check-course-access", "create-homework-upload-url", "finalize-homework-attempt", "get-student-homework-attachment-url"]) {
  const index = read(fn, "index.ts");
  assert(index.includes('from "../_shared/course-telegram.ts"'));
  assert(index.includes("await verifyCourseTelegramInitData("));
  assert(!index.includes("get_course_telegram_bot_token"), "Student handlers must use the shared verifier");
}
assert(!upload.includes("input.product_user_id"), "Client product_user_id must never be read");
assert(upload.indexOf("resolveStudentContext(supabase") < upload.indexOf('.from("lesson_homeworks")'));
assert(upload.indexOf("resolveStudentContext(supabase") < upload.indexOf("new S3Client"));
assert(upload.includes("`pending/courses/${context.courseId}/students/${context.productUserId}/homeworks/"));
assert(upload.includes("crypto.randomUUID()"));
assert(upload.includes("const EXPIRES_IN = 300"));
for (const mime of ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime",
  "application/pdf", "text/plain", "application/msword", "application/zip"]) assert(upload.includes(mime));
for (const limit of ["10 * 1024 * 1024", "300 * 1024 * 1024", "25 * 1024 * 1024"]) {
  assert(upload.includes(limit));
  assert(finalize.includes(limit));
}
assert(upload.includes("Key: storagePath"), "Signing must use the server-generated object key");
assert(upload.includes("ContentType: mimeType"));
assert(upload.includes("getSignedUrl(s3, command, { expiresIn })"));
const realCourseId = "course_1781255103582";
assert(realCourseId.trim() && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(realCourseId));
assert(upload.includes('typeof input.course_id !== "string" || !input.course_id.trim()'), "Non-empty course IDs must be accepted");
assert(!upload.includes("UUID.test(input.course_id)"), "Course IDs are not UUIDs");
assert(upload.includes("const requestedCourseId = input.course_id.trim();"));
assert(upload.includes("courseId: requestedCourseId"));
assert(upload.includes("UUID.test(input.homework_id)"), "Homework IDs must remain UUIDs");
assert(!fs.existsSync(path.join(root, "homework-s3-check", "index.ts")), "Temporary S3 check must be removed");

// Finalization trusts authenticated context and server-observed S3 metadata only.
const finalizeAuth = finalize.indexOf("resolveStudentContext(supabase");
const finalizeHead = finalize.indexOf("new HeadObjectCommand");
const finalizeCopy = finalize.indexOf("new CopyObjectCommand");
const finalObjectHead = finalize.indexOf("new HeadObjectCommand", finalizeCopy);
const finalizeRpc = finalize.indexOf('supabase.rpc("submit_homework_attempt_with_attachments"');
assert(finalizeAuth > 0 && finalizeAuth < finalizeHead, "Auth must precede HeadObject");
assert(finalizeHead < finalizeRpc, "Every HeadObject verification must precede the atomic RPC");
assert(finalizeCopy > finalizeHead && finalObjectHead > finalizeCopy && finalObjectHead < finalizeRpc,
  "The final object must be copied and HEAD-verified before the RPC");
assert(finalize.includes("`pending/courses/${context.courseId}/students/${context.productUserId}/homeworks/${input.homework_id}/`"));
assert(finalize.includes("`courses/${context.courseId}/students/${context.productUserId}/homeworks/${input.homework_id}/attachments/${crypto.randomUUID()}`"));
assert(finalize.includes("p_product_user_id: context.productUserId"));
assert(!finalize.includes("input.product_user_id"));
assert(finalize.includes("ContentLength") && finalize.includes("ContentType"));
assert(finalize.includes("p_attachments: verified"), "RPC must receive server-generated final paths");
const successfulPendingDelete = finalize.lastIndexOf("attachments.map((item) => item.storagePath)");
assert(successfulPendingDelete > finalizeRpc && finalize.includes("new DeleteObjectCommand"),
  "Pending objects may only be deleted after a successful RPC");

// Regression coverage for course-level access and synchronized deployment copies.
const authCopies = [
  read("_shared", "homework-auth.ts"),
  read("homework-auth-check", "homework-auth.ts"),
  read("submit-homework-attempt", "homework-auth.ts"),
  read("review-homework-submission", "homework-auth.ts"),
];
for (const auth of authCopies.slice(1)) assert.strictEqual(auth, authCopies[0], "Homework auth copies must remain synchronized");
const auth = authCopies[0];
const membershipCall = auth.indexOf("requireTelegramChannelMembership(", auth.indexOf("export async function resolveStudentContext"));
const webappWrite = auth.indexOf('.from("webapp_users").upsert');
const productWrite = auth.indexOf('.from("product_users").upsert');
assert(auth.includes('.select("access_mode, access_config, access_control_enabled, access_duration_days")'));
assert(auth.includes("getChatMember"), "Telegram membership must be checked server-side");
assert(auth.includes("const telegramUserId = Number(platformUserId)"));
assert(auth.includes("Number.isSafeInteger(telegramUserId)"));
assert(auth.includes("telegramUserId <= 0"));
assert(auth.includes('JSON.stringify({ chat_id: channelId, user_id: telegramUserId })'),
  "Telegram getChatMember must receive a numeric user_id");
assert(!auth.includes("user_id: platformUserId"));
assert(auth.includes('(member.status === "restricted" && member.is_member === true)'));
assert(membershipCall > 0 && membershipCall < webappWrite && membershipCall < productWrite,
  "Course membership must pass before creating users");
assert(auth.indexOf('settings.access_mode === "telegram_channel"') < membershipCall);
assert(auth.includes('settings.access_mode !== "open"'), "Open access must skip the channel call");
assert(auth.includes('HomeworkAuthError("course_access_denied", 403)'));
assert(auth.includes('HomeworkAuthError("invalid_admin_session", 401)'));
assert(auth.includes("!session || session.revoked_at ||"));
assert(auth.includes("new Date(session.expires_at).getTime() <= Date.now()"));
assert(review.includes('input.review_comment ?? null'), "Accept must permit an omitted review comment");
assert(review.includes('input.action === "request_revision"'));
assert(review.includes('code: "review_comment_required"'));
assert(!auth.match(/console\.(?:log|error|warn)\([^\n]*(?:initData|botToken|sessionToken)/));
console.log("Homework Edge Function static checks passed");
const attachmentMigration = fs.readFileSync(path.join(__dirname, "..", "migrations", "20260831120000_submit_homework_attempt_with_attachments.sql"), "utf8");
const attemptInsert = attachmentMigration.indexOf("insert into public.homework_attempts");
const attachmentInsert = attachmentMigration.indexOf("insert into public.homework_attachments");
assert(attemptInsert > 0 && attachmentInsert > attemptInsert, "Attachments must be inserted after the attempt in the same RPC transaction");
assert(attachmentMigration.includes("v_student_text text := nullif"), "Empty text must become NULL for attachment-only submissions");
assert(attachmentMigration.includes("security definer") && attachmentMigration.includes("set search_path = pg_catalog"));
assert(attachmentMigration.includes("from public, anon, authenticated") && attachmentMigration.includes("to service_role"));

const coalesceFixMigration = fs.readFileSync(path.join(__dirname, "..", "migrations", "20260916120000_fix_submit_homework_attachment_coalesce.sql"), "utf8");
assert(!coalesceFixMigration.includes("pg_catalog.coalesce"), "COALESCE must not be schema-qualified");
assert(coalesceFixMigration.includes("create or replace function public.submit_homework_attempt_with_attachments("));
assert(coalesceFixMigration.includes("revoke execute on function public.submit_homework_attempt_with_attachments(uuid, uuid, text, jsonb)\n  from public, anon, authenticated;"));
assert(coalesceFixMigration.includes("grant execute on function public.submit_homework_attempt_with_attachments(uuid, uuid, text, jsonb)\n  to service_role;"));
assert.strictEqual(
  coalesceFixMigration,
  attachmentMigration.replaceAll("pg_catalog.coalesce", "coalesce"),
  "The replacement migration must preserve the RPC signature and logic except for unqualifying COALESCE",
);
