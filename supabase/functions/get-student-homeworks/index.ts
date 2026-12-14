import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { HomeworkAuthError, resolveStudentContext } from "./homework-auth.ts";
import { corsHeaders, jsonResponse } from "./http.ts";

type Row = Record<string, any>;
const fail = (error: unknown): Response => {
  if (error instanceof SyntaxError) return jsonResponse({ ok: false, error: { code: "invalid_request" } }, 400);
  if (error instanceof HomeworkAuthError) return jsonResponse({ ok: false, error: { code: error.code } }, error.status);
  console.error("get-student-homeworks failed", { error_type: error instanceof Error ? error.name : "UnknownError" });
  return jsonResponse({ ok: false, error: { code: "server_error" } }, 500);
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ ok: false, error: { code: "invalid_request" } }, 405);
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") throw new HomeworkAuthError("invalid_request", 400);
    const input = body as Record<string, unknown>;
    const progressionOnly = input.mode === "progression_rules";
    if (typeof input.course_id !== "string" || !input.course_id.trim() ||
      (!progressionOnly && (typeof input.platform !== "string" ||
        typeof input.platform_auth_data !== "string" || !input.platform_auth_data))) {
      throw new HomeworkAuthError("invalid_request", 400);
    }
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) throw new HomeworkAuthError("server_error", 500);
    const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
    const courseId = input.course_id.trim();
    const studentInput = {
      courseId,
      platform: String(input.platform).toLowerCase(),
      platformAuthData: String(input.platform_auth_data),
    };
    let context;
    let centerFields = {};
    if (!progressionOnly && input.include_center_summary === true) {
      context = await resolveStudentContext(supabase, studentInput);
      const { data, error } = await supabase.rpc("student_homework_center", {
        p_action: "summary", p_product_user_id: context.productUserId, p_course_id: context.courseId,
      });
      if (error || typeof data?.homework_enabled !== "boolean" || typeof data?.unread_count !== "number") {
        throw new HomeworkAuthError("server_error", 500);
      }
      centerFields = { center_summary: { homework_enabled: data.homework_enabled, unread_count: data.unread_count } };
    }

    // Course progression rules are independent of the student's submissions.
    const courseResult = await supabase.from("courses").select("course_id")
      .eq("course_id", courseId).maybeSingle();
    if (courseResult.error) throw new HomeworkAuthError("server_error", 500);
    if (!courseResult.data) throw new HomeworkAuthError("course_not_found", 404);

    const lessonsResult = await supabase.from("lessons").select("id").eq("course_id", courseId);
    if (lessonsResult.error) throw new HomeworkAuthError("server_error", 500);
    const lessonIds = (lessonsResult.data ?? []).map((row: Row) => row.id);
    if (!lessonIds.length) return progressionOnly
      ? jsonResponse({ ok: true, manual_completion_lesson_ids: [] })
      : jsonResponse({ ok: true, homeworks: [], ...centerFields });

    const homeworkResult = await supabase.from("lesson_homeworks")
      .select("id, lesson_id, title, description, allowed_response_types, unlock_rule")
      .in("lesson_id", lessonIds).eq("is_enabled", true).order("lesson_id", { ascending: true });
    if (homeworkResult.error) throw new HomeworkAuthError("server_error", 500);
    const homeworks: Row[] = homeworkResult.data ?? [];
    if (progressionOnly) {
      const gatedLessonIds = new Set(homeworks
        .filter((row) => String(row.unlock_rule).trim() !== "independent")
        .map((row) => String(row.lesson_id)));
      return jsonResponse({ ok: true, manual_completion_lesson_ids: lessonIds
        .map(String)
        .filter((id) => !gatedLessonIds.has(id)) });
    }

    const homeworkIds = homeworks.map((row) => row.id);
    if (!homeworkIds.length) return jsonResponse({ ok: true, homeworks: [], ...centerFields });

    // Enabled Homework keeps the complete authentication and course-access gate.
    context ??= await resolveStudentContext(supabase, studentInput);
    if (context.courseId !== courseId) throw new HomeworkAuthError("course_access_denied", 403);

    // The trusted student id comes exclusively from resolveStudentContext.
    const submissionResult = await supabase.from("homework_submissions")
      .select("id, homework_id, status, created_at, updated_at")
      .in("homework_id", homeworkIds).eq("product_user_id", context.productUserId);
    if (submissionResult.error) throw new HomeworkAuthError("server_error", 500);
    const submissions: Row[] = submissionResult.data ?? [];
    const submissionIds = submissions.map((row) => row.id);
    let attempts: Row[] = [];
    if (submissionIds.length) {
      const attemptResult = await supabase.from("homework_attempts")
        .select("id, submission_id, attempt_number, student_text, status, review_comment, submitted_at, reviewed_at")
        .in("submission_id", submissionIds).order("attempt_number", { ascending: false });
      if (attemptResult.error) throw new HomeworkAuthError("server_error", 500);
      attempts = attemptResult.data ?? [];
    }
    const latestBySubmission = new Map<string, Row>();
    for (const attempt of attempts) if (!latestBySubmission.has(attempt.submission_id)) latestBySubmission.set(attempt.submission_id, attempt);
    const submissionByHomework = new Map(submissions.map((row) => [row.homework_id, row]));

    return jsonResponse({ ok: true, ...centerFields, homeworks: homeworks.map((homework) => {
      const submission = submissionByHomework.get(homework.id);
      if (!submission) return { ...homework, submission: null }; // null consistently means not submitted.
      const { homework_id: _homeworkId, ...publicSubmission } = submission;
      const latest = latestBySubmission.get(submission.id);
      if (!latest) throw new HomeworkAuthError("server_error", 500);
      const { submission_id: _submissionId, ...latest_attempt } = latest;
      return { ...homework, submission: { ...publicSubmission, latest_attempt } };
    }) });
  } catch (error) {
    return fail(error);
  }
});
