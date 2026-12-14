(function () {
  "use strict";

  var navigation;
  var homeworkButton;
  var statusText;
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
  var selectedCard;
  var afterClose;
  var availability = "loading";
  var scrollPosition;
  var closeTimer;
  var blockedScreens = ".mindcore-startup-open, .mindcore-agreement-open, .dashboard-course-content-blocked";
  var telegramEvents = ["viewportChanged", "safeAreaChanged", "contentSafeAreaChanged"];
  var t = function (key) { return window.MindCoreI18n.t(key); };

  function updateAvailability(state) {
    availability = state;
    if (!homeworkButton) return;
    homeworkButton.disabled = state !== "enabled";
    homeworkButton.dataset.availability = state;
    statusText.textContent = state === "enabled" ? "" : t("homework.navigation." + state);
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
      onContextChange: closeHomeworkSheet,
      onOpenSubmission: openHomeworkDetail
    }));
    homeworkDetail = window.StudentHomeworkDetail.create(detailRoot, Object.assign({}, homeworkListOptions, {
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

  function openHomeworkDetail(submissionId, card) {
    if (!sheet.open || closeTimer !== undefined) return;
    if (!listRoot.hidden) listPosition = sheetContent.scrollTop;
    selectedCard = card;
    sheetTitle.textContent = t("homework.detail.title");
    listRoot.hidden = true;
    detailRoot.hidden = false;
    backButton.hidden = false;
    sheetContent.scrollTop = 0;
    backButton.focus({ preventScroll: true });
    void homeworkDetail.open(submissionId);
  }

  function backToHomeworkList() {
    homeworkDetail.stop();
    showHomeworkList();
    if (selectedCard?.isConnected) selectedCard.focus({ preventScroll: true });
    else closeButton.focus({ preventScroll: true });
    sheetContent.scrollTop = listPosition;
    selectedCard = undefined;
  }

  function openHomeworkSheet() {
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
    homeworkList.open();
  }

  function restorePage() {
    if (!scrollPosition || sheet.open) return;
    homeworkList.stop();
    homeworkList.reset();
    homeworkDetail.stop();
    showHomeworkList();
    selectedCard = undefined;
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
    navigation.appendChild(statusText);
    document.body.appendChild(navigation);

    updateAvailability(availability);
    syncVisibility();
    new MutationObserver(syncVisibility).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    trackViewport();
  }

  window.StudentNavigation = { show: show, setHomeworkAvailability: updateAvailability };
})();
