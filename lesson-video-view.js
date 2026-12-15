(function () {
  "use strict";

  var historyKey = "mindcoreLessonVideoView";
  var viewportEvents = ["viewportChanged", "safeAreaChanged", "contentSafeAreaChanged"];
  var icons = {
    expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>'
  };

  function createButton(kind, label) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "lesson-video-view__button";
    button.setAttribute("aria-label", label);
    button.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      icons[kind] + '</svg>';
    return button;
  }

  function init(root) {
    var platform = window.CourseAppPlatform;
    var telegram = platform?.getTelegramWebApp?.();
    if (platform?.detectPlatform?.() !== "telegram" || telegram?.platform !== "android" || !telegram.initData) return;

    var t = window.MindCoreI18n.t;
    var html = document.documentElement;
    var viewport = window.visualViewport;
    var backButton = telegram.BackButton;
    var listensToTelegram = typeof telegram.onEvent === "function" && typeof telegram.offEvent === "function";
    var active;

    function updateViewport() {
      if (!active) return;
      var top = viewport?.offsetTop || 0;
      var height = viewport?.height || window.innerHeight;
      if (telegram.viewportHeight > top) height = Math.min(height, telegram.viewportHeight - top);
      var bounds = {
        width: viewport?.width || window.innerWidth,
        height: height,
        left: viewport?.offsetLeft || 0,
        top: top
      };
      ["top", "right", "bottom", "left"].forEach(function (side) {
        bounds["safe-" + side] = Math.max(0, telegram.safeAreaInset?.[side] || 0,
          telegram.contentSafeAreaInset?.[side] || 0);
      });
      Object.keys(bounds).forEach(function (key) {
        active.frame.style.setProperty("--lesson-video-view-" + key, bounds[key] + "px");
      });
    }

    function watchViewport(watch) {
      var method = watch ? "addEventListener" : "removeEventListener";
      window[method]("resize", updateViewport);
      viewport?.[method]("resize", updateViewport);
      viewport?.[method]("scroll", updateViewport);
      if (listensToTelegram) viewportEvents.forEach(function (event) {
        telegram[watch ? "onEvent" : "offEvent"](event, updateViewport);
      });
    }

    function clearHistoryMarker() {
      var state = window.history.state;
      if (state && Object.prototype.hasOwnProperty.call(state, historyKey)) {
        window.history.replaceState(state[historyKey], "");
      }
    }

    function finishClose() {
      var view = active;
      if (!view) return;
      active = null;
      window.clearTimeout(view.closeTimer);
      watchViewport(false);
      if (view.usesBackButton) {
        backButton.offClick(requestClose);
        if (!view.backWasVisible) backButton.hide();
      }
      view.frame.classList.remove("lesson-video-view__expanded");
      view.frame.removeAttribute("role");
      view.frame.removeAttribute("aria-label");
      view.frame.removeAttribute("aria-modal");
      view.close.hidden = true;
      view.ancestors.forEach(function (node) { node.classList.remove("lesson-video-view__ancestor"); });
      html.classList.remove("lesson-video-view-open");
      clearHistoryMarker();
      window.scrollTo({ left: view.x, top: view.y, behavior: "instant" });
      view.launch.focus({ preventScroll: true });
    }

    function requestClose() {
      if (!active || active.closeTimer !== undefined) return;
      if (active.hasHistoryEntry && window.history.state &&
          Object.prototype.hasOwnProperty.call(window.history.state, historyKey)) {
        active.closeTimer = window.setTimeout(finishClose, 250);
        window.history.back();
      } else finishClose();
    }

    function open(frame, launch, close) {
      if (active) return;
      var ancestors = [];
      for (var node = frame.parentElement; node && node !== document.body; node = node.parentElement) {
        node.classList.add("lesson-video-view__ancestor");
        ancestors.push(node);
      }

      active = { frame: frame, launch: launch, close: close, ancestors: ancestors, x: window.scrollX, y: window.scrollY };
      try {
        // Give the WebView's browser Back action a same-URL entry to dismiss.
        window.history.pushState({ [historyKey]: window.history.state }, "");
        active.hasHistoryEntry = true;
      } catch (error) {
        // The close button and Telegram BackButton still work without browser history.
      }
      updateViewport();
      watchViewport(true);
      html.classList.add("lesson-video-view-open");
      frame.classList.add("lesson-video-view__expanded");
      frame.setAttribute("role", "dialog");
      frame.setAttribute("aria-label", t("lesson.video"));
      frame.setAttribute("aria-modal", "true");
      close.hidden = false;
      close.focus({ preventScroll: true });
      if (backButton && [backButton.show, backButton.hide, backButton.onClick, backButton.offClick].every(function (fn) {
        return typeof fn === "function";
      }) && telegram.isVersionAtLeast?.("6.1") !== false) {
        active.backWasVisible = backButton.isVisible;
        backButton.onClick(requestClose);
        backButton.show();
        active.usesBackButton = true;
      }
    }

    var frames = root.querySelectorAll("#videoWrap:not([hidden]) > #videoFrame[src], .lesson-media__frame > .lesson-media__content[src]");
    if (!frames.length) return;
    frames.forEach(function (iframe) {
      var frame = iframe.parentElement;
      frame.classList.add("lesson-video-view__frame");
      var controls = document.createElement("div");
      controls.className = "lesson-video-view__controls";
      var launch = createButton("expand", t("lesson.videoFullscreen"));
      var close = createButton("close", t("lesson.videoExitFullscreen"));
      close.classList.add("lesson-video-view__close");
      close.hidden = true;
      launch.addEventListener("click", function () { open(frame, launch, close); });
      close.addEventListener("click", requestClose);
      controls.append(launch);
      frame.after(controls);
      frame.append(close);
    });

    window.addEventListener("popstate", function () {
      if (active) finishClose();
      else clearHistoryMarker();
    });
    document.addEventListener("keydown", function (event) {
      if (active && event.key === "Escape") {
        event.preventDefault();
        requestClose();
      }
    });
  }

  window.LessonVideoView = { init: init };
})();
