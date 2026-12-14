(function () {
  "use strict";

  function create(root, options) {
    var i18n = window.MindCoreI18n;
    var t = i18n.t;
    var ui = window.StudentHomeworkList;
    var session;

    function isCurrent(current) {
      if (session !== current || current.controller.signal.aborted) return false;
      if (options.isContext(current.context)) return true;
      options.onContextChange();
      return false;
    }

    function cancel() {
      var previous = session;
      session = null;
      previous?.controller.abort();
      root.querySelectorAll("a[href]").forEach(function (link) { link.removeAttribute("href"); });
    }

    function stop() {
      cancel();
      root.replaceChildren();
    }

    function showMessage(key, retry) {
      var message = ui.element("p", "student-homework-detail__feedback", t(key));
      message.setAttribute("role", "status");
      root.replaceChildren(message);
      if (retry) {
        var button = ui.element("button", "student-homework-detail__action btn", t("common.retry"));
        button.type = "button";
        button.addEventListener("click", retry);
        root.append(button);
      }
    }

    function note(title, value, className) {
      if (typeof value !== "string" || !value.trim()) return null;
      var block = ui.element("section", className);
      block.append(ui.element("h4", "", t(title)), ui.element("p", "", value));
      return block;
    }

    function appendDate(container, title, value) {
      if (!value || !Number.isFinite(Date.parse(value))) return;
      var date = ui.element("time", "", i18n.formatDate(value));
      date.dateTime = value;
      var row = ui.element("span");
      row.append(ui.element("span", "", t(title)), date);
      container.append(row);
    }

    function createFile(current, file) {
      var item = ui.element("li", "student-homework-detail__file");
      var info = ui.element("div", "student-homework-detail__file-info");
      var name = typeof file.original_name === "string" && file.original_name.trim() ? file.original_name : t("homework.file");
      var type = file.attachment_type === "image" || file.attachment_type === "video" ? file.attachment_type : "file";
      var typeLabel = type === "image" ? "homework.photo" : type === "video" ? "homework.video" : "homework.file";
      var metadata = [t(typeLabel)];
      if (typeof file.size_bytes === "number" && file.size_bytes > 0) metadata.push(options.formatFileSize(file.size_bytes));
      info.append(ui.element("strong", "", name), ui.element("span", "", metadata.join(" · ")));
      var button = ui.element("button", "student-homework-detail__file-action", t("homework.detail.fileLink"));
      button.type = "button";
      button.setAttribute("aria-label", t("homework.detail.fileLinkName", { name: name }));
      var link = ui.element("a", "student-homework-detail__file-action", t("common.open"));
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.hidden = true;
      link.setAttribute("aria-label", t("homework.detail.fileOpenName", { name: name }));
      var message = ui.element("p", "student-homework-detail__file-message");
      message.setAttribute("role", "status");
      message.hidden = true;
      item.append(ui.icon(type), info, button, link, message);
      var busy = false;
      var expiresAt = 0;

      function resetLink() {
        var wasFocused = document.activeElement === link;
        link.removeAttribute("href");
        link.hidden = true;
        button.hidden = false;
        if (wasFocused) button.focus({ preventScroll: true });
      }

      async function prepareLink() {
        if (busy || !isCurrent(current)) return;
        busy = true;
        button.setAttribute("aria-disabled", "true");
        button.textContent = t("common.loading");
        button.setAttribute("aria-label", button.textContent);
        message.hidden = true;
        var startedAt = Date.now();
        try {
          var attachment = await options.loadAttachment(current.courseId, file.id, current.controller.signal);
          if (!isCurrent(current)) return;
          expiresAt = startedAt + attachment.expires_in * 1000;
          if (Date.now() >= expiresAt) throw new Error("Attachment link expired");
          var wasFocused = document.activeElement === button;
          link.href = attachment.url;
          link.hidden = false;
          button.hidden = true;
          if (wasFocused) link.focus({ preventScroll: true });
        } catch (error) {
          if (!isCurrent(current)) return;
          message.textContent = t("homework.detail.fileError");
          message.hidden = false;
        } finally {
          if (isCurrent(current)) {
            busy = false;
            button.removeAttribute("aria-disabled");
            var labelKey = message.hidden ? "homework.detail.fileLink" : "common.retry";
            button.textContent = t(labelKey);
            button.setAttribute("aria-label", message.hidden ? t("homework.detail.fileLinkName", { name: name }) : t("homework.detail.fileRetryName", { name: name }));
          }
        }
      }

      button.addEventListener("click", prepareLink);
      link.addEventListener("click", function (event) {
        if (!isCurrent(current)) {
          event.preventDefault();
          return;
        }
        if (Date.now() >= expiresAt) {
          event.preventDefault();
          resetLink();
          void prepareLink();
          return;
        }
        var telegram = window.CourseAppPlatform?.getTelegramWebApp?.();
        if (typeof telegram?.openLink === "function") {
          try {
            telegram.openLink(link.href);
            event.preventDefault();
          } catch (error) {
            // The genuine link remains available to the WebView's default click action.
          }
        }
        window.setTimeout(function () { if (isCurrent(current)) resetLink(); }, 0);
      });

      return item;
    }

    function attemptSummary(attempt, latest) {
      var heading = ui.element(latest ? "header" : "summary", "student-homework-detail__attempt-header");
      var number = ui.element("strong", "", t("homework.detail.attempt", { number: attempt.attempt_number }));
      var dates = ui.element("div", "student-homework-detail__dates");
      appendDate(dates, "homework.detail.submitted", attempt.submitted_at);
      var metadata = ui.element("span", "student-homework-list__meta");
      metadata.append(ui.statusBadge({ status: attempt.status, latest_attempt_number: attempt.attempt_number }, t));
      if (!latest && attempt.review_comment?.trim()) metadata.append(ui.icon("comment", t("homework.list.hasComment")));
      heading.append(number);
      if (dates.childElementCount) heading.append(dates);
      heading.append(metadata);
      if (!latest) {
        var arrow = ui.icon("arrow");
        arrow.classList.add("student-homework-detail__disclosure");
        heading.append(arrow);
      }
      return heading;
    }

    function createAttempt(current, attempt, latest) {
      var wrapper = ui.element(latest ? "article" : "details", "student-homework-detail__attempt");
      var body = ui.element("div", "student-homework-detail__attempt-body");
      var dates = ui.element("div", "student-homework-detail__dates");
      appendDate(dates, "homework.detail.reviewed", attempt.reviewed_at);
      if (dates.childElementCount) body.append(dates);

      var answer = note("homework.detail.answer", attempt.student_text, "student-homework-detail__answer");
      if (answer) body.append(answer);
      if (attempt.attachments.length) {
        var section = ui.element("section");
        var files = ui.element("ul", "student-homework-detail__files");
        attempt.attachments.forEach(function (file) { files.append(createFile(current, file)); });
        section.append(ui.element("h4", "", t("homework.detail.attachments")), files);
        body.append(section);
      }

      var comment = note("homework.expertComment", attempt.review_comment, "student-homework-detail__comment");
      if (comment) body.append(comment);
      wrapper.append(attemptSummary(attempt, latest));
      if (body.childElementCount) wrapper.append(body);
      return wrapper;
    }

    function render(current) {
      var detail = current.detail;
      var attempts = detail.attempts.slice().sort(function (a, b) { return b.attempt_number - a.attempt_number; });
      var latest = attempts[0];
      var heading = ui.element("div", "student-homework-detail__heading");
      var lesson = typeof detail.lesson.title === "string" && detail.lesson.title.trim() ? detail.lesson.title : t("lesson.title");
      heading.append(ui.element("h3", "", lesson));
      if (ui.distinctTitle(detail.homework.title, lesson, i18n.getLanguage())) {
        heading.append(ui.element("p", "", detail.homework.title));
      }
      heading.append(ui.statusBadge({ status: detail.status, latest_attempt_number: latest?.attempt_number }, t));
      current.unreadIndicator = ui.unreadIndicator(t, detail.has_unread);
      heading.append(current.unreadIndicator);
      root.replaceChildren(heading);

      if (latest) {
        var latestSection = ui.element("section", "student-homework-detail__section");
        latestSection.append(ui.element("h3", "", t("homework.detail.latest")), createAttempt(current, latest, true));
        root.append(latestSection);
      }
      if (detail.can_resubmit === true && detail.homework.is_enabled === true &&
        detail.status === "revision_requested" && detail.lesson.slug) {
        var resubmit = ui.element("button", "student-homework-detail__action student-homework-detail__resubmit btn btn-primary", t("homework.detail.resubmit"));
        resubmit.type = "button";
        resubmit.addEventListener("click", function () {
          if (isCurrent(current)) options.onResubmit(current.courseId, detail);
        });
        root.append(resubmit);
      }
      if (attempts.length > 1) {
        var history = ui.element("section", "student-homework-detail__section");
        history.append(ui.element("h3", "", t("homework.detail.history")));
        attempts.slice(1).forEach(function (attempt) { history.append(createAttempt(current, attempt, false)); });
        root.append(history);
      }
    }

    function syncAfterDisplay(current) {
      var dialog = root.closest("dialog");
      var animations = dialog?.getAnimations?.() || [];

      function schedule() {
        if (!isCurrent(current)) return;
        if (document.hidden) {
          document.addEventListener("visibilitychange", schedule, { once: true, signal: current.controller.signal });
          return;
        }
        window.requestAnimationFrame(function () { window.requestAnimationFrame(sync); });
      }

      async function sync() {
        if (!isCurrent(current) || !dialog?.open || root.hidden) return;
        if (document.hidden) return schedule();
        try {
          var state = await options.reviewDisplayed(current.context, current.detail);
          if (!state || !isCurrent(current)) return;
          // The displayed review_version stays bound to the rendered attempt and comment.
          current.detail.seen_review_version = state.seen_review_version;
          current.detail.has_unread = state.has_unread;
          current.unreadIndicator.hidden = !state.has_unread;
        } catch (error) {
          if (!isCurrent(current)) return;
          var message = ui.element("p", "student-homework-detail__feedback", t("homework.unread.syncError"));
          message.setAttribute("role", "status");
          current.unreadIndicator.parentElement.append(message);
        }
      }

      Promise.allSettled(animations.map(function (animation) { return animation.finished; })).then(schedule);
    }

    async function open(context, submissionId) {
      stop();
      var current = { context: context, courseId: context.courseId, controller: new AbortController(), detail: null };
      session = current;
      showMessage("homework.detail.loading");
      try {
        current.detail = await options.loadDetail(current.courseId, submissionId, current.controller.signal);
        if (isCurrent(current)) {
          render(current);
          syncAfterDisplay(current);
        }
      } catch (error) {
        if (!isCurrent(current)) return;
        if (error.status === 404 || error.status === 403) showMessage("homework.detail.unavailable");
        else showMessage("homework.detail.error", function () { void open(context, submissionId); });
      }
    }

    return { open: open, cancel: cancel, stop: stop };
  }

  window.StudentHomeworkDetail = { create: create };
})();
