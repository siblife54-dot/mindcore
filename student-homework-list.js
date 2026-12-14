(function () {
  "use strict";

  var countsKeys = ["total", "pending_review", "accepted", "revision_requested"];
  var icons = {
    pending_review: '<circle cx="8" cy="8" r="6"/><path d="M8 5v3l2 1"/>',
    accepted: '<circle cx="8" cy="8" r="6"/><path d="m5.5 8 1.6 1.6 3.4-3.4"/>',
    revision_requested: '<path d="M3 8a5 5 0 1 1 2 4m-2-7v3h3"/>',
    comment: '<path d="M13.5 7a4.5 4.5 0 0 1-4.5 4.5H6l-3.5 2V7A4.5 4.5 0 0 1 7 2.5h2A4.5 4.5 0 0 1 13.5 7Z"/>',
    arrow: '<path d="m6 4 4 4-4 4"/>',
    back: '<path d="M13 8H3m4-4L3 8l4 4"/>',
    image: '<rect x="2.5" y="2.5" width="11" height="11" rx="2"/><circle cx="6" cy="6" r="1"/><path d="m3 11 3-2 2 1 3-3 2 2"/>',
    video: '<rect x="2.5" y="3" width="11" height="10" rx="2"/><path d="m7 6 3 2-3 2z"/>',
    file: '<path d="M5 2.5h4l3 3V13a.5.5 0 0 1-.5.5h-7A.5.5 0 0 1 4 13V3.5a1 1 0 0 1 1-1Zm4 0V6h3M6 9h4m-4 2h4"/>'
  };

  function element(tag, className, label) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (label !== undefined) node.textContent = label;
    return node;
  }

  function icon(name, label) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("width", "15");
    svg.setAttribute("height", "15");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.4");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("focusable", "false");
    if (label) {
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", label);
    } else {
      svg.setAttribute("aria-hidden", "true");
    }
    svg.innerHTML = icons[name];
    return svg;
  }

  function statusLabel(row, t) {
    switch (row.status) {
      case "pending_review":
        return t(row.latest_attempt_number > 1 ? "homework.list.repeatReview" : "homework.pending");
      case "accepted":
        return t("homework.accepted");
      case "revision_requested":
        return t("homework.revision");
      default:
        return t("homework.unavailable");
    }
  }

  function statusBadge(row, t) {
    var status = element("span", "student-homework-list__status");
    if (["pending_review", "accepted", "revision_requested"].includes(row.status)) {
      status.dataset.status = row.status;
      status.append(icon(row.status));
    }
    status.append(statusLabel(row, t));
    return status;
  }

  function distinctTitle(title, other, language) {
    function comparable(value) {
      return value.trim().replace(/\s+/g, " ").toLocaleLowerCase(language);
    }
    return typeof title === "string" && title.trim() && comparable(title) !== comparable(other);
  }

  function unreadIndicator(t, unread) {
    var indicator = element("span", "student-homework-unread");
    indicator.setAttribute("role", "img");
    indicator.setAttribute("aria-label", t("homework.unread.update"));
    indicator.hidden = !unread;
    return indicator;
  }

  function sameFields(left, right) {
    var keys = Object.keys(left);
    return keys.length === Object.keys(right).length && keys.every(function (key) { return left[key] === right[key]; });
  }

  function create(root, options) {
    var i18n = window.MindCoreI18n;
    var t = i18n.t;
    var summary = element("dl", "student-homework-list__summary");
    var cards = element("ul", "student-homework-list__cards");
    var feedback = element("p", "student-homework-list__feedback");
    var action = element("button", "student-homework-list__action btn");
    var countNodes = countsKeys.map(function (key) {
      var group = element("div");
      var label = element("dt", "", t("homework.list.count." + key));
      var value = element("dd");
      group.append(label, value);
      summary.append(group);
      return value;
    });
    var session;
    feedback.setAttribute("role", "status");
    cards.setAttribute("aria-label", t("homework.list.submissions"));
    action.type = "button";
    action.addEventListener("click", function () {
      if (!session) return;
      if (session.refreshing) {
        session.loadMorePending = session.cursor !== null;
      } else if (session.needsRefresh) {
        void refresh(false, session.cursor !== null);
      } else {
        void loadPage(session);
      }
    });
    window.addEventListener("popstate", function () {
      if (session) isCurrent(session);
    });
    root.append(summary, cards, feedback, action);
    reset();

    function setFeedback(key) {
      var text = key ? t(key) : "";
      if (feedback.textContent !== text) feedback.textContent = text;
      feedback.hidden = !key;
    }

    function setAction(key, loading) {
      var text = key ? t(key) : "";
      if (action.textContent !== text) action.textContent = text;
      action.hidden = !key;
      action.disabled = Boolean(loading);
    }

    function reset() {
      summary.hidden = true;
      cards.replaceChildren();
      cards.removeAttribute("aria-busy");
      setFeedback();
      setAction();
      root.scrollTop = 0;
    }

    function isCurrent(current) {
      if (session !== current) return false;
      if (options.isContext(current.context)) return true;
      stop();
      reset();
      options.onContextChange();
      return false;
    }

    function createCard(row) {
      var item = element("li");
      var card = element(options.onOpenSubmission ? "button" : "article", "student-homework-list__card");
      var unread = row.has_unread === true;
      card.dataset.submissionId = row.submission_id;
      card.dataset.hasUnread = String(unread);
      if (options.onOpenSubmission) {
        card.type = "button";
        card.addEventListener("click", function () {
          if (session && isCurrent(session)) options.onOpenSubmission(row.submission_id);
        });
      }

      var body = element("span", "student-homework-list__card-body");
      var lesson = typeof row.lesson_title === "string" && row.lesson_title.trim() ? row.lesson_title : t("lesson.title");
      var heading = element("span", "student-homework-list__lesson", lesson);
      var indicator = unreadIndicator(t, unread);
      heading.prepend(indicator);
      body.append(heading);
      if (distinctTitle(row.homework_title, lesson, i18n.getLanguage())) {
        body.append(element("span", "student-homework-list__title", row.homework_title));
      }

      var meta = element("span", "student-homework-list__meta");
      meta.append(statusBadge(row, t));
      if (row.last_activity_at) {
        var date = element("time", "", i18n.formatDate(row.last_activity_at));
        date.dateTime = row.last_activity_at;
        meta.append(date);
      }
      if (row.has_expert_comment === true) meta.append(icon("comment", t("homework.list.hasComment")));
      body.append(meta);
      var arrow = icon("arrow");
      arrow.classList.add("student-homework-list__arrow");
      card.append(body, arrow);
      item.append(card);
      return { row: row, item: item, card: card, indicator: indicator };
    }

    function replaceCards(current, rows) {
      var previous = current.cards;
      var replacement = new Map();
      rows.forEach(function (row) {
        var entry = previous.get(row.submission_id);
        replacement.set(row.submission_id, entry && sameFields(entry.row, row) ? entry : createCard(row));
      });
      var previousOrder = Array.from(previous.values());
      var nextOrder = Array.from(replacement.values());
      current.cards = replacement;
      if (previousOrder.length === nextOrder.length && nextOrder.every(function (entry, index) {
        return entry === previousOrder[index];
      })) return;

      options.preservePosition(function () {
        cards.replaceChildren(...nextOrder.map(function (entry) { return entry.item; }));
      });
    }

    function renderPage(current, page, refreshedPages) {
      if (!page.homework_enabled) {
        reset();
        current.cursor = null;
        current.cards.clear();
        current.loadedPages = 0;
        current.counts = null;
        current.refreshPending = false;
        setFeedback("homework.navigation.disabled");
        return;
      }
      countsKeys.forEach(function (key, index) {
        var value = String(page.counts[key]);
        if (countNodes[index].textContent !== value) countNodes[index].textContent = value;
      });
      summary.hidden = false;
      if (refreshedPages) {
        replaceCards(current, page.submissions);
        current.loadedPages = refreshedPages;
      } else {
        var fragment = document.createDocumentFragment();
        page.submissions.forEach(function (row) {
          if (current.cards.has(row.submission_id)) return;
          var entry = createCard(row);
          fragment.append(entry.item);
          current.cards.set(row.submission_id, entry);
        });
        cards.append(fragment);
        current.loadedPages += 1;
      }
      current.counts = page.counts;
      current.cursor = page.next_cursor;
      setAction(current.cursor ? "homework.list.more" : null);
      if (!current.cards.size) setFeedback("homework.list.empty");
      else setFeedback();
    }

    function startRequest(current) {
      var controller = new AbortController();
      current.request = controller;
      options.onPageStart();
      return controller;
    }

    function ownsRequest(current, controller) {
      return isCurrent(current) && current.request === controller;
    }

    async function loadPage(current) {
      if (!isCurrent(current) || current.request) return;
      var controller = startRequest(current);
      var loadingMore = current.cursor !== null;
      setFeedback(loadingMore ? "homework.list.loadingMore" : "homework.list.loading");
      setAction(loadingMore ? "homework.list.more" : null, true);
      cards.setAttribute("aria-busy", "true");
      try {
        var page = await options.loadPage(current.context.courseId, current.cursor, controller.signal);
        if (!ownsRequest(current, controller)) return;
        if (loadingMore && page.homework_enabled && (!sameFields(current.counts, page.counts) ||
          page.submissions.some(function (row) { return current.cards.has(row.submission_id); }))) {
          // An older cursor can overlap reordered rows. Rebuild the loaded range from the start.
          void refresh(false);
          return;
        }
        renderPage(current, page);
        options.onPage(current.context, page);
      } catch (error) {
        if (!ownsRequest(current, controller)) return;
        setFeedback(loadingMore ? "homework.list.moreError" : "homework.list.error");
        setAction("common.retry");
      } finally {
        if (ownsRequest(current, controller)) {
          current.request = null;
          cards.removeAttribute("aria-busy");
          if (current.refreshPending) void refresh(true);
        }
      }
    }

    function stop() {
      var previous = session;
      session = null;
      previous?.request?.abort();
    }

    function open(context) {
      stop();
      reset();
      session = {
        context: context, cards: new Map(), cursor: null, counts: null, request: null,
        loadedPages: 0, needsRefresh: false, refreshing: false, refreshPending: false, loadMorePending: false
      };
      void loadPage(session);
    }

    async function refresh(silent, loadMore) {
      var current = session;
      if (!current || !isCurrent(current)) return;
      if (silent && current.request) {
        if (!current.refreshing) current.refreshPending = true;
        return;
      }
      current.refreshPending = false;
      current.request?.abort();
      var controller = startRequest(current);
      current.refreshing = true;
      current.loadMorePending = current.loadMorePending || loadMore;
      if (!silent) {
        setFeedback("homework.list.loading");
        setAction(current.cursor ? "homework.list.more" : null, true);
        cards.setAttribute("aria-busy", "true");
      }

      var cursor = null;
      var pages = 0;
      var rows = new Map();
      var lastPage;
      var latestCounts;
      try {
        // Read fresh cursors for the entire range already on screen before changing the DOM.
        do {
          lastPage = await options.loadPage(current.context.courseId, cursor, controller.signal);
          if (!ownsRequest(current, controller)) return;
          var previousCounts = latestCounts;
          latestCounts = lastPage.counts;
          if (!lastPage.homework_enabled) break;
          if ((previousCounts && !sameFields(previousCounts, latestCounts)) ||
            lastPage.submissions.some(function (row) { return rows.has(row.submission_id); })) {
            throw new Error("Homework list changed during refresh");
          }
          lastPage.submissions.forEach(function (row) { rows.set(row.submission_id, row); });
          cursor = lastPage.next_cursor;
          pages += 1;
        } while (cursor && pages < current.loadedPages);

        renderPage(current, Object.assign({}, lastPage, { submissions: Array.from(rows.values()) }), pages || 1);
        current.needsRefresh = false;
        options.onPage(current.context, lastPage);
      } catch (error) {
        if (!ownsRequest(current, controller)) return;
        // Keep the visible pages and verify their cursors before the next pagination attempt.
        current.needsRefresh = true;
        if (lastPage) options.onPage(current.context, lastPage);
        if (!silent || current.loadMorePending) {
          setFeedback("homework.list.error");
          setAction("common.retry");
        }
      } finally {
        if (ownsRequest(current, controller)) {
          var loadNext = current.loadMorePending && !current.needsRefresh && current.cursor !== null;
          current.refreshing = false;
          current.loadMorePending = false;
          current.request = null;
          if (!silent) cards.removeAttribute("aria-busy");
          if (loadNext) void loadPage(current);
        }
      }
    }

    function updateUnread(submissionId, unread) {
      var entry = session?.cards.get(submissionId);
      if (!entry || entry.card.dataset.hasUnread === String(unread)) return false;
      entry.row = Object.assign({}, entry.row, { has_unread: unread });
      entry.card.dataset.hasUnread = String(unread);
      entry.indicator.hidden = !unread;
      return true;
    }

    return {
      open: open, stop: stop, reset: reset, refresh: refresh, updateUnread: updateUnread,
      getCard: function (submissionId) { return session?.cards.get(submissionId)?.card; }
    };
  }

  window.StudentHomeworkList = {
    create: create,
    element: element,
    icon: icon,
    statusBadge: statusBadge,
    distinctTitle: distinctTitle,
    unreadIndicator: unreadIndicator
  };
})();
