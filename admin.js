(function () {
  "use strict";

  var state = {
    lessons: [],
    selectedLesson: null,
    selectedThemeId: "dark_premium",
    courseLanguage: "ru",
    courseStructure: "classic",
    groupLabelType: "auto",
    blocks: [],
    blockGroups: [],
    blockItemsByBlockId: {},
    quills: {},
    editorDraftsByBlockId: {},
    activeSectionId: null,
    activeSectionTab: "text",
    dnd: {
      draggedBlockId: null,
      dropTargetBlockId: null,
      dropPosition: null,
      originalOrder: null,
      dropHappened: false
    },
    lessonDnd: {
      draggedLessonId: null,
      originalOrder: null,
      dropHappened: false
    },
    activeAdminSection: "content",
    activeAdminTab: "content",
    activeStudentsTab: "list",
    students: [],
    studentsLoading: false,
    studentsError: null,
    studentsLoaded: false,
    studentsSearch: "",
    studentsStatusFilter: "all",
    studentsPage: 1,
    selectedStudentKey: null,
    studentAccessDrafts: {},
    studentFormAnswers: {},
    courseAccessSettings: null,
    savedCourseAccessSettings: null,
    courseAccessSaving: false,
    renewalRequests: [],
    renewalRequestsLoading: false,
    renewalRequestsLoaded: false,
    renewalRequestsError: null,
    renewalStatusFilter: "all",
    renewalRequestsCourseId: null,
    confirmingRenewalRequestIds: {},
    activeSalesTab: "requests",
    renewalSettings: null,
    renewalSettingsLoaded: false,
    renewalSettingsLoading: false,
    renewalSettingsSaving: false,
    renewalSettingsError: null,
    renewalSettingsCourseId: null,
    homeworkSettings: null,
    savedHomeworkSettings: null,
    homeworkSettingsLessonId: null,
    homeworkSettingsLoading: false,
    homeworkSettingsSaving: false,
    homeworkSettingsError: null,
    homeworkSubmissions: [],
    homeworkQueueLoading: false,
    homeworkQueueError: null,
    homeworkQueueCourseId: null,
    homeworkQueueSequence: 0,
    homeworkDetail: null,
    homeworkDetailLoading: false,
    homeworkDetailError: null,
    homeworkSelectedSubmissionId: null,
    homeworkDetailSequence: 0,
    homeworkReviewDraft: null,
    homeworkReviewsInFlight: new Set()
  };
  state.savedThemeId = "dark_premium";
  var tooltipState = {
    activeTrigger: null,
    popover: null,
    closeTimer: null
  };
  var ALLOWED_PREVIEW_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
  var MAX_PREVIEW_FILE_SIZE = 5 * 1024 * 1024;
  var ALLOWED_AUDIO_MIME_TYPES = ["audio/mpeg", "audio/mp4", "audio/m4a", "audio/x-m4a"];
  var ALLOWED_AUDIO_EXTENSIONS = ["mp3", "m4a"];
  var MAX_AUDIO_FILE_SIZE = 50 * 1024 * 1024;
  var ALLOWED_LESSON_FILE_MIME_TYPES = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/zip", "application/x-zip-compressed", "application/vnd.rar", "application/x-rar-compressed", "image/png", "image/jpeg", "image/webp"];
  var ALLOWED_LESSON_FILE_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "zip", "rar", "png", "jpg", "jpeg", "webp"];
  var MAX_LESSON_FILE_SIZE = 10 * 1024 * 1024;
  var currentAccountId = null;
  var currentAccount = null;
  var TARIFF_LIMITS = {
    trial: { label: "Пробный", courses: 1, lessonsPerCourse: 3 },
    basic: { label: "Basic", courses: 2, lessonsPerCourse: 30 },
    pro: { label: "Pro", courses: 5, lessonsPerCourse: 100 }
  };
  var WEBAPP_THEME_IDS = {
    dark_premium: "theme-dark-premium",
    light_clean: "theme-light-clean",
    fitness_power: "theme-fitness-power",
    soft_women: "theme-soft-women",
    business_black: "theme-business-black",
    wow_glass: "theme-wow-glass",
    matcha_aesthetic: "theme-matcha-aesthetic",
    emerald_gold: "theme-emerald-gold",
    "minimal-beige": "theme-minimal-beige"
  };
  var WEBAPP_THEMES = Array.isArray(window.APP_THEME_PRESETS) && window.APP_THEME_PRESETS.length ? window.APP_THEME_PRESETS.slice() : [
    { id: "dark_premium", name: "Dark Premium", description: "Тёмно-синий фон с фиолетовым акцентом" },
    { id: "light_clean", name: "Light Clean", description: "Светлый минимализм" },
    { id: "fitness_power", name: "Fitness Power", description: "Тёмный зелёный фитнес-стиль" },
    { id: "soft_women", name: "Soft Women", description: "Светлый нюд/розовый стиль" },
    { id: "business_black", name: "Business Black", description: "Графит/чёрный/золото" },
    { id: "wow_glass", name: "Wow Glass", description: "Премиальный glass-стиль с живым свечением" },
    { id: "matcha_aesthetic", title: "Matcha Aesthetic", name: "Matcha Aesthetic", description: "Нежный розово-зелёный стиль с акцентом матча", className: "theme-matcha-aesthetic", previewTokens: { bg: "#FFFDF8", card: "#FFFFFF", card2: "#FFF4F7", text: "#332522", muted: "#8C6F66", accent: "#FF5F93", accent2: "#9FD267", border: "rgba(255, 95, 147, 0.22)" } },
    { id: "emerald_gold", title: "Emerald Gold", name: "Emerald Gold", description: "Глубокий изумрудный стиль с золотым премиум-акцентом", className: "theme-emerald-gold", badge: "Premium", previewTokens: { bg: "#033F47", card: "rgba(3, 67, 74, 0.84)", card2: "rgba(5, 86, 92, 0.76)", text: "#F8F1D9", muted: "#B8C7B0", accent: "#D4A017", accent2: "#0FA3B1", border: "rgba(212, 160, 23, 0.28)" } },
    { id: "minimal-beige", title: "Minimal Beige", name: "Minimal Beige", description: "Светлый минималистичный кабинет в тёплой бежевой палитре", className: "theme-minimal-beige", previewTokens: { bg: "#FAF8F6", card: "#FFFFFF", card2: "#F1ECE8", text: "#211A17", muted: "#786A62", accent: "#1A100C", accent2: "#CDBAAE", border: "#E4DEDA" } }
  ];
  var ACTIVATION_BOT_URL = "https://t.me/mindcore_miniapp_bot?start=activate";
  var currentPreviewTheme = null;
  var currentPreviewThemeId = null;
  var isPreviewIframeLoadBound = false;
  var isMobilePreviewLoadBound = false;

  function isMobileViewport() {
    return window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
  }

  function isMobilePreviewOpen() {
    var modal = document.getElementById("mobilePreviewModal");
    return Boolean(modal && !modal.hidden && modal.classList.contains("is-open"));
  }

  function getDesktopPreviewIframe() {
    return document.querySelector("#live-preview-iframe")
      || document.querySelector("[data-live-preview-iframe]")
      || document.querySelector("#previewIframe");
  }

  function getMobilePreviewIframe() {
    return document.getElementById("mobilePreviewIframe");
  }


  
  function getPreviewUrl(previewThemeId) {
    var url = new URL("index.html", window.location.href);
    url.searchParams.set("preview", "1");
    var courseId = getActiveCourseId();
    if (courseId) {
      url.searchParams.set("course", courseId);
    }
    var normalizedPreviewThemeId = normalizeThemeId(previewThemeId);
    if (normalizedPreviewThemeId) {
      url.searchParams.set("preview_theme", normalizedPreviewThemeId);
    }
    return url.toString();
  }

  function getPreviewIframe() {
    if (isMobileViewport() && isMobilePreviewOpen()) {
      return getMobilePreviewIframe() || getDesktopPreviewIframe();
    }
    return getDesktopPreviewIframe();
  }

  function getPreviewScreenState() {
    var iframe = getPreviewIframe();
    var fallback = { page: "index", lessonId: null };
    if (!iframe) return fallback;
    var rawSrc = iframe.getAttribute("src") || "";
    if (!rawSrc) return fallback;
    try {
      var srcUrl = new URL(rawSrc, window.location.href);
      var isLessonPage = /\/lesson\.html$/i.test(srcUrl.pathname);
      return { page: isLessonPage ? "lesson" : "index", lessonId: srcUrl.searchParams.get("id") };
    } catch (error) {
      return fallback;
    }
  }

  function setPreviewIframeUrlForScreen(screenState, previewThemeId) {
    var iframe = getPreviewIframe();
    if (!iframe) return;
    var normalizedPreviewThemeId = normalizeThemeId(previewThemeId || currentPreviewThemeId || state.selectedThemeId);
    var nextUrl;
    if (screenState && screenState.page === "lesson" && screenState.lessonId) {
      nextUrl = new URL("lesson.html", window.location.href);
      nextUrl.searchParams.set("id", String(screenState.lessonId));
      nextUrl.searchParams.set("preview", "1");
      nextUrl.searchParams.set("preview_theme", normalizedPreviewThemeId);
      var courseId = getActiveCourseId();
      if (courseId) nextUrl.searchParams.set("course", courseId);
    } else {
      nextUrl = new URL(getPreviewUrl(normalizedPreviewThemeId), window.location.href);
    }
    iframe.setAttribute("src", nextUrl.toString());
  }

  function updatePreviewThemeInCurrentUrl(themeId) {
    var iframe = getPreviewIframe();
    if (!iframe) return;

    var normalizedThemeId = normalizeThemeId(themeId || currentPreviewThemeId || state.selectedThemeId);
    var currentUrl;

    try {
      currentUrl = iframe.contentWindow && iframe.contentWindow.location && iframe.contentWindow.location.href
        ? new URL(iframe.contentWindow.location.href)
        : new URL(iframe.getAttribute("src") || iframe.src, window.location.origin);
    } catch (error) {
      currentUrl = new URL(iframe.getAttribute("src") || iframe.src || getPreviewUrl(normalizedThemeId), window.location.origin);
    }

    currentUrl.searchParams.set("preview", "1");
    currentUrl.searchParams.set("preview_theme", normalizedThemeId);
    var courseId = getActiveCourseId();
    if (courseId) currentUrl.searchParams.set("course", courseId);

    iframe.src = currentUrl.toString();
  }

  function sendPreviewMessage(message) {
    var iframe = getPreviewIframe();
    if (!iframe || !iframe.contentWindow) {
      console.warn("[preview] iframe not ready", message);
      return;
    }
    iframe.contentWindow.postMessage(message, window.location.origin);
  }

  function applyCurrentPreviewTheme() {
    if (!currentPreviewTheme) return;

    sendPreviewMessage({
      type: "mindcore:apply-preview-theme",
      theme: currentPreviewTheme
    });
  }

  function refreshPreviewData() {
    sendPreviewMessage({
      type: "mindcore:refresh-preview-data"
    });
    setTimeout(function () {
      applyCurrentPreviewTheme();
    }, 100);
  }

  function navigatePreviewToLesson(lessonId) {
    if (!lessonId) return;
    setPreviewIframeUrlForScreen({ page: "lesson", lessonId: String(lessonId) }, currentPreviewThemeId || state.selectedThemeId);
    sendPreviewMessage({
      type: "mindcore:navigate-preview",
      target: "lesson",
      lessonId: String(lessonId)
    });
  }

  function initPreviewIframe() {
    var iframe = getPreviewIframe();
    if (!iframe) return;
    setPreviewIframeUrlForScreen({ page: "index", lessonId: null }, currentPreviewThemeId || state.selectedThemeId);
    if (!isPreviewIframeLoadBound) {
      iframe.addEventListener("load", function () {
        setTimeout(function () {
          applyCurrentPreviewTheme();
        }, 100);
      });
      isPreviewIframeLoadBound = true;
    }
  }

  function openMobilePreviewModal() {
    if (!isMobileViewport()) return;
    var modal = document.getElementById("mobilePreviewModal");
    var button = document.getElementById("mobilePreviewToggleBtn");
    var mobileIframe = getMobilePreviewIframe();
    var desktopIframe = getDesktopPreviewIframe();
    if (!modal || !button || !mobileIframe || !desktopIframe) return;

    var src = desktopIframe.getAttribute("src") || desktopIframe.src || getPreviewUrl(currentPreviewThemeId || state.selectedThemeId);
    if (src) mobileIframe.setAttribute("src", src);

    modal.hidden = false;
    modal.classList.add("is-open");
    button.setAttribute("aria-expanded", "true");
    document.body.classList.add("is-mobile-preview-open");

    setTimeout(function () {
      applyCurrentPreviewTheme();
    }, 80);

    if (!isMobilePreviewLoadBound) {
      mobileIframe.addEventListener("load", function () {
        applyCurrentPreviewTheme();
      });
      isMobilePreviewLoadBound = true;
    }
  }

  function closeMobilePreviewModal() {
    var modal = document.getElementById("mobilePreviewModal");
    var button = document.getElementById("mobilePreviewToggleBtn");
    if (!modal || modal.hidden) return;

    modal.classList.remove("is-open");
    modal.hidden = true;
    if (button) button.setAttribute("aria-expanded", "false");
    document.body.classList.remove("is-mobile-preview-open");
  }

  var ADMIN_SECTIONS = {
    content: ["appearance", "lesson_settings", "content", "connections"],
    management: ["students", "sales", "homework"]
  };

  function getAdminSectionForTab(tabId) {
    return ADMIN_SECTIONS.management.indexOf(tabId) !== -1 ? "management" : "content";
  }

  function getDefaultAdminTab() {
    try {
      var stored = window.localStorage.getItem("admin_active_tab");
      if (stored === "appearance" || stored === "lesson_settings" || stored === "content" || stored === "students" || stored === "sales" || stored === "homework" || stored === "connections") {
        return stored;
      }
    } catch (error) {}
    return "appearance";
  }

  function getDefaultStudentsTab() {
    try {
      var stored = window.localStorage.getItem("admin_students_active_tab");
      if (stored === "list" || stored === "access_settings") {
        return stored;
      }
    } catch (error) {}
    return "list";
  }

  function setActiveStudentsTab(tabId) {
    var nextTab = tabId === "access_settings" ? "access_settings" : "list";
    state.activeStudentsTab = nextTab;

    document.querySelectorAll("[data-students-tab]").forEach(function (btn) {
      var isActive = btn.getAttribute("data-students-tab") === nextTab;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    document.querySelectorAll("[data-students-panel]").forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-students-panel") !== nextTab;
    });

    if (state.activeAdminTab === "students") {
      if (nextTab !== "list") {
        retainQueuedHomeworkPlans();
      } else if (!state.studentsLoading && !state.studentsLoaded) {
        void loadCourseStudents(getActiveCourseId()).catch(function () {});
      } else {
        renderStudentsSection();
      }
    }

    try {
      window.localStorage.setItem("admin_students_active_tab", nextTab);
    } catch (error) {}
  }

  function setActiveAdminTab(tabId) {
    var nextTab = (tabId === "lesson_settings" || tabId === "content" || tabId === "students" || tabId === "sales" || tabId === "homework" || tabId === "connections") ? tabId : "appearance";
    var nextSection = getAdminSectionForTab(nextTab);
    if (state.activeAdminTab !== nextTab) retainQueuedHomeworkPlans();
    if (state.activeAdminTab === "homework" && nextTab !== "homework") closeHomeworkReviewDetail();
    state.activeAdminSection = nextSection;
    state.activeAdminTab = nextTab;

    document.querySelectorAll("[data-admin-section]").forEach(function (btn) {
      var isActive = btn.getAttribute("data-admin-section") === nextSection;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    var isStudentsTab = nextTab === "students";
    var isWideTab = isStudentsTab || nextTab === "sales" || nextTab === "homework";
    var layout = document.querySelector(".admin-layout");
    if (layout) {
      layout.classList.toggle("admin-layout--students", isWideTab);
      layout.setAttribute("data-admin-layout-mode", isWideTab ? "students" : "default");
    }

    var livePreviewColumn = document.querySelector(".admin-live-preview-column");
    if (livePreviewColumn) {
      livePreviewColumn.setAttribute("aria-hidden", isWideTab ? "true" : "false");
    }

    var mobilePreviewToggleBtn = document.getElementById("mobilePreviewToggleBtn");
    if (mobilePreviewToggleBtn) {
      mobilePreviewToggleBtn.hidden = isWideTab;
      mobilePreviewToggleBtn.setAttribute("aria-hidden", isWideTab ? "true" : "false");
      if (isWideTab) {
        closeMobilePreviewModal();
      }
      mobilePreviewToggleBtn.addEventListener("click", function () {
        openMobilePreviewModal();
      });
    }

    document.querySelectorAll("[data-mobile-preview-close=\"true\"]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        closeMobilePreviewModal();
      });
    });

    document.querySelectorAll(".admin-top-tab").forEach(function (btn) {
      var isActive = btn.getAttribute("data-admin-tab") === nextTab;
      btn.hidden = btn.getAttribute("data-admin-group") !== nextSection;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    document.querySelectorAll(".admin-tab-panel").forEach(function (panel) {
      var panelId = panel.getAttribute("data-admin-panel");
      var isContentPanel = panelId === "content";
      var isActive = isContentPanel
        ? (nextTab === "lesson_settings" || nextTab === "content")
        : panelId === nextTab;
      panel.hidden = !isActive;
    });

    updateLessonEditorPanelsVisibility();

    if (nextTab === "lesson_settings" && state.selectedLesson &&
        (String(state.homeworkSettingsLessonId) !== String(state.selectedLesson.id) ||
          (!state.homeworkSettings && !state.homeworkSettingsLoading))) {
      void loadHomeworkSettings(state.selectedLesson.id);
    }

    if (nextTab === "students") {
      setActiveStudentsTab(state.activeStudentsTab || getDefaultStudentsTab());
    }
    if (nextTab === "sales") {
      setActiveSalesTab(state.activeSalesTab);
    }
    if (nextTab === "homework") {
      void loadHomeworkReviewQueue({ refresh: true });
    }

    try {
      window.localStorage.setItem("admin_active_tab", nextTab);
    } catch (error) {}
  }

  function setActiveAdminSection(sectionId) {
    var nextSection = sectionId === "management" ? "management" : "content";
    var currentGroup = ADMIN_SECTIONS[nextSection];
    var nextTab = currentGroup.indexOf(state.activeAdminTab) !== -1
      ? state.activeAdminTab
      : (nextSection === "management" ? "students" : "appearance");
    setActiveAdminTab(nextTab);
  }

  function setActiveSalesTab(tabId) {
    var nextTab = tabId === "renewal_settings" ? "renewal_settings" : "requests";
    state.activeSalesTab = nextTab;
    document.querySelectorAll("[data-sales-tab]").forEach(function (button) {
      var isActive = button.getAttribute("data-sales-tab") === nextTab;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-selected", isActive ? "true" : "false");
    });
    document.querySelectorAll("[data-sales-panel]").forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-sales-panel") !== nextTab;
    });
    if (state.activeAdminTab !== "sales") return;
    if (nextTab === "renewal_settings") void loadRenewalSettings();
    else void loadRenewalRequests({ refresh: state.renewalRequestsLoaded });
  }

  function getCurrentWebAppUrl() {
    var origin = window.location.origin || "";
    var pathname = window.location.pathname || "/";

    var basePath = pathname;
    if (/\.[^/]+$/.test(basePath)) {
      basePath = basePath.replace(/[^/]*$/, "");
    }
    if (!basePath.endsWith("/")) {
      basePath += "/";
    }

    return origin + basePath;
  }

  function getTelegramWebAppUrl() {
    return getCurrentWebAppUrl() + "index.html?course=" + encodeURIComponent(getActiveCourseId());
  }

  function setTelegramStatus(message, isError) {
    var node = document.getElementById("telegramConnectionStatus");
    if (!node) return;
    node.textContent = message || "";
    node.hidden = !message;
    node.classList.toggle("is-error", Boolean(isError));
    node.classList.toggle("is-success", Boolean(message) && !isError);
  }

  function renderTelegramConnectedState(integration) {
    var badge = document.getElementById("telegramConnectionBadge");
    if (badge) {
      badge.textContent = "Подключен";
      badge.classList.add("is-ready");
    }
    setTelegramStatus([
      "✅ Telegram подключен",
      "Бот: @" + (integration.telegram_bot_username || "—"),
      "Кнопка: " + (integration.telegram_button_title || "—"),
      "Ссылка: " + (integration.telegram_webapp_url || "—")
    ].join("\n"), false);
  }


  var HOMEWORK_QUEUE_ERROR = "Не удалось загрузить работы. Попробуйте ещё раз.";
  var homeworkPlans = { courseId: null, session: null, enabled: false, generation: 0, cache: new Map(), queue: [], active: 0 };
  var HOMEWORK_PLAN_CACHE_MS = 5 * 60 * 1000;
  var STUDENTS_PAGE_SIZE = 25;
  var renderedHomeworkPlanContent = new WeakMap();

  function configureHomeworkPlans(courseId, enabled) {
    var session = getAdminSessionToken();
    if (homeworkPlans.courseId !== courseId || homeworkPlans.session !== session || !enabled) {
      homeworkPlans.generation += 1;
      homeworkPlans.cache.clear();
      homeworkPlans.queue = [];
    }
    homeworkPlans.courseId = courseId;
    homeworkPlans.session = session;
    homeworkPlans.enabled = enabled === true;
    refreshHomeworkPlanBadges();
  }

  function homeworkPlansEnabled() {
    return homeworkPlans.enabled && Boolean(homeworkPlans.session) && homeworkPlans.courseId === getActiveCourseId() &&
      homeworkPlans.session === getAdminSessionToken();
  }

  function homeworkPlanName(plan) {
    if (!plan) return "";
    var label = String(plan.label || plan.code || "").trim();
    return label === "OZEL" || plan.code === "OZEL" ? "ÖZEL" : label;
  }

  function homeworkPlanContent(result) {
    if (!result || result.status === "disabled") return "";
    var t = window.MindCoreI18n.t;
    if (result.status === "identity_unavailable") return escapeHtml(t("admin.homeworkPlan.identityUnavailable"));

    var plans = Array.isArray(result.plans) ? result.plans.map(homeworkPlanName) : [];
    var validPlans = plans.length > 0 && plans.every(Boolean);
    if (result.complete === false && validPlans) {
      var label = plans.length === 1 ? plans[0] : t("admin.homeworkPlan.ambiguous");
      var warning = t("admin.homeworkPlan.partial");
      return escapeHtml(label) +
        '<button type="button" class="admin-tooltip-trigger admin-homework-plan-warning" data-homework-plan-warning' +
        ' aria-expanded="false" aria-label="' + escapeAttr(warning) + '" data-tooltip-title="" data-tooltip-content="' +
        escapeAttr(warning) + '"><span aria-hidden="true">⚠︎</span></button>';
    }

    if (result.complete === true) {
      if (result.status === "detected" && !result.ambiguous && validPlans && plans.length === 1) {
        return escapeHtml(plans[0]);
      }
      if (result.status === "ambiguous") return escapeHtml(t("admin.homeworkPlan.ambiguous"));
      if (result.status === "no_membership") return escapeHtml(t("admin.homeworkPlan.noMembership"));
    }
    return escapeHtml(t("admin.homeworkPlan.error"));
  }

  function homeworkPlanBadge(student) {
    if (!homeworkPlansEnabled() || !student || !student.product_user_id) return "";
    var entry = homeworkPlans.cache.get(homeworkPlans.courseId + ":" + student.product_user_id);
    var content = homeworkPlanContent(entry && entry.result);
    return '<span class="admin-homework-plan-badge" data-homework-plan="' + escapeAttr(student.product_user_id) + '"' +
      (content ? '' : ' hidden') + '>' + content + '</span>';
  }

  function refreshHomeworkPlanBadges() {
    document.querySelectorAll("[data-homework-plan]").forEach(function (node) {
      var entry = homeworkPlansEnabled() && homeworkPlans.cache.get(homeworkPlans.courseId + ":" + node.getAttribute("data-homework-plan"));
      var content = homeworkPlanContent(entry && entry.result);
      if (renderedHomeworkPlanContent.get(node) !== content) {
        if (tooltipState.activeTrigger && node.contains(tooltipState.activeTrigger)) closeTooltip();
        node.innerHTML = content;
        renderedHomeworkPlanContent.set(node, content);
      }
      node.hidden = !content;
    });
  }

  function queueHomeworkPlans(students) {
    if (!homeworkPlansEnabled()) return;
    students.forEach(function (student) {
      if (!student || !student.product_user_id) return;
      var key = homeworkPlans.courseId + ":" + student.product_user_id;
      var cached = homeworkPlans.cache.get(key);
      if (cached && (!cached.result || cached.expiresAt > Date.now())) return;
      var entry = { key: key, courseId: homeworkPlans.courseId, studentId: student.product_user_id,
        generation: homeworkPlans.generation, session: homeworkPlans.session, result: null, expiresAt: 0 };
      homeworkPlans.cache.set(key, entry);
      homeworkPlans.queue.push(entry);
    });
    drainHomeworkPlans();
  }

  function retainQueuedHomeworkPlans(visible) {
    homeworkPlans.queue = homeworkPlans.queue.filter(function (entry) {
      if (visible && visible.has(entry.studentId)) return true;
      homeworkPlans.cache.delete(entry.key);
      return false;
    });
  }

  function queueStudentPagePlans(students) {
    if (!homeworkPlansEnabled()) return;
    var visible = new Set(students.map(function (student) { return student.productUser && student.productUser.id; }));
    retainQueuedHomeworkPlans(visible);
    queueHomeworkPlans(Array.from(visible, function (id) { return { product_user_id: id }; }));
  }

  function drainHomeworkPlans() {
    while (homeworkPlansEnabled() && homeworkPlans.active < 3 && homeworkPlans.queue.length) {
      var entry = homeworkPlans.queue.shift();
      homeworkPlans.active += 1;
      void loadHomeworkPlan(entry);
    }
  }

  async function loadHomeworkPlan(entry) {
    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 10000);
    var result;
    try {
      var config = getConfig();
      var response = await window.fetch(config.supabaseUrl + "/functions/v1/get-homework-student-plans", {
        method: "POST", signal: controller.signal,
        headers: Object.assign({ "Content-Type": "application/json", apikey: config.supabaseAnonKey,
          Authorization: "Bearer " + config.supabaseAnonKey }, getAdminSessionHeaders()),
        body: JSON.stringify({ course_id: entry.courseId, product_user_id: entry.studentId })
      });
      result = await response.json();
      if (!response.ok || !result || result.ok !== true || result.course_id !== entry.courseId ||
        result.product_user_id !== entry.studentId) throw new Error("Plan lookup failed");
    } catch (error) {
      result = { status: "telegram_error", complete: false };
    } finally {
      clearTimeout(timeout);
      homeworkPlans.active -= 1;
    }
    if (entry.generation === homeworkPlans.generation && entry.session === getAdminSessionToken() &&
      entry.courseId === getActiveCourseId() && homeworkPlansEnabled()) {
      entry.result = result;
      entry.expiresAt = Date.now() + HOMEWORK_PLAN_CACHE_MS;
      refreshHomeworkPlanBadges();
    }
    drainHomeworkPlans();
  }

  function homeworkStudentName(student) {
    student = student || {};
    var fullName = [student.first_name, student.last_name].filter(Boolean).join(" ").trim();
    return String(student.display_name || fullName || student.username || "Ученик").trim();
  }

  function latestHomeworkAttempt(attempts) {
    return (Array.isArray(attempts) ? attempts : []).reduce(function (latest, attempt) {
      return !latest || Number(attempt.attempt_number) > Number(latest.attempt_number) ? attempt : latest;
    }, null);
  }

  function sortHomeworkAttempts(attempts) {
    return (Array.isArray(attempts) ? attempts : []).slice().sort(function (left, right) {
      return Number(right.attempt_number) - Number(left.attempt_number);
    });
  }

  function formatHomeworkDate(value) {
    var date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime())
      ? new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" }).format(date) : "—";
  }

  function formatHomeworkFileSize(value) {
    var bytes = Number(value);
    if (!Number.isFinite(bytes) || bytes < 0) return "—";
    if (bytes < 1024) return bytes + " Б";
    if (bytes < 1048576) return (bytes / 1024).toFixed(1).replace(".0", "") + " КБ";
    return (bytes / 1048576).toFixed(1).replace(".0", "") + " МБ";
  }

  function renderHomeworkAttachments(attempt) {
    var attachments = attempt && Array.isArray(attempt.attachments) ? attempt.attachments : [];
    if (!attachments.length) return "";
    return '<section class="admin-homework-attempt-files"><h4>Вложения</h4><div class="admin-homework-attachments">' + attachments.map(function (file) {
      var type = file.attachment_type === "image" ? "Фото" : (file.attachment_type === "video" ? "Видео" : "Файл");
      return '<div class="admin-homework-attachment"><div><strong>' + escapeHtml(file.original_name || "Файл") + '</strong><span class="admin-hint">' + type + " · " + escapeHtml(formatHomeworkFileSize(file.size_bytes)) + '</span></div><button class="admin-btn-ghost" type="button" data-homework-attachment="' + escapeAttr(file.id) + '">Открыть</button></div>';
    }).join("") + "</div></section>";
  }

  function renderHomeworkAttempt(attempt, isCurrent) {
    if (!attempt) return "";
    var title = isCurrent ? "Текущий ответ" : "Ответ " + escapeHtml(attempt.attempt_number);
    var text = attempt.student_text ? '<p class="admin-homework-review-text">' + escapeHtml(attempt.student_text) + "</p>" : "";
    var comment = !isCurrent && attempt.review_comment ? '<aside class="admin-homework-review-comment"><h4>Комментарий эксперта</h4><p class="admin-homework-review-text">' + escapeHtml(attempt.review_comment) + "</p></aside>" : "";
    return '<article class="admin-homework-attempt' + (isCurrent ? " admin-homework-attempt--current" : "") + '"><header><h3>' + title + '</h3><time>' + escapeHtml(formatHomeworkDate(attempt.submitted_at)) + "</time></header>" + text + renderHomeworkAttachments(attempt) + comment + "</article>";
  }

  function updateHomeworkPendingBadge() {
    var badge = document.getElementById("homeworkPendingBadge");
    if (!badge) return;
    var count = state.homeworkSubmissions.length;
    badge.textContent = count ? String(count) : "";
    badge.hidden = count === 0;
    badge.setAttribute("aria-label", count ? "Работ на проверку: " + count : "Новых работ нет");
  }

  function renderHomeworkReviewQueue() {
    var status = document.getElementById("homeworkReviewState");
    var queue = document.getElementById("homeworkReviewQueue");
    if (!status || !queue) return;
    updateHomeworkPendingBadge();
    if (state.homeworkQueueLoading) {
      status.innerHTML = "Загрузка работ…"; status.hidden = false; queue.innerHTML = ""; return;
    }
    if (state.homeworkQueueError) {
      status.innerHTML = escapeHtml(state.homeworkQueueError) + '<button class="admin-btn-ghost" type="button" data-homework-queue-retry>Повторить</button>';
      status.hidden = false; queue.innerHTML = ""; return;
    }
    if (!state.homeworkSubmissions.length) {
      status.innerHTML = "<strong>Все домашние задания проверены</strong><span>Новых работ на проверку пока нет.</span>";
      status.hidden = false; queue.innerHTML = ""; return;
    }
    status.hidden = true;
    queue.innerHTML = state.homeworkSubmissions.map(function (item) {
      var student = item.student || {}, attempt = item.latest_attempt || {};
      var username = student.username ? '<span class="admin-hint">@' + escapeHtml(String(student.username).replace(/^@/, "")) + "</span>" : "";
      var excerpt = attempt.student_text ? '<p class="admin-homework-review-card__text">' + escapeHtml(attempt.student_text) + "</p>" : "";
      return '<article class="admin-card admin-homework-review-card"><div><h3>' + escapeHtml(homeworkStudentName(student)) + homeworkPlanBadge(student) + "</h3>" + username +
        '<p><strong>' + escapeHtml((item.lesson && item.lesson.title) || "Урок") + "</strong> · " + escapeHtml((item.homework && item.homework.title) || "Домашнее задание") + "</p>" + excerpt +
        '<time>' + escapeHtml(formatHomeworkDate(attempt.submitted_at || item.updated_at)) + '</time></div><button class="btn btn-primary" type="button" data-homework-open="' + escapeAttr(item.submission_id) + '">Открыть</button></article>';
    }).join("");
  }

  function renderHomeworkReviewDetail() {
    var root = document.getElementById("homeworkReviewDetail");
    if (!root) return;
    if (state.homeworkDetailLoading) { root.hidden = false; root.innerHTML = '<div class="admin-card">Загрузка работы…</div>'; return; }
    if (state.homeworkDetailError) { root.hidden = false; root.innerHTML = '<div class="admin-card admin-homework-review-state">' + escapeHtml(state.homeworkDetailError) + '<button type="button" class="admin-btn-ghost" data-homework-detail-retry>Повторить</button><button type="button" class="admin-btn-ghost" data-homework-detail-close>Закрыть</button></div>'; return; }
    var detail = state.homeworkDetail;
    if (!detail) { root.hidden = true; root.innerHTML = ""; return; }
    var attempts = sortHomeworkAttempts(detail.attempts);
    var attempt = latestHomeworkAttempt(attempts);
    var previousAttempts = attempts.filter(function (item) { return item !== attempt; });
    var currentAttempt = renderHomeworkAttempt(attempt, true);
    var attemptHistory = previousAttempts.length ? '<section class="admin-homework-history"><h3>Предыдущие ответы</h3><div class="admin-homework-history__list">' + previousAttempts.map(function (item) { return renderHomeworkAttempt(item, false); }).join("") + "</div></section>" : "";
    var draft = getHomeworkReviewDraft();
    var controls = draft ? [
      '<div class="admin-homework-review-fields">',
      '<label for="homeworkReviewComment">Комментарий ученику</label>',
      '<textarea id="homeworkReviewComment" rows="3" placeholder="Напишите комментарий к работе…" aria-describedby="homeworkReviewHint homeworkReviewError"></textarea>',
      '<p id="homeworkReviewHint" class="admin-hint">Обязателен при отправке на доработку.</p>',
      '<p id="homeworkReviewError" class="admin-field-error" role="alert" hidden></p>',
      '<p id="homeworkReviewProgress" class="admin-hint" role="status" hidden>Отправляем результат проверки…</p>',
      '<div class="admin-homework-review-actions">',
      '<button class="btn btn-primary" type="button" data-homework-review="accept">Принять</button>',
      '<button class="admin-btn-ghost" type="button" data-homework-review="request_revision">На доработку</button>',
      '</div></div>'
    ].join("") : "";
    root.hidden = false;
    root.innerHTML = '<div class="admin-card admin-homework-detail-card"><div class="admin-homework-detail-head"><div><h2>' + escapeHtml(homeworkStudentName(detail.student)) + homeworkPlanBadge(detail.student) + '</h2><p><strong>Урок:</strong> ' + escapeHtml((detail.lesson && detail.lesson.title) || "—") + '</p><p><strong>Домашнее задание:</strong> ' + escapeHtml((detail.homework && detail.homework.title) || "—") + '</p></div><button class="admin-btn-ghost" type="button" data-homework-detail-close>Закрыть</button></div>' + currentAttempt + controls + attemptHistory + "</div>";
    if (!draft) return;
    var input = document.getElementById("homeworkReviewComment");
    input.value = draft.comment;
    input.addEventListener("input", function () {
      if (getHomeworkReviewDraft() !== draft) return;
      draft.comment = input.value;
      if (draft.commentRequired && draft.comment.trim()) {
        draft.commentRequired = false;
        draft.error = "";
        updateHomeworkReviewControls(draft);
      }
    });
    updateHomeworkReviewControls(draft);
  }

  function getHomeworkReviewDraft() {
    var draft = state.homeworkReviewDraft;
    return draft && state.activeAdminTab === "homework" && draft.courseId === getActiveCourseId() &&
      draft.session === getAdminSessionToken() ? draft : null;
  }

  function updateHomeworkReviewControls(draft) {
    var input = document.getElementById("homeworkReviewComment");
    if (!input) return;
    var pending = state.homeworkReviewsInFlight.has(draft.requestKey);
    input.readOnly = pending || draft.outdated;
    input.setAttribute("aria-invalid", draft.commentRequired ? "true" : "false");
    var error = document.getElementById("homeworkReviewError");
    error.textContent = draft.error;
    error.hidden = !draft.error;
    document.getElementById("homeworkReviewProgress").hidden = !pending;
    document.getElementById("homeworkReviewDetail").querySelectorAll("[data-homework-review]").forEach(function (button) {
      button.disabled = input.readOnly;
    });
  }

  function closeHomeworkReviewDetail() {
    state.homeworkDetailSequence += 1;
    state.homeworkSelectedSubmissionId = null;
    state.homeworkDetail = null;
    state.homeworkDetailError = null;
    state.homeworkDetailLoading = false;
    state.homeworkReviewDraft = null;
    renderHomeworkReviewDetail();
  }

  async function loadHomeworkReviewQueue(options) {
    var courseId = getActiveCourseId();
    if (!courseId || !getAdminSessionToken()) return;
    if (!(options && options.refresh) && state.homeworkQueueCourseId === courseId && !state.homeworkQueueError) {
      if (state.activeAdminTab === "homework") queueHomeworkPlans(state.homeworkSubmissions.map(function (item) { return item.student; }));
      renderHomeworkReviewQueue();
      return;
    }
    var sequence = ++state.homeworkQueueSequence;
    state.homeworkQueueLoading = true; state.homeworkQueueError = null; renderHomeworkReviewQueue();
    try {
      var config = getConfig();
      var response = await window.fetch(config.supabaseUrl + "/functions/v1/get-homework-submissions", { method: "POST", headers: Object.assign({ "Content-Type": "application/json", apikey: config.supabaseAnonKey, Authorization: "Bearer " + config.supabaseAnonKey }, getAdminSessionHeaders()), body: JSON.stringify({ action: "list", course_id: courseId, status: "pending_review" }) });
      if (response.status === 401) { clearAdminSession(); window.location.href = "admin.html"; return; }
      var result = await response.json();
      if (!response.ok || !result || result.ok !== true || !Array.isArray(result.submissions)) throw new Error(HOMEWORK_QUEUE_ERROR);
      if (sequence !== state.homeworkQueueSequence || courseId !== getActiveCourseId()) return;
      state.homeworkSubmissions = result.submissions; state.homeworkQueueCourseId = courseId;
      if (state.activeAdminTab === "homework") queueHomeworkPlans(result.submissions.map(function (item) { return item.student; }));
    } catch (error) { if (sequence === state.homeworkQueueSequence) state.homeworkQueueError = HOMEWORK_QUEUE_ERROR; }
    finally { if (sequence === state.homeworkQueueSequence) { state.homeworkQueueLoading = false; renderHomeworkReviewQueue(); } }
  }

  async function loadHomeworkReviewDetail(submissionId) {
    var courseId = getActiveCourseId(), session = getAdminSessionToken();
    if (!courseId || !session || !submissionId) return;
    var sequence = ++state.homeworkDetailSequence;
    var draft = state.homeworkReviewDraft;
    if (draft && (draft.courseId !== courseId || draft.session !== session || draft.submissionId !== submissionId)) {
      state.homeworkReviewDraft = null;
    }
    state.homeworkSelectedSubmissionId = submissionId;
    state.homeworkDetail = null;
    state.homeworkDetailError = null;
    state.homeworkDetailLoading = true;
    renderHomeworkReviewDetail();

    function isCurrent() {
      return sequence === state.homeworkDetailSequence && courseId === getActiveCourseId() &&
        session === getAdminSessionToken() && state.activeAdminTab === "homework";
    }

    try {
      var config = getConfig();
      var response = await window.fetch(config.supabaseUrl + "/functions/v1/get-homework-submissions", { method: "POST", headers: Object.assign({ "Content-Type": "application/json", apikey: config.supabaseAnonKey, Authorization: "Bearer " + config.supabaseAnonKey }, getAdminSessionHeaders()), body: JSON.stringify({ action: "detail", course_id: courseId, submission_id: submissionId }) });
      if (!isCurrent()) return;
      if (response.status === 401) { clearAdminSession(); window.location.href = "admin.html"; return; }
      var result = await response.json();
      if (!isCurrent()) return;
      if (!response.ok || !result || result.ok !== true || result.submission?.submission_id !== submissionId || !Array.isArray(result.attempts)) throw new Error();
      var attempt = latestHomeworkAttempt(result.attempts);
      if (result.submission.status === "pending_review" && attempt?.status === "pending_review" && attempt.id) {
        if (state.homeworkReviewDraft?.attemptId !== attempt.id) {
          state.homeworkReviewDraft = {
            courseId: courseId, session: session, submissionId: submissionId, attemptId: attempt.id,
            requestKey: JSON.stringify([courseId, submissionId]),
            comment: "", error: "", commentRequired: false, outdated: false
          };
        }
      } else {
        state.homeworkReviewDraft = null;
      }
      state.homeworkDetail = result;
      queueHomeworkPlans([result.student]);
    } catch (error) { if (isCurrent()) state.homeworkDetailError = "Не удалось загрузить работу."; }
    finally { if (isCurrent()) { state.homeworkDetailLoading = false; renderHomeworkReviewDetail(); } }
  }

  async function reviewHomeworkSubmission(action) {
    var draft = getHomeworkReviewDraft();
    if (!draft || draft.outdated || state.homeworkReviewsInFlight.has(draft.requestKey) ||
        (action !== "accept" && action !== "request_revision")) return;
    var input = document.getElementById("homeworkReviewComment");
    if (!input) return;
    draft.comment = input.value;
    var comment = draft.comment.trim() || null;
    draft.commentRequired = action === "request_revision" && !comment;
    if (draft.commentRequired) {
      draft.error = "Введите комментарий ученику.";
      updateHomeworkReviewControls(draft);
      input.focus();
      return;
    }
    var submissionId = draft.submissionId;
    state.homeworkReviewsInFlight.add(draft.requestKey);
    draft.error = "";
    updateHomeworkReviewControls(draft);

    function matchingDraft() {
      var active = getHomeworkReviewDraft();
      return active && active.courseId === draft.courseId && active.session === draft.session &&
        active.submissionId === submissionId && active.attemptId === draft.attemptId ? active : null;
    }

    try {
      var config = getConfig();
      var response = await window.fetch(config.supabaseUrl + "/functions/v1/review-homework-submission", { method: "POST", headers: Object.assign({ "Content-Type": "application/json", apikey: config.supabaseAnonKey, Authorization: "Bearer " + config.supabaseAnonKey }, getAdminSessionHeaders()), body: JSON.stringify({ submission_id: submissionId, action: action, review_comment: comment }) });
      if (response.status === 401) {
        if (matchingDraft()) { clearAdminSession(); window.location.href = "admin.html"; }
        return;
      }
      var result = await response.json();
      if (!response.ok || !result || result.ok !== true) throw new Error();
      var active = matchingDraft();
      if (result.submission_id !== submissionId || result.attempt_id !== draft.attemptId) {
        if (active) {
          active.outdated = true;
          active.error = "Ответ сервера относится к другой попытке. Закройте карточку и обновите список работ.";
        }
        return;
      }
      if (draft.courseId === getActiveCourseId() && draft.session === getAdminSessionToken() &&
          draft.courseId === state.homeworkQueueCourseId) {
        state.homeworkSubmissions = state.homeworkSubmissions.filter(function (item) {
          return item.submission_id !== submissionId || item.latest_attempt?.id !== draft.attemptId;
        });
        renderHomeworkReviewQueue();
      }
      if (active) {
        closeHomeworkReviewDetail();
        showAdminNotice(action === "accept" ? "Домашнее задание принято" : "Работа отправлена на доработку");
      }
    } catch (error) {
      var active = matchingDraft();
      if (active) active.error = "Не удалось проверить работу. Попробуйте ещё раз.";
    } finally {
      state.homeworkReviewsInFlight.delete(draft.requestKey);
      var current = getHomeworkReviewDraft();
      if (current?.requestKey === draft.requestKey) updateHomeworkReviewControls(current);
    }
  }

  async function openHomeworkAttachment(attachmentId, button) {
    if (button.disabled) return;
    button.disabled = true;
    try {
      var config = getConfig();
      var response = await window.fetch(config.supabaseUrl + "/functions/v1/get-admin-homework-attachment-url", { method: "POST", headers: Object.assign({ "Content-Type": "application/json", apikey: config.supabaseAnonKey, Authorization: "Bearer " + config.supabaseAnonKey }, getAdminSessionHeaders()), body: JSON.stringify({ attachment_id: attachmentId }) });
      if (response.status === 401) { clearAdminSession(); window.location.href = "admin.html"; return; }
      var result = await response.json();
      if (!response.ok || !result || result.ok !== true || !result.attachment || !result.attachment.url) throw new Error();
      window.open(result.attachment.url, "_blank", "noopener,noreferrer");
    } catch (error) { showAdminNotice("Не удалось открыть вложение. Попробуйте ещё раз.", "error"); }
    finally { button.disabled = false; }
  }

  var RENEWAL_STATUS_LABELS = {
    pending_payment: "Ожидает оплаты",
    confirmed: "Подтверждено",
    payment_not_found: "Оплата не найдена",
    cancelled: "Отменено"
  };
  var RENEWAL_FALLBACK_ERROR = "Не удалось загрузить заявки. Попробуйте обновить страницу.";

  function formatRenewalDate(value) {
    if (!value) return "—";
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" }).format(date);
  }

  function formatRenewalPrice(request) {
    var minor = Number(request && request.price_minor_snapshot);
    if (!Number.isFinite(minor)) return "—";
    var currency = String(request.currency_snapshot || "RUB").toUpperCase();
    var amount = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(minor / 100);
    return amount + (currency === "RUB" ? " ₽" : " " + currency);
  }

  function updateRenewalPendingBadge() {
    var badge = document.getElementById("renewalPendingBadge");
    if (!badge) return;
    var count = state.renewalRequests.filter(function (request) { return request.status === "pending_payment"; }).length;
    badge.textContent = count ? String(count) : "";
    badge.hidden = count === 0;
    badge.setAttribute("aria-label", count ? "Новых заявок: " + count : "Новых заявок нет");
  }

  function renderRenewalRequests() {
    var stateNode = document.getElementById("renewalRequestsState");
    var tableWrap = document.getElementById("renewalRequestsTableWrap");
    var tbody = document.getElementById("renewalRequestsTableBody");
    if (!stateNode || !tableWrap || !tbody) return;
    updateRenewalPendingBadge();
    if (state.renewalRequestsLoading) {
      stateNode.textContent = "Загрузка заявок…";
      stateNode.hidden = false; tableWrap.hidden = true; return;
    }
    if (state.renewalRequestsError) {
      stateNode.textContent = state.renewalRequestsError;
      stateNode.hidden = false; tableWrap.hidden = true; return;
    }
    var requests = state.renewalRequests.filter(function (request) {
      return state.renewalStatusFilter === "all" || request.status === state.renewalStatusFilter;
    });
    if (!requests.length) {
      stateNode.textContent = "Заявок на продление пока нет";
      stateNode.hidden = false; tableWrap.hidden = true; return;
    }
    stateNode.hidden = true; tableWrap.hidden = false;
    tbody.innerHTML = requests.map(function (request) {
      var status = RENEWAL_STATUS_LABELS[request.status] || "Неизвестный статус";
      var isConfirming = Boolean(state.confirmingRenewalRequestIds[String(request.id)]);
      var action = request.status === "pending_payment"
        ? '<button class="btn btn-primary admin-sales-confirm-btn" type="button" data-renewal-confirm-id="' + escapeAttr(request.id) + '"' + (isConfirming ? " disabled" : "") + ">" + (isConfirming ? "Подтверждение…" : "Подтвердить оплату") + "</button>"
        : "—";
      return "<tr>" +
        "<td>" + escapeHtml(request.request_number || "—") + "</td>" +
        "<td>" + escapeHtml(request.user_display_name || "—") + "</td>" +
        '<td><span class="admin-sales-status admin-sales-status--' + escapeAttr(request.status || "unknown") + '">' + escapeHtml(status) + "</span></td>" +
        "<td>" + escapeHtml(request.days_to_add_snapshot == null ? "—" : request.days_to_add_snapshot) + "</td>" +
        "<td>" + escapeHtml(formatRenewalPrice(request)) + "</td>" +
        "<td>" + escapeHtml(formatRenewalDate(request.created_at)) + "</td>" +
        "<td>" + escapeHtml(formatRenewalDate(request.access_expires_at_before)) + "</td>" +
        "<td>" + escapeHtml(formatRenewalDate(request.estimated_access_expires_at)) + "</td>" +
        "<td>" + escapeHtml(formatRenewalDate(request.product_user_access_expires_at)) + "</td>" +
        '<td class="admin-sales-actions">' + action + "</td></tr>";
    }).join("");
  }

  async function confirmRenewalPayment(request, button) {
    var requestId = request && String(request.id || "");
    if (!requestId || request.status !== "pending_payment" || state.confirmingRenewalRequestIds[requestId]) return;
    var confirmed = window.confirm(
      "Подтвердить оплату заявки №" + (request.request_number || "—") + "? Доступ ученика будет продлён на " + request.days_to_add_snapshot + " дней."
    );
    if (!confirmed) return;

    state.confirmingRenewalRequestIds[requestId] = true;
    button.disabled = true;
    button.textContent = "Подтверждение…";
    try {
      var config = getConfig();
      var response = await window.fetch(config.supabaseUrl + "/functions/v1/confirm-renewal-request", {
        method: "POST",
        headers: Object.assign({
          "Content-Type": "application/json",
          "apikey": config.supabaseAnonKey,
          "Authorization": "Bearer " + config.supabaseAnonKey
        }, getAdminSessionHeaders()),
        body: JSON.stringify({ request_id: request.id, internal_comment: null })
      });
      if (response.status === 401) {
        clearAdminSession();
        window.location.href = "admin.html";
        return;
      }
      var result;
      try {
        result = await response.json();
      } catch (parseError) {
        throw new Error();
      }
      if (!response.ok || !result || result.ok !== true) {
        var responseError = new Error(result && typeof result.error === "string" ? result.error : "Не удалось подтвердить оплату. Попробуйте ещё раз.");
        responseError.isSafeRenewalError = true;
        throw responseError;
      }
      showAdminNotice("Оплата подтверждена, доступ продлён");
      await loadRenewalRequests({ refresh: true });
    } catch (error) {
      var errorMessage = error && error.isSafeRenewalError
        ? error.message
        : "Не удалось подтвердить оплату. Попробуйте ещё раз.";
      showAdminNotice(errorMessage, "error");
    } finally {
      delete state.confirmingRenewalRequestIds[requestId];
      renderRenewalRequests();
    }
  }

  async function loadRenewalRequests(options) {
    var courseId = getActiveCourseId();
    var sessionToken = getAdminSessionToken();
    if (!courseId || !sessionToken || state.renewalRequestsLoading) return;
    if (!(options && options.refresh) && state.renewalRequestsLoaded && state.renewalRequestsCourseId === courseId) return;
    state.renewalRequestsLoading = true;
    state.renewalRequestsError = null;
    renderRenewalRequests();
    try {
      var config = getConfig();
      var response = await window.fetch(config.supabaseUrl + "/functions/v1/get-renewal-requests", {
        method: "POST",
        headers: Object.assign({
          "Content-Type": "application/json",
          "apikey": config.supabaseAnonKey,
          "Authorization": "Bearer " + config.supabaseAnonKey
        }, getAdminSessionHeaders()),
        body: JSON.stringify({ course_id: courseId, status: null, limit: 100, offset: 0 })
      });
      if (response.status === 401) {
        clearAdminSession();
        window.location.href = "admin.html";
        return;
      }
      var result;
      try { result = await response.json(); } catch (parseError) { throw new Error(RENEWAL_FALLBACK_ERROR); }
      if (!response.ok || !result || result.ok !== true || !Array.isArray(result.requests)) {
        throw new Error(result && typeof result.error === "string" ? result.error : RENEWAL_FALLBACK_ERROR);
      }
      state.renewalRequests = result.requests;
      state.renewalRequestsLoaded = true;
      state.renewalRequestsCourseId = courseId;
    } catch (error) {
      state.renewalRequestsError = error && error.message ? error.message : RENEWAL_FALLBACK_ERROR;
    } finally {
      state.renewalRequestsLoading = false;
      renderRenewalRequests();
    }
  }

  var RENEWAL_SETTINGS_LOAD_ERROR = "Не удалось загрузить настройки продления. Попробуйте ещё раз.";
  var RENEWAL_SETTINGS_SAVE_ERROR = "Не удалось сохранить настройки продления. Попробуйте ещё раз.";

  function minorUnitsToPriceInput(value) {
    var digits = String(value == null ? 0 : value);
    if (!/^\d+$/.test(digits)) return "0";
    digits = digits.replace(/^0+(?=\d)/, "");
    if (digits.length < 3) digits = digits.padStart(3, "0");
    var fraction = digits.slice(-2).replace(/0+$/, "");
    return digits.slice(0, -2) + (fraction ? "," + fraction : "");
  }

  function priceInputToMinorUnits(value) {
    var normalized = String(value == null ? "" : value).trim().replace(",", ".");
    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
    var parts = normalized.split(".");
    var minorText = parts[0].replace(/^0+(?=\d)/, "") + (parts[1] || "").padEnd(2, "0");
    var minor;
    try { minor = BigInt(minorText); } catch (error) { return null; }
    if (minor > 1000000000000n) return null;
    return Number(minor);
  }

  function normalizeRenewalSettings(settings) {
    return {
      renewal_enabled: Boolean(settings && settings.renewal_enabled),
      show_before_days: Number.isInteger(settings && settings.show_before_days) ? settings.show_before_days : 0,
      support_url: settings && typeof settings.support_url === "string" ? settings.support_url : "",
      support_label: settings && typeof settings.support_label === "string" ? settings.support_label : "Связаться с поддержкой",
      options: Array.isArray(settings && settings.options) ? settings.options.slice(0, 2).map(function (option) {
        return {
          title: typeof option.title === "string" ? option.title : "",
          days_to_add: option.days_to_add == null ? "" : String(option.days_to_add),
          price: minorUnitsToPriceInput(option.price_minor),
          currency: typeof option.currency === "string" ? option.currency.toUpperCase() : "RUB",
          description: typeof option.description === "string" ? option.description : "",
          payment_url: typeof option.payment_url === "string" ? option.payment_url : ""
        };
      }) : []
    };
  }

  function renderRenewalSettings() {
    var stateNode = document.getElementById("renewalSettingsState");
    var form = document.getElementById("renewalSettingsForm");
    if (!stateNode || !form) return;
    if (state.renewalSettingsLoading) {
      stateNode.textContent = "Загрузка настроек…"; stateNode.hidden = false; form.hidden = true; return;
    }
    if (state.renewalSettingsError) {
      stateNode.innerHTML = '<p>' + escapeHtml(state.renewalSettingsError) + '</p><button class="admin-btn-ghost" type="button" data-renewal-settings-retry>Попробовать ещё раз</button>';
      stateNode.hidden = false; form.hidden = true; return;
    }
    if (!state.renewalSettings) { form.hidden = true; return; }
    stateNode.hidden = true; form.hidden = false;
    document.getElementById("renewalEnabledInput").checked = state.renewalSettings.renewal_enabled;
    document.getElementById("renewalShowBeforeDaysInput").value = state.renewalSettings.show_before_days;
    document.getElementById("renewalSupportLabelInput").value = state.renewalSettings.support_label;
    document.getElementById("renewalSupportUrlInput").value = state.renewalSettings.support_url;
    var list = document.getElementById("renewalOptionsList");
    list.innerHTML = state.renewalSettings.options.map(function (option, index) {
      return '<article class="admin-renewal-option" data-renewal-option-index="' + index + '">' +
        '<div class="admin-renewal-option__header"><h4>Тариф №' + (index + 1) + '</h4><button class="btn btn-danger-outline" type="button" data-remove-renewal-option="' + index + '">Удалить тариф</button></div>' +
        '<div class="admin-renewal-option-grid">' +
        '<label>Название тарифа<input data-option-field="title" type="text" minlength="1" maxlength="120" required value="' + escapeAttr(option.title) + '"></label>' +
        '<label>Количество дней<input data-option-field="days_to_add" type="number" min="1" max="3650" step="1" required value="' + escapeAttr(option.days_to_add) + '"></label>' +
        '<label>Стоимость<input data-option-field="price" type="text" inputmode="decimal" required placeholder="990" value="' + escapeAttr(option.price) + '"></label>' +
        '<label>Валюта<input data-option-field="currency" type="text" minlength="3" maxlength="3" required value="' + escapeAttr(option.currency) + '"></label>' +
        '<label class="admin-renewal-wide-field">Описание<textarea data-option-field="description" maxlength="2000">' + escapeHtml(option.description) + '</textarea></label>' +
        '<label class="admin-renewal-wide-field">Ссылка оплаты<input data-option-field="payment_url" type="url" minlength="1" maxlength="2000" required value="' + escapeAttr(option.payment_url) + '"></label>' +
        '</div></article>';
    }).join("");
    document.getElementById("addRenewalOptionBtn").disabled = state.renewalSettings.options.length >= 2 || state.renewalSettingsSaving;
    var saveButton = document.getElementById("saveRenewalSettingsBtn");
    saveButton.disabled = state.renewalSettingsSaving;
    saveButton.textContent = state.renewalSettingsSaving ? "Сохранение…" : "Сохранить настройки";
  }

  async function loadRenewalSettings() {
    var courseId = getActiveCourseId();
    if (!courseId || !getAdminSessionToken() || state.renewalSettingsLoading) return;
    if (state.renewalSettingsCourseId !== courseId) {
      state.renewalSettings = null; state.renewalSettingsLoaded = false; state.renewalSettingsError = null;
    }
    if (state.renewalSettingsLoaded) { renderRenewalSettings(); return; }
    state.renewalSettingsLoading = true; state.renewalSettingsError = null; state.renewalSettingsCourseId = courseId;
    renderRenewalSettings();
    try {
      var config = getConfig();
      var response = await window.fetch(config.supabaseUrl + "/functions/v1/get-course-renewal-settings", {
        method: "POST", headers: Object.assign({ "Content-Type": "application/json", apikey: config.supabaseAnonKey, Authorization: "Bearer " + config.supabaseAnonKey }, getAdminSessionHeaders()),
        body: JSON.stringify({ course_id: courseId })
      });
      if (response.status === 401) { clearAdminSession(); window.location.href = "admin.html"; return; }
      var result;
      try { result = await response.json(); } catch (error) { throw new Error(RENEWAL_SETTINGS_LOAD_ERROR); }
      if (!response.ok || !result || result.ok !== true || !result.settings) throw new Error(result && typeof result.error === "string" ? result.error : RENEWAL_SETTINGS_LOAD_ERROR);
      if (getActiveCourseId() !== courseId) return;
      state.renewalSettings = normalizeRenewalSettings(result.settings); state.renewalSettingsLoaded = true;
    } catch (error) {
      state.renewalSettingsError = error && error.message ? error.message : RENEWAL_SETTINGS_LOAD_ERROR;
    } finally { state.renewalSettingsLoading = false; renderRenewalSettings(); }
  }

  function readRenewalSettingsPayload() {
    var form = document.getElementById("renewalSettingsForm");
    if (!form.reportValidity()) return null;
    var showBeforeDays = Number(document.getElementById("renewalShowBeforeDaysInput").value);
    var supportLabel = document.getElementById("renewalSupportLabelInput").value.trim();
    var supportUrl = document.getElementById("renewalSupportUrlInput").value.trim();
    if (!Number.isInteger(showBeforeDays) || showBeforeDays < 0 || showBeforeDays > 365 || !supportLabel || supportLabel.length > 120 || supportUrl.length > 2000) { showAdminNotice("Проверьте общие настройки", "error"); return null; }
    var options = [];
    var cards = form.querySelectorAll("[data-renewal-option-index]");
    for (var index = 0; index < cards.length; index += 1) {
      var card = cards[index];
      var value = function (field) { return card.querySelector('[data-option-field="' + field + '"]').value.trim(); };
      var title = value("title"), days = Number(value("days_to_add")), priceMinor = priceInputToMinorUnits(value("price"));
      var currency = value("currency").toUpperCase(), description = value("description"), paymentUrl = value("payment_url");
      if (!title || title.length > 120 || !Number.isInteger(days) || days < 1 || days > 3650 || priceMinor === null || currency.length !== 3 || description.length > 2000 || !paymentUrl || paymentUrl.length > 2000) { showAdminNotice("Проверьте поля тарифа №" + (index + 1), "error"); return null; }
      options.push({ title: title, days_to_add: days, price_minor: priceMinor, currency: currency, description: description || null, payment_url: paymentUrl, sort_order: index + 1 });
    }
    var enabled = document.getElementById("renewalEnabledInput").checked;
    if (enabled && !options.length) { showAdminNotice("Добавьте хотя бы один тариф для включённого продления", "error"); return null; }
    return { course_id: getActiveCourseId(), renewal_enabled: enabled, show_before_days: showBeforeDays, support_url: supportUrl || null, support_label: supportLabel, options: options };
  }

  function captureRenewalSettingsDraft() {
    if (!state.renewalSettings) return;
    state.renewalSettings.renewal_enabled = document.getElementById("renewalEnabledInput").checked;
    state.renewalSettings.show_before_days = document.getElementById("renewalShowBeforeDaysInput").value;
    state.renewalSettings.support_label = document.getElementById("renewalSupportLabelInput").value;
    state.renewalSettings.support_url = document.getElementById("renewalSupportUrlInput").value;
    state.renewalSettings.options = Array.prototype.map.call(document.querySelectorAll("[data-renewal-option-index]"), function (card) {
      var value = function (field) { return card.querySelector('[data-option-field="' + field + '"]').value; };
      return { title: value("title"), days_to_add: value("days_to_add"), price: value("price"), currency: value("currency"), description: value("description"), payment_url: value("payment_url") };
    });
  }

  async function saveRenewalSettings() {
    if (state.renewalSettingsSaving) return;
    var payload = readRenewalSettingsPayload();
    if (!payload) return;
    captureRenewalSettingsDraft();
    state.renewalSettingsSaving = true; renderRenewalSettings();
    try {
      var config = getConfig();
      var response = await window.fetch(config.supabaseUrl + "/functions/v1/save-course-renewal-settings", { method: "POST", headers: Object.assign({ "Content-Type": "application/json", apikey: config.supabaseAnonKey, Authorization: "Bearer " + config.supabaseAnonKey }, getAdminSessionHeaders()), body: JSON.stringify(payload) });
      if (response.status === 401) { clearAdminSession(); window.location.href = "admin.html"; return; }
      var result;
      try { result = await response.json(); } catch (error) { throw new Error(RENEWAL_SETTINGS_SAVE_ERROR); }
      if (!response.ok || !result || result.ok !== true || !result.settings) throw new Error(result && typeof result.error === "string" ? result.error : RENEWAL_SETTINGS_SAVE_ERROR);
      state.renewalSettings = normalizeRenewalSettings(result.settings); state.renewalSettingsLoaded = true;
      showAdminNotice("Настройки продления сохранены");
    } catch (error) { showAdminNotice(error && error.message ? error.message : RENEWAL_SETTINGS_SAVE_ERROR, "error"); }
    finally { state.renewalSettingsSaving = false; renderRenewalSettings(); }
  }

  function getStudentAccessState(student) {
    var productUser = student && student.productUser ? student.productUser : student || {};
    var status = String(productUser.status || "").toLowerCase();
    var expiresAt = productUser.access_expires_at ? new Date(productUser.access_expires_at) : null;
    var isExpiredByDate = expiresAt instanceof Date && !Number.isNaN(expiresAt.getTime()) && expiresAt.getTime() < Date.now();

    if (status === "blocked") return "blocked";
    if (status === "expired" || isExpiredByDate) return "expired";
    if (status === "completed") return "completed";
    if (status === "active") return "active";
    return status || "unknown";
  }

  function getStudentStatusLabel(student) {
    var stateName = getStudentAccessState(student);
    var labels = {
      active: "Активен",
      expired: "Истёк доступ",
      blocked: "Заблокирован",
      completed: "Завершил"
    };
    return labels[stateName] || stateName || "—";
  }

  function formatStudentDate(value) {
    if (!value) return "—";
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
  }

  function formatStudentDetailDate(value) {
    if (!value) return "—";
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
  }


  function normalizeAccessDateInput(value) {
    if (!value) return "";
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    var year = date.getFullYear();
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function getStudentAccessOriginal(student) {
    var productUser = student && student.productUser ? student.productUser : {};
    return {
      isOpen: String(productUser.status || "").toLowerCase() !== "blocked",
      date: normalizeAccessDateInput(productUser.access_expires_at)
    };
  }

  function getStudentAccessDraft(student) {
    var key = getStudentKey(student);
    var original = getStudentAccessOriginal(student);
    var draft = key && state.studentAccessDrafts ? state.studentAccessDrafts[key] : null;
    if (!draft) return { isOpen: original.isOpen, date: original.date, dirty: false, saving: false, message: "", error: "" };
    return {
      isOpen: typeof draft.isOpen === "boolean" ? draft.isOpen : original.isOpen,
      date: typeof draft.date === "string" ? draft.date : original.date,
      dirty: Boolean(draft.dirty),
      saving: Boolean(draft.saving),
      message: draft.message || "",
      error: draft.error || ""
    };
  }

  function setStudentAccessDraft(studentKey, patch) {
    if (!studentKey) return;
    var student = (state.students || []).find(function (item) { return getStudentKey(item) === studentKey; });
    if (!student) return;
    var current = getStudentAccessDraft(student);
    var next = Object.assign({}, current, patch || {});
    var original = getStudentAccessOriginal(student);
    next.dirty = next.isOpen !== original.isOpen || next.date !== original.date;
    if (!next.dirty && !next.saving && !next.message && !next.error) {
      delete state.studentAccessDrafts[studentKey];
      return;
    }
    state.studentAccessDrafts[studentKey] = next;
  }

  function getAccessDateHint(dateValue) {
    if (!dateValue) return "Доступ без даты окончания";
    var selected = new Date(dateValue + "T23:59:59");
    if (Number.isNaN(selected.getTime())) return "Доступ без даты окончания";
    var now = new Date();
    var diffDays = Math.ceil((selected.getTime() - now.getTime()) / 86400000);
    if (diffDays >= 0) return "Осталось: " + diffDays + " " + getRussianDaysLabel(diffDays);
    var pastDays = Math.abs(diffDays);
    return "Истёк " + pastDays + " " + getRussianDaysLabel(pastDays) + " назад";
  }

  function getRussianDaysLabel(value) {
    var number = Math.abs(Number(value) || 0);
    var lastTwo = number % 100;
    var last = number % 10;
    if (lastTwo >= 11 && lastTwo <= 14) return "дней";
    if (last === 1) return "день";
    if (last >= 2 && last <= 4) return "дня";
    return "дней";
  }

  function serializeAccessExpiresAt(dateValue) {
    if (!dateValue) return null;
    var parts = String(dateValue).split("-").map(Number);
    if (parts.length !== 3 || parts.some(function (part) { return !Number.isFinite(part); })) return null;
    return new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999).toISOString();
  }

  function getStudentKey(student) {
    var productUser = student && student.productUser ? student.productUser : {};
    return String(productUser.id || productUser.webapp_user_id || "");
  }

  function getStudentDisplayName(student) {
    var productUser = student && student.productUser ? student.productUser : {};
    var webappUser = student && student.webappUser ? student.webappUser : {};
    return productUser.user_display_name || webappUser.display_name || [webappUser.first_name, webappUser.last_name].filter(Boolean).join(" ") || "—";
  }

  function getStudentUsername(student) {
    var webappUser = student && student.webappUser ? student.webappUser : {};
    return webappUser.username ? "@" + String(webappUser.username).replace(/^@/, "") : "—";
  }

  function getStudentPlatformLabel(student) {
    var webappUser = student && student.webappUser ? student.webappUser : {};
    return webappUser.platform || "—";
  }

  function mergeProductUserWithWebAppUser(productUser, webappUsersById) {
    var webappUser = webappUsersById[String(productUser.webapp_user_id)] || null;
    return { productUser: productUser, webappUser: webappUser };
  }

  async function loadCourseStudents(courseId) {
    var client = getClient();
    if (!client) throw new Error("Supabase client not initialized");
    if (!courseId) throw new Error("Курс не выбран");

    state.studentsLoading = true;
    state.studentsError = null;
    state.studentsLoaded = false;
    state.studentsPage = 1;
    state.studentAccessDrafts = {};
    renderStudentsSection();

    try {
      var productResult = await client
        .from("product_users")
        .select("id,course_id,webapp_user_id,user_display_name,status,access_started_at,access_expires_at,created_at,updated_at,last_seen_at,contact_first_name,contact_last_name,contact_phone,contact_email")
        .eq("course_id", courseId)
        .order("created_at", { ascending: false });

      if (productResult.error) throw productResult.error;

      var productUsers = productResult.data || [];
      var userIds = productUsers
        .map(function (student) { return student.webapp_user_id; })
        .filter(function (id, index, list) { return id && list.indexOf(id) === index; });
      var webappUsersById = {};

      if (userIds.length) {
        var usersResult = await client
          .from("webapp_users")
          .select("id,platform,platform_user_id,telegram_id,vk_id,max_id,first_name,last_name,username,display_name,avatar_url,last_seen_at")
          .in("id", userIds);

        if (usersResult.error) throw usersResult.error;
        (usersResult.data || []).forEach(function (user) {
          webappUsersById[String(user.id)] = user;
        });
      }

      state.students = productUsers.map(function (productUser) {
        return mergeProductUserWithWebAppUser(productUser, webappUsersById);
      });
      state.studentsLoaded = true;
    } catch (error) {
      console.warn("Не удалось загрузить учеников курса", error);
      state.students = [];
      state.studentsError = "Не удалось загрузить учеников. Попробуйте обновить страницу.";
      state.studentsLoaded = true;
      throw error;
    } finally {
      state.studentsLoading = false;
      renderStudentsSection();
    }

    return state.students;
  }

  function getStudentSearchText(student) {
    var productUser = student.productUser || {};
    var webappUser = student.webappUser || {};
    return [
      productUser.user_display_name,
      webappUser.display_name,
      webappUser.username,
      webappUser.platform_user_id,
      webappUser.telegram_id,
      webappUser.vk_id,
      webappUser.max_id
    ].join(" ").toLowerCase();
  }

  function filterStudents(students) {
    var query = String(state.studentsSearch || "").trim().toLowerCase();
    var statusFilter = state.studentsStatusFilter || "all";
    return (students || []).filter(function (student) {
      var matchesSearch = !query || getStudentSearchText(student).indexOf(query) !== -1;
      var matchesStatus = statusFilter === "all" || getStudentAccessState(student) === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }

  function getStudentsCountLabel(count) {
    var value = Math.abs(Number(count) || 0);
    var lastTwo = value % 100;
    var last = value % 10;
    if (lastTwo >= 11 && lastTwo <= 14) return count + " учеников";
    if (last === 1) return count + " ученик";
    if (last >= 2 && last <= 4) return count + " ученика";
    return count + " учеников";
  }

  function renderStudentsMetrics(students) {
    var container = document.getElementById("studentsMetrics");
    var countBadge = document.getElementById("studentsCountBadge");
    if (countBadge) {
      countBadge.textContent = state.studentsLoading ? "Обновляется автоматически" : getStudentsCountLabel((students || []).length);
    }
    if (!container) return;
    var totals = { total: students.length, active: 0, expired: 0, blocked: 0 };
    students.forEach(function (student) {
      var accessState = getStudentAccessState(student);
      if (accessState === "active") totals.active += 1;
      if (accessState === "expired") totals.expired += 1;
      if (accessState === "blocked") totals.blocked += 1;
    });
    var cards = [
      ["Всего учеников", totals.total],
      ["Активных", totals.active],
      ["Доступ истёк", totals.expired],
      ["Заблокированных", totals.blocked]
    ];
    container.innerHTML = cards.map(function (card) {
      return '<article class="admin-students-metric"><span>' + escapeHtml(card[0]) + '</span><strong>' + escapeHtml(card[1]) + '</strong></article>';
    }).join("");
  }


  function getStudentFormsState(student) {
    var productUser = student && student.productUser ? student.productUser : {};
    var key = productUser.id ? String(productUser.id) : "";
    return state.studentFormAnswers[key] || { loading: false, loaded: false, error: null, forms: [], answersByFormId: {} };
  }

  function flattenFormAnswerValue(value, items) {
    if (Array.isArray(value)) {
      value.forEach(function (item) { if (String(item || "").trim()) items.push(String(item).trim()); });
      return;
    }
    if (value && typeof value === "object") {
      if (Array.isArray(value.selected)) {
        value.selected.forEach(function (item) { if (String(item || "").trim()) items.push(String(item).trim()); });
      }
      if (String(value.other || "").trim()) items.push(String(value.other).trim());
      return;
    }
    if (String(value || "").trim()) items.push(String(value).trim());
  }

  function getAnswerSummaryItems(answer) {
    var summary = answer && answer.summary;
    if (Array.isArray(summary)) {
      var arrayItems = [];
      summary.forEach(function (item) { flattenFormAnswerValue(item, arrayItems); });
      return arrayItems;
    }
    if (typeof summary === "string" && summary.trim()) {
      try {
        var parsed = JSON.parse(summary);
        if (Array.isArray(parsed)) {
          var parsedItems = [];
          parsed.forEach(function (item) { flattenFormAnswerValue(item, parsedItems); });
          return parsedItems;
        }
      } catch (error) {
        return [summary.trim()];
      }
      return [summary.trim()];
    }
    var answersJson = answer && answer.answers_json;
    if (typeof answersJson === "string") {
      try { answersJson = JSON.parse(answersJson); } catch (error) { answersJson = null; }
    }
    if (answersJson && typeof answersJson === "object") {
      var items = [];
      Object.keys(answersJson).forEach(function (key) { flattenFormAnswerValue(answersJson[key], items); });
      return items;
    }
    return [];
  }

  function StudentFormsSections(student) {
    var formsState = getStudentFormsState(student);
    if (formsState.loading || !formsState.loaded) {
      return '<article class="admin-student-details-section"><span class="admin-student-details-section-icon" aria-hidden="true">⌁</span><span><strong>Формы</strong><em>Загружаем ответы…</em></span></article>';
    }
    if (formsState.error) {
      return '<article class="admin-student-details-section"><span class="admin-student-details-section-icon" aria-hidden="true">⌁</span><span><strong>Формы</strong><em>Не удалось загрузить ответы</em></span></article>';
    }
    if (!formsState.forms.length) return '';
    return formsState.forms.map(function (form) {
      var answer = formsState.answersByFormId[String(form.id)] || null;
      var items = getAnswerSummaryItems(answer);
      var submittedAt = answer && (answer.submitted_at || answer.updated_at || answer.created_at);
      var body = answer
        ? (items.length ? '<ul>' + items.map(function (item) { return '<li>' + escapeHtml(item) + '</li>'; }).join("") + '</ul>' : '<em>Ответ сохранён</em>') + '<em>Заполнено: ' + escapeHtml(formatStudentDate(submittedAt)) + '</em>'
        : '<em>Пока не заполнена</em>';
      return '<article class="admin-student-details-section"><span class="admin-student-details-section-icon" aria-hidden="true">⌁</span><span><strong>' + escapeHtml(form.title || "Форма") + '</strong>' + body + '</span></article>';
    }).join("");
  }

  function StudentDetailsCard(student) {
    if (!student) return "";
    var productUser = student.productUser || {};
    var webappUser = student.webappUser || {};
    var name = getStudentDisplayName(student);
    var username = getStudentUsername(student);
    var platform = getStudentPlatformLabel(student);
    var avatarUrl = webappUser.avatar_url || "";
    var initials = name === "—" ? "?" : name.split(" ").filter(Boolean).slice(0, 2).map(function (part) { return part.charAt(0); }).join("").toUpperCase();
    var lastSeen = productUser.last_seen_at || webappUser.last_seen_at;
    var formSectionsHtml = StudentFormsSections(student);
    var contactFields = [
      ["Имя", productUser.contact_first_name],
      ["Фамилия", productUser.contact_last_name],
      ["Телефон", productUser.contact_phone],
      ["Email", productUser.contact_email]
    ];
    var sections = [
      ["✓", "Домашние задания", "Пока нет данных"],
      ["↗", "Аналитика", "Будет доступна позже"]
    ];
    return [
      '<article class="admin-student-details-panel" aria-label="Карточка ученика">',
      '<button class="admin-student-details-close" type="button" data-student-details-close aria-label="Закрыть карточку">×</button>',
      '<header class="admin-student-details-header">',
      '<div class="admin-student-details-avatar">' + (avatarUrl ? '<img src="' + escapeAttr(avatarUrl) + '" alt="">' : escapeHtml(initials)) + '</div>',
      '<div class="admin-student-details-title"><span>' + escapeHtml(platform) + '</span><h3>' + escapeHtml(name) + '</h3><p>' + escapeHtml(username) + '</p>',
      '<div class="admin-student-details-badges"><span class="admin-student-status admin-student-status--' + escapeAttr(getStudentAccessState(student)) + '">● ' + escapeHtml(getStudentStatusLabel(student)) + '</span>',
      homeworkPlanBadge({ product_user_id: productUser.id }),
      '</div></div>',
      '</header>',
      '<dl class="admin-student-details-dates">',
      '<div><dt>Первый вход</dt><dd>' + escapeHtml(formatStudentDetailDate(productUser.created_at)) + '</dd></div>',
      '<div><dt>Последний вход</dt><dd>' + escapeHtml(formatStudentDetailDate(lastSeen)) + '</dd></div>',
      '<div><dt>Доступ с</dt><dd>' + escapeHtml(formatStudentDetailDate(productUser.access_started_at)) + '</dd></div>',
      '<div><dt>Доступ до</dt><dd>' + escapeHtml(formatStudentDetailDate(productUser.access_expires_at)) + '</dd></div>',
      '</dl>',
      '<section class="admin-student-contact-details" aria-label="Контактные данные"><h4>Контактные данные</h4><dl>',
      contactFields.map(function (field) { return '<div><dt>' + escapeHtml(field[0]) + '</dt><dd>' + escapeHtml(String(field[1] || "").trim() || "Не указано") + '</dd></div>'; }).join(""),
      '</dl></section>',
      StudentAccessControl(student),
      '<div class="admin-student-details-sections">' + formSectionsHtml + sections.map(function (section) { return '<article class="admin-student-details-section"><span class="admin-student-details-section-icon" aria-hidden="true">' + escapeHtml(section[0]) + '</span><span><strong>' + escapeHtml(section[1]) + '</strong><em>' + escapeHtml(section[2]) + '</em></span></article>'; }).join("") + '</div>',
      '</article>'
    ].join("");
  }


  function StudentAccessControl(student) {
    var studentKey = getStudentKey(student);
    var draft = getStudentAccessDraft(student);
    var switchId = "student-access-switch-" + studentKey.replace(/[^a-zA-Z0-9_-]/g, "-");
    var dateId = "student-access-date-" + studentKey.replace(/[^a-zA-Z0-9_-]/g, "-");
    return [
      '<section class="admin-student-access-control" data-student-access-control data-student-key="' + escapeAttr(studentKey) + '">',
      '<div class="admin-student-access-control__head"><span>Управление доступом</span></div>',
      '<div class="admin-student-access-control__grid">',
      '<label class="admin-student-access-switch" for="' + escapeAttr(switchId) + '">',
      '<input id="' + escapeAttr(switchId) + '" type="checkbox" data-student-access-status' + (draft.isOpen ? ' checked' : '') + (draft.saving ? ' disabled' : '') + ' />',
      '<span class="admin-student-access-switch__track" aria-hidden="true"><span></span></span>',
      '<strong>' + escapeHtml(draft.isOpen ? "Доступ открыт" : "Доступ заблокирован") + '</strong>',
      '</label>',
      '<label class="admin-student-access-date" for="' + escapeAttr(dateId) + '">',
      '<span>Доступ до</span>',
      '<input id="' + escapeAttr(dateId) + '" type="date" data-student-access-date value="' + escapeAttr(draft.date) + '"' + (draft.saving ? ' disabled' : '') + ' />',
      '</label>',
      '</div>',
      '<p class="admin-student-access-hint">' + escapeHtml(getAccessDateHint(draft.date)) + (draft.date ? '' : ' · Без ограничения по дате') + '</p>',
      (draft.dirty || draft.saving ? '<div class="admin-student-access-actions"><button class="admin-btn-ghost" type="button" data-student-access-cancel' + (draft.saving ? ' disabled' : '') + '>Отменить</button><button class="admin-btn-ghost admin-student-access-save" type="button" data-student-access-save' + (draft.saving ? ' disabled' : '') + '>' + (draft.saving ? 'Сохраняем…' : 'Сохранить') + '</button></div>' : ''),
      (draft.message || draft.error ? '<p class="admin-student-access-message' + (draft.error ? ' is-error' : ' is-success') + '">' + escapeHtml(draft.error || draft.message) + '</p>' : ''),
      '</section>'
    ].join("");
  }

  async function saveStudentAccess(studentKey) {
    var client = getClient();
    var courseId = getActiveCourseId();
    var student = (state.students || []).find(function (item) { return getStudentKey(item) === studentKey; });
    if (!client || !courseId || !student || !student.productUser || !student.productUser.id) return;
    var draft = getStudentAccessDraft(student);
    setStudentAccessDraft(studentKey, { saving: true, message: "", error: "" });
    renderStudentsSection();
    var payload = {
      status: draft.isOpen ? "active" : "blocked",
      access_expires_at: serializeAccessExpiresAt(draft.date),
      updated_at: new Date().toISOString()
    };
    try {
      var result = await client
        .from("product_users")
        .update(payload)
        .eq("id", student.productUser.id)
        .eq("course_id", courseId)
        .select("id,course_id,webapp_user_id,user_display_name,status,access_started_at,access_expires_at,created_at,updated_at,last_seen_at,contact_first_name,contact_last_name,contact_phone,contact_email")
        .maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) throw new Error("Запись ученика не найдена в текущем курсе.");
      student.productUser = result.data;
      state.studentAccessDrafts[studentKey] = { isOpen: payload.status !== "blocked", date: normalizeAccessDateInput(payload.access_expires_at), dirty: false, saving: false, message: "Изменения сохранены", error: "" };
      renderStudentsSection();
    } catch (error) {
      console.warn("Не удалось сохранить доступ ученика", error);
      setStudentAccessDraft(studentKey, { saving: false, error: "Не удалось сохранить изменения. Попробуйте ещё раз.", message: "" });
      renderStudentsSection();
    }
  }

  async function loadStudentFormAnswers(student) {
    var client = getClient();
    var courseId = getActiveCourseId();
    var productUser = student && student.productUser ? student.productUser : {};
    var productUserId = productUser.id;
    if (!client || !courseId || !productUserId) return;
    var key = String(productUserId);
    state.studentFormAnswers[key] = { loading: true, loaded: false, error: null, forms: [], answersByFormId: {} };
    renderStudentsSection();
    try {
      var formsResult = await client
        .from("course_forms")
        .select("*")
        .eq("course_id", courseId)
        .eq("is_enabled", true)
        .order("sort_order", { ascending: true });
      if (formsResult.error) throw formsResult.error;
      var forms = formsResult.data || [];
      var answersByFormId = {};
      if (forms.length) {
        var answersResult = await client
          .from("course_form_answers")
          .select("*")
          .eq("course_id", courseId)
          .eq("product_user_id", productUserId);
        if (answersResult.error) throw answersResult.error;
        (answersResult.data || []).forEach(function (answer) {
          if (answer && answer.form_id && !answersByFormId[String(answer.form_id)]) answersByFormId[String(answer.form_id)] = answer;
        });
      }
      state.studentFormAnswers[key] = { loading: false, loaded: true, error: null, forms: forms, answersByFormId: answersByFormId };
    } catch (error) {
      console.warn("Не удалось загрузить ответы форм ученика", error);
      state.studentFormAnswers[key] = { loading: false, loaded: true, error: error, forms: [], answersByFormId: {} };
    }
    renderStudentsSection();
  }

  function ensureSelectedStudentFormsLoaded() {
    if (!state.selectedStudentKey) return;
    var student = (state.students || []).find(function (item) { return getStudentKey(item) === state.selectedStudentKey; });
    var productUserId = student && student.productUser && student.productUser.id;
    if (!student || !productUserId) return;
    var existing = state.studentFormAnswers[String(productUserId)];
    if (!existing || (!existing.loading && !existing.loaded)) void loadStudentFormAnswers(student);
  }

  function syncStudentDetailsColumnSpan() {
    var cell = document.querySelector("#studentsTable .admin-student-details-row > td");
    if (cell && homeworkPlansEnabled()) {
      cell.colSpan = window.matchMedia("(max-width: 640px)").matches ? 3 : 8;
    }
  }

  function renderStudentsSection() {
    renderStudentsMetrics(state.students || []);
    var stateNode = document.getElementById("studentsState");
    var tableWrap = document.querySelector(".admin-students-table-wrap");
    var tbody = document.getElementById("studentsTableBody");
    if (!stateNode || !tableWrap || !tbody) return;

    var showPlans = homeworkPlansEnabled();
    var table = document.getElementById("studentsTable");
    var planColumn = document.getElementById("studentsPlanColumn");
    if (table) table.classList.toggle("admin-students-table--with-plans", showPlans);
    if (planColumn) {
      planColumn.hidden = !showPlans;
      if (showPlans) planColumn.textContent = window.MindCoreI18n.t("admin.students.plan");
    }
    var activeList = state.activeAdminTab === "students" && state.activeStudentsTab === "list";
    var pagination = document.getElementById("studentsPagination");
    if (pagination) pagination.hidden = true;

    if (state.studentsLoading) {
      if (activeList) queueStudentPagePlans([]);
      stateNode.textContent = "Загружаем учеников...";
      stateNode.hidden = false;
      tableWrap.hidden = true;
      tbody.innerHTML = "";
      state.selectedStudentKey = null;
      return;
    }

    if (state.studentsError) {
      if (activeList) queueStudentPagePlans([]);
      stateNode.textContent = state.studentsError;
      stateNode.hidden = false;
      tableWrap.hidden = true;
      tbody.innerHTML = "";
      state.selectedStudentKey = null;
      return;
    }

    var filteredStudents = filterStudents(state.students || []);
    if (!filteredStudents.length) {
      if (activeList) queueStudentPagePlans([]);
      stateNode.textContent = state.students.length ? "По выбранным условиям ученики не найдены." : "Пока нет учеников. Они появятся здесь после первого входа в WebApp.";
      stateNode.hidden = false;
      tableWrap.hidden = true;
      tbody.innerHTML = "";
      state.selectedStudentKey = null;
      return;
    }

    stateNode.hidden = true;
    tableWrap.hidden = false;
    var pageCount = Math.ceil(filteredStudents.length / STUDENTS_PAGE_SIZE);
    state.studentsPage = Math.max(1, Math.min(state.studentsPage, pageCount));
    var start = (state.studentsPage - 1) * STUDENTS_PAGE_SIZE;
    var visibleStudents = filteredStudents.slice(start, start + STUDENTS_PAGE_SIZE);
    if (pagination && pageCount > 1) {
      pagination.hidden = false;
      var t = window.MindCoreI18n.t;
      pagination.setAttribute("aria-label", t("admin.students.pagination"));
      document.getElementById("studentsPageLabel").textContent = t("admin.students.page", { page: state.studentsPage, total: pageCount });
      var previous = document.getElementById("studentsPagePrevious");
      var next = document.getElementById("studentsPageNext");
      previous.textContent = t("common.back");
      next.textContent = t("admin.students.nextPage");
      previous.disabled = state.studentsPage === 1;
      next.disabled = state.studentsPage === pageCount;
    }
    if (!visibleStudents.some(function (student) { return getStudentKey(student) === state.selectedStudentKey; })) state.selectedStudentKey = null;
    ensureSelectedStudentFormsLoaded();
    tbody.innerHTML = visibleStudents.map(function (student) {
      var productUser = student.productUser || {};
      var webappUser = student.webappUser || {};
      var name = getStudentDisplayName(student);
      var username = getStudentUsername(student);
      var lastSeen = productUser.last_seen_at || webappUser.last_seen_at;
      var studentKey = getStudentKey(student);
      var isSelected = studentKey === state.selectedStudentKey;
      var detailsId = 'student-details-' + studentKey.replace(/[^a-zA-Z0-9_-]/g, '-');
      return [
        '<tr class="admin-students-row' + (isSelected ? ' is-selected' : '') + '" data-student-key="' + escapeAttr(studentKey) + '" tabindex="0" aria-expanded="' + (isSelected ? 'true' : 'false') + '"' + (isSelected ? ' aria-controls="' + escapeAttr(detailsId) + '"' : '') + '>',
        '<td><span class="admin-student-row-title"><span class="admin-student-row-chevron" aria-hidden="true"><svg viewBox="0 0 16 16" focusable="false"><path d="M6 4l4 4-4 4" /></svg></span><strong>' + escapeHtml(name) + '</strong></span>' +
          (showPlans && username !== "—" ? '<span class="admin-student-row-mobile-username">' + escapeHtml(username) + '</span>' : '') + '</td>',
        '<td class="admin-students-secondary-column">' + escapeHtml(webappUser.platform || "—") + '</td>',
        '<td class="admin-students-username-column">' + escapeHtml(username) + '</td>',
        showPlans ? '<td class="admin-students-plan-cell">' + homeworkPlanBadge({ product_user_id: productUser.id }) + '</td>' : '',
        '<td><span class="admin-student-status admin-student-status--' + escapeAttr(getStudentAccessState(student)) + '">' + escapeHtml(getStudentStatusLabel(student)) + '</span></td>',
        '<td class="admin-students-secondary-column">' + escapeHtml(formatStudentDate(productUser.access_started_at)) + '</td>',
        '<td class="admin-students-secondary-column">' + escapeHtml(formatStudentDate(productUser.access_expires_at)) + '</td>',
        '<td class="admin-students-secondary-column">' + escapeHtml(formatStudentDate(lastSeen)) + '</td>',
        '</tr>',
        isSelected ? '<tr id="' + escapeAttr(detailsId) + '" class="admin-student-details-row"><td colspan="' + (showPlans ? 8 : 7) + '"><div class="admin-student-details-accordion">' + StudentDetailsCard(student) + '</div></td></tr>' : ''
      ].join("");
    }).join("");
    syncStudentDetailsColumnSpan();
    if (activeList) queueStudentPagePlans(visibleStudents);
  }

  function renderConnectionScreen() {
    var input = document.getElementById("telegramWebAppUrl");
    var buttonTitleInput = document.getElementById("telegramButtonTitle");
    var badge = document.getElementById("telegramConnectionBadge");
    if (input && !input.value) input.value = getTelegramWebAppUrl();
    if (buttonTitleInput && !buttonTitleInput.value.trim()) buttonTitleInput.value = "Открыть курс";
    if (badge) {
      badge.textContent = "Не подключен";
      badge.classList.remove("is-ready");
    }
    setTelegramStatus("", false);
  }

  async function loadTelegramIntegration() {
    var client = getClient();
    var config = getConfig();
    if (!client) return;

    var result = await client
      .from("course_integrations")
      .select("telegram_connected,telegram_bot_username,telegram_button_title,telegram_webapp_url")
      .eq("course_id", getActiveCourseId())
      .maybeSingle();

    if (result.error) {
      console.error(result.error);
      return;
    }

    var data = result.data;
    if (!data || !data.telegram_connected) return;

    var webAppInput = document.getElementById("telegramWebAppUrl");
    if (webAppInput) webAppInput.value = getTelegramWebAppUrl();

    var buttonTitleInput = document.getElementById("telegramButtonTitle");
    if (buttonTitleInput && data.telegram_button_title) buttonTitleInput.value = data.telegram_button_title;

    renderTelegramConnectedState(data);
  }

  function parseErrorMessage(value) {
    if (!value) return "";
    if (typeof value === "string") return value;

    if (typeof value.error === "string" && value.error.trim()) return value.error;
    if (typeof value.message === "string" && value.message.trim()) return value.message;

    return "";
  }

  async function getInvokeErrorMessage(response) {
    if (!response) return "";

    var dataErrorMessage = parseErrorMessage(response.data);
    if (dataErrorMessage) return dataErrorMessage;

    var errorMessage = parseErrorMessage(response.error);
    if (errorMessage && errorMessage !== "Edge Function returned a non-2xx status code") {
      return errorMessage;
    }

    var context = response.error && response.error.context;
    if (context && typeof context.json === "function") {
      try {
        var body = await context.json();
        var bodyMessage = parseErrorMessage(body);
        if (bodyMessage) return bodyMessage;
      } catch (parseError) {
        console.warn("Failed to parse error context body", parseError);
      }
    }

    if (errorMessage) return errorMessage;
    return "";
  }

  async function connectTelegram() {
    var client = getClient();
    var config = getConfig();
    if (!client) throw new Error("Supabase client not initialized");

    var tokenInput = document.getElementById("telegramBotToken");
    var titleInput = document.getElementById("telegramButtonTitle");
    var urlInput = document.getElementById("telegramWebAppUrl");
    var connectBtn = document.getElementById("connectTelegramBtn");

    var botToken = String((tokenInput && tokenInput.value) || "").trim();
    var buttonTitle = String((titleInput && titleInput.value) || "").trim() || "Открыть курс";
    var webappUrl = getTelegramWebAppUrl();
    if (urlInput) urlInput.value = webappUrl;

    if (!botToken) {
      setTelegramStatus("Введите Bot Token", true);
      return;
    }
    if (connectBtn) {
      connectBtn.disabled = true;
      connectBtn.textContent = "Подключаем...";
    }
    setTelegramStatus("", false);

    try {
      var response = await client.functions.invoke("connect-telegram", {
        body: {
          course_id: getActiveCourseId(),
          bot_token: botToken,
          button_title: buttonTitle,
          webapp_url: webappUrl
        }
      });

      if (response.error) {
        var invokeErrorMessage = await getInvokeErrorMessage(response);
        throw new Error(invokeErrorMessage || "Ошибка подключения Telegram");
      }

      var payload = response.data || {};
      if (!payload.ok) {
        throw new Error(payload.error || payload.message || "Ошибка подключения Telegram");
      }

      if (tokenInput) tokenInput.value = "";
      renderTelegramConnectedState({
        telegram_bot_username: payload.username,
        telegram_button_title: buttonTitle,
        telegram_webapp_url: webappUrl
      });
    } catch (error) {
      var message = error && error.message ? error.message : "Ошибка подключения Telegram";
      setTelegramStatus(message, true);
    } finally {
      if (connectBtn) {
        connectBtn.disabled = false;
        connectBtn.textContent = "Подключить Telegram";
      }
    }
  }
  function generateLessonId() {
    var randomSuffix = Math.random().toString(36).slice(2, 6);
    return "lesson_" + Date.now() + "_" + randomSuffix;
  }

  function cloneRecord(record, excludedKeys) {
    var next = Object.assign({}, record || {});
    (excludedKeys || []).forEach(function (key) {
      delete next[key];
    });
    return next;
  }

  function escapeRegExp(value) {
    return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function getDuplicateTitle(baseTitle, existingTitles) {
    var cleanBaseTitle = String(baseTitle || "").trim();
    if (!cleanBaseTitle) return "Урок (копия)";

    var escaped = escapeRegExp(cleanBaseTitle);
    var copyPattern = new RegExp("^" + escaped + " \\(копия(?: (\\d+))?\\)$");
    var hasFirstCopy = false;
    var maxCopyIndex = 1;

    (existingTitles || []).forEach(function (title) {
      var value = String(title || "").trim();
      if (!value) return;

      if (value === cleanBaseTitle + " (копия)") {
        hasFirstCopy = true;
        maxCopyIndex = Math.max(maxCopyIndex, 1);
        return;
      }

      var match = value.match(copyPattern);
      if (!match) return;
      hasFirstCopy = true;
      var index = Number(match[1]);
      if (Number.isFinite(index) && index > maxCopyIndex) {
        maxCopyIndex = index;
      }
    });

    if (!hasFirstCopy) {
      return cleanBaseTitle + " (копия)";
    }

    return cleanBaseTitle + " (копия " + (maxCopyIndex + 1) + ")";
  }

  function getConfig() {
    return window.APP_CONFIG || {};
  }

  function getActiveCourseId() {
    var params = new URLSearchParams(window.location.search);
    var shortCourseId = params.get("c") || "";
    return params.get("course")
      || (/^\d+$/.test(shortCourseId) ? "course_" + shortCourseId : null)
      || getConfig().courseId;
  }

  function getClient() {
    return window.getSupabaseClient();
  }

  function getCurrentAccountId() {
    if (!currentAccountId) throw new Error("Аккаунт не инициализирован");
    return currentAccountId;
  }

  function getCurrentTariffLimit() {
    var tariff = currentAccount && currentAccount.tariff ? currentAccount.tariff : "trial";
    return TARIFF_LIMITS[tariff] || TARIFF_LIMITS.trial;
  }

  function hasCourseInUrl() {
    var params = new URLSearchParams(window.location.search);
    return Boolean(params.get("course") || /^\d+$/.test(params.get("c") || ""));
  }

  function generateCourseId(value) {
    var normalized = String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (normalized) return normalized;
    return "course_" + Date.now();
  }

  function getBasePath() {
    var pathname = window.location.pathname || "/admin.html";
    var basePath = pathname.replace(/[^/]*$/, "");
    return basePath || "/";
  }

  function buildCourseAdminUrl(courseId) {
    return getBasePath() + "admin.html?course=" + encodeURIComponent(courseId);
  }

  function buildStudentCourseUrl(courseId) {
    return (window.location.origin || "") + getBasePath() + "index.html?course=" + encodeURIComponent(courseId);
  }

  function getCourseStatusLabel(status) {
    var statusMap = {
      active: "Активен",
      trial: "Пробный период",
      blocked: "Отключён",
      disabled: "Отключён",
      draft: "Черновик"
    };
    var key = String(status || "").toLowerCase();
    return statusMap[key] || "Активен";
  }

  async function fetchMyCourses() {
    var client = getClient();
    var result = await client
      .from("courses")
      .select("*")
      .eq("account_id", getCurrentAccountId())
      .order("created_at", { ascending: false });
    if (result.error) throw result.error;
    return result.data || [];
  }

  function resolveCoursePrimaryId(course) {
    return course && (course.course_id || course.id);
  }

  function renderMyCourses(courses) {
    var list = document.getElementById("coursesList");
    if (!list) return;
    if (!courses.length) {
      list.innerHTML = '<div class="admin-empty">Курсов пока нет. Создайте первый курс.</div>';
      return;
    }
    list.innerHTML = courses.map(function (course) {
      var primaryId = resolveCoursePrimaryId(course);
      return [
        '<article class="admin-course-card">',
        '<div class="admin-course-card__head">',
        '<h3>' + escapeHtml(course.title || "Без названия") + '</h3>',
        '<span class="admin-course-card__status">' + escapeHtml(getCourseStatusLabel(course.status)) + '</span>',
        '</div>',
        '<div class="admin-course-card__actions">',
        '<a class="btn btn-primary" href="' + buildCourseAdminUrl(primaryId) + '">Открыть</a>',
        '</div>',
        '</article>'
      ].join("");
    }).join("");
  }

  function renderTariffLimitState(courses) {
    var list = Array.isArray(courses) ? courses : [];
    var limit = getCurrentTariffLimit();
    var badge = document.getElementById("tariffBadge");
    var createBtn = document.getElementById("createCourseBtn");
    var notice = document.getElementById("tariffLimitNotice");
    var isLimitReached = list.length >= limit.courses;

    if (badge) badge.textContent = "Тариф: " + limit.label;
    if (createBtn) createBtn.disabled = isLimitReached;
    if (notice) {
      notice.hidden = !isLimitReached;
      notice.innerHTML = isLimitReached
        ? [
            "<strong>Вы достигли лимита тарифа</strong>",
            "<div>На вашем тарифе доступно курсов: " + limit.courses + ".</div>",
            "<div>Чтобы расширить лимит, активируйте более высокий тариф.</div>",
            '<a class="btn btn-primary" href="' + ACTIVATION_BOT_URL + '" target="_blank" rel="noopener noreferrer">Активировать доступ</a>'
          ].join("")
        : "";
    }
  }

  function showTariffLimitMessage(message) {
    var answer = window.confirm(message + "\n\nНаписать в Telegram для активации доступа?");
    if (answer) {
      window.open(ACTIVATION_BOT_URL, "_blank", "noopener,noreferrer");
    }
  }

  async function createCourseFromPrompt() {
    var client = getClient();
    var limit = getCurrentTariffLimit();
    var courses = await fetchMyCourses();
    if (courses.length >= limit.courses) {
      alert("На вашем тарифе доступно курсов: " + limit.courses + ". Активируйте более высокий тариф.");
      return;
    }
    var title = window.prompt("Название курса");
    if (!title || !title.trim()) return;
    var courseId = generateCourseId(title.trim());
    // TODO: enforce tariff course limits by account.tariff later
    var insertResult = await client
      .from("courses")
      .insert({
        account_id: getCurrentAccountId(),
        course_id: courseId,
        title: title.trim(),
        status: "active"
      })
      .select("*")
      .single();
    if (insertResult.error) throw insertResult.error;
    var courseRow = insertResult.data || {};
    var actualCourseId = resolveCoursePrimaryId(courseRow) || courseId;

    var settingsResult = await client
      .from("course_settings")
      .upsert({
        course_id: actualCourseId,
        theme_id: "dark_premium"
      }, { onConflict: "course_id" });
    if (settingsResult.error) throw settingsResult.error;

    var lessonResult = await client
      .from("lessons")
      .insert({
        lesson_id: "lesson_" + Date.now(),
        course_id: actualCourseId,
        title: "Новый модуль",
        subtitle: "",
        day_number: 1
      });
    if (lessonResult.error) throw lessonResult.error;

    try {
      window.localStorage.setItem("admin_active_tab", "appearance");
    } catch (error) {}
    window.location.href = buildCourseAdminUrl(actualCourseId);
  }

  async function initCoursesDashboard() {
    showCoursesDashboard();
    var courses = await fetchMyCourses();
    renderTariffLimitState(courses);
    renderMyCourses(courses);

    var createBtn = document.getElementById("createCourseBtn");
    if (createBtn) {
      createBtn.addEventListener("click", async function () {
        try {
          await createCourseFromPrompt();
        } catch (error) {
          alert(error.message || "Ошибка создания курса");
        }
      });
    }

  }

  function hideAllAdminScreens() {
    var authGate = document.getElementById("adminAuthGate");
    var dashboard = document.getElementById("coursesDashboard");
    var layout = document.querySelector(".admin-layout");
    if (authGate) authGate.hidden = true;
    if (dashboard) dashboard.hidden = true;
    if (layout) layout.hidden = true;
  }

  function showAuthGate() {
    hideAllAdminScreens();
    var authGate = document.getElementById("adminAuthGate");
    if (authGate) authGate.hidden = false;
  }

  function showCoursesDashboard() {
    hideAllAdminScreens();
    var dashboard = document.getElementById("coursesDashboard");
    if (dashboard) dashboard.hidden = false;
  }

  function showCourseEditor() {
    hideAllAdminScreens();
    var layout = document.querySelector(".admin-layout");
    if (layout) layout.hidden = false;
  }

  function showAdminError(message) {
    hideAllAdminScreens();
    var root = document.body;
    if (!root) return;

    var existing = document.getElementById("adminErrorScreen");
    if (existing) existing.remove();

    var section = document.createElement("section");
    section.id = "adminErrorScreen";
    section.className = "admin-courses-dashboard";
    section.innerHTML = [
      '<div class="admin-courses-dashboard__inner">',
      "<h1>Не удалось загрузить кабинет</h1>",
      '<p class="admin-hint">' + escapeHtml(message || "Ошибка загрузки админки") + "</p>",
      '<a class="btn btn-primary" href="admin.html">Вернуться в кабинет</a>',
      "</div>"
    ].join("");
    root.appendChild(section);
  }

  var LOCAL_ACCOUNT_ID_KEY = "mindcore_account_id";
  var LOCAL_ACCOUNT_LOGIN_KEY = "mindcore_account_login";
  var ADMIN_ACCOUNT_KEY = "mindcore_admin_account";
  var ADMIN_SESSION_TOKEN_KEY = "mindcore_admin_session_token";
  var ADMIN_SESSION_EXPIRES_AT_KEY = "mindcore_admin_session_expires_at";
  var LOGIN_NETWORK_ERROR_MESSAGE = "Не удалось выполнить вход. Проверьте подключение и попробуйте снова.";

  function getAdminSessionToken() {
    try {
      return window.localStorage.getItem(ADMIN_SESSION_TOKEN_KEY) || null;
    } catch (error) {
      return null;
    }
  }

  function getAdminSessionHeaders() {
    var sessionToken = getAdminSessionToken();
    return sessionToken ? { "X-Admin-Session": sessionToken } : {};
  }

  function clearAdminSession() {
    if (state.homeworkSelectedSubmissionId) closeHomeworkReviewDetail();
    configureHomeworkPlans(null, false);
    refreshHomeworkPlanBadges();
    try {
      window.localStorage.removeItem(ADMIN_SESSION_TOKEN_KEY);
      window.localStorage.removeItem(ADMIN_SESSION_EXPIRES_AT_KEY);
      window.localStorage.removeItem(ADMIN_ACCOUNT_KEY);
      // Remove legacy keys so an old account ID can never restore authorization.
      window.localStorage.removeItem(LOCAL_ACCOUNT_ID_KEY);
      window.localStorage.removeItem(LOCAL_ACCOUNT_LOGIN_KEY);
    } catch (error) {}
    currentAccountId = null;
    currentAccount = null;
  }

  function storeAdminSession(account, session) {
    clearAdminSession();
    try {
      window.localStorage.setItem(ADMIN_ACCOUNT_KEY, JSON.stringify(account));
      window.localStorage.setItem(ADMIN_SESSION_TOKEN_KEY, session.token);
      window.localStorage.setItem(ADMIN_SESSION_EXPIRES_AT_KEY, session.expires_at);
    } catch (error) {
      clearAdminSession();
      throw error;
    }
  }

  function getStoredAccount() {
    var token = getAdminSessionToken();
    var expiresAt;
    var accountJson;
    try {
      expiresAt = window.localStorage.getItem(ADMIN_SESSION_EXPIRES_AT_KEY);
      accountJson = window.localStorage.getItem(ADMIN_ACCOUNT_KEY);
    } catch (error) {
      clearAdminSession();
      return null;
    }

    var expiresAtTime = Date.parse(expiresAt || "");
    if (!token || !accountJson || !Number.isFinite(expiresAtTime) || expiresAtTime <= Date.now()) {
      clearAdminSession();
      return null;
    }

    try {
      var account = JSON.parse(accountJson);
      if (!account || typeof account !== "object" || !account.id) throw new Error("Invalid stored account");
      return account;
    } catch (error) {
      clearAdminSession();
      return null;
    }
  }

  function setAuthStatus(message, isError) {
    var statusNode = document.getElementById("authLoginStatusText");
    if (!statusNode) return;
    statusNode.textContent = message || "";
    statusNode.hidden = !message;
    statusNode.classList.toggle("is-error", Boolean(isError));
  }

  function bindLoginForm() {
    var submitBtn = document.getElementById("authLoginSubmitBtn");
    var loginInput = document.getElementById("authLoginInput");
    var passwordInput = document.getElementById("authPasswordInput");
    if (!submitBtn || !loginInput || !passwordInput) return;

    async function handleLogin() {
      var login = String(loginInput.value || "").trim();
      var password = String(passwordInput.value || "");
      if (!login || !password) {
        setAuthStatus("Введите логин и пароль", true);
        return;
      }
      submitBtn.disabled = true;
      setAuthStatus("", false);
      try {
        var config = getConfig();
        var response = await window.fetch(config.supabaseUrl + "/functions/v1/admin-login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": config.supabaseAnonKey,
            "Authorization": "Bearer " + config.supabaseAnonKey
          },
          body: JSON.stringify({ login: login, password: password })
        });
        var result;
        try {
          result = await response.json();
        } catch (parseError) {
          setAuthStatus(LOGIN_NETWORK_ERROR_MESSAGE, true);
          return;
        }

        if (!response.ok || !result || result.ok !== true) {
          setAuthStatus(result && typeof result.error === "string" ? result.error : LOGIN_NETWORK_ERROR_MESSAGE, true);
          return;
        }
        if (!result.account || !result.account.id || !result.session || !result.session.token || !result.session.expires_at) {
          setAuthStatus(LOGIN_NETWORK_ERROR_MESSAGE, true);
          return;
        }

        var expiresAtTime = Date.parse(result.session.expires_at);
        if (!Number.isFinite(expiresAtTime) || expiresAtTime <= Date.now()) {
          setAuthStatus(LOGIN_NETWORK_ERROR_MESSAGE, true);
          return;
        }

        storeAdminSession(result.account, result.session);
        window.location.href = "admin.html" + window.location.search;
      } catch (error) {
        setAuthStatus(LOGIN_NETWORK_ERROR_MESSAGE, true);
      } finally {
        passwordInput.value = "";
        submitBtn.disabled = false;
      }
    }

    submitBtn.addEventListener("click", handleLogin);
    passwordInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter") handleLogin();
    });
  }

  async function verifyCourseAccess() {

    if (!hasCourseInUrl()) return;
    var client = getClient();
    var courseId = getActiveCourseId();
    var bySlug = await client.from("courses").select("account_id").eq("course_id", courseId).maybeSingle();
    if (bySlug.error) throw bySlug.error;
    var course = bySlug.data;
    if (!course) {
      var byId = await client.from("courses").select("account_id").eq("id", courseId).maybeSingle();
      if (byId.error) throw byId.error;
      course = byId.data;
    }
    if (!course || Number(course.account_id) !== Number(getCurrentAccountId())) {
      throw new Error("У вас нет доступа к этому курсу");
    }
  }

  function normalizeThemeId(themeId) {
    var value = String(themeId || "").trim();
    if (WEBAPP_THEME_IDS[value]) return value;
    return "dark_premium";
  }

  function getThemePresetById(themeId) {
    var normalizedThemeId = normalizeThemeId(themeId);
    for (var i = 0; i < WEBAPP_THEMES.length; i += 1) {
      if (WEBAPP_THEMES[i].id === normalizedThemeId) return WEBAPP_THEMES[i];
    }
    return null;
  }

  function applyThemeToLivePreview(theme) {
    currentPreviewTheme = theme || null;
    if (!currentPreviewTheme) return;
    console.log("[preview] sending theme", currentPreviewTheme);
    applyCurrentPreviewTheme();
  }

  function renderThemeCards() {
    var container = document.getElementById("themeCards");
    if (!container) return;

    container.innerHTML = WEBAPP_THEMES.map(function (theme) {
      var isActive = state.selectedThemeId === theme.id;
      return [
        '<article class="admin-theme-item' + (isActive ? ' is-active' : '') + '" data-theme-id="' + theme.id + '">',
        '<div class="admin-theme-preview ' + (theme.className || WEBAPP_THEME_IDS[theme.id]) + '">',
          '<div class="admin-theme-preview__screen">',
            '<div class="admin-theme-preview__header"></div>',
            '<div class="admin-theme-preview__progress-track"><span class="admin-theme-preview__progress"></span></div>',
            '<div class="admin-theme-preview__lesson">',
              '<div class="admin-theme-preview__lesson-title"></div>',
              '<div class="admin-theme-preview__lesson-subtitle"></div>',
            '</div>',
            '<div class="admin-theme-preview__cta">Открыть</div>',
          '</div>',
        '</div>',
        '<div class="admin-theme-title-row"><h3>' + escapeHtml(theme.name) + '</h3>' + (theme.badge ? '<span class="admin-theme-badge">' + escapeHtml(theme.badge) + '</span>' : '') + '</div>',
        '<p>' + escapeHtml(theme.description) + '</p>',
        isActive
          ? '<div class="admin-theme-status">Выбрано</div>'
          : '<button class="btn btn-primary admin-theme-choose-btn" type="button" data-theme-id="' + theme.id + '">Выбрать</button>',
        '</article>'
      ].join("");
    }).join("");
  }

  function renderThemeDirtyState() {
    var dirtyNode = document.getElementById("themeDirtyStatus");
    if (dirtyNode) dirtyNode.hidden = state.selectedThemeId === state.savedThemeId;
  }


  function getDefaultCourseAccessSettings() {
    return {
      access_control_enabled: false,
      access_duration_days: null,
      access_expired_title: "",
      access_expired_text: "",
      access_expired_button_text: "",
      access_expired_button_url: ""
    };
  }

  function normalizeCourseLanguage(language) {
    return language === "tr" ? "tr" : "ru";
  }

  function normalizeCourseStructure(courseStructure) {
    return courseStructure === "grouped" ? "grouped" : "classic";
  }

  function normalizeGroupLabelType(groupLabelType) {
    var allowed = ["auto", "week", "module", "section", "none"];
    return allowed.indexOf(groupLabelType) === -1 ? "auto" : groupLabelType;
  }

  async function fetchCourseStructure() {
    var result = await getClient().from("course_settings").select("course_structure, group_label_type").eq("course_id", getActiveCourseId()).maybeSingle();
    if (result.error) throw result.error;
    return {
      courseStructure: normalizeCourseStructure(result.data && result.data.course_structure),
      groupLabelType: normalizeGroupLabelType(result.data && result.data.group_label_type)
    };
  }

  function renderCourseStructure() {
    document.querySelectorAll('input[name="courseStructure"]').forEach(function (input) {
      input.checked = input.value === state.courseStructure;
    });
    var groupLabelTypeInput = document.getElementById("groupLabelTypeInput");
    if (groupLabelTypeInput) groupLabelTypeInput.value = state.groupLabelType;
    renderGroupLabelTypeVisibility(state.courseStructure);
    renderLessonGroupFields();
  }

  function renderGroupLabelTypeVisibility(courseStructure) {
    var field = document.getElementById("groupLabelTypeField");
    if (field) field.hidden = normalizeCourseStructure(courseStructure) !== "grouped";
  }

  async function saveCourseStructure() {
    var selected = document.querySelector('input[name="courseStructure"]:checked');
    var courseStructure = normalizeCourseStructure(selected && selected.value);
    var groupLabelTypeInput = document.getElementById("groupLabelTypeInput");
    var groupLabelType = normalizeGroupLabelType(groupLabelTypeInput && groupLabelTypeInput.value);
    var status = document.getElementById("courseStructureStatus");
    var result = await getClient().from("course_settings").update({ course_structure: courseStructure, group_label_type: groupLabelType }).eq("course_id", getActiveCourseId()).select("course_structure, group_label_type").maybeSingle();
    if (result.error) throw result.error;
    state.courseStructure = normalizeCourseStructure(result.data && result.data.course_structure);
    state.groupLabelType = normalizeGroupLabelType(result.data && result.data.group_label_type);
    renderCourseStructure();
    if (status) { status.hidden = false; status.textContent = "Структура курса сохранена"; }
    refreshPreviewData();
  }

  async function fetchCourseLanguage() {
    var result = await getClient().from("course_settings").select("language").eq("course_id", getActiveCourseId()).maybeSingle();
    if (result.error) throw result.error;
    return normalizeCourseLanguage(result.data && result.data.language);
  }

  async function saveCourseLanguage() {
    var input = document.getElementById("courseLanguageInput");
    var status = document.getElementById("courseLanguageStatus");
    var language = normalizeCourseLanguage(input && input.value);
    var result = await getClient().from("course_settings").update({ language: language }).eq("course_id", getActiveCourseId()).select("language").maybeSingle();
    if (result.error) throw result.error;
    state.courseLanguage = normalizeCourseLanguage(result.data && result.data.language);
    if (input) input.value = state.courseLanguage;
    if (status) { status.hidden = false; status.textContent = "Язык курса сохранён"; }
    refreshPreviewData();
  }

  function normalizeCourseAccessSettings(settings) {
    var source = settings || {};
    var duration = source.access_duration_days;
    var parsedDuration = duration === null || typeof duration === "undefined" || duration === "" ? null : Number(duration);
    return {
      access_control_enabled: Boolean(source.access_control_enabled),
      access_duration_days: Number.isFinite(parsedDuration) && parsedDuration > 0 ? Math.floor(parsedDuration) : null,
      access_expired_title: source.access_expired_title || "",
      access_expired_text: source.access_expired_text || "",
      access_expired_button_text: source.access_expired_button_text || "",
      access_expired_button_url: source.access_expired_button_url || ""
    };
  }

  function getCourseAccessDraftFromInputs() {
    var enabled = document.getElementById("accessControlEnabledInput");
    var duration = document.getElementById("accessDurationDaysInput");
    var title = document.getElementById("accessExpiredTitleInput");
    var text = document.getElementById("accessExpiredTextInput");
    var buttonText = document.getElementById("accessExpiredButtonTextInput");
    var buttonUrl = document.getElementById("accessExpiredButtonUrlInput");
    return normalizeCourseAccessSettings({
      access_control_enabled: enabled && enabled.checked,
      access_duration_days: duration && duration.value ? duration.value : null,
      access_expired_title: title ? title.value : "",
      access_expired_text: text ? text.value : "",
      access_expired_button_text: buttonText ? buttonText.value : "",
      access_expired_button_url: buttonUrl ? buttonUrl.value : ""
    });
  }

  function isCourseAccessDirty() {
    return JSON.stringify(normalizeCourseAccessSettings(state.courseAccessSettings)) !== JSON.stringify(normalizeCourseAccessSettings(state.savedCourseAccessSettings));
  }

  function setCourseAccessStatus(message, type) {
    var node = document.getElementById("courseAccessStatus");
    if (!node) return;
    node.hidden = !message;
    node.textContent = message || "";
    node.classList.toggle("is-error", type === "error");
    node.classList.toggle("is-success", type === "success");
  }

  function renderCourseAccessSettings() {
    var settings = normalizeCourseAccessSettings(state.courseAccessSettings || getDefaultCourseAccessSettings());
    var enabled = document.getElementById("accessControlEnabledInput");
    var duration = document.getElementById("accessDurationDaysInput");
    var title = document.getElementById("accessExpiredTitleInput");
    var text = document.getElementById("accessExpiredTextInput");
    var buttonText = document.getElementById("accessExpiredButtonTextInput");
    var buttonUrl = document.getElementById("accessExpiredButtonUrlInput");
    var fields = document.getElementById("courseAccessFields");
    var hint = document.getElementById("courseAccessDisabledHint");
    var actions = document.getElementById("courseAccessActions");
    var saveBtn = document.getElementById("saveCourseAccessBtn");

    if (enabled) enabled.checked = settings.access_control_enabled;
    if (duration) duration.value = settings.access_duration_days || "";
    if (title) title.value = settings.access_expired_title;
    if (text) text.value = settings.access_expired_text;
    if (buttonText) buttonText.value = settings.access_expired_button_text;
    if (buttonUrl) buttonUrl.value = settings.access_expired_button_url;
    if (fields) fields.classList.toggle("is-muted", !settings.access_control_enabled);
    if (hint) hint.hidden = settings.access_control_enabled;
    if (actions) actions.hidden = !isCourseAccessDirty();
    if (saveBtn) saveBtn.disabled = state.courseAccessSaving || !isCourseAccessDirty();
  }

  function updateCourseAccessDraft() {
    state.courseAccessSettings = getCourseAccessDraftFromInputs();
    setCourseAccessStatus("", "");
    renderCourseAccessSettings();
  }

  async function fetchCourseAccessSettings() {
    var client = getClient();
    if (!client) throw new Error("Supabase client not initialized");
    var courseId = getActiveCourseId(), session = getAdminSessionToken();
    var result = await client
      .from("course_settings")
      .select("telegram_plan_detection_enabled, access_control_enabled, access_duration_days, access_expired_title, access_expired_text, access_expired_button_text, access_expired_button_url")
      .eq("course_id", courseId)
      .maybeSingle();
    if (result.error) throw result.error;
    if (courseId === getActiveCourseId() && session === getAdminSessionToken()) {
      configureHomeworkPlans(courseId, Boolean(result.data && result.data.telegram_plan_detection_enabled === true));
    }
    return normalizeCourseAccessSettings(result.data || getDefaultCourseAccessSettings());
  }

  async function saveCourseAccessSettings() {
    var client = getClient();
    if (!client) throw new Error("Supabase client not initialized");
    var courseId = getActiveCourseId();
    var payload = normalizeCourseAccessSettings(state.courseAccessSettings);
    state.courseAccessSaving = true;
    renderCourseAccessSettings();
    var result = await client
      .from("course_settings")
      .update(payload)
      .eq("course_id", courseId)
      .select("access_control_enabled, access_duration_days, access_expired_title, access_expired_text, access_expired_button_text, access_expired_button_url")
      .maybeSingle();
    state.courseAccessSaving = false;
    if (result.error) {
      console.warn("Не удалось сохранить настройки доступа курса:", result.error);
      setCourseAccessStatus("Не удалось сохранить настройки доступа. Попробуйте ещё раз.", "error");
      renderCourseAccessSettings();
      return;
    }
    state.courseAccessSettings = normalizeCourseAccessSettings(result.data || payload);
    state.savedCourseAccessSettings = normalizeCourseAccessSettings(state.courseAccessSettings);
    setCourseAccessStatus("Настройки доступа сохранены", "success");
    renderCourseAccessSettings();
  }

  async function fetchCourseThemeId() {
    var client = getClient();
    var config = getConfig();
    if (!client) throw new Error("Supabase client not initialized");

    var result = await client
      .from("course_settings")
      .select("theme_id")
      .eq("course_id", getActiveCourseId())
      .maybeSingle();

    if (result.error) {
      console.error(result.error);
      return "dark_premium";
    }

    var themeId = normalizeThemeId(result.data && result.data.theme_id);
    if (result.data) {
      return themeId;
    }

    var createResult = await client
      .from("course_settings")
      .upsert({
        course_id: getActiveCourseId(),
        theme_id: "dark_premium"
      }, { onConflict: "course_id" })
      .select("theme_id")
      .maybeSingle();

    if (createResult.error) {
      console.warn("Не удалось создать course_settings со значением по умолчанию:", createResult.error);
      return "dark_premium";
    }

    return normalizeThemeId(createResult.data && createResult.data.theme_id);
  }

  async function saveCourseThemeId(themeId) {
    var client = getClient();
    var config = getConfig();
    if (!client) throw new Error("Supabase client not initialized");

    var normalized = normalizeThemeId(themeId);
    var result = await client
      .from("course_settings")
      .upsert({
        course_id: getActiveCourseId(),
        theme_id: normalized
      }, { onConflict: "course_id" })
      .select("theme_id")
      .maybeSingle();

    if (result.error) {
      console.error(result.error);
      throw new Error("Не удалось сохранить тему курса");
    }

    state.selectedThemeId = normalizeThemeId(result.data && result.data.theme_id);
    state.savedThemeId = state.selectedThemeId;
    currentPreviewThemeId = state.selectedThemeId;
    var selectedTheme = getThemePresetById(state.selectedThemeId);
    renderThemeCards();
    renderThemeDirtyState();
    applyThemeToLivePreview(selectedTheme);
    refreshPreviewData();
    applyCurrentPreviewTheme();
  }

  async function fetchLessons() {
    var client = getClient();
    var config = getConfig();
    if (!client) throw new Error("Supabase client not initialized");

    var result = await client
      .from("lessons")
      .select("*")
      .eq("course_id", getActiveCourseId())
      .order("day_number", { ascending: true });

    if (result.error) {
      console.error(result.error);
      throw new Error("Не удалось загрузить уроки");
    }

    return result.data || [];
  }

  async function fetchLessonBlocks(lessonDbId) {
    var client = getClient();
    if (!client) throw new Error("Supabase client not initialized");

    var result = await client
      .from("lesson_blocks")
      .select("*")
      .eq("lesson_id", lessonDbId)
      .order("sort_order", { ascending: true });

    if (result.error) {
      console.error(result.error);
      throw new Error("Не удалось загрузить материалы урока");
    }

    return result.data || [];
  }

  async function fetchLessonBlockGroups(lessonDbId) {
    var client = getClient();
    if (!client || !lessonDbId) return [];

    var result = await client
      .from("lesson_block_groups")
      .select("*")
      .eq("lesson_id", lessonDbId)
      .order("sort_order", { ascending: true });

    if (result.error) {
      console.error(result.error);
      alert("Не удалось загрузить группы материалов");
      return [];
    }

    return result.data || [];
  }

  async function fetchItemsForBlocks(blockIds) {
    var client = getClient();
    if (!client || !blockIds.length) return [];

    var result = await client
      .from("lesson_block_items")
      .select("*")
      .in("block_id", blockIds)
      .order("sort_order", { ascending: true });

    if (result.error) {
      console.error(result.error);
      alert("Ошибка загрузки данных материала");
      return [];
    }

    return result.data || [];
  }

  function setItemsByBlock(items) {
    state.blockItemsByBlockId = {};
    state.blocks.forEach(function (block) {
      state.blockItemsByBlockId[String(block.id)] = [];
    });

    items.forEach(function (item) {
      var key = String(item.block_id);
      if (!state.blockItemsByBlockId[key]) {
        state.blockItemsByBlockId[key] = [];
      }
      state.blockItemsByBlockId[key].push(item);
    });
  }

  function getItems(blockId) {
    return state.blockItemsByBlockId[String(blockId)] || [];
  }

  function getBlockGroup(block) {
    if (!block || !block.group_id) return null;
    return state.blockGroups.find(function (group) {
      return String(group.id) === String(block.group_id);
    }) || null;
  }

  function getMaterialPrimaryType(blockId) {
    var items = getItems(blockId);
    if (!items.length) return "text";

    var firstType = String(items[0].item_type || "").trim();
    if (["text", "video", "image", "file", "audio"].indexOf(firstType) >= 0) {
      return firstType;
    }
    return "text";
  }

  function getMaterialTypes(blockId) {
    var map = {};
    getItems(blockId).forEach(function (item) {
      if (!item || !item.item_type) return;
      map[item.item_type] = true;
    });
    return Object.keys(map);
  }

  function isMixedMaterial(blockId) {
    return getMaterialTypes(blockId).length > 1;
  }

  function getTextItem(blockId) {
    return getItems(blockId).find(function (item) {
      return item.item_type === "text";
    }) || null;
  }

  function getVideoItems(blockId) {
    return getItems(blockId).filter(function (item) {
      return item.item_type === "video";
    });
  }

  function getBlockById(blockId) {
    return state.blocks.find(function (block) {
      return String(block.id) === String(blockId);
    }) || null;
  }

  function getFileItems(blockId) {
    return getItems(blockId).filter(function (item) {
      return item.item_type === "file";
    });
  }

  function getImageItems(blockId) {
    return getItems(blockId).filter(function (item) {
      return item.item_type === "image" && item.image_url;
    });
  }

  function getAudioItems(blockId) {
    return getItems(blockId).filter(function (item) {
      return item.item_type === "audio";
    });
  }

  function getNextBlockItemOrder(blockId) {
    var items = getItems(blockId);
    if (!items.length) return 1;

    return Math.max.apply(null, items.map(function (item) {
      return item.sort_order || 0;
    })) + 1;
  }

  function getActiveBlock() {
    if (!state.activeSectionId) return null;
    return state.blocks.find(function (block) {
      return String(block.id) === String(state.activeSectionId);
    }) || null;
  }

  function stripHtml(html) {
    if (!html) return "";
    var container = document.createElement("div");
    container.innerHTML = html;
    return (container.textContent || container.innerText || "").replace(/\s+/g, " ").trim();
  }

  function shortenText(value, maxLength) {
    if (!value) return "";
    if (value.length <= maxLength) return value;
    return value.slice(0, maxLength).trim() + "…";
  }

  function extractGoogleDriveFileId(value) {
    var input = String(value || "").trim();
    if (!input) return "";

    var directIdPattern = /^[A-Za-z0-9_-]{10,}$/;
    if (directIdPattern.test(input) && input.indexOf("http") !== 0) {
      return input;
    }

    var url;
    try {
      url = new URL(input);
    } catch (error) {
      return "";
    }

    var host = (url.hostname || "").toLowerCase();
    if (host !== "drive.google.com" && host !== "www.drive.google.com") {
      return "";
    }

    var pathMatch = (url.pathname || "").match(/\/file\/d\/([^/]+)/);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1];
    }

    var queryId = url.searchParams.get("id");
    if (queryId) {
      return queryId;
    }

    return "";
  }

  function parseVideoInputToEmbedUrl(value) {
    var input = String(value || "").trim();
    if (!input) return { embedUrl: null, error: "invalid" };

    var srcMatch = input.match(/<iframe[\s\S]*?\ssrc\s*=\s*["']([^"']+)["']/i);
    var candidate = srcMatch && srcMatch[1] ? srcMatch[1].trim() : input;
    if (!candidate) return { embedUrl: null, error: "invalid" };

    var kinescopeIdPattern = /^[A-Za-z0-9_-]{6,}$/;
    if (kinescopeIdPattern.test(candidate) && candidate.indexOf("http") !== 0) {
      return { embedUrl: "https://kinescope.io/embed/" + candidate, error: null };
    }

    if (candidate.indexOf("//") === 0) {
      candidate = "https:" + candidate;
    }

    var url;
    try {
      url = new URL(candidate);
    } catch (error) {
      return { embedUrl: null, error: "invalid" };
    }

    var host = (url.hostname || "").toLowerCase();
    var pathParts = (url.pathname || "").split("/").filter(Boolean);

    if ((host === "youtube.com" || host === "www.youtube.com" || host === "youtu.be" || host === "vkvideo.ru" || host === "www.vkvideo.ru" || host === "vk.com" || host === "www.vk.com" || host === "disk.yandex.ru" || host === "yadi.sk")) {
      return { embedUrl: null, error: "unsupported" };
    }

    if ((host === "vimeo.com" || host === "www.vimeo.com") && pathParts[0]) {
      return { embedUrl: "https://player.vimeo.com/video/" + pathParts[0], error: null };
    }

    if ((host === "player.vimeo.com") && pathParts[0] === "video" && pathParts[1]) {
      return { embedUrl: "https://player.vimeo.com/video/" + pathParts[1], error: null };
    }

    if (host === "kinescope.io" || host === "www.kinescope.io") {
      if (!pathParts.length) return { embedUrl: null, error: "invalid" };
      var videoId = pathParts[0] === "embed" ? pathParts[1] : pathParts[0];
      if (!videoId || !kinescopeIdPattern.test(videoId)) return { embedUrl: null, error: "invalid" };
      return { embedUrl: "https://kinescope.io/embed/" + videoId, error: null };
    }

    if ((host === "rutube.ru" || host === "www.rutube.ru") && pathParts[0] === "video" && pathParts[1]) {
      return { embedUrl: "https://rutube.ru/play/embed/" + pathParts[1].replace(/\/$/, ""), error: null };
    }

    if (host === "drive.google.com") {
      var driveMatch = (url.pathname || "").match(/\/file\/d\/([^/]+)/);
      if (driveMatch && driveMatch[1]) {
        return { embedUrl: "https://drive.google.com/file/d/" + driveMatch[1] + "/preview", error: null };
      }
    }

    return { embedUrl: null, error: "invalid" };
  }


  function getSectionSummary(blockId) {
    var textItem = getTextItem(blockId);
    var videos = getVideoItems(blockId);
    var files = getFileItems(blockId);
    var images = getImageItems(blockId);
    var audios = getAudioItems(blockId).filter(function (item) { return item.audio_url; });
    var textPreview = shortenText(stripHtml(textItem ? textItem.text_html : ""), 160);

    if (textPreview) {
      return textPreview;
    }

    if (videos.length && files.length) {
      return "Материал содержит видео и файлы для скачивания.";
    }

    if (images.length && (videos.length || files.length)) {
      return "Материал содержит изображения и медиа-контент.";
    }

    if (videos.length) {
      return "Материал с видеоматериалом.";
    }

    if (files.length) {
      return "Материал с прикреплёнными файлами.";
    }

    if (images.length) {
      return "Материал с изображениями.";
    }
    if (audios.length) return "Материал с голосовым сообщением.";

    return "Пока контент не добавлен.";
  }

  function getLessonDisplayLabel(lesson) {
    if (!lesson) return "Урок";

    var customLabel = String(lesson.lesson_label || "").trim();
    if (customLabel) return customLabel;

    if (lesson.day_number) {
      return "День " + lesson.day_number;
    }

    return "Урок";
  }

  function getContentBadges(blockId) {
    var badges = [];
    var types = getMaterialTypes(blockId);
    var textPreview = shortenText(stripHtml((getTextItem(blockId) || {}).text_html || ""), 160);
    var videos = getVideoItems(blockId);
    var files = getFileItems(blockId);
    var images = getImageItems(blockId);
    var audios = getAudioItems(blockId).filter(function (item) { return item.audio_url; });
    var primaryType = getMaterialPrimaryType(blockId);

    if (types.length === 1) {
      if (primaryType === "text" && textPreview) badges.push("Текст");
      if (primaryType === "video" && videos.length) badges.push("Видео");
      if (primaryType === "file" && files.length) badges.push("Файл");
      if (primaryType === "image" && images.length) badges.push("Картинка");
      if (primaryType === "audio" && audios.length) badges.push("Голосовое сообщение");
    } else {
      if (textPreview) {
        badges.push("Текст");
      }
      if (videos.length) {
        badges.push("Видео: " + videos.length);
      }
      if (files.length) {
        var fileNames = files.slice(0, 2).map(function (item) {
          return item.file_label || "Без названия";
        }).join(", ");
        badges.push("Файлы: " + fileNames + (files.length > 2 ? " +" + (files.length - 2) : ""));
      }
      if (images.length) {
        badges.push("Картинки: " + images.length);
      }
      if (audios.length) badges.push("Голосовые: " + audios.length);
    }

    if (!badges.length) {
      badges.push("Материал пустой");
    }

    return badges;
  }

  function getSectionContentList(blockId) {
    var lines = [];
    var textItem = getTextItem(blockId);
    var textValue = stripHtml(textItem ? textItem.text_html : "");
    var videos = getVideoItems(blockId);
    var files = getFileItems(blockId);
    var images = getImageItems(blockId);
    var audios = getAudioItems(blockId).filter(function (item) { return item.audio_url; });

    if (textValue) {
      lines.push({ type: "text", label: "Текст" });
    }

    videos.forEach(function () {
      lines.push({ type: "video", label: "Видео" });
    });

    files.forEach(function (item) {
      lines.push({ type: "file", label: "Файл: " + (item.file_label || "Без названия") });
    });

    images.forEach(function (item) {
      lines.push({ type: "image", label: "Картинка: " + (item.image_alt || "Без подписи") });
    });
    audios.forEach(function (item) {
      lines.push({ type: "audio", label: "Голосовое: " + (item.audio_title || "Без названия") });
    });

    return lines;
  }

  function shouldHideEmptyContentState(blockId) {
    var materialTypes = getMaterialTypes(blockId);
    var primaryType = getMaterialPrimaryType(blockId);

    return materialTypes.length === 1 && (primaryType === "image" || primaryType === "audio");
  }

  function renderSectionContentList(blockId) {
    var items = getSectionContentList(blockId);
    var materialTypes = getMaterialTypes(blockId);
    var limit = 4;

    if (materialTypes.length <= 1 && items.length) {
      return "";
    }

    if (!items.length) {
      var primaryType = getMaterialPrimaryType(blockId);
      if (materialTypes.length === 1 && (primaryType === "text" || shouldHideEmptyContentState(blockId))) {
        return "";
      }

      return [
        '<div class="admin-section-empty-state">',
        '<p class="admin-section-empty-state__title">Материал пока пустой</p>',
        '<button class="admin-btn-ghost edit-block-btn" data-block-id="' + blockId + '" type="button">Открыть</button>',
        '</div>'
      ].join("");
    }

    var visible = items.slice(0, limit);
    var hiddenCount = items.length - visible.length;

    return [
      '<div class="admin-content-mini-list">',
      visible.map(function (item) {
        return '<span class="admin-content-mini-tag">' + escapeHtml(item.label) + '</span>';
      }).join(""),
      hiddenCount > 0 ? '<span class="admin-content-mini-list__more">+ ещё ' + hiddenCount + '</span>' : "",
      '</div>'
    ].join("");
  }

  function getQuillDraft(blockId) {
    return state.editorDraftsByBlockId[String(blockId)] || null;
  }

  function captureQuillDraft(blockId) {
    var key = String(blockId);
    var quill = state.quills[key];
    if (!quill || !quill.root) return getQuillDraft(blockId);

    var selection = null;
    if (typeof quill.getSelection === "function") {
      selection = quill.getSelection();
    }

    var draft = {
      html: quill.root.innerHTML || "<p></p>",
      selection: selection
    };
    state.editorDraftsByBlockId[key] = draft;
    return draft;
  }

  function clearQuillDraft(blockId) {
    delete state.editorDraftsByBlockId[String(blockId)];
  }

  function resetRenderedQuills() {
    state.quills = {};
  }

  function openSectionTab(blockId, tabName, options) {
    if (!blockId) return;

    state.activeSectionId = String(blockId);
    state.activeSectionTab = tabName || "text";
    resetRenderedQuills();

    renderBlocksList();
    refreshPreviewData();
  }

  function showAdminNotice(message, type) {
    var root = document.body;
    if (!root) return;

    var notice = document.getElementById("adminNoticeToast");
    if (!notice) {
      notice = document.createElement("div");
      notice.id = "adminNoticeToast";
      notice.className = "admin-notice-toast";
      notice.setAttribute("role", "status");
      notice.setAttribute("aria-live", "polite");
      root.appendChild(notice);
    }

    if (notice._hideTimer) {
      window.clearTimeout(notice._hideTimer);
    }

    notice.textContent = message || "Готово";
    notice.className = "admin-notice-toast is-visible" + (type === "error" ? " admin-notice-toast--error" : "");
    notice._hideTimer = window.setTimeout(function () {
      notice.classList.remove("is-visible");
    }, 2600);
  }

  function refreshBlockCardMeta(blockId) {
    var card = document.querySelector('#blocksList .admin-block-item[data-block-id="' + blockId + '"]');
    if (!card) return;

    var summary = getSectionSummary(blockId);
    var summaryNode = card.querySelector(".admin-section-summary");
    if (summaryNode) {
      summaryNode.textContent = summary;
      summaryNode.classList.toggle("admin-section-summary--empty", summary === "Пока контент не добавлен.");
    }

    var isActive = String(state.activeSectionId) === String(blockId);
    var isEmptySection = !getSectionContentList(blockId).length;
    var shouldShowBadges = !(isActive && isEmptySection);
    var badgesNode = card.querySelector(".admin-content-badges");
    if (badgesNode) {
      badgesNode.innerHTML = shouldShowBadges ? getContentBadges(blockId).map(function (badge) {
        return '<span class="admin-content-badge">' + escapeHtml(badge) + '</span>';
      }).join("") : "";
      badgesNode.hidden = !shouldShowBadges;
    }
  }

  function renderLessonsList() {
    var lessonsList = document.getElementById("lessonsList");
    var selectedId = state.selectedLesson ? state.selectedLesson.id : null;

    lessonsList.innerHTML = state.lessons.map(function (lesson) {
      var isActive = selectedId === lesson.id;
      return [
        '<article class="admin-lesson-item' + (isActive ? ' active' : '') + '" data-lesson-db-id="' + lesson.id + '">',
        '<button class="admin-lesson-select" data-lesson-select-id="' + lesson.id + '" type="button">',
        '<strong>' + escapeHtml(lesson.title || "Без названия") + '</strong>',
        '<span>' + escapeHtml(getLessonDisplayLabel(lesson)) + '</span>',
        '</button>',
        '<button class="admin-btn-ghost duplicate-lesson-btn" data-lesson-db-id="' + lesson.id + '" type="button" title="Дублировать урок" aria-label="Дублировать урок">⧉</button>',
        '<button class="admin-btn-ghost lesson-drag-handle" data-lesson-db-id="' + lesson.id + '" draggable="true" type="button" title="Перетащить урок" aria-label="Перетащить урок">⋮⋮</button>',
        '</article>'
      ].join("");
    }).join("");
  }

  function resetLessonDragState() {
    state.lessonDnd.draggedLessonId = null;
    state.lessonDnd.originalOrder = null;
    state.lessonDnd.dropHappened = false;
  }

  function clearLessonDragClasses() {
    var cards = document.querySelectorAll("#lessonsList .admin-lesson-item");
    cards.forEach(function (card) {
      card.classList.remove("is-dragging");
      card.classList.remove("drag-over-top");
      card.classList.remove("drag-over-bottom");
    });
  }

  function getReorderedLessons() {
    var cards = Array.prototype.slice.call(document.querySelectorAll("#lessonsList .admin-lesson-item[data-lesson-db-id]"));
    if (!cards.length) return null;

    var byId = {};
    state.lessons.forEach(function (lesson) {
      byId[String(lesson.id)] = lesson;
    });

    var ordered = cards.map(function (card) {
      return byId[String(card.getAttribute("data-lesson-db-id"))];
    }).filter(Boolean);

    if (ordered.length !== state.lessons.length) return null;
    return ordered;
  }

  async function saveLessonsOrder(orderedLessons) {
    if (!orderedLessons || !orderedLessons.length) return false;
    var client = getClient();
    if (!client) return false;

    var selectedLessonId = state.selectedLesson ? String(state.selectedLesson.id) : null;
    var hasSortOrderField = orderedLessons.some(function (lesson) {
      return Object.prototype.hasOwnProperty.call(lesson, "sort_order");
    });

    var updates = orderedLessons.map(function (lesson, index) {
      var nextOrder = index + 1;
      var shouldUpdate = (lesson.day_number || 0) !== nextOrder;
      if (!shouldUpdate && hasSortOrderField) {
        shouldUpdate = (lesson.sort_order || 0) !== nextOrder;
      }

      return {
        lesson: lesson,
        nextOrder: nextOrder,
        shouldUpdate: shouldUpdate
      };
    }).filter(function (entry) {
      return entry.shouldUpdate;
    });

    for (var i = 0; i < updates.length; i += 1) {
      var entry = updates[i];
      var payload = { day_number: entry.nextOrder };
      if (hasSortOrderField) {
        payload.sort_order = entry.nextOrder;
      }

      var updateResult = await client
        .from("lessons")
        .update(payload)
        .eq("id", entry.lesson.id);

      if (updateResult.error) {
        console.error(updateResult.error);
        alert("Ошибка сохранения порядка уроков");
        return false;
      }
    }

    state.lessons = orderedLessons.map(function (lesson, index) {
      var nextLesson = Object.assign({}, lesson, { day_number: index + 1 });
      if (hasSortOrderField) {
        nextLesson.sort_order = index + 1;
      }
      return nextLesson;
    });

    if (selectedLessonId) {
      state.selectedLesson = state.lessons.find(function (lesson) {
        return String(lesson.id) === selectedLessonId;
      }) || state.selectedLesson;
    }

    renderLessonsList();
    renderEditor();
    refreshPreviewData();
    return true;
  }


  function updateLessonEditorPanelsVisibility() {
    var settingsPanels = document.querySelectorAll(".lesson-settings-panel");
    var materialsPanel = document.querySelector(".lesson-materials-panel");
    var isLessonSettings = state.activeAdminTab === "lesson_settings";

    settingsPanels.forEach(function (settingsPanel) { settingsPanel.hidden = !isLessonSettings; });
    if (materialsPanel) materialsPanel.hidden = isLessonSettings;
  }

  var HOMEWORK_RESPONSE_TYPES = [
    { value: "text", label: "Текст" }, { value: "image", label: "Фото" },
    { value: "file", label: "Файл" }, { value: "video", label: "Видео" }
  ];
  var HOMEWORK_UNLOCK_RULES = [
    { value: "independent", label: "Не зависит от домашнего задания", hint: "Следующий модуль работает по обычным правилам доступа." },
    { value: "after_submission", label: "После отправки домашнего задания", hint: "Следующий модуль откроется после отправки задания." },
    { value: "after_approval", label: "После принятия экспертом", hint: "Следующий модуль откроется после того, как эксперт примет работу." }
  ];

  function normalizeHomeworkSettings(value) {
    value = value || {};
    return {
      is_enabled: value.is_enabled === true,
      title: typeof value.title === "string" ? value.title : "Домашнее задание",
      description: typeof value.description === "string" ? value.description : "",
      allowed_response_types: Array.isArray(value.allowed_response_types) && value.allowed_response_types.length ? value.allowed_response_types.slice() : ["text"],
      unlock_rule: HOMEWORK_UNLOCK_RULES.some(function (rule) { return rule.value === value.unlock_rule; }) ? value.unlock_rule : "independent"
    };
  }

  function cloneHomeworkSettings(value) { return normalizeHomeworkSettings(value); }
  function isHomeworkDirty() {
    if (!state.homeworkSettings || !state.savedHomeworkSettings) return false;
    var current = state.homeworkSettings;
    var saved = state.savedHomeworkSettings;
    return current.is_enabled !== saved.is_enabled || current.title !== saved.title || current.description !== saved.description ||
      current.unlock_rule !== saved.unlock_rule || current.allowed_response_types.slice().sort().join("|") !== saved.allowed_response_types.slice().sort().join("|");
  }

  function renderHomeworkSettings() {
    var root = document.getElementById("homeworkSettingsContent");
    if (!root) return;
    if (state.homeworkSettingsLoading) { root.innerHTML = '<p class="admin-hint">Загрузка настроек…</p>'; return; }
    if (state.homeworkSettingsError && !state.homeworkSettings) {
      root.innerHTML = '<div class="admin-homework-error"><p>Не удалось загрузить настройки домашнего задания.</p><button id="retryHomeworkBtn" class="btn btn-secondary" type="button">Повторить</button></div>';
      return;
    }
    if (!state.homeworkSettings) { root.innerHTML = ""; return; }
    var settings = state.homeworkSettings;
    root.innerHTML = [
      '<label class="admin-access-switch-row admin-homework-toggle"><span class="admin-ios-switch"><input id="homeworkEnabledInput" type="checkbox"' + (settings.is_enabled ? " checked" : "") + '><span class="admin-ios-switch__track"><span></span></span></span><span><strong>Домашнее задание</strong><small>' + (settings.is_enabled ? "Домашнее задание будет доступно в этом модуле." : "Домашнее задание не показывается ученикам.") + '</small></span></label>',
      '<div class="admin-homework-fields"' + (settings.is_enabled ? "" : " hidden") + '>',
      '<label>Название<input id="homeworkTitleInput" type="text" maxlength="200" value="' + escapeAttr(settings.title) + '"></label>',
      '<label>Описание задания<textarea id="homeworkDescriptionInput" maxlength="10000" placeholder="Опишите, что нужно сделать и что отправить на проверку">' + escapeHtml(settings.description) + '</textarea></label>',
      '<fieldset><legend>Что ученик может отправить</legend><div class="admin-homework-options">' + HOMEWORK_RESPONSE_TYPES.map(function (type) { return '<label class="admin-homework-option"><input type="checkbox" data-homework-response-type="' + type.value + '"' + (settings.allowed_response_types.indexOf(type.value) !== -1 ? " checked" : "") + '><span>' + type.label + '</span></label>'; }).join("") + '</div><p id="homeworkTypesError" class="admin-field-error" hidden>Выберите хотя бы один вариант.</p></fieldset>',
      '<fieldset><legend>Открытие следующего модуля</legend><div class="admin-homework-unlock-options">' + HOMEWORK_UNLOCK_RULES.map(function (rule) { return '<label class="admin-homework-unlock"><input type="radio" name="homeworkUnlockRule" value="' + rule.value + '"' + (settings.unlock_rule === rule.value ? " checked" : "") + '><span><strong>' + rule.label + '</strong><small>' + rule.hint + '</small></span></label>'; }).join("") + '</div></fieldset>',
      '</div>',
      '<div class="admin-homework-actions"><button id="saveHomeworkBtn" class="btn btn-primary" type="button"' + (!isHomeworkDirty() || state.homeworkSettingsSaving ? " disabled" : "") + '>' + (state.homeworkSettingsSaving ? "Сохранение…" : "Сохранить домашнее задание") + '</button></div>'
    ].join("");
  }

  async function loadHomeworkSettings(lessonId) {
    if (!lessonId) return;
    state.homeworkSettingsLessonId = lessonId; state.homeworkSettings = null; state.savedHomeworkSettings = null;
    state.homeworkSettingsError = null; state.homeworkSettingsLoading = true; renderHomeworkSettings();
    try {
      var config = getConfig();
      var response = await window.fetch(config.supabaseUrl + "/functions/v1/manage-lesson-homework", { method: "POST", headers: Object.assign({ "Content-Type": "application/json", apikey: config.supabaseAnonKey, Authorization: "Bearer " + config.supabaseAnonKey }, getAdminSessionHeaders()), body: JSON.stringify({ action: "get", lesson_id: lessonId }) });
      if (response.status === 401) { clearAdminSession(); window.location.href = "admin.html"; return; }
      if (!response.ok) throw new Error("Homework load failed");
      var data = await response.json();
      if (!state.selectedLesson || String(state.selectedLesson.id) !== String(lessonId)) return;
      state.homeworkSettings = normalizeHomeworkSettings(data.homework || data);
      state.savedHomeworkSettings = cloneHomeworkSettings(state.homeworkSettings);
    } catch (error) {
      if (state.selectedLesson && String(state.selectedLesson.id) === String(lessonId)) state.homeworkSettingsError = error;
    } finally {
      if (state.selectedLesson && String(state.selectedLesson.id) === String(lessonId)) { state.homeworkSettingsLoading = false; renderHomeworkSettings(); }
    }
  }

  async function saveHomeworkSettings() {
    if (!state.selectedLesson || !state.homeworkSettings || state.homeworkSettingsSaving) return;
    var lessonId = state.selectedLesson.id;
    if (!state.homeworkSettings.allowed_response_types.length) { var error = document.getElementById("homeworkTypesError"); if (error) error.hidden = false; return; }
    state.homeworkSettingsSaving = true; renderHomeworkSettings();
    try {
      var config = getConfig();
      var response = await window.fetch(config.supabaseUrl + "/functions/v1/manage-lesson-homework", { method: "POST", headers: Object.assign({ "Content-Type": "application/json", apikey: config.supabaseAnonKey, Authorization: "Bearer " + config.supabaseAnonKey }, getAdminSessionHeaders()), body: JSON.stringify({ action: "save", lesson_id: state.selectedLesson.id, homework: state.homeworkSettings }) });
      if (response.status === 401) { clearAdminSession(); window.location.href = "admin.html"; return; }
      if (!response.ok) throw new Error("Homework save failed");
      var data = await response.json();
      if (!state.selectedLesson || String(state.selectedLesson.id) !== String(lessonId)) return;
      state.homeworkSettings = normalizeHomeworkSettings(data.homework);
      state.savedHomeworkSettings = cloneHomeworkSettings(state.homeworkSettings);
      showAdminNotice("Настройки домашнего задания сохранены");
    } catch (error) {
      if (state.selectedLesson && String(state.selectedLesson.id) === String(lessonId)) showAdminNotice("Не удалось сохранить настройки. Попробуйте ещё раз.", "error");
    } finally {
      if (state.selectedLesson && String(state.selectedLesson.id) === String(lessonId)) { state.homeworkSettingsSaving = false; renderHomeworkSettings(); }
    }
  }

  function renderEditor() {
    var empty = document.getElementById("editorEmpty");
    var panel = document.getElementById("editorPanel");

    if (!state.selectedLesson) {
      empty.hidden = false;
      panel.hidden = true;
        return;
    }

    empty.hidden = true;
    panel.hidden = false;

    var lesson = state.selectedLesson;

    document.getElementById("editorLessonTitle").textContent = lesson.title || "Урок";
    document.getElementById("dayNumberInput").value = lesson.day_number || "";
    document.getElementById("lessonLabelInput").value = lesson.lesson_label || "";
    document.getElementById("titleInput").value = lesson.title || "";
    document.getElementById("subtitleInput").value = lesson.subtitle || "";
    renderLessonGroupFields();

    updateLessonEditorPanelsVisibility();
    renderLessonPreviewUploader();
    renderBlockGroupsManager();
    renderBlocksList();
    refreshPreviewData();
  }

  function renderLessonGroupFields() {
    var fields = document.getElementById("lessonGroupFields");
    var checkbox = document.getElementById("lessonStartsGroupInput");
    var titleField = document.getElementById("lessonGroupTitleField");
    var titleInput = document.getElementById("lessonGroupTitleInput");
    if (!fields || !checkbox || !titleField || !titleInput) return;
    var isGrouped = state.courseStructure === "grouped";
    var groupTitle = state.selectedLesson && typeof state.selectedLesson.group_title === "string"
      ? state.selectedLesson.group_title
      : "";
    fields.hidden = !isGrouped;
    checkbox.checked = Boolean(groupTitle.trim());
    titleField.hidden = !checkbox.checked;
    titleInput.value = groupTitle;
  }

  function renderLessonPreviewUploader() {
    var previewBox = document.getElementById("lessonPreviewBox");
    var removeBtn = document.getElementById("removeLessonPreviewBtn");
    if (!previewBox || !removeBtn) return;

    if (!state.selectedLesson || !state.selectedLesson.preview_image_url) {
      previewBox.innerHTML = '<div class="admin-lesson-preview-box__placeholder">Превью пока не загружено</div>';
      removeBtn.hidden = true;
      return;
    }

    previewBox.innerHTML = '<img src="' + escapeAttr(state.selectedLesson.preview_image_url) + '" alt="Превью модуля">';
    removeBtn.hidden = false;
  }


  function getLessonDisplayOrderItems() {
    var items = state.blockGroups.map(function (group, index) {
      return { type: "group", id: String(group.id), sort_order: group.sort_order || 0, originalIndex: index, data: group };
    }).concat(state.blocks.filter(function (block) {
      return !block.group_id;
    }).map(function (block, index) {
      return { type: "block", id: String(block.id), sort_order: block.sort_order || 0, originalIndex: state.blockGroups.length + index, data: block };
    }));

    return items.sort(function (a, b) {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return a.originalIndex - b.originalIndex;
    });
  }

  function getDisplayOrderBadge(entity) {
    return '<span class="admin-content-badge">Общий порядок: ' + escapeHtml(entity && entity.sort_order ? entity.sort_order : 0) + '</span>';
  }

  function renderBlockGroupsManager() {
    var host = document.getElementById("blockGroupsManager");
    if (!host) return;

    if (!state.selectedLesson) {
      host.innerHTML = "";
      return;
    }

    var displayItems = getLessonDisplayOrderItems();

    host.innerHTML = [
      '<div class="admin-groups-header">',
      '<div><h4>Верхний уровень урока</h4><p class="admin-hint">Группы и материалы без группы находятся в одном общем порядке. Материалы внутри группы сортируются отдельно внутри своей группы.</p></div>',
      '<button id="addBlockGroupBtn" class="admin-btn-ghost" type="button">Добавить группу материалов</button>',
      '</div>',
      displayItems.length ? displayItems.map(function (item) {
        if (item.type === "block") {
          var block = item.data;
          return [
            '<article class="admin-group-item admin-group-item--block" data-block-id="' + block.id + '">',
            '<div><strong>Материал без группы</strong>',
            '<p>' + escapeHtml(getSectionSummary(block.id)) + '</p>',
            '<span class="admin-content-badge">Без группы</span> ',
            getDisplayOrderBadge(block) + '</div>',
            '<div class="admin-inline-actions">',
            '<button class="admin-btn-ghost move-block-btn" data-dir="up" data-block-id="' + block.id + '" type="button">↑</button>',
            '<button class="admin-btn-ghost move-block-btn" data-dir="down" data-block-id="' + block.id + '" type="button">↓</button>',
            '</div>',
            '</article>'
          ].join("");
        }
        var group = item.data;
        var count = state.blocks.filter(function (block) { return String(block.group_id || "") === String(group.id); }).length;
        return [
          '<article class="admin-group-item" data-group-id="' + group.id + '">',
          '<div><strong>Группа: ' + escapeHtml(group.title || "Без названия") + '</strong>',
          group.description ? '<p>' + escapeHtml(group.description) + '</p>' : '',
          getDisplayOrderBadge(group) + ' ',
          '<span class="admin-content-badge">Материалов: ' + count + '</span></div>',
          '<div class="admin-inline-actions">',
          '<button class="admin-btn-ghost move-group-btn" data-dir="up" data-group-id="' + group.id + '" type="button">↑</button>',
          '<button class="admin-btn-ghost move-group-btn" data-dir="down" data-group-id="' + group.id + '" type="button">↓</button>',
          '<button class="admin-btn-ghost edit-group-btn" data-group-id="' + group.id + '" type="button">Редактировать</button>',
          '<button class="admin-btn-ghost delete-group-btn" data-group-id="' + group.id + '" type="button">Удалить</button>',
          '</div>',
          '</article>'
        ].join("");
      }).join("") : '<div class="admin-empty">На верхнем уровне пока нет групп или материалов без группы</div>'
    ].join("");
  }

  function renderGroupSelect(block) {
    var value = block && block.group_id ? String(block.group_id) : "";
    return [
      '<label class="admin-block-group-select">Группа материалов',
      '<select class="block-group-select" data-block-id="' + block.id + '">',
      '<option value="">Без группы</option>',
      state.blockGroups.map(function (group) {
        return '<option value="' + escapeAttr(group.id) + '"' + (String(group.id) === value ? ' selected' : '') + '>' + escapeHtml(group.title || "Без названия") + '</option>';
      }).join(""),
      '</select>',
      '</label>'
    ].join("");
  }

  function renderBlocksList() {
    closeTooltip();
    var blocksList = document.getElementById("blocksList");

    if (!state.blocks.length) {
      blocksList.innerHTML = '<div class="admin-empty">У этого урока пока нет материалов</div>';
      return;
    }

    blocksList.innerHTML = state.blocks.map(function (block, index) {
      var isActive = String(state.activeSectionId) === String(block.id);
      var sectionItems = getSectionContentList(block.id);
      var isEmptySection = !sectionItems.length;
      var summary = getSectionSummary(block.id);
      var badges = getContentBadges(block.id);
      var shouldShowBadges = !(isActive && isEmptySection);

      return [
        '<article class="admin-block-item' + (isActive ? ' active' : '') + '" data-block-id="' + block.id + '">',
        '<div class="admin-block-head">',
        '<div>',
        '<h4>Материал ' + (index + 1) + '</h4>',
        '<p class="admin-section-summary' + (summary === "Пока контент не добавлен." ? ' admin-section-summary--empty' : '') + '">' + escapeHtml(summary) + '</p>',
        getBlockGroup(block) ? '<span class="admin-content-badge">Группа: ' + escapeHtml(getBlockGroup(block).title || "Без названия") + '</span>' : '<span class="admin-content-badge">Без группы</span>' + getDisplayOrderBadge(block),
        shouldShowBadges ? [
        '<div class="admin-content-badges">',
        badges.map(function (badge) {
          return '<span class="admin-content-badge">' + escapeHtml(badge) + '</span>';
        }).join(""),
        '</div>',
        ].join("") : "",
        '</div>',
        '<div class="admin-inline-actions">',
        '<button class="admin-btn-ghost block-drag-handle" data-block-id="' + block.id + '" draggable="true" type="button" title="Перетащить материал" aria-label="Перетащить материал">⋮⋮</button>',
        '<button class="admin-btn-ghost edit-block-btn" data-block-id="' + block.id + '" type="button">Редактировать</button>',
        '<button class="admin-btn-ghost duplicate-block-btn" data-block-id="' + block.id + '" type="button" title="Дублировать материал" aria-label="Дублировать материал">⧉</button>',
        '<button class="admin-btn-ghost move-block-btn" data-dir="up" data-block-id="' + block.id + '" type="button">↑</button>',
        '<button class="admin-btn-ghost move-block-btn" data-dir="down" data-block-id="' + block.id + '" type="button">↓</button>',
        '<button class="admin-btn-ghost delete-block-btn" data-block-id="' + block.id + '" type="button">Удалить</button>',
        '</div>',
        '</div>',
        renderSectionContentList(block.id),
        isActive ? renderSectionEditor(block.id) : "",
        '</article>'
      ].join("");
    }).join("");

    var activeBlock = getActiveBlock();
    if (activeBlock && state.activeSectionTab === "text") {
      initQuillForActiveSection(activeBlock.id);
    }
  }

  function renderSectionEditor(blockId) {
    var isMixed = isMixedMaterial(blockId);
    var primaryType = getMaterialPrimaryType(blockId);
    var effectiveTab = isMixed ? (state.activeSectionTab || "text") : primaryType;
    var titleByType = {
      text: "Редактирование текста",
      video: "Редактирование видео",
      file: "Редактирование файла",
      image: "Редактирование картинки",
      audio: "Редактирование голосового сообщения"
    };

    return [
      '<div class="admin-block-editor-inline" id="blockEditor-' + blockId + '">',
      renderGroupSelect(getActiveBlock()),
      '<div class="admin-tabs' + (isMixed ? '' : ' admin-tabs--single') + '">',
      isMixed ? [
      '<button class="admin-tab-btn' + (effectiveTab === 'text' ? ' active' : '') + '" type="button" data-section-tab="text" data-block-id="' + blockId + '">Текст</button>',
      '<button class="admin-tab-btn' + (effectiveTab === 'video' ? ' active' : '') + '" type="button" data-section-tab="video" data-block-id="' + blockId + '">Видео</button>',
      '<button class="admin-tab-btn' + (effectiveTab === 'file' ? ' active' : '') + '" type="button" data-section-tab="file" data-block-id="' + blockId + '">Файлы</button>',
      '<button class="admin-tab-btn' + (effectiveTab === 'image' ? ' active' : '') + '" type="button" data-section-tab="image" data-block-id="' + blockId + '">Картинка</button>'
      + '<button class="admin-tab-btn' + (effectiveTab === 'audio' ? ' active' : '') + '" type="button" data-section-tab="audio" data-block-id="' + blockId + '">Голосовое</button>'
      ].join("") : ('<h5 class="admin-tabs-title">' + titleByType[effectiveTab] + '</h5>'),
      '<button class="admin-btn-ghost close-inline-editor-btn" type="button">Закрыть</button>',
      '</div>',
      renderSectionTabContent(blockId, effectiveTab),
      '</div>'
    ].join("");
  }

  function renderSectionTabContent(blockId, tabName) {
    var activeTab = tabName || state.activeSectionTab;
    if (activeTab === "video") return renderVideoTab(blockId);
    if (activeTab === "file") return renderFileTab(blockId);
    if (activeTab === "image") return renderImageTab(blockId);
    if (activeTab === "audio") return renderAudioTab(blockId);
    return renderTextTab(blockId);
  }

  function renderTextTab(blockId) {
    var textItem = getTextItem(blockId);
    var draft = getQuillDraft(blockId);
    var initialHtml = draft && draft.html ? draft.html : (textItem ? textItem.text_html || '<p></p>' : '<p></p>');
    return [
      '<section class="admin-tab-panel">',
      '<h5>Текст</h5>',
      '<div id="quillEditor-' + blockId + '" class="admin-quill" data-quill-block-id="' + blockId + '" data-initial-html="' + escapeAttr(initialHtml) + '"></div>',
      '<div class="admin-form" style="margin-top:12px;">',
      '<button class="btn btn-primary save-text-btn" data-block-id="' + blockId + '" type="button">Сохранить текст</button>',
      '</div>',
      '</section>'
    ].join("");
  }

  function renderTooltipTrigger(options) {
    var data = options || {};
    var label = data.label || "?";
    var extraClass = data.className ? " " + data.className : "";
    var extraAttrs = "";
    if (data.extraDataAttrs) {
      Object.keys(data.extraDataAttrs).forEach(function (key) {
        var attrValue = data.extraDataAttrs[key];
        if (attrValue === undefined || attrValue === null || attrValue === false) return;
        extraAttrs += ' data-' + key + '="' + escapeAttr(String(attrValue)) + '"';
      });
    }
    return [
      '<button class="admin-tooltip-trigger' + extraClass + '" type="button"',
      ' aria-label="' + escapeAttr(data.ariaLabel || "Открыть подсказку") + '"',
      ' data-tooltip-title="' + escapeAttr(data.title || "Подсказка") + '"',
      ' data-tooltip-content="' + escapeAttr(data.content || "") + '"',
      extraAttrs,
      '>' + escapeHtml(label) + '</button>'
    ].join("");
  }

  function renderVideoTab(blockId) {
    var videos = getVideoItems(blockId);
    var block = getBlockById(blockId);
    var videoDescription = block ? String(block.video_description || "") : "";
    return [
      '<section class="admin-tab-panel">',
      '<div class="admin-panel-head">',
      '<h5>Видео</h5>',
      '<div class="admin-panel-actions">',
      renderTooltipTrigger({
        ariaLabel: "Подсказка: как добавить видео",
        title: "Как добавить видео?",
        label: "Как добавить видео ?",
        className: "admin-tooltip-trigger--link",
        content: [
          "1. Загрузите видео на одну из поддерживаемых платформ",
          "2. Скопируйте ссылку на видео",
          "3. Вставьте её сюда",
          "4. Система автоматически определит платформу"
        ].join("\n"),
        extraDataAttrs: {
          "tooltip-kinescope-help": "true"
        }
      }),
      '</div>',
      '</div>',
      '<div class="admin-section-form" id="videoForm-' + blockId + '">',
      '<label>Ссылка на видео',
      '<input class="video-id-input" data-block-id="' + blockId + '" type="text" placeholder="https://..." />',
      '</label>',
      '<div class="video-description-field">',
      '<span class="video-description-label">Описание под видео</span>',
      '<div class="video-description-toolbar" role="toolbar" aria-label="Форматирование описания">',
      '<button class="video-description-format-btn" type="button" data-command="bold" aria-label="Жирный"><strong>B</strong></button>',
      '<button class="video-description-format-btn" type="button" data-command="italic" aria-label="Курсив"><em>I</em></button>',
      '<button class="video-description-format-btn" type="button" data-command="underline" aria-label="Подчёркивание"><u>U</u></button>',
      '<button class="video-description-format-btn" type="button" data-command="insertUnorderedList" aria-label="Маркированный список">•≡</button>',
      '<button class="video-description-format-btn" type="button" data-command="insertOrderedList" aria-label="Нумерованный список">1.</button>',
      '</div>',
      '<div class="video-description-input" data-block-id="' + blockId + '" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="Короткий текст, который будет показан под видео. Можно оставить пустым.">' + sanitizeVideoDescription(videoDescription) + '</div>',
      '</div>',
      '<p class="admin-hint">Короткий текст, который будет показан под видео. Можно оставить пустым.</p>',
      '<p class="admin-hint">Поддерживаются:<br><strong class="admin-hint__brand">Kinescope</strong>, Vimeo, Rutube и Google Drive.</p>',
      '<p class="admin-hint admin-hint--kinescope">Kinescope рекомендуется для курсов:<br>без рекламы, лучше работает в Telegram и поддерживает защиту видео.</p>',
      '<button class="btn btn-primary save-video-btn" data-block-id="' + blockId + '" type="button">Сохранить видео</button>',
      '</div>',
      '<div class="admin-mini-cards">',
      renderVideoCards(videos),
      '</div>',
      '</section>'
    ].join("");
  }

  function renderFileTab(blockId) {
    var files = getFileItems(blockId);
    return [
      '<section class="admin-tab-panel">',
      '<div class="admin-panel-head">',
      '<h5>Файлы</h5>',
      '<div class="admin-panel-actions">',
      renderTooltipTrigger({
        ariaLabel: "Подсказка: как добавить файл",
        title: "Как добавить файл?",
        label: "Как добавить файл ?",
        className: "admin-tooltip-trigger--link",
        content: [
          "Как добавить файл?",
          "1. Загрузите файл на Google Drive",
          "2. Откройте доступ по ссылке",
          "3. Скопируйте ссылку на файл",
          "4. Вставьте её сюда",
          "",
          "Система сама определит ID файла."
        ].join("\n")
      }),
      '</div>',
      '</div>',
      '<div class="admin-section-form" id="fileForm-' + blockId + '">',
      '<label>Название файла',
      '<input class="file-label-input" data-block-id="' + blockId + '" type="text" placeholder="Например: Чеклист.pdf" />',
      '</label>',
      '<label>Ссылка на файл Google Drive',
      '<input class="file-link-input" data-block-id="' + blockId + '" type="text" placeholder="https://drive.google.com/file/d/.../view" />',
      '</label>',
      '<p class="admin-hint admin-image-upload-hint">Или загрузите файл с компьютера (PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, ZIP, RAR, PNG, JPG, JPEG, WEBP), до 10 MB.</p>',
      '<label>Загрузить файл',
      '<input class="file-upload-input" data-block-id="' + blockId + '" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.rar,.png,.jpg,.jpeg,.webp" />',
      '</label>',
      '<button class="btn btn-primary save-file-btn" data-block-id="' + blockId + '" type="button">Сохранить файл</button>',
      '</div>',
      '<div class="admin-mini-cards">',
      renderFileCards(files),
      '</div>',
      '</section>'
    ].join("");
  }

  function renderImageTab(blockId) {
    var images = getImageItems(blockId);
    return [
      '<section class="admin-tab-panel">',
      '<div class="admin-panel-head">',
      '<h5>Картинка</h5>',
      '<div class="admin-panel-actions"></div>',
      '</div>',
      '<div class="admin-section-form" id="imageForm-' + blockId + '">',
      '<p class="admin-hint admin-image-upload-hint">Рекомендуемый формат: JPG или PNG.<br>Лучше использовать ширину от 1200 px.<br>Горизонтальные, квадратные и вертикальные изображения поддерживаются.<br>Можно загружать JPG, PNG или WEBP размером до 5 MB.</p>',
      '<label>Файл изображения',
      '<input class="image-file-input" data-block-id="' + blockId + '" type="file" accept="image/png,image/jpeg,image/webp" />',
      '</label>',
      '<label>Подпись (необязательно)',
      '<input class="image-alt-input" data-block-id="' + blockId + '" type="text" placeholder="Например: Схема питания на неделю" />',
      '</label>',
      '<button class="btn btn-primary save-image-btn" data-block-id="' + blockId + '" type="button">Загрузить картинку</button>',
      '</div>',
      '<div class="admin-mini-cards">',
      renderImageCards(images),
      '</div>',
      '</section>'
    ].join("");
  }

  function renderAudioTab(blockId) {
    var audio = getAudioItems(blockId).find(function (item) { return item.audio_url; });
    return [
      '<section class="admin-tab-panel"><div class="admin-panel-head"><h5>Голосовое сообщение</h5></div>',
      '<div class="admin-section-form">',
      '<p class="admin-hint">MP3 или M4A, до 50 MB. Новая загрузка заменит текущую запись.</p>',
      '<label>Аудиофайл<input class="audio-file-input" data-block-id="' + blockId + '" type="file" accept="audio/mpeg,audio/mp4,.mp3,.m4a"></label>',
      '<label>Название (необязательно)<input class="audio-title-input" data-block-id="' + blockId + '" type="text" value="' + escapeAttr(audio ? audio.audio_title || "" : "") + '" placeholder="Например: Комментарий к уроку"></label>',
      '<button class="btn btn-primary save-audio-btn" data-block-id="' + blockId + '" type="button">' + (audio ? 'Заменить запись' : 'Загрузить запись') + '</button>',
      '</div>',
      audio ? '<div class="admin-mini-card admin-mini-card--audio"><p><strong>' + escapeHtml(audio.audio_title || "Без названия") + '</strong></p><audio controls preload="metadata" src="' + escapeAttr(audio.audio_url) + '"></audio><button class="admin-btn-ghost delete-item-btn" data-item-id="' + audio.id + '" type="button">Удалить</button></div>' : '<div class="admin-empty">Голосовое сообщение не добавлено</div>',
      '</section>'
    ].join("");
  }

  function renderVideoCards(videos) {
    var validVideos = videos.filter(function (video) {
      return String(video.video_id || "").trim();
    });
    if (!validVideos.length) {
      return '<div class="admin-empty">Видео не добавлено</div>';
    }

    return validVideos.map(function (video) {
      return [
        '<div class="admin-mini-card">',
        '<p><strong>Видео</strong></p>',
        '<p>ID: ' + escapeHtml(video.video_id || "") + '</p>',
        '<button class="admin-btn-ghost delete-item-btn" data-item-id="' + video.id + '" type="button">Удалить</button>',
        '</div>'
      ].join("");
    }).join("");
  }

  function renderFileCards(files) {
    var validFiles = files.filter(function (file) {
      return String(file.file_id || "").trim();
    });
    if (!validFiles.length) {
      return '<div class="admin-empty">Файлы не добавлены</div>';
    }

    return validFiles.map(function (file) {
      var isUrlFile = /^https?:\/\//i.test(String(file.file_id || "").trim());
      return [
        '<div class="admin-mini-card">',
        '<p><strong>' + escapeHtml(file.file_label || "Без названия") + '</strong></p>',
        isUrlFile ? '<p>Файл загружен</p>' : '<p>ID: ' + escapeHtml(file.file_id || "") + '</p>',
        isUrlFile ? '<a class="admin-btn-ghost" href="' + escapeAttr(file.file_id || "") + '" target="_blank" rel="noopener noreferrer">Открыть</a>' : "",
        '<button class="admin-btn-ghost delete-item-btn" data-item-id="' + file.id + '" type="button">Удалить</button>',
        '</div>'
      ].join("");
    }).join("");
  }

  function renderImageCards(images) {
    if (!images.length) {
      return '<div class="admin-empty">Картинки не добавлены</div>';
    }

    return images.map(function (image) {
      return [
        '<div class="admin-mini-card admin-mini-card--image">',
        '<div class="admin-mini-card__image-wrap"><img src="' + escapeAttr(image.image_url || "") + '" alt="' + escapeAttr(image.image_alt || "Изображение урока") + '"></div>',
        image.image_alt ? '<p><strong>' + escapeHtml(image.image_alt) + '</strong></p>' : '<p><strong>Без подписи</strong></p>',
        '<button class="admin-btn-ghost delete-item-btn" data-item-id="' + image.id + '" type="button">Удалить</button>',
        '</div>'
      ].join("");
    }).join("");
  }

  function validateImageFile(file) {
    if (!file) {
      return { isValid: false, message: "Файл не выбран" };
    }
    if (ALLOWED_PREVIEW_MIME_TYPES.indexOf(file.type) === -1) {
      return { isValid: false, message: "Можно загружать только JPG, PNG или WEBP" };
    }
    if (file.size > MAX_PREVIEW_FILE_SIZE) {
      return { isValid: false, message: "Файл слишком большой. Максимум 5 MB" };
    }
    return { isValid: true, message: "" };
  }

  function sanitizeFileName(fileName) {
    return String(fileName || "preview")
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function getFileExtension(fileName) {
    var match = String(fileName || "").toLowerCase().match(/\.([a-z0-9]+)$/i);
    return match ? match[1] : "";
  }

  function validateLessonFile(file) {
    if (!file) return { isValid: false, message: "Файл не выбран" };
    var extension = getFileExtension(file.name);
    if (ALLOWED_LESSON_FILE_MIME_TYPES.indexOf(file.type) === -1 && ALLOWED_LESSON_FILE_EXTENSIONS.indexOf(extension) === -1) {
      return { isValid: false, message: "Неподдерживаемый формат файла." };
    }
    if (file.size > MAX_LESSON_FILE_SIZE) {
      return { isValid: false, message: "Файл слишком большой. Максимальный размер — 10 MB." };
    }
    return { isValid: true, message: "" };
  }

  async function saveLessonPreviewUrl(lessonId, url) {
    var client = getClient();
    if (!client) return null;

    var result = await client
      .from("lessons")
      .update({ preview_image_url: url || null })
      .eq("id", lessonId)
      .select()
      .single();

    if (result.error) {
      console.error(result.error);
      throw new Error("Не удалось сохранить превью урока");
    }

    return result.data;
  }

  function extractStoragePathFromPublicUrl(publicUrl, bucketName) {
    if (!publicUrl) return null;
    var marker = "/storage/v1/object/public/" + (bucketName || "lesson-previews") + "/";
    var markerIndex = publicUrl.indexOf(marker);
    if (markerIndex === -1) return null;
    return decodeURIComponent(publicUrl.slice(markerIndex + marker.length));
  }

  async function uploadLessonPreview(file) {
    if (!state.selectedLesson) {
      throw new Error("Сначала выберите урок");
    }

    var validation = validateImageFile(file);
    if (!validation.isValid) {
      throw new Error(validation.message);
    }

    var client = getClient();
    var config = getConfig();
    if (!client) throw new Error("Supabase client not initialized");

    var folderCourseId = getActiveCourseId() || state.selectedLesson.course_id || "course";
    var folderLessonId = state.selectedLesson.lesson_id || String(state.selectedLesson.id);
    var safeName = sanitizeFileName(file.name || "preview-image");
    var filePath = folderCourseId + "/" + folderLessonId + "/" + Date.now() + "-" + safeName;

    var uploadResult = await client.storage
      .from("lesson-previews")
      .upload(filePath, file, { upsert: false, contentType: file.type });

    if (uploadResult.error) {
      console.error(uploadResult.error);
      throw new Error("Ошибка загрузки файла в Storage");
    }

    var publicResult = client.storage.from("lesson-previews").getPublicUrl(filePath);
    var publicUrl = publicResult && publicResult.data ? publicResult.data.publicUrl : "";
    if (!publicUrl) {
      throw new Error("Не удалось получить public URL файла");
    }

    return { publicUrl: publicUrl, filePath: filePath };
  }

  async function uploadSectionImage(blockId, file) {
    if (!state.selectedLesson) {
      throw new Error("Сначала выберите урок");
    }

    var validation = validateImageFile(file);
    if (!validation.isValid) {
      throw new Error(validation.message);
    }

    var client = getClient();
    var config = getConfig();
    if (!client) throw new Error("Supabase client not initialized");

    var folderCourseId = getActiveCourseId() || state.selectedLesson.course_id || "course";
    var folderLessonId = state.selectedLesson.lesson_id || String(state.selectedLesson.id);
    var safeName = sanitizeFileName(file.name || "lesson-image");
    var filePath = folderCourseId + "/" + folderLessonId + "/" + String(blockId) + "/" + Date.now() + "_" + safeName;

    var uploadResult = await client.storage
      .from("lesson-images")
      .upload(filePath, file, { upsert: false, contentType: file.type });

    if (uploadResult.error) {
      console.error(uploadResult.error);
      throw new Error("Ошибка загрузки картинки в Storage");
    }

    var publicResult = client.storage.from("lesson-images").getPublicUrl(filePath);
    var publicUrl = publicResult && publicResult.data ? publicResult.data.publicUrl : "";
    if (!publicUrl) {
      throw new Error("Не удалось получить public URL картинки");
    }

    return { publicUrl: publicUrl, filePath: filePath };
  }

  function validateAudioFile(file) {
    if (!file) return { isValid: false, message: "Файл не выбран" };
    var extension = String(file.name || "").split(".").pop().toLowerCase();
    if (ALLOWED_AUDIO_MIME_TYPES.indexOf(file.type) === -1 || ALLOWED_AUDIO_EXTENSIONS.indexOf(extension) === -1) {
      return { isValid: false, message: "Можно загружать только MP3 или M4A" };
    }
    if (file.size > MAX_AUDIO_FILE_SIZE) return { isValid: false, message: "Файл слишком большой. Максимум 50 MB" };
    return { isValid: true };
  }

  async function uploadSectionAudio(blockId, file) {
    if (!state.selectedLesson) throw new Error("Сначала выберите урок");
    var validation = validateAudioFile(file);
    if (!validation.isValid) throw new Error(validation.message);
    var client = getClient();
    if (!client) throw new Error("Supabase client not initialized");
    var courseId = getActiveCourseId() || state.selectedLesson.course_id || "course";
    var lessonId = state.selectedLesson.lesson_id || String(state.selectedLesson.id);
    var path = courseId + "/" + lessonId + "/" + blockId + "/" + Date.now() + "_" + sanitizeFileName(file.name || "lesson-audio");
    var result = await client.storage.from("lesson-audio").upload(path, file, { upsert: false, contentType: file.type });
    if (result.error) throw new Error("Ошибка загрузки аудио в Storage");
    var publicResult = client.storage.from("lesson-audio").getPublicUrl(path);
    var publicUrl = publicResult && publicResult.data ? publicResult.data.publicUrl : "";
    if (!publicUrl) throw new Error("Не удалось получить public URL аудио");
    return { publicUrl: publicUrl, filePath: path };
  }

  async function uploadLessonFile(blockId, file) {
    if (!state.selectedLesson) throw new Error("Сначала выберите урок");
    var validation = validateLessonFile(file);
    if (!validation.isValid) throw new Error(validation.message);

    var client = getClient();
    if (!client) throw new Error("Supabase client not initialized");

    var folderCourseId = getActiveCourseId() || state.selectedLesson.course_id || "course";
    var folderLessonId = state.selectedLesson.lesson_id || String(state.selectedLesson.id);
    var safeName = sanitizeFileName(file.name || "lesson-file");
    var filePath = folderCourseId + "/" + folderLessonId + "/" + Date.now() + "-" + safeName;

    var uploadResult = await client.storage
      .from("course-files")
      .upload(filePath, file, { upsert: false, contentType: file.type || "application/octet-stream" });

    if (uploadResult.error) {
      console.error(uploadResult.error);
      throw new Error("Ошибка загрузки файла в Storage");
    }

    var publicResult = client.storage.from("course-files").getPublicUrl(filePath);
    var publicUrl = publicResult && publicResult.data ? publicResult.data.publicUrl : "";
    if (!publicUrl) throw new Error("Не удалось получить public URL файла");

    return { publicUrl: publicUrl, filePath: filePath, originalName: file.name || "" };
  }

  async function clearLessonPreview() {
    if (!state.selectedLesson) return;

    var previousUrl = state.selectedLesson.preview_image_url || "";
    var savedLesson = await saveLessonPreviewUrl(state.selectedLesson.id, null);
    state.selectedLesson = savedLesson;
    state.lessons = state.lessons.map(function (lesson) {
      return String(lesson.id) === String(savedLesson.id) ? savedLesson : lesson;
    });

    var storagePath = extractStoragePathFromPublicUrl(previousUrl);
    if (storagePath) {
      var client = getClient();
      if (client) {
        var removeResult = await client.storage.from("lesson-previews").remove([storagePath]);
        if (removeResult.error) {
          console.warn("Не удалось удалить файл из Storage:", removeResult.error.message);
        }
      }
    }

    renderLessonsList();
    renderLessonPreviewUploader();
    refreshPreviewData();
  }

  function initQuillForActiveSection(blockId) {
    if (!window.Quill) return;

    var container = document.querySelector('[data-quill-block-id="' + blockId + '"]');
    if (!container || state.quills[String(blockId)]) return;

    var quill = new window.Quill("#" + container.id, {
      theme: "snow",
      modules: {
        toolbar: [
          [{ header: [2, 3, false] }],
          ["bold", "italic", "underline"],
          [{ list: "ordered" }, { list: "bullet" }],
          ["link", "blockquote"],
          ["clean"]
        ]
      }
    });

    quill.root.innerHTML = container.getAttribute("data-initial-html") || "<p></p>";
    var draft = getQuillDraft(blockId);
    if (draft && draft.selection && typeof quill.setSelection === "function") {
      var selectionIndex = Math.min(draft.selection.index || 0, Math.max(quill.getLength() - 1, 0));
      var selectionLength = Math.min(draft.selection.length || 0, Math.max(quill.getLength() - selectionIndex - 1, 0));
      quill.setSelection(selectionIndex, selectionLength, "silent");
    }
    quill.on("text-change", function () {
      captureQuillDraft(blockId);
    });
    state.quills[String(blockId)] = quill;
  }

  async function selectLessonById(lessonDbId, options) {
    options = options || {};
    var lesson = state.lessons.find(function (item) {
      return String(item.id) === String(lessonDbId);
    });

    if (!lesson) return;

    state.selectedLesson = lesson;
    state.homeworkSettings = null;
    state.savedHomeworkSettings = null;
    state.homeworkSettingsLessonId = null;
    state.homeworkSettingsLoading = false;
    state.homeworkSettingsSaving = false;
    state.homeworkSettingsError = null;
    state.quills = {};
    state.editorDraftsByBlockId = {};
    state.activeSectionId = null;
    state.activeSectionTab = "text";

    state.blocks = await fetchLessonBlocks(lesson.id);
    state.blockGroups = await fetchLessonBlockGroups(lesson.id);
    var blockIds = state.blocks.map(function (block) { return block.id; });
    var allItems = await fetchItemsForBlocks(blockIds);
    setItemsByBlock(allItems);

    renderLessonsList();
    renderEditor();
    if (state.activeAdminTab === "lesson_settings") void loadHomeworkSettings(lesson.id);
    if (options.navigatePreview !== false) {
      navigatePreviewToLesson(lesson.lesson_id || lesson.id);
    }
  }

  async function duplicateLesson(lessonDbId) {
    var sourceLesson = state.lessons.find(function (lesson) {
      return String(lesson.id) === String(lessonDbId);
    });

    if (!sourceLesson) return;

    var client = getClient();
    if (!client) return;

    var sourceBlocks = await fetchLessonBlocks(sourceLesson.id);
    var sourceBlockIds = sourceBlocks.map(function (block) {
      return block.id;
    });
    var sourceItems = await fetchItemsForBlocks(sourceBlockIds);
    var sourceGroups = await fetchLessonBlockGroups(sourceLesson.id);

    var nextDayNumber = state.lessons.length
      ? Math.max.apply(null, state.lessons.map(function (lesson) {
        return lesson.day_number || 0;
      })) + 1
      : 1;

    var nextLessonPayload = cloneRecord(sourceLesson, [
      "id",
      "created_at",
      "updated_at",
      "day_number",
      "lesson_id",
      "group_title"
    ]);

    nextLessonPayload.day_number = nextDayNumber;
    nextLessonPayload.lesson_id = generateLessonId();
    nextLessonPayload.title = getDuplicateTitle(
      sourceLesson.title || "Урок",
      state.lessons.map(function (lesson) {
        return lesson.title;
      })
    );

    var lessonInsert = await client
      .from("lessons")
      .insert(nextLessonPayload)
      .select()
      .single();

    if (lessonInsert.error) {
      console.error(lessonInsert.error);
      alert("Ошибка дублирования урока");
      return;
    }

    var insertedLesson = lessonInsert.data;
    var oldToNewGroupId = {};
    var sortedSourceGroups = sourceGroups.slice().sort(function (a, b) {
      return (a.sort_order || 0) - (b.sort_order || 0);
    });

    for (var groupIndex = 0; groupIndex < sortedSourceGroups.length; groupIndex += 1) {
      var sourceGroup = sortedSourceGroups[groupIndex];
      var newGroupPayload = cloneRecord(sourceGroup, ["id", "created_at", "updated_at", "lesson_id"]);
      newGroupPayload.lesson_id = insertedLesson.id;
      newGroupPayload.course_id = getActiveCourseId();

      var groupInsert = await client
        .from("lesson_block_groups")
        .insert(newGroupPayload)
        .select()
        .single();

      if (groupInsert.error) {
        console.error(groupInsert.error);
        alert("Урок создан, но не удалось скопировать группы материалов полностью");
        break;
      }

      oldToNewGroupId[String(sourceGroup.id)] = groupInsert.data.id;
    }

    var oldToNewBlockId = {};

    var sortedSourceBlocks = sourceBlocks.slice().sort(function (a, b) {
      return (a.sort_order || 0) - (b.sort_order || 0);
    });

    for (var i = 0; i < sortedSourceBlocks.length; i += 1) {
      var sourceBlock = sortedSourceBlocks[i];
      var newBlockPayload = cloneRecord(sourceBlock, ["id", "created_at", "updated_at", "lesson_id"]);
      newBlockPayload.lesson_id = insertedLesson.id;
      newBlockPayload.group_id = sourceBlock.group_id ? (oldToNewGroupId[String(sourceBlock.group_id)] || null) : null;

      var blockInsert = await client
        .from("lesson_blocks")
        .insert(newBlockPayload)
        .select()
        .single();

      if (blockInsert.error) {
        console.error(blockInsert.error);
        alert("Урок создан, но не удалось скопировать материалы полностью");
        break;
      }

      oldToNewBlockId[String(sourceBlock.id)] = blockInsert.data.id;
    }

    var sortedSourceItems = sourceItems.slice().sort(function (a, b) {
      return (a.sort_order || 0) - (b.sort_order || 0);
    });

    for (var j = 0; j < sortedSourceItems.length; j += 1) {
      var sourceItem = sortedSourceItems[j];
      var mappedBlockId = oldToNewBlockId[String(sourceItem.block_id)];
      if (!mappedBlockId) continue;

      var newItemPayload = cloneRecord(sourceItem, ["id", "created_at", "updated_at", "block_id"]);
      newItemPayload.block_id = mappedBlockId;

      var itemInsert = await client
        .from("lesson_block_items")
        .insert(newItemPayload);

      if (itemInsert.error) {
        console.error(itemInsert.error);
        alert("Урок и материалы созданы, но часть материалов не скопирована");
        break;
      }
    }

    state.lessons.push(insertedLesson);
    state.lessons.sort(function (a, b) {
      return (a.day_number || 0) - (b.day_number || 0);
    });

    renderLessonsList();
    await selectLessonById(insertedLesson.id);
  }

  async function duplicateBlock(blockId) {
    if (!state.selectedLesson) return;

    var sourceIndex = state.blocks.findIndex(function (block) {
      return String(block.id) === String(blockId);
    });
    if (sourceIndex < 0) return;

    var sourceBlock = state.blocks[sourceIndex];
    var sourceItems = getItems(blockId).slice().sort(function (a, b) {
      return (a.sort_order || 0) - (b.sort_order || 0);
    });

    var client = getClient();
    if (!client) return;

    for (var i = sourceIndex + 1; i < state.blocks.length; i += 1) {
      var blockToShift = state.blocks[i];
      var newSortOrder = (blockToShift.sort_order || (i + 1)) + 1;

      var shiftResult = await client
        .from("lesson_blocks")
        .update({ sort_order: newSortOrder })
        .eq("id", blockToShift.id);

      if (shiftResult.error) {
        console.error(shiftResult.error);
        alert("Ошибка дублирования материала");
        return;
      }

      blockToShift.sort_order = newSortOrder;
    }

    var copiedBlockPayload = cloneRecord(sourceBlock, ["id", "created_at", "updated_at"]);
    copiedBlockPayload.lesson_id = state.selectedLesson.id;
    copiedBlockPayload.sort_order = (sourceBlock.sort_order || (sourceIndex + 1)) + 1;
    if (String(sourceBlock.title || "").trim()) {
      copiedBlockPayload.title = getDuplicateTitle(sourceBlock.title, state.blocks.map(function (block) {
        return block.title;
      }));
    }

    var blockInsert = await client
      .from("lesson_blocks")
      .insert(copiedBlockPayload)
      .select()
      .single();

    if (blockInsert.error) {
      console.error(blockInsert.error);
      alert("Ошибка дублирования материала");
      return;
    }

    var duplicatedBlock = blockInsert.data;
    var duplicatedItems = [];

    for (var j = 0; j < sourceItems.length; j += 1) {
      var sourceItem = sourceItems[j];
      var copiedItemPayload = cloneRecord(sourceItem, ["id", "created_at", "updated_at", "block_id"]);
      copiedItemPayload.block_id = duplicatedBlock.id;

      var itemInsert = await client
        .from("lesson_block_items")
        .insert(copiedItemPayload)
        .select()
        .single();

      if (itemInsert.error) {
        console.error(itemInsert.error);
        alert("Материал создана, но не все материалы удалось скопировать");
        continue;
      }

      duplicatedItems.push(itemInsert.data);
    }

    state.blocks.splice(sourceIndex + 1, 0, duplicatedBlock);
    state.blockItemsByBlockId[String(duplicatedBlock.id)] = duplicatedItems;
    state.activeSectionId = String(duplicatedBlock.id);
    state.activeSectionTab = "text";
    state.quills = {};

    renderEditor();
  }

  async function createLesson() {
    var client = getClient();
    var config = getConfig();
    if (!client) return;
    var limit = getCurrentTariffLimit();
    if (state.lessons.length >= limit.lessonsPerCourse) {
      showTariffLimitMessage(
        "Вы достигли лимита пробного тарифа\nНа пробном тарифе доступно " + limit.lessonsPerCourse + " урока в курсе. Чтобы добавить больше уроков и полноценно запустить курс — активируйте доступ."
      );
      return;
    }

    var nextDay = state.lessons.length
      ? Math.max.apply(null, state.lessons.map(function (lesson) { return lesson.day_number || 0; })) + 1
      : 1;

    var result = await client
      .from("lessons")
      .insert({
        course_id: getActiveCourseId(),
        lesson_id: generateLessonId(),
        day_number: nextDay,
        lesson_label: "",
        title: "Новый модуль",
        subtitle: "",
        preview_image_url: null
      })
      .select()
      .single();

    if (result.error) {
      console.error(result.error);
      alert("Ошибка создания урока");
      return;
    }

    state.lessons.push(result.data);
    state.lessons.sort(function (a, b) {
      return (a.day_number || 0) - (b.day_number || 0);
    });

    renderLessonsList();
    await selectLessonById(result.data.id);
  }

  async function saveLesson() {
    if (!state.selectedLesson) return;

    var client = getClient();
    if (!client) return;

    var payload = {
      title: document.getElementById("titleInput").value.trim(),
      subtitle: document.getElementById("subtitleInput").value.trim(),
      day_number: Number(document.getElementById("dayNumberInput").value) || null,
      lesson_label: document.getElementById("lessonLabelInput").value.trim()
    };

    if (state.courseStructure === "grouped") {
      var startsGroup = document.getElementById("lessonStartsGroupInput").checked;
      var groupTitle = document.getElementById("lessonGroupTitleInput").value.trim();
      if (startsGroup && !groupTitle) {
        alert("Введите название раздела");
        return;
      }
      payload.group_title = startsGroup ? groupTitle : null;
    }

    if (!state.selectedLesson.lesson_id) {
      payload.lesson_id = generateLessonId();
    }

    var result = await client
      .from("lessons")
      .update(payload)
      .eq("id", state.selectedLesson.id)
      .select()
      .single();

    if (result.error) {
      console.error(result.error);
      alert("Ошибка сохранения урока");
      return;
    }

    state.selectedLesson = result.data;
    state.lessons = state.lessons.map(function (lesson) {
      return String(lesson.id) === String(result.data.id) ? result.data : lesson;
    }).sort(function (a, b) {
      return (a.day_number || 0) - (b.day_number || 0);
    });

    renderLessonsList();
    renderEditor();
    refreshPreviewData();
    alert("Урок сохранён");
  }

  async function deleteLesson() {
    if (!state.selectedLesson) return;

    var client = getClient();
    if (!client) return;

    var lessonToDelete = state.selectedLesson;
    var deleteConfirmation = "Удалить модуль полностью? Будут удалены все материалы, текст, видео и файлы этого модуля. Это действие нельзя отменить.";
    if (String(lessonToDelete.group_title || "").trim()) {
      deleteConfirmation += "\n\nЭтот урок начинает раздел, поэтому после удаления заголовок раздела исчезнет. Чтобы сохранить раздел, назначьте следующий урок его началом.";
    }
    var confirmed = window.confirm(deleteConfirmation);
    if (!confirmed) return;

    var lessonBlocksResult = await client
      .from("lesson_blocks")
      .select("id")
      .eq("lesson_id", lessonToDelete.id);

    if (lessonBlocksResult.error) {
      console.error(lessonBlocksResult.error);
      alert("Не удалось получить материалы урока перед удалением");
      return;
    }

    var blockIds = (lessonBlocksResult.data || []).map(function (block) {
      return block.id;
    });
    var lessonAudioUrls = [];

    if (blockIds.length) {
      var audioItemsResult = await client
        .from("lesson_block_items")
        .select("audio_url")
        .in("block_id", blockIds)
        .not("audio_url", "is", null);

      if (audioItemsResult.error) {
        console.error(audioItemsResult.error);
        alert("Не удалось получить аудиофайлы урока перед удалением");
        return;
      }
      lessonAudioUrls = Array.from(new Set((audioItemsResult.data || []).map(function (item) {
        return item.audio_url;
      }).filter(Boolean)));

      var deleteItemsResult = await client
        .from("lesson_block_items")
        .delete()
        .in("block_id", blockIds);

      if (deleteItemsResult.error) {
        console.error(deleteItemsResult.error);
        alert("Не удалось удалить материалы урока");
        return;
      }

      for (var audioIndex = 0; audioIndex < lessonAudioUrls.length; audioIndex += 1) {
        await removeUnreferencedAudio(lessonAudioUrls[audioIndex]);
      }
    }

    var deleteBlocksResult = await client
      .from("lesson_blocks")
      .delete()
      .eq("lesson_id", lessonToDelete.id);

    if (deleteBlocksResult.error) {
      console.error(deleteBlocksResult.error);
      alert("Не удалось удалить материалы урока");
      return;
    }

    var deleteGroupsResult = await client
      .from("lesson_block_groups")
      .delete()
      .eq("lesson_id", lessonToDelete.id);

    if (deleteGroupsResult.error) {
      console.error(deleteGroupsResult.error);
      alert("Не удалось удалить группы материалов урока");
      return;
    }

    var deleteLessonResult = await client
      .from("lessons")
      .delete()
      .eq("id", lessonToDelete.id);

    if (deleteLessonResult.error) {
      console.error(deleteLessonResult.error);
      alert("Не удалось удалить урок");
      return;
    }

    var storagePath = extractStoragePathFromPublicUrl(lessonToDelete.preview_image_url || "");
    if (storagePath) {
      var removePreviewResult = await client.storage.from("lesson-previews").remove([storagePath]);
      if (removePreviewResult.error) {
        console.warn("Не удалось удалить preview из Storage:", removePreviewResult.error.message);
      }
    }

    state.lessons = state.lessons.filter(function (lesson) {
      return String(lesson.id) !== String(lessonToDelete.id);
    });

    if (state.lessons.length) {
      await selectLessonById(state.lessons[0].id);
    } else {
      state.selectedLesson = null;
      state.blocks = [];
      state.blockItemsByBlockId = {};
      state.blockGroups = [];
      state.quills = {};
      state.editorDraftsByBlockId = {};
      state.activeSectionId = null;
      state.activeSectionTab = "text";
      renderLessonsList();
      renderEditor();
    }

    alert("Урок удалён");
  }

  async function createMaterial(type) {
    if (!state.selectedLesson) {
      alert("Сначала выберите урок");
      return;
    }

    var client = getClient();
    if (!client) return;

    var topLevelOrders = getLessonDisplayOrderItems().map(function (item) { return item.data.sort_order || 0; });
    var nextOrder = topLevelOrders.length ? Math.max.apply(null, topLevelOrders) + 1 : 1;

    var newBlockPayload = {
      lesson_id: state.selectedLesson.id,
      sort_order: nextOrder,
      block_type: "section",
      group_id: null
    };

    if (type === "video") {
      newBlockPayload.video_description = null;
    }

    var result = await client
      .from("lesson_blocks")
      .insert(newBlockPayload)
      .select()
      .single();

    if (result.error) {
      console.error(result.error);
      alert("Ошибка создания материала: " + result.error.message);
      return;
    }

    var createdBlock = result.data;
    var materialType = ["text", "video", "image", "file", "audio"].indexOf(type) >= 0 ? type : "text";
    var itemPayload = {
      block_id: createdBlock.id,
      sort_order: 1,
      item_type: materialType
    };
    if (materialType === "text") itemPayload.text_html = "<p></p>";
    if (materialType === "video") itemPayload.video_id = null;
    if (materialType === "file") {
      itemPayload.file_label = null;
      itemPayload.file_id = null;
    }
    if (materialType === "image") {
      itemPayload.image_url = null;
      itemPayload.image_alt = null;
    }
    if (materialType === "audio") {
      itemPayload.audio_url = null;
      itemPayload.audio_title = null;
    }

    var createdItem = null;
    var itemInsertResult = await client
      .from("lesson_block_items")
      .insert(itemPayload)
      .select()
      .single();

    if (itemInsertResult.error) {
      console.warn("Не удалось создать материал сразу, будет создан при сохранении:", itemInsertResult.error);
    } else {
      createdItem = itemInsertResult.data;
    }

    state.blocks.push(createdBlock);
    state.blocks.sort(function (a, b) {
      return (a.sort_order || 0) - (b.sort_order || 0);
    });
    state.blockItemsByBlockId[String(createdBlock.id)] = createdItem ? [createdItem] : [];
    state.activeSectionId = String(createdBlock.id);
    state.activeSectionTab = materialType;
    state.quills = {};

    renderBlocksList();
    refreshPreviewData();
  }

  async function updateDisplayOrderItem(item, sortOrder) {
    var client = getClient();
    if (!client) return false;
    var table = item.type === "group" ? "lesson_block_groups" : "lesson_blocks";
    var result = await client
      .from(table)
      .update({ sort_order: sortOrder })
      .eq("id", item.data.id);

    if (result.error) {
      console.error(result.error);
      alert("Ошибка сохранения общего порядка отображения");
      return false;
    }

    item.data.sort_order = sortOrder;
    return true;
  }

  async function normalizeLessonDisplayOrder(displayItems) {
    var items = displayItems || getLessonDisplayOrderItems();
    for (var i = 0; i < items.length; i += 1) {
      var nextOrder = i + 1;
      if ((items[i].data.sort_order || 0) !== nextOrder) {
        if (!(await updateDisplayOrderItem(items[i], nextOrder))) return false;
      }
    }
    state.blocks.sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); });
    state.blockGroups.sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); });
    return true;
  }

  async function swapDisplayOrderItem(itemType, itemId, direction) {
    var displayItems = getLessonDisplayOrderItems();
    var currentIndex = displayItems.findIndex(function (item) {
      return item.type === itemType && String(item.id) === String(itemId);
    });
    if (currentIndex < 0) return false;

    var swapIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (swapIndex < 0 || swapIndex >= displayItems.length) return false;

    var moved = displayItems.splice(currentIndex, 1)[0];
    displayItems.splice(swapIndex, 0, moved);

    if (!(await normalizeLessonDisplayOrder(displayItems))) return false;
    renderEditor();
    return true;
  }

  async function swapBlockWithinMaterials(blockId, direction) {
    var sourceBlock = state.blocks.find(function (block) { return String(block.id) === String(blockId); });
    if (!sourceBlock) return;
    var scopedBlocks = state.blocks.filter(function (block) {
      return String(block.group_id || "") === String(sourceBlock.group_id || "");
    }).sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); });
    var currentIndex = scopedBlocks.findIndex(function (block) {
      return String(block.id) === String(blockId);
    });
    if (currentIndex < 0) return;

    var swapIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (swapIndex < 0 || swapIndex >= scopedBlocks.length) return;

    var currentBlock = scopedBlocks[currentIndex];
    var targetBlock = scopedBlocks[swapIndex];
    var currentItem = { type: "block", id: String(currentBlock.id), data: currentBlock };
    var targetItem = { type: "block", id: String(targetBlock.id), data: targetBlock };
    var currentOrder = currentBlock.sort_order || currentIndex + 1;
    var targetOrder = targetBlock.sort_order || swapIndex + 1;

    if (!(await updateDisplayOrderItem(currentItem, targetOrder))) return;
    if (!(await updateDisplayOrderItem(targetItem, currentOrder))) return;

    state.blocks.sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); });
    renderEditor();
  }

  async function swapBlocks(blockId, direction) {
    var block = state.blocks.find(function (item) { return String(item.id) === String(blockId); });
    if (!block) return;
    if (!block.group_id && state.blockGroups.length) {
      await swapDisplayOrderItem("block", blockId, direction);
      return;
    }
    await swapBlockWithinMaterials(blockId, direction);
  }

  async function swapBlockGroup(groupId, direction) {
    await swapDisplayOrderItem("group", groupId, direction);
  }

  function resetDragAndDropState() {
    state.dnd.draggedBlockId = null;
    state.dnd.dropTargetBlockId = null;
    state.dnd.dropPosition = null;
    state.dnd.originalOrder = null;
    state.dnd.dropHappened = false;
  }

  function clearDragOverClasses() {
    var cards = document.querySelectorAll(".admin-block-item");
    cards.forEach(function (card) {
      card.classList.remove("drag-over-top");
      card.classList.remove("drag-over-bottom");
    });
  }

  function getBlocksFromDomOrder() {
    var cards = Array.prototype.slice.call(document.querySelectorAll("#blocksList .admin-block-item[data-block-id]"));
    if (!cards.length) return null;

    var byId = {};
    state.blocks.forEach(function (block) {
      byId[String(block.id)] = block;
    });

    var ordered = cards.map(function (card) {
      return byId[String(card.getAttribute("data-block-id"))];
    }).filter(Boolean);

    if (ordered.length !== state.blocks.length) return null;
    return ordered;
  }

  function refreshBlockIndicesInDom() {
    var cards = document.querySelectorAll("#blocksList .admin-block-item");
    cards.forEach(function (card, index) {
      var title = card.querySelector(".admin-block-head h4");
      if (title) {
        title.textContent = "Материал " + (index + 1);
      }
    });
  }

  async function saveBlocksOrder(orderedBlocks, options) {
    if (!orderedBlocks || !orderedBlocks.length) return;
    var shouldRerender = !(options && options.skipRerender);

    var client = getClient();
    if (!client) return;

    var updates = orderedBlocks.map(function (block, index) {
      return {
        id: block.id,
        newOrder: index + 1,
        oldOrder: block.sort_order || 0
      };
    }).filter(function (entry) {
      return entry.newOrder !== entry.oldOrder;
    });

    for (var i = 0; i < updates.length; i += 1) {
      var updateEntry = updates[i];
      var updateResult = await client
        .from("lesson_blocks")
        .update({ sort_order: updateEntry.newOrder })
        .eq("id", updateEntry.id);

      if (updateResult.error) {
        console.error(updateResult.error);
        alert("Ошибка сохранения нового порядка материалов");
        return;
      }
    }

    state.blocks = orderedBlocks.map(function (block, index) {
      return Object.assign({}, block, { sort_order: index + 1 });
    });

    if (shouldRerender) {
      renderBlocksList();
    } else {
      refreshBlockIndicesInDom();
    }
    refreshPreviewData();
  }

  async function saveBlockGroupSelection(blockId, groupId) {
    var client = getClient();
    if (!client) return false;

    var block = getBlockById(blockId);
    var previousGroupId = block && block.group_id ? String(block.group_id) : "";
    var normalizedGroupId = groupId || null;
    var wasEditorOpen = String(state.activeSectionId || "") === String(blockId);
    if (wasEditorOpen) {
      captureQuillDraft(blockId);
    }

    var payload = { group_id: normalizedGroupId };
    if (normalizedGroupId) {
      var groupBlocks = state.blocks.filter(function (block) {
        return String(block.group_id || "") === String(normalizedGroupId) && String(block.id) !== String(blockId);
      });
      payload.sort_order = groupBlocks.length ? Math.max.apply(null, groupBlocks.map(function (block) { return block.sort_order || 0; })) + 1 : 1;
    } else {
      var topLevelOrders = getLessonDisplayOrderItems().filter(function (item) {
        return !(item.type === "block" && String(item.id) === String(blockId));
      }).map(function (item) { return item.data.sort_order || 0; });
      payload.sort_order = topLevelOrders.length ? Math.max.apply(null, topLevelOrders) + 1 : 1;
    }

    var result = await client
      .from("lesson_blocks")
      .update(payload)
      .eq("id", blockId)
      .select()
      .single();

    if (result.error) {
      console.error(result.error);
      var failedSelect = document.querySelector('.block-group-select[data-block-id="' + blockId + '"]');
      if (failedSelect) failedSelect.value = previousGroupId;
      showAdminNotice("Не удалось сохранить группу материала", "error");
      return false;
    }

    state.blocks = state.blocks.map(function (block) {
      return String(block.id) === String(blockId) ? result.data : block;
    });
    if (wasEditorOpen) {
      state.activeSectionId = String(blockId);
    }
    if (!normalizedGroupId) {
      await normalizeLessonDisplayOrder();
    }

    resetRenderedQuills();
    renderEditor();
    showAdminNotice("Группа изменена");
    return true;
  }

  async function upsertBlockGroup(groupId) {
    if (!state.selectedLesson) return;
    var existing = state.blockGroups.find(function (group) { return String(group.id) === String(groupId); }) || {};
    var title = window.prompt("Название группы", existing.title || "");
    if (title === null) return;
    title = title.trim();
    if (!title) { alert("Введите название группы"); return; }
    var description = window.prompt("Описание группы (необязательно)", existing.description || "");
    if (description === null) return;
    var topLevelOrders = getLessonDisplayOrderItems().filter(function (item) {
      return !(item.type === "group" && String(item.id) === String(groupId));
    }).map(function (item) { return item.data.sort_order || 0; });
    var defaultOrder = existing.sort_order || (topLevelOrders.length ? Math.max.apply(null, topLevelOrders) + 1 : 1);
    var sortOrderValue = window.prompt("Порядок отображения", String(defaultOrder));
    if (sortOrderValue === null) return;
    var sortOrder = Number(sortOrderValue) || defaultOrder;
    var payload = {
      course_id: getActiveCourseId(),
      lesson_id: state.selectedLesson.id,
      title: title,
      description: description.trim() || null,
      sort_order: sortOrder
    };
    var client = getClient();
    if (!client) return;
    var query = groupId ? client.from("lesson_block_groups").update(payload).eq("id", groupId) : client.from("lesson_block_groups").insert(payload);
    var result = await query.select().single();
    if (result.error) { console.error(result.error); alert("Не удалось сохранить группу"); return; }
    if (groupId) {
      state.blockGroups = state.blockGroups.map(function (group) { return String(group.id) === String(groupId) ? result.data : group; });
    } else {
      state.blockGroups.push(result.data);
    }
    state.blockGroups.sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); });
    await normalizeLessonDisplayOrder();
    renderEditor();
  }

  async function deleteBlockGroup(groupId) {
    if (!window.confirm("Удалить группу? Материалы не удалятся и перейдут в «Без группы».")) return;
    var client = getClient();
    if (!client) return;
    var result = await client.from("lesson_block_groups").delete().eq("id", groupId);
    if (result.error) { console.error(result.error); alert("Не удалось удалить группу"); return; }
    state.blockGroups = state.blockGroups.filter(function (group) { return String(group.id) !== String(groupId); });
    state.blocks = state.blocks.map(function (block) {
      return String(block.group_id || "") === String(groupId) ? Object.assign({}, block, { group_id: null }) : block;
    });
    renderEditor();
  }

  async function deleteBlock(blockId) {
    var client = getClient();
    if (!client) return;

    var confirmDelete = window.confirm("Удалить материал и его содержимое?");
    if (!confirmDelete) return;

    var audioItemsResult = await client
      .from("lesson_block_items")
      .select("audio_url")
      .eq("block_id", blockId)
      .not("audio_url", "is", null);

    if (audioItemsResult.error) {
      console.error(audioItemsResult.error);
      alert("Не удалось получить аудиофайлы материала перед удалением");
      return;
    }
    var blockAudioUrls = Array.from(new Set((audioItemsResult.data || []).map(function (item) {
      return item.audio_url;
    }).filter(Boolean)));

    var deleteItemsResult = await client
      .from("lesson_block_items")
      .delete()
      .eq("block_id", blockId);

    if (deleteItemsResult.error) {
      console.error(deleteItemsResult.error);
      alert("Ошибка удаления контента материала!");
      return;
    }

    for (var audioIndex = 0; audioIndex < blockAudioUrls.length; audioIndex += 1) {
      await removeUnreferencedAudio(blockAudioUrls[audioIndex]);
    }

    var deleteBlockResult = await client
      .from("lesson_blocks")
      .delete()
      .eq("id", blockId);

    if (deleteBlockResult.error) {
      console.error(deleteBlockResult.error);
      alert("Ошибка удаления материала");
      return;
    }

    state.blocks = state.blocks.filter(function (block) {
      return String(block.id) !== String(blockId);
    });
    delete state.blockItemsByBlockId[String(blockId)];
    delete state.quills[String(blockId)];

    if (String(state.activeSectionId) === String(blockId)) {
      state.activeSectionId = null;
      state.activeSectionTab = "text";
    }

    renderEditor();
  }

  async function ensureTextItem(blockId) {
    var existing = getTextItem(blockId);
    if (existing) return existing;

    var client = getClient();
    if (!client) return null;

    var result = await client
      .from("lesson_block_items")
      .insert({
        block_id: blockId,
        sort_order: 1,
        item_type: "text",
        text_html: "<p></p>"
      })
      .select()
      .single();

    if (result.error) {
      console.error(result.error);
      showAdminNotice("Ошибка создания текстового содержимого", "error");
      return null;
    }

    var key = String(blockId);
    if (!state.blockItemsByBlockId[key]) {
      state.blockItemsByBlockId[key] = [];
    }
    state.blockItemsByBlockId[key].push(result.data);
    return result.data;
  }

  async function saveTextItem(blockId) {
    var quill = state.quills[String(blockId)];
    if (!quill) return;

    var textItem = await ensureTextItem(blockId);
    if (!textItem) return;

    var client = getClient();
    if (!client) return;

    var result = await client
      .from("lesson_block_items")
      .update({ text_html: quill.root.innerHTML })
      .eq("id", textItem.id)
      .select()
      .single();

    if (result.error) {
      console.error(result.error);
      showAdminNotice("Ошибка сохранения текста материала", "error");
      return;
    }

    var key = String(blockId);
    var nextItems = getItems(blockId).map(function (item) {
      return String(item.id) === String(result.data.id) ? result.data : item;
    });
    if (!nextItems.some(function (item) { return String(item.id) === String(result.data.id); })) {
      nextItems.push(result.data);
    }
    state.blockItemsByBlockId[key] = nextItems;

    quill.root.innerHTML = result.data.text_html || "<p></p>";
    clearQuillDraft(blockId);
    refreshBlockCardMeta(blockId);
    refreshPreviewData();
    showAdminNotice("Текст сохранён");
  }

  async function saveVideoDescription(blockId, description) {
    var client = getClient();
    if (!client) return false;

    var normalizedDescription = sanitizeVideoDescription(description);
    var payload = { video_description: normalizedDescription.trim() ? normalizedDescription : null };
    var result = await client
      .from("lesson_blocks")
      .update(payload)
      .eq("id", blockId)
      .select()
      .single();

    if (result.error) {
      console.error(result.error);
      alert("Ошибка сохранения описания видео");
      return false;
    }

    var block = getBlockById(blockId);
    if (block) block.video_description = result.data.video_description;
    return true;
  }

  async function createVideoItem(blockId, videoId) {
    if (!videoId) return null;

    var client = getClient();
    if (!client) return;

    var result = await client
      .from("lesson_block_items")
      .insert({
        block_id: blockId,
        sort_order: getNextBlockItemOrder(blockId),
        item_type: "video",
        video_id: videoId
      })
      .select()
      .single();

    if (result.error) {
      console.error(result.error);
      alert("Ошибка создания видео");
      return null;
    }

    getItems(blockId).push(result.data);
    renderBlocksList();
    refreshPreviewData();
    return result.data;
  }

  async function createFileItem(blockId, fileLabel, fileId) {
    if (!fileLabel || !fileId) return;

    var client = getClient();
    if (!client) return;

    var result = await client
      .from("lesson_block_items")
      .insert({
        block_id: blockId,
        sort_order: getNextBlockItemOrder(blockId),
        item_type: "file",
        file_label: fileLabel,
        file_id: fileId
      })
      .select()
      .single();

    if (result.error) {
      console.error(result.error);
      alert("Ошибка создания файла");
      return;
    }

    getItems(blockId).push(result.data);
    renderBlocksList();
    refreshPreviewData();
  }

  async function createImageItem(blockId, imageUrl, imageAlt) {
    if (!imageUrl) return null;

    var client = getClient();
    if (!client) return null;

    var result = await client
      .from("lesson_block_items")
      .insert({
        block_id: blockId,
        sort_order: getNextBlockItemOrder(blockId),
        item_type: "image",
        image_url: imageUrl,
        image_alt: imageAlt || null
      })
      .select()
      .single();

    if (result.error) {
      console.error(result.error);
      alert("Ошибка сохранения картинки в материале");
      return null;
    }

    getItems(blockId).push(result.data);
    renderBlocksList();
    refreshPreviewData();
    return result.data;
  }

  async function saveAudioItem(blockId, audioUrl, audioTitle) {
    var client = getClient();
    if (!client || !audioUrl) return null;
    var existing = getAudioItems(blockId)[0];
    var query = existing
      ? client.from("lesson_block_items").update({ audio_url: audioUrl, audio_title: audioTitle || null }).eq("id", existing.id)
      : client.from("lesson_block_items").insert({ block_id: blockId, sort_order: getNextBlockItemOrder(blockId), item_type: "audio", audio_url: audioUrl, audio_title: audioTitle || null });
    var result = await query.select().single();
    if (result.error) { console.error(result.error); alert("Ошибка сохранения голосового сообщения"); return null; }
    var items = getItems(blockId);
    if (existing) state.blockItemsByBlockId[String(blockId)] = items.map(function (item) { return String(item.id) === String(existing.id) ? result.data : item; });
    else items.push(result.data);
    renderBlocksList();
    refreshPreviewData();
    return { item: result.data, previousUrl: existing ? existing.audio_url : null };
  }

  async function updateAudioTitle(blockId, audioTitle) {
    var existing = getAudioItems(blockId).find(function (item) { return item.audio_url; });
    var client = getClient();
    if (!client || !existing) return null;
    var result = await client.from("lesson_block_items")
      .update({ audio_title: audioTitle || null })
      .eq("id", existing.id)
      .select()
      .single();
    if (result.error) {
      console.error(result.error);
      alert("Ошибка сохранения названия голосового сообщения");
      return null;
    }
    state.blockItemsByBlockId[String(blockId)] = getItems(blockId).map(function (item) {
      return String(item.id) === String(existing.id) ? result.data : item;
    });
    renderBlocksList();
    refreshPreviewData();
    return result.data;
  }

  async function removeUnreferencedAudio(audioUrl) {
    if (!audioUrl) return;
    var client = getClient();
    var references = await client.from("lesson_block_items").select("id").eq("audio_url", audioUrl).limit(1);
    if (references.error || (references.data || []).length) return;
    var path = extractStoragePathFromPublicUrl(audioUrl, "lesson-audio");
    if (path) await client.storage.from("lesson-audio").remove([path]);
  }

  async function deleteItem(itemId) {
    var client = getClient();
    if (!client) return;

    var itemToDelete = null;
    Object.keys(state.blockItemsByBlockId).forEach(function (key) {
      var found = (state.blockItemsByBlockId[key] || []).find(function (item) {
        return String(item.id) === String(itemId);
      });
      if (found) itemToDelete = found;
    });

    var result = await client
      .from("lesson_block_items")
      .delete()
      .eq("id", itemId);

    if (result.error) {
      console.error(result.error);
      alert("Ошибка удаления");
      return;
    }

    Object.keys(state.blockItemsByBlockId).forEach(function (key) {
      state.blockItemsByBlockId[key] = state.blockItemsByBlockId[key].filter(function (item) {
        return String(item.id) !== String(itemId);
      });
    });

    if (itemToDelete && itemToDelete.item_type === "image" && itemToDelete.image_url) {
      var storagePath = extractStoragePathFromPublicUrl(itemToDelete.image_url, "lesson-images");
      if (storagePath) {
        var removeResult = await client.storage.from("lesson-images").remove([storagePath]);
        if (removeResult.error) {
          console.warn("Не удалось удалить картинку из Storage:", removeResult.error.message);
        }
      }
    }
    if (itemToDelete && itemToDelete.item_type === "audio" && itemToDelete.audio_url) {
      await removeUnreferencedAudio(itemToDelete.audio_url);
    }

    renderBlocksList();
    refreshPreviewData();
  }

  async function handleLessonPreviewUpload(event) {
    var file = event && event.target && event.target.files ? event.target.files[0] : null;
    if (!file || !state.selectedLesson) return;

    try {
      var uploadResult = await uploadLessonPreview(file);
      var savedLesson = await saveLessonPreviewUrl(state.selectedLesson.id, uploadResult.publicUrl);

      state.selectedLesson = savedLesson;
      state.lessons = state.lessons.map(function (lesson) {
        return String(lesson.id) === String(savedLesson.id) ? savedLesson : lesson;
      });

      renderLessonsList();
      renderLessonPreviewUploader();
        refreshPreviewData();
      alert("Превью модуля загружено");
    } catch (error) {
      console.error(error);
      alert(error && error.message ? error.message : "Не удалось загрузить превью");
    } finally {
      event.target.value = "";
    }
  }

  function isTouchTooltipMode() {
    return window.matchMedia("(hover: none), (pointer: coarse)").matches;
  }

  function ensureTooltipPopover() {
    if (tooltipState.popover) return tooltipState.popover;

    var popover = document.createElement("div");
    popover.className = "admin-tooltip-popover";
    popover.hidden = true;
    popover.setAttribute("role", "tooltip");
    popover.innerHTML = [
      '<p class="admin-tooltip-popover__title"></p>',
      '<p class="admin-tooltip-popover__body"></p>',
      '<button class="admin-tooltip-popover__kinescope-link" type="button" hidden>Как загрузить видео в Kinescope?</button>'
    ].join("");
    document.body.appendChild(popover);
    tooltipState.popover = popover;
    return popover;
  }

  function ensureKinescopeHelpModal() {
    var existing = document.getElementById("kinescopeHelpModal");
    if (existing) return existing;
    var modal = document.createElement("div");
    modal.id = "kinescopeHelpModal";
    modal.className = "admin-kinescope-modal";
    modal.hidden = true;
    modal.innerHTML = [
      '<div class="admin-kinescope-modal__backdrop" data-kinescope-close="true"></div>',
      '<div class="admin-kinescope-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="kinescopeHelpTitle">',
      '<h3 id="kinescopeHelpTitle" class="admin-kinescope-modal__title">Kinescope — загрузка видео</h3>',
      '<div class="admin-kinescope-modal__content">',
      '<section class="admin-kinescope-step"><p class="admin-kinescope-step__text">1. Перейдите на сайт:<br><a href="https://kinescope.ru" target="_blank" rel="noopener noreferrer">https://kinescope.ru</a></p></section>',
      '<section class="admin-kinescope-step"><p class="admin-kinescope-step__text">2. Нажмите “Начать бесплатно”</p><img class="admin-kinescope-step__image" src="assets/images/k1.jpg" alt="Шаг 2: кнопка Начать бесплатно в Kinescope" loading="lazy"></section>',
      '<section class="admin-kinescope-step"><p class="admin-kinescope-step__text">3. Пройдите регистрацию или авторизацию через Google или VK</p><img class="admin-kinescope-step__image" src="assets/images/k2.jpg" alt="Шаг 3: регистрация или вход в Kinescope" loading="lazy"></section>',
      '<section class="admin-kinescope-step"><p class="admin-kinescope-step__text">4. Ответьте на краткий опрос<br><span class="admin-kinescope-step__subtext">(ответы не важны)</span></p><img class="admin-kinescope-step__image" src="assets/images/k3.jpg" alt="Шаг 4: опрос при регистрации в Kinescope" loading="lazy"></section>',
      '<section class="admin-kinescope-step"><p class="admin-kinescope-step__text">5. Загрузите видео в Kinescope</p><img class="admin-kinescope-step__image" src="assets/images/k4.jpg" alt="Шаг 5: загрузка видео в Kinescope" loading="lazy"></section>',
      '<section class="admin-kinescope-step"><p class="admin-kinescope-step__text">6. Скопируйте ссылку на видео</p><img class="admin-kinescope-step__image" src="assets/images/k5.jpg" alt="Шаг 6: копирование ссылки на видео в Kinescope" loading="lazy"></section>',
      '<section class="admin-kinescope-step"><p class="admin-kinescope-step__text">7. Вставьте ссылку в редакторе контента WebApp</p><img class="admin-kinescope-step__image" src="assets/images/k6.jpg" alt="Шаг 7: вставка ссылки в редакторе WebApp" loading="lazy"></section>',
      '<p class="admin-kinescope-modal__note">Kinescope рекомендуется для курсов: без рекламы, защита видео и лучшая работа в Telegram.</p>',
      '</div>',
      '<div class="admin-kinescope-modal__actions"><button class="btn btn-primary" type="button" data-kinescope-close="true">Понятно</button></div>',
      '</div>'
    ].join("");
    document.body.appendChild(modal);
    return modal;
  }

  function openKinescopeHelpModal() {
    var modal = ensureKinescopeHelpModal();
    modal.hidden = false;
    requestAnimationFrame(function () {
      modal.classList.add("is-open");
    });
  }

  function closeKinescopeHelpModal() {
    var modal = document.getElementById("kinescopeHelpModal");
    if (!modal) return;
    modal.classList.remove("is-open");
    setTimeout(function () {
      if (!modal.classList.contains("is-open")) {
        modal.hidden = true;
      }
    }, 180);
  }

  function ensureTelegramBotHelpModal() {
    var existing = document.getElementById("telegramBotHelpModal");
    if (existing) return existing;
    var modal = document.createElement("div");
    modal.id = "telegramBotHelpModal";
    modal.className = "admin-telegram-help-modal";
    modal.hidden = true;
    modal.innerHTML = [
      '<div class="admin-telegram-help-modal__backdrop" data-telegram-help-close="true"></div>',
      '<div class="admin-telegram-help-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="telegramBotHelpTitle">',
      '<div class="admin-telegram-help-modal__head">',
      '<h3 id="telegramBotHelpTitle" class="admin-telegram-help-modal__title">Как создать Telegram-бота и подключить кабинет</h3>',
      '<button class="admin-telegram-help-modal__close" type="button" aria-label="Закрыть" data-telegram-help-close="true">×</button>',
      '</div>',
      '<p class="admin-telegram-help-modal__subtitle">Следуйте шагам ниже. Это займёт 3–5 минут.</p>',
      '<div class="admin-telegram-help-modal__content">',
      '<section class="admin-telegram-help-step">',
      '<span class="admin-telegram-help-step__badge">Шаг 1</span><h4>Откройте BotFather</h4>',
      '<p>Перейдите в Telegram и откройте @BotFather. Нажмите на кнопку открытия Mini App BotFather.</p>',
      '<img class="admin-telegram-help-step__image" src="assets/images/bf0.jpg" alt="Шаг 1: открытие BotFather в Telegram" loading="lazy">',
      '</section>',
      '<section class="admin-telegram-help-step"><span class="admin-telegram-help-step__badge">Шаг 2</span><h4>Создайте нового бота</h4><p>В BotFather нажмите Create a New Bot.</p><img class="admin-telegram-help-step__image" src="assets/images/bf1.jpg" alt="Шаг 2: Create a New Bot в BotFather" loading="lazy"></section>',
      '<section class="admin-telegram-help-step"><span class="admin-telegram-help-step__badge">Шаг 3</span><h4>Заполните данные бота</h4><p>Введите название бота — его будут видеть ученики. Затем укажите username бота. Username должен заканчиваться на bot.</p><div class="admin-telegram-help-step__examples"><p><strong>Название:</strong> “Курс Анны”</p><p><strong>Username:</strong> “anna_course_bot”</p></div><img class="admin-telegram-help-step__image" src="assets/images/bf2.jpg" alt="Шаг 3: заполнение названия и username бота" loading="lazy"></section>',
      '<section class="admin-telegram-help-step"><span class="admin-telegram-help-step__badge">Шаг 4</span><h4>Скопируйте API Token</h4><p>После создания бота BotFather покажет API Token. Скопируйте его и вставьте в поле Bot Token в админке.</p><div class="admin-telegram-help-modal__warning">Не публикуйте API Token и не отправляйте его посторонним. Он даёт доступ к управлению ботом.</div><img class="admin-telegram-help-step__image" src="assets/images/bf3.jpg" alt="Шаг 4: копирование API Token бота" loading="lazy"></section>',
      '<section class="admin-telegram-help-step"><span class="admin-telegram-help-step__badge">Шаг 5</span><h4>Подключите Mini App к боту</h4><p>После вставки Bot Token и названия кнопки нажмите Подключить Telegram. Сервис автоматически добавит кнопку с кабинетом курса в вашего бота.</p><img class="admin-telegram-help-step__image" src="assets/images/bf4.jpg" alt="Шаг 5: подключение Mini App к Telegram-боту" loading="lazy"></section>',
      '<section class="admin-telegram-help-step"><span class="admin-telegram-help-step__badge">Шаг 6</span><h4>Перейдите в созданного бота</h4><p>Откройте созданного бота, чтобы проверить, как всё выглядит для ученика.</p><img class="admin-telegram-help-step__image" src="assets/images/bf5.jpg" alt="Шаг 6: переход в созданного Telegram-бота" loading="lazy"></section>',
      '<section class="admin-telegram-help-step"><span class="admin-telegram-help-step__badge">Шаг 7</span><h4>Скопируйте название бота</h4><p>Если нужно отправить ссылку ученикам, скопируйте username бота. Обычно он выглядит так: @anna_course_bot.</p><img class="admin-telegram-help-step__image" src="assets/images/bf6.jpg" alt="Шаг 7: копирование username бота" loading="lazy"></section>',
      '<section class="admin-telegram-help-step"><span class="admin-telegram-help-step__badge">Шаг 8</span><h4>Откройте кабинет ученика</h4><p>В созданном боте нажмите кнопку кабинета курса. Должен открыться ваш WebApp с уроками.</p><img class="admin-telegram-help-step__image" src="assets/images/bf7.jpg" alt="Шаг 8: открытие кабинета ученика в WebApp" loading="lazy"></section>',
      '</div>',
      '<div class="admin-telegram-help-modal__actions"><button class="btn btn-secondary" type="button" data-telegram-open-botfather="true">Открыть BotFather</button><button class="btn btn-primary" type="button" data-telegram-help-close="true">Понятно</button></div>',
      '</div>'
    ].join("");
    document.body.appendChild(modal);
    return modal;
  }

  function openTelegramBotHelpModal() {
    var modal = ensureTelegramBotHelpModal();
    modal.hidden = false;
    requestAnimationFrame(function () {
      modal.classList.add("is-open");
    });
  }

  function closeTelegramBotHelpModal() {
    var modal = document.getElementById("telegramBotHelpModal");
    if (!modal) return;
    modal.classList.remove("is-open");
    setTimeout(function () {
      if (!modal.classList.contains("is-open")) {
        modal.hidden = true;
      }
    }, 180);
  }

  function positionTooltip(trigger, popover) {
    if (!trigger || !popover) return;

    var triggerRect = trigger.getBoundingClientRect();
    var popoverRect = popover.getBoundingClientRect();
    var viewportWidth = window.innerWidth || document.documentElement.clientWidth;
    var viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    var gap = 4;

    var left = triggerRect.left + triggerRect.width / 2 - popoverRect.width / 2;
    left = Math.max(8, Math.min(left, viewportWidth - popoverRect.width - 8));

    var top = triggerRect.top - popoverRect.height - gap;
    if (top < 8) {
      top = triggerRect.bottom + gap;
    }
    if (top + popoverRect.height > viewportHeight - 8) {
      top = Math.max(8, viewportHeight - popoverRect.height - 8);
    }

    popover.style.left = left + "px";
    popover.style.top = top + "px";
  }



  function cancelTooltipClose() {
    if (!tooltipState.closeTimer) return;
    clearTimeout(tooltipState.closeTimer);
    tooltipState.closeTimer = null;
  }

  function scheduleTooltipClose() {
    cancelTooltipClose();
    tooltipState.closeTimer = setTimeout(function () {
      closeTooltip();
    }, 200);
  }

  function closeTooltip() {
    cancelTooltipClose();

    var popover = tooltipState.popover;
    var trigger = tooltipState.activeTrigger;

    if (trigger) {
      trigger.classList.remove("is-open");
      trigger.setAttribute("aria-expanded", "false");
    }

    tooltipState.activeTrigger = null;

    if (!popover) return;
    popover.classList.remove("is-open");
    popover.hidden = true;
  }

  function openTooltip(trigger) {
    if (!trigger) return;
    cancelTooltipClose();
    if (tooltipState.activeTrigger && tooltipState.activeTrigger !== trigger) {
      closeTooltip();
    }

    var popover = ensureTooltipPopover();
    var title = trigger.getAttribute("data-tooltip-title");
    var content = trigger.getAttribute("data-tooltip-content") || "";
    var hasKinescopeHelp = trigger.getAttribute("data-tooltip-kinescope-help") === "true";

    var titleNode = popover.querySelector(".admin-tooltip-popover__title");
    var bodyNode = popover.querySelector(".admin-tooltip-popover__body");
    var kinescopeLinkNode = popover.querySelector(".admin-tooltip-popover__kinescope-link");
    if (titleNode) {
      titleNode.textContent = title === null ? "Подсказка" : title;
      titleNode.hidden = title === "";
    }
    if (bodyNode) bodyNode.textContent = content;
    if (kinescopeLinkNode) kinescopeLinkNode.hidden = !hasKinescopeHelp;

    popover.hidden = false;
    positionTooltip(trigger, popover);
    requestAnimationFrame(function () {
      popover.classList.add("is-open");
    });

    tooltipState.activeTrigger = trigger;
    trigger.classList.add("is-open");
    trigger.setAttribute("aria-expanded", "true");
  }

  function initTooltips() {
    document.addEventListener("mouseover", function (event) {
      if (isTouchTooltipMode()) return;
      var trigger = event.target.closest(".admin-tooltip-trigger");
      if (!trigger) return;
      openTooltip(trigger);
    });

    document.addEventListener("mouseout", function (event) {
      if (isTouchTooltipMode()) return;
      var trigger = event.target.closest(".admin-tooltip-trigger");
      if (!trigger || trigger !== tooltipState.activeTrigger) return;

      var related = event.relatedTarget;
      var popover = tooltipState.popover;
      if (related && (trigger.contains(related) || (popover && popover.contains(related)))) {
        return;
      }
      scheduleTooltipClose();
    });

    document.addEventListener("mouseover", function (event) {
      if (isTouchTooltipMode()) return;
      var popover = tooltipState.popover;
      if (popover && event.target.closest(".admin-tooltip-popover")) {
        cancelTooltipClose();
      }
    });

    document.addEventListener("mouseout", function (event) {
      if (isTouchTooltipMode()) return;
      var popover = tooltipState.popover;
      if (!popover || !event.target.closest(".admin-tooltip-popover")) return;

      var related = event.relatedTarget;
      var trigger = tooltipState.activeTrigger;
      if (related && ((trigger && trigger.contains(related)) || popover.contains(related))) {
        return;
      }
      scheduleTooltipClose();
    });

    document.addEventListener("click", function (event) {
      var trigger = event.target.closest(".admin-tooltip-trigger");
      if (trigger) {
        event.preventDefault();
        event.stopPropagation();

        if (tooltipState.activeTrigger === trigger) {
          closeTooltip();
        } else {
          openTooltip(trigger);
        }
        return;
      }

      if (tooltipState.popover && event.target.closest(".admin-tooltip-popover")) {
        var kinescopeHelpLink = event.target.closest(".admin-tooltip-popover__kinescope-link");
        if (kinescopeHelpLink) {
          event.preventDefault();
          event.stopPropagation();
          openKinescopeHelpModal();
        }
        return;
      }

      var modalClose = event.target.closest("[data-kinescope-close='true']");
      if (modalClose) {
        event.preventDefault();
        closeKinescopeHelpModal();
        return;
      }

      var telegramHelpTrigger = event.target.closest("#telegramBotHelpTrigger");
      if (telegramHelpTrigger) {
        event.preventDefault();
        openTelegramBotHelpModal();
        return;
      }

      var telegramHelpClose = event.target.closest("[data-telegram-help-close='true']");
      if (telegramHelpClose) {
        event.preventDefault();
        closeTelegramBotHelpModal();
        return;
      }

      var openBotFatherBtn = event.target.closest("[data-telegram-open-botfather='true']");
      if (openBotFatherBtn) {
        event.preventDefault();
        window.open("https://t.me/BotFather", "_blank");
        return;
      }

      closeTooltip();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeKinescopeHelpModal();
        closeTelegramBotHelpModal();
        closeMobilePreviewModal();
        closeTooltip();
      }
    });

    window.addEventListener("resize", function () {
      if (!tooltipState.activeTrigger || !tooltipState.popover || tooltipState.popover.hidden) return;
      positionTooltip(tooltipState.activeTrigger, tooltipState.popover);
    });

    window.addEventListener("scroll", function () {
      if (!tooltipState.activeTrigger || !tooltipState.popover || tooltipState.popover.hidden) return;
      positionTooltip(tooltipState.activeTrigger, tooltipState.popover);
    }, true);
  }

  function bindEvents() {
    var homeworkCard = document.getElementById("homeworkSettingsCard");
    if (homeworkCard) {
      homeworkCard.addEventListener("click", function (event) {
        if (event.target.closest("#retryHomeworkBtn") && state.selectedLesson) { void loadHomeworkSettings(state.selectedLesson.id); return; }
        if (event.target.closest("#saveHomeworkBtn")) void saveHomeworkSettings();
      });
      homeworkCard.addEventListener("input", function (event) {
        if (!state.homeworkSettings) return;
        if (event.target.id === "homeworkEnabledInput") state.homeworkSettings.is_enabled = event.target.checked;
        else if (event.target.id === "homeworkTitleInput") state.homeworkSettings.title = event.target.value;
        else if (event.target.id === "homeworkDescriptionInput") state.homeworkSettings.description = event.target.value;
        else if (event.target.matches("[data-homework-response-type]")) {
          state.homeworkSettings.allowed_response_types = HOMEWORK_RESPONSE_TYPES.map(function (type) { return type.value; }).filter(function (type) {
            var input = homeworkCard.querySelector('[data-homework-response-type="' + type + '"]'); return input && input.checked;
          });
          var typesError = document.getElementById("homeworkTypesError"); if (typesError) typesError.hidden = state.homeworkSettings.allowed_response_types.length > 0;
        } else if (event.target.name === "homeworkUnlockRule") state.homeworkSettings.unlock_rule = event.target.value;
        if (event.target.id === "homeworkEnabledInput") renderHomeworkSettings();
        else { var saveButton = document.getElementById("saveHomeworkBtn"); if (saveButton) saveButton.disabled = !isHomeworkDirty() || state.homeworkSettingsSaving; }
      });
    }
    var mobilePreviewToggleBtn = document.getElementById("mobilePreviewToggleBtn");
    if (mobilePreviewToggleBtn) {
      mobilePreviewToggleBtn.addEventListener("click", function () {
        openMobilePreviewModal();
      });
    }

    document.querySelectorAll("[data-mobile-preview-close=\"true\"]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        closeMobilePreviewModal();
      });
    });

    document.querySelectorAll("[data-admin-section]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setActiveAdminSection(btn.getAttribute("data-admin-section"));
      });
    });

    document.querySelectorAll(".admin-top-tab").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setActiveAdminTab(btn.getAttribute("data-admin-tab"));
      });
    });

    document.querySelectorAll("[data-students-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setActiveStudentsTab(btn.getAttribute("data-students-tab"));
      });
    });
    document.querySelectorAll("[data-sales-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () { setActiveSalesTab(btn.getAttribute("data-sales-tab")); });
    });
    var renewalSettingsState = document.getElementById("renewalSettingsState");
    if (renewalSettingsState) renewalSettingsState.addEventListener("click", function (event) {
      if (!event.target.closest("[data-renewal-settings-retry]")) return;
      state.renewalSettingsError = null; state.renewalSettingsLoaded = false; void loadRenewalSettings();
    });
    var addRenewalOptionBtn = document.getElementById("addRenewalOptionBtn");
    if (addRenewalOptionBtn) addRenewalOptionBtn.addEventListener("click", function () {
      captureRenewalSettingsDraft();
      if (!state.renewalSettings || state.renewalSettings.options.length >= 2) return;
      state.renewalSettings.options.push({ title: "", days_to_add: "", price: "", currency: "RUB", description: "", payment_url: "" });
      renderRenewalSettings();
    });
    var renewalOptionsList = document.getElementById("renewalOptionsList");
    if (renewalOptionsList) renewalOptionsList.addEventListener("click", function (event) {
      var button = event.target.closest("[data-remove-renewal-option]");
      if (!button) return;
      captureRenewalSettingsDraft();
      state.renewalSettings.options.splice(Number(button.getAttribute("data-remove-renewal-option")), 1);
      renderRenewalSettings();
    });
    var renewalSettingsForm = document.getElementById("renewalSettingsForm");
    if (renewalSettingsForm) renewalSettingsForm.addEventListener("submit", function (event) { event.preventDefault(); void saveRenewalSettings(); });
    var renewalRefreshBtn = document.getElementById("renewalRefreshBtn");
    if (renewalRefreshBtn) renewalRefreshBtn.addEventListener("click", function () { void loadRenewalRequests({ refresh: true }); });
    var renewalStatusFilter = document.getElementById("renewalStatusFilter");
    if (renewalStatusFilter) renewalStatusFilter.addEventListener("change", function () {
      state.renewalStatusFilter = renewalStatusFilter.value || "all";
      renderRenewalRequests();
    });
    var renewalRequestsTableBody = document.getElementById("renewalRequestsTableBody");
    if (renewalRequestsTableBody) renewalRequestsTableBody.addEventListener("click", function (event) {
      var button = event.target.closest("[data-renewal-confirm-id]");
      if (!button || button.disabled) return;
      var requestId = button.getAttribute("data-renewal-confirm-id");
      var request = state.renewalRequests.find(function (item) { return String(item.id) === requestId; });
      if (request) void confirmRenewalPayment(request, button);
    });

    var homeworkReviewSection = document.querySelector(".admin-homework-review-section");
    if (homeworkReviewSection) homeworkReviewSection.addEventListener("click", function (event) {
      var openButton = event.target.closest("[data-homework-open]");
      if (openButton) { void loadHomeworkReviewDetail(openButton.getAttribute("data-homework-open")); return; }
      if (event.target.closest("[data-homework-queue-retry]")) { void loadHomeworkReviewQueue({ refresh: true }); return; }
      if (event.target.closest("[data-homework-detail-retry]")) { void loadHomeworkReviewDetail(state.homeworkSelectedSubmissionId); return; }
      if (event.target.closest("[data-homework-detail-close]")) { closeHomeworkReviewDetail(); return; }
      var reviewButton = event.target.closest("[data-homework-review]");
      if (reviewButton && !reviewButton.disabled) { void reviewHomeworkSubmission(reviewButton.getAttribute("data-homework-review")); return; }
      var attachmentButton = event.target.closest("[data-homework-attachment]");
      if (attachmentButton) void openHomeworkAttachment(attachmentButton.getAttribute("data-homework-attachment"), attachmentButton);
    });
    var homeworkReviewRefreshBtn = document.getElementById("homeworkReviewRefreshBtn");
    if (homeworkReviewRefreshBtn) homeworkReviewRefreshBtn.addEventListener("click", function () { void loadHomeworkReviewQueue({ refresh: true }); });

    var studentsSearchInput = document.getElementById("studentsSearchInput");
    if (studentsSearchInput) {
      studentsSearchInput.addEventListener("input", function () {
        state.studentsSearch = studentsSearchInput.value || "";
        state.studentsPage = 1;
        renderStudentsSection();
      });
    }

    var studentsStatusFilter = document.getElementById("studentsStatusFilter");
    if (studentsStatusFilter) {
      studentsStatusFilter.addEventListener("change", function () {
        state.studentsStatusFilter = studentsStatusFilter.value || "all";
        state.studentsPage = 1;
        renderStudentsSection();
      });
    }

    window.addEventListener("resize", syncStudentDetailsColumnSpan);
    var studentsPagination = document.getElementById("studentsPagination");
    if (studentsPagination) studentsPagination.addEventListener("click", function (event) {
      var button = event.target.closest("[data-students-page-step]");
      if (!button || button.disabled) return;
      state.studentsPage += Number(button.getAttribute("data-students-page-step"));
      renderStudentsSection();
    });

    var studentsTableBody = document.getElementById("studentsTableBody");
    if (studentsTableBody) {
      studentsTableBody.addEventListener("click", function (event) {
        if (event.target.closest("[data-homework-plan-warning]")) return;
        var accessControl = event.target.closest("[data-student-access-control]");
        if (accessControl) {
          var accessStudentKey = accessControl.getAttribute("data-student-key");
          if (event.target.closest("[data-student-access-cancel]")) {
            delete state.studentAccessDrafts[accessStudentKey];
            renderStudentsSection();
          } else if (event.target.closest("[data-student-access-save]")) {
            void saveStudentAccess(accessStudentKey);
          }
          return;
        }
        if (event.target.closest("[data-student-details-close]")) {
          state.selectedStudentKey = null;
          renderStudentsSection();
          return;
        }
        var row = event.target.closest("[data-student-key]");
        if (!row) return;
        var studentKey = row.getAttribute("data-student-key");
        state.selectedStudentKey = state.selectedStudentKey === studentKey ? null : studentKey;
        renderStudentsSection();
        ensureSelectedStudentFormsLoaded();
      });
      studentsTableBody.addEventListener("change", function (event) {
        var accessControl = event.target.closest("[data-student-access-control]");
        if (!accessControl) return;
        var accessStudentKey = accessControl.getAttribute("data-student-key");
        if (event.target.matches("[data-student-access-status]")) {
          setStudentAccessDraft(accessStudentKey, { isOpen: event.target.checked, message: "", error: "" });
          renderStudentsSection();
        } else if (event.target.matches("[data-student-access-date]")) {
          setStudentAccessDraft(accessStudentKey, { date: event.target.value || "", message: "", error: "" });
          renderStudentsSection();
        }
      });
      studentsTableBody.addEventListener("keydown", function (event) {
        if (event.key !== "Enter" && event.key !== " ") return;
        if (event.target.closest("[data-homework-plan-warning]")) return;
        var row = event.target.closest("[data-student-key]");
        if (!row) return;
        event.preventDefault();
        if (event.target.closest("[data-student-details-close]")) {
          state.selectedStudentKey = null;
          renderStudentsSection();
          return;
        }
        var studentKey = row.getAttribute("data-student-key");
        state.selectedStudentKey = state.selectedStudentKey === studentKey ? null : studentKey;
        renderStudentsSection();
        ensureSelectedStudentFormsLoaded();
      });
    }


    [
      "accessControlEnabledInput",
      "accessDurationDaysInput",
      "accessExpiredTitleInput",
      "accessExpiredTextInput",
      "accessExpiredButtonTextInput",
      "accessExpiredButtonUrlInput"
    ].forEach(function (inputId) {
      var input = document.getElementById(inputId);
      if (!input) return;
      input.addEventListener(inputId === "accessControlEnabledInput" ? "change" : "input", updateCourseAccessDraft);
    });

    var cancelCourseAccessBtn = document.getElementById("cancelCourseAccessBtn");
    if (cancelCourseAccessBtn) {
      cancelCourseAccessBtn.addEventListener("click", function () {
        state.courseAccessSettings = normalizeCourseAccessSettings(state.savedCourseAccessSettings);
        setCourseAccessStatus("", "");
        renderCourseAccessSettings();
      });
    }

    var saveCourseAccessBtn = document.getElementById("saveCourseAccessBtn");
    if (saveCourseAccessBtn) {
      saveCourseAccessBtn.addEventListener("click", function () {
        void saveCourseAccessSettings();
      });
    }

    var connectTelegramBtn = document.getElementById("connectTelegramBtn");
    if (connectTelegramBtn) {
      connectTelegramBtn.addEventListener("click", function () {
        void connectTelegram();
      });
    }

    var themeCards = document.getElementById("themeCards");
    if (themeCards) {
      themeCards.addEventListener("click", function (event) {
        var themeBtn = event.target.closest(".admin-theme-choose-btn, .admin-theme-item");
        if (!themeBtn) return;
        var themeCard = themeBtn.closest(".admin-theme-item");
        var themeId = (themeBtn.getAttribute("data-theme-id") || (themeCard && themeCard.getAttribute("data-theme-id")));
        if (!themeId || themeId === state.selectedThemeId) return;
        state.selectedThemeId = normalizeThemeId(themeId);
        currentPreviewThemeId = state.selectedThemeId;
        renderThemeCards();
        renderThemeDirtyState();
        updatePreviewThemeInCurrentUrl(currentPreviewThemeId);
        applyThemeToLivePreview(getThemePresetById(state.selectedThemeId));
      });
    }

    var saveThemeBtn = document.getElementById("saveThemeBtn");
    if (saveThemeBtn) {
      saveThemeBtn.addEventListener("click", function () {
        void saveCourseThemeId(state.selectedThemeId).then(function () {
          alert("Дизайн сохранён");
        }).catch(function (error) {
          console.error(error);
          alert(error && error.message ? error.message : "Не удалось сохранить тему");
        });
      });
    }

    var saveCourseLanguageBtn = document.getElementById("saveCourseLanguageBtn");
    if (saveCourseLanguageBtn) saveCourseLanguageBtn.addEventListener("click", function () {
      void saveCourseLanguage().catch(function (error) {
        console.error(error);
        var status = document.getElementById("courseLanguageStatus");
        if (status) { status.hidden = false; status.textContent = "Не удалось сохранить язык курса"; }
      });
    });

    var saveCourseStructureBtn = document.getElementById("saveCourseStructureBtn");
    if (saveCourseStructureBtn) saveCourseStructureBtn.addEventListener("click", function () {
      void saveCourseStructure().catch(function (error) {
        console.error(error);
        var status = document.getElementById("courseStructureStatus");
        if (status) { status.hidden = false; status.textContent = "Не удалось сохранить структуру курса"; }
      });
    });

    document.querySelectorAll('input[name="courseStructure"]').forEach(function (input) {
      input.addEventListener("change", function () {
        var selected = document.querySelector('input[name="courseStructure"]:checked');
        renderGroupLabelTypeVisibility(selected && selected.value);
      });
    });

    var lessonStartsGroupInput = document.getElementById("lessonStartsGroupInput");
    if (lessonStartsGroupInput) lessonStartsGroupInput.addEventListener("change", function () {
      var titleField = document.getElementById("lessonGroupTitleField");
      if (titleField) titleField.hidden = !lessonStartsGroupInput.checked;
      if (lessonStartsGroupInput.checked) {
        var titleInput = document.getElementById("lessonGroupTitleInput");
        if (titleInput) titleInput.focus();
      }
    });

    document.getElementById("lessonsList").addEventListener("click", function (event) {
      if (event.target.closest(".lesson-drag-handle")) return;
      if (event.target.closest(".duplicate-lesson-btn")) return;
      var lessonButton = event.target.closest("[data-lesson-select-id]");
      if (!lessonButton) {
        lessonButton = event.target.closest(".admin-lesson-item[data-lesson-db-id]");
      }
      if (!lessonButton) return;

      var lessonDbId = lessonButton.getAttribute("data-lesson-select-id")
        || lessonButton.getAttribute("data-lesson-db-id");
      void selectLessonById(lessonDbId);
    });

    document.getElementById("lessonsList").addEventListener("click", function (event) {
      var duplicateLessonBtn = event.target.closest(".duplicate-lesson-btn");
      if (!duplicateLessonBtn) return;
      event.stopPropagation();
      void duplicateLesson(duplicateLessonBtn.getAttribute("data-lesson-db-id"));
    });

    document.getElementById("lessonsList").addEventListener("dragstart", function (event) {
      var handle = event.target.closest(".lesson-drag-handle");
      if (!handle) return;

      var lessonId = handle.getAttribute("data-lesson-db-id");
      if (!lessonId) return;

      state.lessonDnd.draggedLessonId = lessonId;
      state.lessonDnd.originalOrder = state.lessons.slice();
      state.lessonDnd.dropHappened = false;

      var list = document.getElementById("lessonsList");
      if (list) {
        list.classList.add("is-sorting");
      }

      var card = handle.closest(".admin-lesson-item");
      if (card) {
        card.classList.add("is-dragging");
      }

      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", String(lessonId));
      }
    });

    document.getElementById("lessonsList").addEventListener("dragover", function (event) {
      if (!state.lessonDnd.draggedLessonId) return;
      event.preventDefault();

      var list = document.getElementById("lessonsList");
      if (!list) return;

      var targetCard = event.target.closest(".admin-lesson-item");
      var draggedCard = list.querySelector('.admin-lesson-item[data-lesson-db-id="' + state.lessonDnd.draggedLessonId + '"]');
      if (!targetCard || !draggedCard) return;

      var targetLessonId = targetCard.getAttribute("data-lesson-db-id");
      if (!targetLessonId || String(targetLessonId) === String(state.lessonDnd.draggedLessonId)) return;

      clearLessonDragClasses();
      draggedCard.classList.add("is-dragging");

      var rect = targetCard.getBoundingClientRect();
      var isTopHalf = event.clientY < rect.top + rect.height / 2;
      targetCard.classList.add(isTopHalf ? "drag-over-top" : "drag-over-bottom");

      var beforeNode = isTopHalf ? targetCard : targetCard.nextElementSibling;
      if (beforeNode !== draggedCard) {
        list.insertBefore(draggedCard, beforeNode);
      }
    });

    document.getElementById("lessonsList").addEventListener("drop", function (event) {
      if (!state.lessonDnd.draggedLessonId) return;
      event.preventDefault();
      state.lessonDnd.dropHappened = true;

      var reorderedLessons = getReorderedLessons();
      clearLessonDragClasses();

      var list = document.getElementById("lessonsList");
      if (list) {
        list.classList.remove("is-sorting");
      }

      if (!reorderedLessons) {
        if (state.lessonDnd.originalOrder) {
          state.lessons = state.lessonDnd.originalOrder.slice();
          renderLessonsList();
        }
        resetLessonDragState();
        return;
      }

      void saveLessonsOrder(reorderedLessons).finally(function () {
        resetLessonDragState();
      });
    });

    document.getElementById("lessonsList").addEventListener("dragend", function () {
      var list = document.getElementById("lessonsList");
      if (list) {
        list.classList.remove("is-sorting");
      }

      if (state.lessonDnd.draggedLessonId && !state.lessonDnd.dropHappened && state.lessonDnd.originalOrder) {
        state.lessons = state.lessonDnd.originalOrder.slice();
        renderLessonsList();
      }

      clearLessonDragClasses();
      resetLessonDragState();
    });

    document.getElementById("addLessonBtn").addEventListener("click", function () {
      void createLesson();
    });

    document.getElementById("saveLessonBtn").addEventListener("click", function () {
      void saveLesson();
    });

    document.getElementById("deleteLessonBtn").addEventListener("click", function () {
      void deleteLesson().catch(function (error) {
        console.error(error);
        alert(error && error.message ? error.message : "Не удалось удалить урок");
      });
    });

    document.getElementById("blockGroupsManager").addEventListener("click", function (event) {
      var addBtn = event.target.closest("#addBlockGroupBtn");
      if (addBtn) { void upsertBlockGroup(null); return; }
      var moveGroupBtn = event.target.closest(".move-group-btn");
      if (moveGroupBtn) { void swapBlockGroup(moveGroupBtn.getAttribute("data-group-id"), moveGroupBtn.getAttribute("data-dir")); return; }
      var editBtn = event.target.closest(".edit-group-btn");
      if (editBtn) { void upsertBlockGroup(editBtn.getAttribute("data-group-id")); return; }
      var deleteBtn = event.target.closest(".delete-group-btn");
      if (deleteBtn) { void deleteBlockGroup(deleteBtn.getAttribute("data-group-id")); }
    });

    document.querySelectorAll(".add-material-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        void createMaterial(btn.getAttribute("data-material-type") || "text");
      });
    });


    document.getElementById("uploadLessonPreviewBtn").addEventListener("click", function () {
      if (!state.selectedLesson) {
        alert("Сначала выберите урок");
        return;
      }
      var input = document.getElementById("lessonPreviewFileInput");
      if (input) input.click();
    });

    document.getElementById("lessonPreviewFileInput").addEventListener("change", function (event) {
      void handleLessonPreviewUpload(event);
    });

    document.getElementById("removeLessonPreviewBtn").addEventListener("click", function () {
      if (!state.selectedLesson || !state.selectedLesson.preview_image_url) return;

      var confirmed = window.confirm("Удалить превью урока?");
      if (!confirmed) return;

      void clearLessonPreview().then(function () {
        alert("Превью удалено");
      }).catch(function (error) {
        console.error(error);
        alert(error && error.message ? error.message : "Не удалось удалить превью");
      });
    });

    ["titleInput", "subtitleInput", "dayNumberInput", "lessonLabelInput"].forEach(function (id) {
      var input = document.getElementById(id);
      if (!input) return;
      input.addEventListener("input", function () {
        if (id === "titleInput") {
          document.getElementById("editorLessonTitle").textContent = input.value.trim() || "Урок";
        }
          });
    });

    ["pointerdown", "mousedown", "click"].forEach(function (eventName) {
      document.getElementById("blocksList").addEventListener(eventName, function (event) {
        if (event.target.closest(".block-group-select")) {
          event.stopPropagation();
        }
      });
    });

    document.getElementById("blocksList").addEventListener("change", function (event) {
      var groupSelect = event.target.closest(".block-group-select");
      if (!groupSelect) return;
      event.stopPropagation();
      void saveBlockGroupSelection(groupSelect.getAttribute("data-block-id"), groupSelect.value);
    });

    document.getElementById("blocksList").addEventListener("mousedown", function (event) {
      if (event.target.closest(".video-description-format-btn")) event.preventDefault();
    });

    document.getElementById("blocksList").addEventListener("paste", function (event) {
      if (!event.target.closest(".video-description-input")) return;
      event.preventDefault();
      document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
    });

    document.getElementById("blocksList").addEventListener("click", async function (event) {
      var formatVideoDescriptionBtn = event.target.closest(".video-description-format-btn[data-command]");
      if (formatVideoDescriptionBtn) {
        var editor = formatVideoDescriptionBtn.closest(".video-description-field").querySelector(".video-description-input");
        if (editor) {
          editor.focus();
          document.execCommand(formatVideoDescriptionBtn.getAttribute("data-command"), false, null);
        }
        return;
      }
      var groupSelect = event.target.closest(".block-group-select");
      if (groupSelect) {
        event.stopPropagation();
        return;
      }

      var editBlockBtn = event.target.closest(".edit-block-btn");
      if (editBlockBtn) {
        var blockId = editBlockBtn.getAttribute("data-block-id");
        var tab = isMixedMaterial(blockId) ? "text" : getMaterialPrimaryType(blockId);
        openSectionTab(blockId, tab);
        return;
      }

      var closeEditorBtn = event.target.closest(".close-inline-editor-btn");
      if (closeEditorBtn) {
        if (state.activeSectionId) clearQuillDraft(state.activeSectionId);
        state.activeSectionId = null;
        state.activeSectionTab = "text";
        resetRenderedQuills();
        renderBlocksList();
        return;
      }

      var tabBtn = event.target.closest(".admin-tab-btn[data-section-tab]");
      if (tabBtn) {
        openSectionTab(
          tabBtn.getAttribute("data-block-id") || state.activeSectionId,
          tabBtn.getAttribute("data-section-tab") || "text"
        );
        return;
      }

      var duplicateBlockBtn = event.target.closest(".duplicate-block-btn");
      if (duplicateBlockBtn) {
        void duplicateBlock(duplicateBlockBtn.getAttribute("data-block-id"));
        return;
      }

      var moveBtn = event.target.closest(".move-block-btn");
      if (moveBtn) {
        void swapBlocks(moveBtn.getAttribute("data-block-id"), moveBtn.getAttribute("data-dir"));
        return;
      }

      var deleteBlockBtn = event.target.closest(".delete-block-btn");
      if (deleteBlockBtn) {
        void deleteBlock(deleteBlockBtn.getAttribute("data-block-id"));
        return;
      }

      var saveTextBtn = event.target.closest(".save-text-btn");
      if (saveTextBtn) {
        void saveTextItem(saveTextBtn.getAttribute("data-block-id"));
        return;
      }

      var saveVideoBtn = event.target.closest(".save-video-btn");
      if (saveVideoBtn) {
        var videoBlockId = saveVideoBtn.getAttribute("data-block-id");
        var videoInput = document.querySelector('.video-id-input[data-block-id="' + videoBlockId + '"]');
        var descriptionInput = document.querySelector('.video-description-input[data-block-id="' + videoBlockId + '"]');
        if (!videoInput) return;

        var videoValue = videoInput.value.trim();
        var descriptionValue = descriptionInput ? descriptionInput.innerHTML : "";
        var descriptionSaved = await saveVideoDescription(videoBlockId, descriptionValue);
        if (!descriptionSaved) return;

        if (!videoValue) {
          if (getVideoItems(videoBlockId).some(function (item) { return String(item.video_id || "").trim(); })) {
            renderBlocksList();
            refreshPreviewData();
            alert("Описание видео сохранено");
            return;
          }
          alert("Введите ссылку на видео");
          return;
        }

        var videoParseResult = parseVideoInputToEmbedUrl(videoValue);
        if (!videoParseResult.embedUrl) {
          if (videoParseResult.error === "unsupported") {
            alert("Эта видео-платформа сейчас не поддерживается.");
            return;
          }
          alert("Не удалось определить ссылку на видео. Поддерживаются Kinescope, Vimeo, Rutube и Google Drive.");
          return;
        }

        void createVideoItem(videoBlockId, videoParseResult.embedUrl).then(function (createdItem) {
          if (!createdItem) return;
          videoInput.value = "";
        });
        return;
      }

      var saveFileBtn = event.target.closest(".save-file-btn");
      if (saveFileBtn) {
        var fileBlockId = saveFileBtn.getAttribute("data-block-id");
        var fileLabelInput = document.querySelector('.file-label-input[data-block-id="' + fileBlockId + '"]');
        var fileLinkInput = document.querySelector('.file-link-input[data-block-id="' + fileBlockId + '"]');
        var fileUploadInput = document.querySelector('.file-upload-input[data-block-id="' + fileBlockId + '"]');

        if (!fileLabelInput || !fileLinkInput) return;

        var fileLabel = fileLabelInput.value.trim();
        var fileLinkValue = fileLinkInput.value.trim();
        var selectedFile = fileUploadInput && fileUploadInput.files ? fileUploadInput.files[0] : null;

        if (!fileLinkValue && !selectedFile) {
          alert("Укажите ссылку на файл или загрузите файл с компьютера.");
          return;
        }

        if (selectedFile) {
          void uploadLessonFile(fileBlockId, selectedFile).then(function (uploadResult) {
            var nextFileLabel = fileLabel || uploadResult.originalName || "Файл";
            return createFileItem(fileBlockId, nextFileLabel, uploadResult.publicUrl).then(function () {
              fileLabelInput.value = "";
              fileLinkInput.value = "";
              if (fileUploadInput) fileUploadInput.value = "";
              alert("Файл загружен");
            });
          }).catch(function (error) {
            console.error(error);
            alert(error && error.message ? error.message : "Не удалось загрузить файл");
          });
          return;
        }

        var fileId = fileLinkValue;
        if (!/^https?:\/\//i.test(fileLinkValue)) {
          var parsedFileId = extractGoogleDriveFileId(fileLinkValue);
          if (!parsedFileId) {
            alert("Не удалось определить ID файла. Вставьте ссылку Google Drive или корректный ID.");
            return;
          }
          fileId = parsedFileId;
        }

        if (!fileLabel) {
          fileLabel = "Файл";
        }

        fileLabelInput.value = "";
        fileLinkInput.value = "";
        void createFileItem(fileBlockId, fileLabel, fileId);
        return;
      }

      var saveImageBtn = event.target.closest(".save-image-btn");
      if (saveImageBtn) {
        var imageBlockId = saveImageBtn.getAttribute("data-block-id");
        var imageFileInput = document.querySelector('.image-file-input[data-block-id="' + imageBlockId + '"]');
        var imageAltInput = document.querySelector('.image-alt-input[data-block-id="' + imageBlockId + '"]');
        var imageFile = imageFileInput && imageFileInput.files ? imageFileInput.files[0] : null;
        var imageAlt = imageAltInput ? imageAltInput.value.trim() : "";

        if (!imageFile) {
          alert("Выберите файл картинки перед загрузкой");
          return;
        }

        void uploadSectionImage(imageBlockId, imageFile).then(function (uploadResult) {
          return createImageItem(imageBlockId, uploadResult.publicUrl, imageAlt).then(function (createdItem) {
            if (!createdItem) return;
            if (imageFileInput) imageFileInput.value = "";
            if (imageAltInput) imageAltInput.value = "";
            alert("Картинка загружена");
          });
        }).catch(function (error) {
          console.error(error);
          alert(error && error.message ? error.message : "Не удалось загрузить картинку");
        });
        return;
      }

      var saveAudioBtn = event.target.closest(".save-audio-btn");
      if (saveAudioBtn) {
        var audioBlockId = saveAudioBtn.getAttribute("data-block-id");
        var audioInput = document.querySelector('.audio-file-input[data-block-id="' + audioBlockId + '"]');
        var audioTitleInput = document.querySelector('.audio-title-input[data-block-id="' + audioBlockId + '"]');
        var audioFile = audioInput && audioInput.files ? audioInput.files[0] : null;
        var existingAudio = getAudioItems(audioBlockId).find(function (item) { return item.audio_url; });
        var audioTitle = audioTitleInput ? audioTitleInput.value.trim() : "";
        if (!audioFile && existingAudio) {
          void updateAudioTitle(audioBlockId, audioTitle).then(function (savedItem) {
            if (savedItem) alert("Название голосового сообщения сохранено");
          });
          return;
        }
        if (!audioFile) { alert("Выберите MP3 или M4A файл"); return; }
        var uploadedAudioUrl = "";
        void uploadSectionAudio(audioBlockId, audioFile).then(function (uploadResult) {
          uploadedAudioUrl = uploadResult.publicUrl;
          return saveAudioItem(audioBlockId, uploadResult.publicUrl, audioTitle);
        }).then(function (saved) {
          if (!saved) {
            return removeUnreferencedAudio(uploadedAudioUrl);
          }
          if (saved.previousUrl && saved.previousUrl !== saved.item.audio_url) void removeUnreferencedAudio(saved.previousUrl);
          alert("Голосовое сообщение сохранено");
        }).catch(function (error) {
          console.error(error);
          if (uploadedAudioUrl) void removeUnreferencedAudio(uploadedAudioUrl);
          alert(error && error.message ? error.message : "Не удалось загрузить аудио");
        });
        return;
      }

      var deleteItemBtn = event.target.closest(".delete-item-btn");
      if (deleteItemBtn) {
        void deleteItem(deleteItemBtn.getAttribute("data-item-id"));
      }
    });

    document.getElementById("blocksList").addEventListener("dragstart", function (event) {
      var handle = event.target.closest(".block-drag-handle");
      if (!handle) return;

      var blockId = handle.getAttribute("data-block-id");
      if (!blockId) return;

      state.dnd.draggedBlockId = blockId;
      state.dnd.originalOrder = state.blocks.slice();
      state.dnd.dropHappened = false;

      var list = document.getElementById("blocksList");
      if (list) {
        list.classList.add("is-sorting");
      }

      var card = handle.closest(".admin-block-item");
      if (card) {
        card.classList.add("is-dragging");
      }

      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", String(blockId));
      }
    });

    document.getElementById("blocksList").addEventListener("dragover", function (event) {
      if (!state.dnd.draggedBlockId) return;
      event.preventDefault();

      var list = document.getElementById("blocksList");
      if (!list) return;

      var targetCard = event.target.closest(".admin-block-item");
      var draggedCard = list.querySelector('.admin-block-item[data-block-id="' + state.dnd.draggedBlockId + '"]');
      if (!targetCard || !draggedCard) return;

      var targetBlockId = targetCard.getAttribute("data-block-id");
      if (!targetBlockId || String(targetBlockId) === String(state.dnd.draggedBlockId)) return;
      var rect = targetCard.getBoundingClientRect();
      var isTopHalf = event.clientY < rect.top + rect.height / 2;
      var beforeNode = isTopHalf ? targetCard : targetCard.nextElementSibling;
      if (beforeNode !== draggedCard) {
        list.insertBefore(draggedCard, beforeNode);
        refreshBlockIndicesInDom();
      }

      state.dnd.dropTargetBlockId = targetBlockId;
      state.dnd.dropPosition = isTopHalf ? "before" : "after";
    });

    document.getElementById("blocksList").addEventListener("drop", function (event) {
      if (!state.dnd.draggedBlockId) return;
      event.preventDefault();

      state.dnd.dropHappened = true;
      var reordered = getBlocksFromDomOrder();

      clearDragOverClasses();
      var draggingCard = document.querySelector(".admin-block-item.is-dragging");
      if (draggingCard) {
        draggingCard.classList.remove("is-dragging");
      }
      var list = document.getElementById("blocksList");
      if (list) {
        list.classList.remove("is-sorting");
      }

      if (!reordered) {
        resetDragAndDropState();
        return;
      }

      void saveBlocksOrder(reordered, { skipRerender: true }).finally(function () {
        resetDragAndDropState();
      });
    });

    document.getElementById("blocksList").addEventListener("dragend", function () {
      var list = document.getElementById("blocksList");
      var draggingCard = document.querySelector(".admin-block-item.is-dragging");
      if (draggingCard) {
        draggingCard.classList.remove("is-dragging");
      }

      if (list) {
        list.classList.remove("is-sorting");
      }

      if (state.dnd.draggedBlockId && !state.dnd.dropHappened && state.dnd.originalOrder) {
        state.blocks = state.dnd.originalOrder.slice();
        renderBlocksList();
      }

      clearDragOverClasses();
      resetDragAndDropState();
    });
  }

  function sanitizeVideoDescription(value) {
    var source = String(value || "");
    var hasFormatting = /<(?:strong|b|em|i|u|ul|ol|li|br|p|div)(?:\s|>|\/)/i.test(source);
    var input = document.createElement("template");
    var inputRoot = input.content;
    input.innerHTML = source;
    if (!hasFormatting) {
      var plainText = inputRoot.textContent || "";
      inputRoot.textContent = "";
      plainText.split(/\r?\n/).forEach(function (line, index) {
        if (index) inputRoot.appendChild(document.createElement("br"));
        inputRoot.appendChild(document.createTextNode(line));
      });
    }

    var output = document.createElement("div");
    var allowed = { STRONG: "strong", B: "strong", EM: "em", I: "em", U: "u", UL: "ul", OL: "ol", LI: "li", BR: "br", P: "p", DIV: "div" };
    var blocked = { SCRIPT: true, STYLE: true, IFRAME: true, OBJECT: true, EMBED: true, SVG: true, MATH: true };
    function copySafe(node, parent) {
      if (node.nodeType === 3) {
        parent.appendChild(document.createTextNode(node.nodeValue || ""));
        return;
      }
      if (node.nodeType !== 1 || blocked[node.tagName]) return;
      var target = allowed[node.tagName] ? document.createElement(allowed[node.tagName]) : parent;
      if (target !== parent) parent.appendChild(target);
      Array.prototype.slice.call(node.childNodes).forEach(function (child) { copySafe(child, target); });
    }
    Array.prototype.slice.call(inputRoot.childNodes).forEach(function (node) { copySafe(node, output); });
    return (output.textContent || "").trim() ? output.innerHTML : "";
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/`/g, "&#096;");
  }

  function isDebugMode() {
    return new URLSearchParams(window.location.search).get("debug") === "1";
  }

  function bindLogout() {
    var logoutButtons = document.querySelectorAll(".js-logout-btn");
    if (!logoutButtons.length) return;
    logoutButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        clearAdminSession();
        window.location.href = "admin.html";
      });
    });
  }

  async function initCourseEditor() {
    configureHomeworkPlans(getActiveCourseId(), false);
    console.log("activeCourseId:", getActiveCourseId());
    var adminCourseLabel = document.getElementById("adminCourseLabel");
    if (adminCourseLabel) {
      if (isDebugMode()) {
        adminCourseLabel.hidden = false;
        adminCourseLabel.textContent = getActiveCourseId() || "Курс не выбран";
      } else {
        adminCourseLabel.hidden = true;
      }
    }

    initTooltips();
    bindEvents();
    initPreviewIframe();
    state.activeStudentsTab = getDefaultStudentsTab();
    setActiveStudentsTab(state.activeStudentsTab);
    state.courseAccessSettings = await fetchCourseAccessSettings();
    state.savedCourseAccessSettings = normalizeCourseAccessSettings(state.courseAccessSettings);
    renderCourseAccessSettings();
    var defaultAdminTab = getDefaultAdminTab();
    setActiveAdminTab(defaultAdminTab);
    void loadRenewalRequests().catch(function () {});
    if (defaultAdminTab !== "homework") {
      void loadHomeworkReviewQueue().catch(function () {});
    }
    renderConnectionScreen();
    await loadTelegramIntegration();
    state.courseLanguage = await fetchCourseLanguage();
    var courseLanguageInput = document.getElementById("courseLanguageInput");
    if (courseLanguageInput) courseLanguageInput.value = state.courseLanguage;
    var courseStructureSettings = await fetchCourseStructure();
    state.courseStructure = courseStructureSettings.courseStructure;
    state.groupLabelType = courseStructureSettings.groupLabelType;
    renderCourseStructure();
    state.selectedThemeId = await fetchCourseThemeId();
    state.savedThemeId = state.selectedThemeId;
    currentPreviewThemeId = state.selectedThemeId;
    currentPreviewTheme = getThemePresetById(state.selectedThemeId);
    setPreviewIframeUrlForScreen({ page: "index", lessonId: null }, currentPreviewThemeId);
    renderThemeCards();
    renderThemeDirtyState();
    applyCurrentPreviewTheme();
    refreshPreviewData();

    state.lessons = (await fetchLessons()).map(function (lesson) {
      if (typeof lesson.preview_image_url === "undefined") {
        lesson.preview_image_url = null;
      }
      return lesson;
    });
    renderLessonsList();
    refreshPreviewData();

    if (state.lessons.length) {
      await selectLessonById(state.lessons[0].id, { navigatePreview: false });
    }
  }

  async function init() {
    hideAllAdminScreens();
    try {
      var account = await getStoredAccount();
      if (!account) {
        showAuthGate();
        bindLoginForm();
        return;
      }
      currentAccountId = account.id;
      currentAccount = account;
      console.log("currentAccount:", currentAccount);
      console.log("currentTariffLimit:", getCurrentTariffLimit());
      bindLogout();

      if (!hasCourseInUrl()) {
        await initCoursesDashboard();
        return;
      }

      await verifyCourseAccess();
      showCourseEditor();
      await initCourseEditor();
    } catch (error) {
      console.error(error);
      showAdminError((error && error.message) || "Ошибка загрузки админки");
    }
  }

  init();
})();
