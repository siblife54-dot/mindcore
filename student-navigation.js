(function () {
  "use strict";

  var navigation;
  var homeworkButton;
  var statusText;
  var unreadBadge;
  var sheet;
  var sheetTitle;
  var backButton;
  var closeButton;
  var sheetContent;
  var listRoot;
  var detailRoot;
  var homeworkList;
  var homeworkDetail;
  var homeworkListOptions;
  var listPosition;
  var selectedSubmissionId;
  var afterClose;
  var availability = "loading";
  var unreadCount = null;
  var initialSummary;
  var homeworkContext;
  var backgroundRefreshInterval = 30000;
  var scrollPosition;
  var closeTimer;
  var blockedScreens = ".mindcore-startup-open, .mindcore-agreement-open, .dashboard-course-content-blocked";
  var telegramEvents = ["viewportChanged", "safeAreaChanged", "contentSafeAreaChanged"];
  var t = function (key, values) { return window.MindCoreI18n.t(key, values); };

  function renderHomeworkIndicator() {
    homeworkButton.disabled = availability !== "enabled";
    homeworkButton.dataset.availability = availability;
    var hasUnread = availability === "enabled" && unreadCount > 0;
    unreadBadge.hidden = !hasUnread;
    unreadBadge.textContent = hasUnread ? (unreadCount > 99 ? "99+" : String(unreadCount)) : "";
    statusText.textContent = hasUnread ? t("homework.unread.count", { count: unreadCount }) :
      availability === "enabled" ? "" : t("homework.navigation." + availability);
  }

  function setInitialHomeworkSummary(courseId, authData, summary) {
    if (!navigation) initialSummary = { courseId: courseId, authData: authData, summary: summary };
  }

  function isContext(current) {
    return current && current === homeworkContext && current.courseId === homeworkListOptions.getCourseId() &&
      current.authData === homeworkListOptions.getAuthData();
  }

  function cancelSummary(current) {
    current?.summaryRequest?.abort();
    if (current) current.summaryRequest = null;
  }

  function syncHomeworkContext() {
    if (homeworkContext && isContext(homeworkContext)) return homeworkContext;
    var previous = homeworkContext;
    previous?.controller.abort();
    cancelSummary(previous);
    var current = {
      courseId: homeworkListOptions.getCourseId(), authData: homeworkListOptions.getAuthData(),
      controller: new AbortController(), summaryRequest: null, needsRefresh: false,
      refreshOnResume: false,
      lastBackgroundRefresh: -Infinity, readStates: new Map(), marks: new Map()
    };
    homeworkContext = current;
    unreadCount = null;
    availability = current.authData ? "error" : "unavailable";
    if (current.authData && initialSummary?.courseId === current.courseId && initialSummary.authData === current.authData) {
      applySummary(current, initialSummary.summary);
      if (unreadCount !== null) current.lastBackgroundRefresh = Date.now();
    }
    initialSummary = undefined;
    renderHomeworkIndicator();
    if (sheet?.open) {
      afterClose = undefined;
      sheet.close();
      restorePage();
    }
    return current;
  }

  function applySummary(current, summary) {
    if (typeof summary?.homework_enabled !== "boolean") return;
    availability = summary.homework_enabled ? "enabled" : "disabled";
    if (!summary.homework_enabled) {
      unreadCount = null;
      current.needsRefresh = false;
      current.refreshOnResume = false;
    } else if (Number.isSafeInteger(summary.unread_count) && summary.unread_count >= 0) {
      unreadCount = summary.unread_count;
      current.needsRefresh = false;
      current.refreshOnResume = false;
    }
    renderHomeworkIndicator();
  }

  async function refreshSummary(current) {
    if (current.summaryRequest) return;
    var request = new AbortController();
    current.summaryRequest = request;
    try {
      var summary = await homeworkListOptions.loadSummary(current.courseId, request.signal);
      if (isContext(current) && current.summaryRequest === request) applySummary(current, summary);
    } catch (error) {
      // Keep the last confirmed value until the next eligible refresh.
    } finally {
      if (current.summaryRequest === request) current.summaryRequest = null;
      if (!isContext(current)) syncHomeworkContext();
    }
  }

  function refreshAfterChange(current) {
    if (availability === "disabled") return;
    current.needsRefresh = true;
    cancelSummary(current);
    if (sheet?.open && closeTimer === undefined) homeworkList.refresh();
    else if (document.hidden) current.refreshOnResume = true;
    else void refreshSummary(current);
  }

  function refreshOnReturn() {
    var current = syncHomeworkContext();
    if (document.hidden || navigation.hidden || !current.authData || availability === "disabled" ||
      current.summaryRequest || (sheet?.open && closeTimer !== undefined)) return;
    var now = Date.now();
    if (!current.refreshOnResume && now - current.lastBackgroundRefresh < backgroundRefreshInterval) return;
    current.refreshOnResume = false;
    current.lastBackgroundRefresh = now;
    if (sheet?.open) void homeworkList.refresh(true);
    else void refreshSummary(current);
  }

  function homeworkChanged(courseId, authData) {
    if (!navigation) return;
    var current = syncHomeworkContext();
    if (current.authData && current.courseId === courseId && current.authData === authData && availability !== "disabled") {
      refreshAfterChange(current);
    }
  }

  function rememberReadState(current, state) {
    var previous = current.readStates.get(state.submission_id);
    // Versions are monotonic on the server, including across devices.
    if (previous && (BigInt(state.review_version) < BigInt(previous.review_version) ||
      BigInt(state.seen_review_version) < BigInt(previous.seen_review_version))) return previous;
    var confirmed = {
      review_version: state.review_version, seen_review_version: state.seen_review_version, has_unread: state.has_unread
    };
    current.readStates.set(state.submission_id, confirmed);
    return confirmed;
  }

  async function reviewDisplayed(current, detail) {
    if (!isContext(current)) return;
    var confirmed = rememberReadState(current, detail);
    if (!detail.has_unread || BigInt(confirmed.seen_review_version) >= BigInt(detail.review_version)) {
      if (homeworkList.updateUnread(detail.submission_id, confirmed.has_unread)) refreshAfterChange(current);
      return confirmed;
    }
    var key = detail.submission_id + ":" + detail.review_version;
    if (!current.marks.has(key)) {
      var pending = homeworkListOptions.markRead(current.courseId, detail.submission_id, detail.review_version, current.controller.signal)
        .then(function (result) {
          if (!isContext(current)) return;
          var updated = rememberReadState(current, result);
          homeworkList.updateUnread(detail.submission_id, updated.has_unread);
          refreshAfterChange(current);
          return updated;
        }).finally(function () {
          current.marks.delete(key);
          if (!isContext(current)) syncHomeworkContext();
        });
      current.marks.set(key, pending);
    }
    return current.marks.get(key);
  }

  function createHomeworkSheet() {
    sheet = document.createElement("dialog");
    sheet.id = "studentHomeworkSheet";
    sheet.className = "student-homework-sheet";
    sheet.setAttribute("aria-labelledby", "studentHomeworkSheetTitle");
    homeworkButton.setAttribute("aria-controls", sheet.id);
    sheet.innerHTML = [
      '<div class="student-homework-sheet__panel">',
      '<header class="student-homework-sheet__header">',
      '<button class="student-homework-sheet__back" type="button" hidden></button>',
      '<h2 id="studentHomeworkSheetTitle"></h2>',
      '<button class="student-homework-sheet__close" type="button" autofocus>',
      '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>',
      '</button>',
      '</header>',
      '<div class="student-homework-sheet__content"><div data-homework-list></div><div data-homework-detail hidden></div></div>',
      '</div>'
    ].join("");
    sheetTitle = sheet.querySelector("h2");
    backButton = sheet.querySelector(".student-homework-sheet__back");
    closeButton = sheet.querySelector(".student-homework-sheet__close");
    sheetContent = sheet.querySelector(".student-homework-sheet__content");
    listRoot = sheet.querySelector("[data-homework-list]");
    detailRoot = sheet.querySelector("[data-homework-detail]");
    sheetTitle.textContent = t("homework.navigation.title");
    homeworkList = window.StudentHomeworkList.create(listRoot, Object.assign({}, homeworkListOptions, {
      isContext: isContext,
      onContextChange: syncHomeworkContext,
      onPageStart: function () { cancelSummary(homeworkContext); },
      onPage: function (current, page) {
        applySummary(current, { homework_enabled: page.homework_enabled, unread_count: page.counts.unread });
      },
      preservePosition: replaceHomeworkCards,
      onOpenSubmission: openHomeworkDetail
    }));
    homeworkDetail = window.StudentHomeworkDetail.create(detailRoot, Object.assign({}, homeworkListOptions, {
      isContext: isContext,
      onContextChange: syncHomeworkContext,
      reviewDisplayed: reviewDisplayed,
      onResubmit: function (courseId, detail) {
        afterClose = function () { homeworkListOptions.onResubmit(courseId, detail); };
        closeHomeworkSheet();
      }
    }));
    backButton.append(window.StudentHomeworkList.icon("back"));
    backButton.setAttribute("aria-label", t("homework.detail.back"));
    backButton.addEventListener("click", backToHomeworkList);
    closeButton.setAttribute("aria-label", t("common.close"));
    closeButton.addEventListener("click", closeHomeworkSheet);
    var pointerStartedOnBackdrop = false;
    sheet.addEventListener("pointerdown", function (event) {
      pointerStartedOnBackdrop = event.target === sheet;
    });
    sheet.addEventListener("click", function (event) {
      if (event.target === sheet && pointerStartedOnBackdrop) closeHomeworkSheet();
    });
    sheet.addEventListener("cancel", function (event) {
      event.preventDefault();
      closeHomeworkSheet();
    });
    sheet.addEventListener("close", restorePage);
    document.body.appendChild(sheet);
  }

  function showHomeworkList() {
    sheetTitle.textContent = t("homework.navigation.title");
    backButton.hidden = true;
    detailRoot.hidden = true;
    listRoot.hidden = false;
  }

  function openHomeworkDetail(submissionId) {
    if (!sheet.open || closeTimer !== undefined) return;
    if (!listRoot.hidden) listPosition = captureListPosition();
    selectedSubmissionId = submissionId;
    sheetTitle.textContent = t("homework.detail.title");
    listRoot.hidden = true;
    detailRoot.hidden = false;
    backButton.hidden = false;
    sheetContent.scrollTop = 0;
    backButton.focus({ preventScroll: true });
    void homeworkDetail.open(homeworkContext, submissionId);
  }

  function backToHomeworkList() {
    homeworkDetail.stop();
    showHomeworkList();
    var selectedCard = homeworkList.getCard(selectedSubmissionId);
    if (selectedCard) selectedCard.focus({ preventScroll: true });
    else closeButton.focus({ preventScroll: true });
    restoreListPosition(listPosition);
    selectedSubmissionId = undefined;
  }

  function captureListPosition() {
    var top = sheetContent.getBoundingClientRect().top;
    var cards = Array.from(listRoot.querySelectorAll("[data-submission-id]"));
    var anchor = cards.find(function (card) { return card.getBoundingClientRect().bottom > top; });
    return {
      scrollTop: sheetContent.scrollTop,
      anchorId: anchor?.dataset.submissionId,
      offset: anchor ? anchor.getBoundingClientRect().top - top : 0
    };
  }

  function restoreListPosition(position) {
    var anchor = homeworkList.getCard(position.anchorId);
    if (anchor) {
      var currentOffset = anchor.getBoundingClientRect().top - sheetContent.getBoundingClientRect().top;
      sheetContent.scrollTop += currentOffset - position.offset;
    } else {
      sheetContent.scrollTop = position.scrollTop;
    }
  }

  function replaceHomeworkCards(replace) {
    if (listRoot.hidden) {
      replace();
      return;
    }
    var position = captureListPosition();
    var focusedId = document.activeElement?.dataset.submissionId;
    replace();
    restoreListPosition(position);
    if (focusedId) (homeworkList.getCard(focusedId) || closeButton).focus({ preventScroll: true });
  }

  function openHomeworkSheet() {
    var current = syncHomeworkContext();
    if (availability !== "enabled" || document.body.matches(blockedScreens + ", .modal-open") ||
      document.querySelector(".nutrition-modal:not([hidden])")) return;
    if (!sheet) createHomeworkSheet();
    if (sheet.open || typeof sheet.showModal !== "function") return;

    scrollPosition = { x: window.scrollX, y: window.scrollY };
    sheet.showModal();
    document.body.style.setProperty("--student-nav-scroll-top", -scrollPosition.y + "px");
    document.documentElement.classList.add("student-homework-open");
    homeworkButton.setAttribute("aria-expanded", "true");
    showHomeworkList();
    sheetContent.scrollTop = 0;
    closeButton.focus({ preventScroll: true });
    homeworkList.open(current);
  }

  function restorePage() {
    if (!scrollPosition || sheet.open) return;
    homeworkList.stop();
    homeworkList.reset();
    homeworkDetail.stop();
    showHomeworkList();
    selectedSubmissionId = undefined;
    clearTimeout(closeTimer);
    closeTimer = undefined;
    sheet.classList.remove("is-closing");
    document.documentElement.classList.remove("student-homework-open");
    document.body.style.removeProperty("--student-nav-scroll-top");
    homeworkButton.setAttribute("aria-expanded", "false");
    if (!navigation.hidden && !document.body.classList.contains("modal-open")) {
      homeworkButton.focus({ preventScroll: true });
    }
    window.scrollTo({ left: scrollPosition.x, top: scrollPosition.y, behavior: "instant" });
    scrollPosition = undefined;
    var callback = afterClose;
    afterClose = undefined;
    callback?.();
    if (isContext(homeworkContext) && homeworkContext.needsRefresh && availability !== "disabled") {
      if (document.hidden) homeworkContext.refreshOnResume = true;
      else void refreshSummary(homeworkContext);
    }
  }

  function closeHomeworkSheet() {
    if (!sheet.open || closeTimer !== undefined) return;
    homeworkList.stop();
    homeworkDetail.cancel();
    sheet.classList.add("is-closing");
    closeTimer = window.setTimeout(function () {
      sheet.close();
      restorePage();
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200);
  }

  function syncVisibility() {
    var blocked = document.body.matches(blockedScreens);
    navigation.hidden = blocked;
    document.body.classList.toggle("student-navigation-visible", !blocked);
    if (sheet && sheet.open && (blocked || document.body.classList.contains("modal-open"))) {
      sheet.close();
      restorePage();
    }
  }

  function trackViewport() {
    var root = document.documentElement;
    var telegram = window.CourseAppPlatform?.getTelegramWebApp?.();
    var viewport = window.visualViewport;

    function updateViewport() {
      var height = viewport?.height || window.innerHeight;
      var bottomInset = Math.max(0, window.innerHeight - height - (viewport?.offsetTop || 0));
      root.style.setProperty("--student-viewport-height", height + "px");
      root.style.setProperty("--student-viewport-bottom", bottomInset + "px");
      ["top", "right", "bottom", "left"].forEach(function (side) {
        var inset = Math.max(0, telegram?.safeAreaInset?.[side] || 0, telegram?.contentSafeAreaInset?.[side] || 0);
        root.style.setProperty("--student-tg-" + side, inset + "px");
      });
      var editing = document.activeElement?.matches("textarea, [contenteditable=true], input:not([type=checkbox],[type=radio],[type=button],[type=file])");
      navigation.classList.toggle("is-keyboard-hidden", Boolean(editing && bottomInset > 80));
    }

    window.addEventListener("resize", updateViewport);
    viewport?.addEventListener("resize", updateViewport);
    viewport?.addEventListener("scroll", updateViewport);
    document.addEventListener("focusin", updateViewport);
    document.addEventListener("focusout", function () { window.requestAnimationFrame(updateViewport); });
    telegramEvents.forEach(function (event) { telegram?.onEvent?.(event, updateViewport); });
    updateViewport();
  }

  function createItem(item) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "student-navigation__button";
    button.innerHTML = item.icon + '<span></span>';
    button.lastElementChild.textContent = t(item.label);
    button.addEventListener("click", item.onClick);
    navigation.appendChild(button);
    return button;
  }

  function show(options) {
    if (navigation) return;
    homeworkListOptions = options;
    navigation = document.createElement("nav");
    navigation.className = "student-navigation";
    navigation.setAttribute("aria-label", t("homework.navigation.menu"));
    homeworkButton = createItem({
      label: "homework.navigation.title",
      icon: '<svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C9.2 4.3 6 4 3 5v13c3-1 6.2-.7 9 1.5 2.8-2.2 6-2.5 9-1.5V5c-3-1-6.2-.7-9 1.5Zm0 0v13"/></svg>',
      onClick: openHomeworkSheet
    });
    homeworkButton.setAttribute("aria-haspopup", "dialog");
    homeworkButton.setAttribute("aria-expanded", "false");
    homeworkButton.setAttribute("aria-describedby", "studentHomeworkNavigationStatus");
    statusText = document.createElement("span");
    statusText.id = "studentHomeworkNavigationStatus";
    statusText.hidden = true;
    unreadBadge = document.createElement("span");
    unreadBadge.className = "student-navigation__badge";
    unreadBadge.setAttribute("aria-hidden", "true");
    unreadBadge.hidden = true;
    homeworkButton.appendChild(unreadBadge);
    navigation.appendChild(statusText);
    document.body.appendChild(navigation);

    syncHomeworkContext();
    syncVisibility();
    new MutationObserver(syncVisibility).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    trackViewport();
    document.addEventListener("visibilitychange", refreshOnReturn);
    window.addEventListener("pageshow", function (event) { if (event.persisted) refreshOnReturn(); });
    window.addEventListener("popstate", refreshOnReturn);
    window.CourseAppPlatform?.getTelegramWebApp?.()?.onEvent?.("activated", refreshOnReturn);
  }

  window.StudentNavigation = { show: show, setInitialHomeworkSummary: setInitialHomeworkSummary, homeworkChanged: homeworkChanged };
})();
