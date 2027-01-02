// cintnet.org — client-side blog keyword search, reading-time filter, and category filter (U-26).
// Zero external requests, zero tracking, zero cookies, strict DOM creation (no innerHTML).
(function () {
  "use strict";

  var LENGTH_FILTERS = [
    { key: "all", label: "All lengths" },
    { key: "quick", label: "Quick read (<= 5 min)" },
    { key: "standard", label: "Standard (6-9 min)" },
    { key: "deep", label: "Deep dive (10+ min)" }
  ];

  var grids = Array.prototype.slice.call(document.querySelectorAll(".post-grid"));
  var blogGrid = null;
  for (var g = 0; g < grids.length; g++) {
    var candidate = grids[g];
    if (candidate.closest && candidate.closest(".recent")) continue;
    var candidateCards = candidate.querySelectorAll(".post-card");
    if (candidateCards.length > 3 || (window.location.pathname.indexOf("/blog") === 0 && candidateCards.length > 0)) {
      blogGrid = candidate;
      break;
    }
  }
  if (!blogGrid) return;

  var cards = Array.prototype.slice.call(blogGrid.querySelectorAll(".post-card"));
  if (!cards.length) return;

  // Upgrade cleanly from site.js's category-only .blog-filter toolbar if already mounted.
  var parent = blogGrid.parentNode;
  if (parent) {
    var legacyToolbars = Array.prototype.slice.call(parent.querySelectorAll(":scope > .blog-filter"));
    legacyToolbars.forEach(function (bar) {
      if (bar.parentNode) bar.parentNode.removeChild(bar);
    });
  }

  var slugify = function (str) {
    return String(str || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  };

  var normalizeText = function (str) {
    return String(str || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  };

  var parseMinutes = function (card) {
    var attr = card.getAttribute("data-minutes");
    if (attr && /^\d+$/.test(attr.trim())) {
      return parseInt(attr.trim(), 10);
    }
    var readEl = card.querySelector(".read");
    if (readEl && readEl.textContent) {
      var m = readEl.textContent.match(/(\d+)\s*min/i);
      if (m) return parseInt(m[1], 10);
    }
    return null;
  };

  var lengthBucket = function (mins) {
    if (mins === null || isNaN(mins)) return "standard";
    if (mins <= 5) return "quick";
    if (mins <= 9) return "standard";
    return "deep";
  };

  var categories = [];
  var entries = cards.map(function (card) {
    var cat = card.getAttribute("data-category");
    if (!cat) {
      var metaEl = card.querySelector(".card-body .meta") || card.querySelector(".meta");
      if (metaEl && metaEl.textContent) {
        var parts = metaEl.textContent.split("\u00b7");
        cat = parts[0] ? parts[0].trim() : "";
      }
    } else {
      cat = cat.trim();
    }
    if (cat) {
      card.setAttribute("data-category", cat);
      if (categories.indexOf(cat) === -1) {
        categories.push(cat);
      }
    }

    var mins = parseMinutes(card);
    if (mins !== null) {
      card.setAttribute("data-minutes", String(mins));
    }
    var bucket = lengthBucket(mins);
    card.setAttribute("data-length", bucket);

    var titleEl = card.querySelector("h3");
    var ledeEl = card.querySelector(".card-body p:not(.meta)");
    var metaNode = card.querySelector(".card-body .meta") || card.querySelector(".meta");
    var hrefSlug = (card.getAttribute("href") || "").replace(/[-_/]+/g, " ");

    var haystack = normalizeText(
      [
        titleEl ? titleEl.textContent : "",
        ledeEl ? ledeEl.textContent : "",
        cat || "",
        metaNode ? metaNode.textContent : "",
        hrefSlug
      ].join(" ")
    );

    return {
      card: card,
      category: cat || "",
      minutes: mins,
      bucket: bucket,
      haystack: haystack
    };
  });

  var matchCategory = function (raw) {
    if (!raw) return "all";
    var cleaned = String(raw);
    try {
      cleaned = decodeURIComponent(cleaned);
    } catch (_err) {
      cleaned = String(raw);
    }
    cleaned = cleaned.trim();
    if (!cleaned || cleaned.toLowerCase() === "all") return "all";
    var lower = cleaned.toLowerCase();
    var slug = slugify(cleaned);
    for (var i = 0; i < categories.length; i++) {
      if (categories[i].toLowerCase() === lower || slugify(categories[i]) === slug) {
        return categories[i];
      }
    }
    return "all";
  };

  var matchLength = function (raw) {
    if (!raw) return "all";
    var val = String(raw).toLowerCase().trim();
    if (val === "quick" || val === "short" || val === "5") return "quick";
    if (val === "standard" || val === "medium" || val === "6-9") return "standard";
    if (val === "deep" || val === "long" || val === "10+") return "deep";
    return "all";
  };

  var readStateFromUrl = function () {
    var next = { category: "all", length: "all", query: "" };
    try {
      if (window.location.search && "URLSearchParams" in window) {
        var params = new URLSearchParams(window.location.search);
        var fromCat = params.get("category") || params.get("cat") || params.get("filter");
        if (fromCat) next.category = matchCategory(fromCat);
        var fromLen = params.get("length") || params.get("len") || params.get("time");
        if (fromLen) next.length = matchLength(fromLen);
        var fromQ = params.get("q") || params.get("search");
        if (fromQ) next.query = String(fromQ).trim();
      }
      if (next.category === "all" && window.location.hash && window.location.hash.length > 1) {
        var hashVal = window.location.hash.slice(1);
        if (hashVal.indexOf("category=") === 0) {
          next.category = matchCategory(hashVal.slice(9));
        } else if (hashVal.indexOf("cat=") === 0) {
          next.category = matchCategory(hashVal.slice(4));
        } else {
          var matchedHash = matchCategory(hashVal);
          if (matchedHash !== "all") next.category = matchedHash;
        }
      }
    } catch (_err) {
      return next;
    }
    return next;
  };

  var createPill = function (labelText, attrName, value, count, isPressed) {
    var btn = document.createElement("button");
    btn.setAttribute("type", "button");
    btn.setAttribute("class", isPressed ? "filter-pill is-active" : "filter-pill");
    btn.setAttribute(attrName, value);
    btn.setAttribute("aria-pressed", isPressed ? "true" : "false");
    btn.textContent = labelText + " ";

    var badge = document.createElement("span");
    badge.setAttribute("class", "filter-count");
    badge.textContent = String(count);
    btn.appendChild(badge);

    return { btn: btn, badge: badge, value: value };
  };

  var bindToolbarKeys = function (toolbarEl, pillList) {
    toolbarEl.addEventListener("keydown", function (e) {
      var buttons = pillList.map(function (p) { return p.btn; });
      var idx = buttons.indexOf(document.activeElement);
      if (idx === -1) return;
      var nextIdx = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        nextIdx = (idx + 1) % buttons.length;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        nextIdx = (idx - 1 + buttons.length) % buttons.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = buttons.length - 1;
      }
      if (nextIdx !== -1) {
        e.preventDefault();
        buttons[nextIdx].focus();
      }
    });
  };

  // Build unified search + reading-time + category panel
  var panel = document.createElement("div");
  panel.setAttribute("class", "bf-panel");
  panel.setAttribute("role", "region");
  panel.setAttribute("aria-label", "Search and filter essays");

  // Top row: search input + live count + reset button
  var topRow = document.createElement("div");
  topRow.setAttribute("class", "bf-top-row");

  var searchField = document.createElement("div");
  searchField.setAttribute("class", "bf-search-field");

  var searchLabel = document.createElement("label");
  searchLabel.setAttribute("class", "bf-label");
  searchLabel.setAttribute("for", "bf-search-input");
  searchLabel.textContent = "Search essays";

  var inputWrap = document.createElement("div");
  inputWrap.setAttribute("class", "bf-input-wrap");

  var searchInput = document.createElement("input");
  searchInput.setAttribute("type", "search");
  searchInput.setAttribute("id", "bf-search-input");
  searchInput.setAttribute("class", "bf-search-input");
  searchInput.setAttribute("placeholder", "Search title, summary, category, or keywords...");
  searchInput.setAttribute("autocomplete", "off");
  searchInput.setAttribute("spellcheck", "false");
  searchInput.setAttribute("aria-describedby", "bf-filter-status");

  var clearBtn = document.createElement("button");
  clearBtn.setAttribute("type", "button");
  clearBtn.setAttribute("class", "bf-clear-btn");
  clearBtn.setAttribute("aria-label", "Clear search query");
  clearBtn.setAttribute("hidden", "");
  clearBtn.textContent = "Clear";

  inputWrap.appendChild(searchInput);
  inputWrap.appendChild(clearBtn);
  searchField.appendChild(searchLabel);
  searchField.appendChild(inputWrap);

  var metaActions = document.createElement("div");
  metaActions.setAttribute("class", "bf-meta-actions");

  var statusEl = document.createElement("p");
  statusEl.setAttribute("id", "bf-filter-status");
  statusEl.setAttribute("class", "filter-status bf-status");
  statusEl.setAttribute("role", "status");
  statusEl.setAttribute("aria-live", "polite");
  statusEl.textContent = "Showing " + entries.length + " of " + entries.length + " essays";

  var resetBtn = document.createElement("button");
  resetBtn.setAttribute("type", "button");
  resetBtn.setAttribute("class", "bf-reset-btn");
  resetBtn.setAttribute("disabled", "");
  resetBtn.textContent = "Reset filters";

  metaActions.appendChild(statusEl);
  metaActions.appendChild(resetBtn);
  topRow.appendChild(searchField);
  topRow.appendChild(metaActions);
  panel.appendChild(topRow);

  // Reading-time filter row
  var lengthGroup = document.createElement("div");
  lengthGroup.setAttribute("class", "bf-group");

  var lengthLabel = document.createElement("span");
  lengthLabel.setAttribute("id", "bf-length-label");
  lengthLabel.setAttribute("class", "bf-group-label");
  lengthLabel.textContent = "Reading time";

  var lengthBar = document.createElement("div");
  lengthBar.setAttribute("class", "bf-pill-row");
  lengthBar.setAttribute("role", "toolbar");
  lengthBar.setAttribute("aria-labelledby", "bf-length-label");

  var lengthPills = LENGTH_FILTERS.map(function (item) {
    var pill = createPill(item.label, "data-length-filter", item.key, 0, item.key === "all");
    lengthBar.appendChild(pill.btn);
    return pill;
  });
  bindToolbarKeys(lengthBar, lengthPills);

  lengthGroup.appendChild(lengthLabel);
  lengthGroup.appendChild(lengthBar);
  panel.appendChild(lengthGroup);

  // Category filter row
  var categoryPills = [];
  if (categories.length >= 2) {
    var catGroup = document.createElement("div");
    catGroup.setAttribute("class", "bf-group");

    var catLabel = document.createElement("span");
    catLabel.setAttribute("id", "bf-category-label");
    catLabel.setAttribute("class", "bf-group-label");
    catLabel.textContent = "Category";

    var catBar = document.createElement("div");
    catBar.setAttribute("class", "blog-filter bf-pill-row bf-category-row");
    catBar.setAttribute("role", "toolbar");
    catBar.setAttribute("aria-labelledby", "bf-category-label");

    var allCatPill = createPill("All", "data-filter", "all", entries.length, true);
    catBar.appendChild(allCatPill.btn);
    categoryPills.push(allCatPill);

    categories.forEach(function (cat) {
      var pill = createPill(cat, "data-filter", cat, 0, false);
      catBar.appendChild(pill.btn);
      categoryPills.push(pill);
    });
    bindToolbarKeys(catBar, categoryPills);

    catGroup.appendChild(catLabel);
    catGroup.appendChild(catBar);
    panel.appendChild(catGroup);
  }

  // Empty state container
  var emptyBox = document.createElement("div");
  emptyBox.setAttribute("class", "bf-empty");
  emptyBox.setAttribute("role", "region");
  emptyBox.setAttribute("aria-label", "No matching essays");
  emptyBox.setAttribute("hidden", "");

  var emptyMsg = document.createElement("p");
  emptyMsg.setAttribute("class", "bf-empty-msg");
  emptyMsg.textContent = "No essays match the current keyword and filter combination.";

  var emptyResetBtn = document.createElement("button");
  emptyResetBtn.setAttribute("type", "button");
  emptyResetBtn.setAttribute("class", "bf-reset-btn bf-empty-reset");
  emptyResetBtn.textContent = "Reset all filters";

  emptyBox.appendChild(emptyMsg);
  emptyBox.appendChild(emptyResetBtn);

  // Mount panel into dedicated mount slot if present, else right before blogGrid
  var mount = document.getElementById("blog-archive-controls");
  if (mount) {
    mount.appendChild(panel);
  } else if (parent) {
    parent.insertBefore(panel, blogGrid);
  }

  if (parent) {
    if (blogGrid.nextSibling) {
      parent.insertBefore(emptyBox, blogGrid.nextSibling);
    } else {
      parent.appendChild(emptyBox);
    }
  }

  var state = {
    category: "all",
    length: "all",
    query: ""
  };

  var matchesQuery = function (entry, tokens) {
    if (!tokens.length) return true;
    for (var i = 0; i < tokens.length; i++) {
      if (entry.haystack.indexOf(tokens[i]) === -1) return false;
    }
    return true;
  };

  var syncUrlState = function () {
    if (!window.history || !window.history.replaceState || typeof URLSearchParams === "undefined") {
      return;
    }
    try {
      var params = new URLSearchParams();
      if (state.category !== "all") params.set("category", state.category);
      if (state.length !== "all") params.set("length", state.length);
      if (state.query) params.set("q", state.query);
      var qs = params.toString();
      var nextUrl = window.location.pathname + (qs ? "?" + qs : "");
      window.history.replaceState(null, "", nextUrl);
    } catch (_err) {
      // Ignore history errors on restricted origins
    }
  };

  var applyFilters = function (syncUrl) {
    var normQ = normalizeText(state.query);
    var tokens = normQ ? normQ.split(" ") : [];

    var shown = 0;
    var lengthCounts = { all: 0, quick: 0, standard: 0, deep: 0 };
    var catCounts = { all: 0 };
    categories.forEach(function (c) { catCounts[c] = 0; });

    entries.forEach(function (entry) {
      var okQuery = matchesQuery(entry, tokens);
      var okCat = state.category === "all" || entry.category === state.category;
      var okLen = state.length === "all" || entry.bucket === state.length;

      // Faceted counts: count reading-time buckets within current query + category
      if (okQuery && okCat) {
        lengthCounts.all++;
        if (typeof lengthCounts[entry.bucket] === "number") {
          lengthCounts[entry.bucket]++;
        }
      }

      // Faceted counts: count categories within current query + reading-time
      if (okQuery && okLen) {
        catCounts.all++;
        if (entry.category && typeof catCounts[entry.category] === "number") {
          catCounts[entry.category]++;
        }
      }

      if (okQuery && okCat && okLen) {
        entry.card.removeAttribute("hidden");
        entry.card.removeAttribute("aria-hidden");
        entry.card.classList.remove("is-filtered-out");
        entry.card.classList.add("is-visible");
        entry.card.style.transitionDelay = "0ms";
        shown++;
      } else {
        entry.card.setAttribute("hidden", "");
        entry.card.setAttribute("aria-hidden", "true");
        entry.card.classList.add("is-filtered-out");
      }
    });

    lengthPills.forEach(function (pill) {
      var isSelected = pill.value === state.length;
      pill.btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
      pill.btn.setAttribute("class", isSelected ? "filter-pill is-active" : "filter-pill");
      pill.badge.textContent = String(lengthCounts[pill.value] || 0);
    });

    categoryPills.forEach(function (pill) {
      var isSelected = pill.value === state.category;
      pill.btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
      pill.btn.setAttribute("class", isSelected ? "filter-pill is-active" : "filter-pill");
      pill.badge.textContent = String(catCounts[pill.value] || 0);
    });

    statusEl.textContent = "Showing " + shown + " of " + entries.length + " essays";

    var hasActiveFilter = state.category !== "all" || state.length !== "all" || Boolean(normQ);
    if (hasActiveFilter) {
      resetBtn.removeAttribute("disabled");
    } else {
      resetBtn.setAttribute("disabled", "");
    }

    if (state.query) {
      clearBtn.removeAttribute("hidden");
    } else {
      clearBtn.setAttribute("hidden", "");
    }

    if (shown === 0) {
      emptyBox.removeAttribute("hidden");
    } else {
      emptyBox.setAttribute("hidden", "");
    }

    if (syncUrl) {
      syncUrlState();
    }
  };

  var resetAll = function (focusSearch) {
    state.category = "all";
    state.length = "all";
    state.query = "";
    searchInput.value = "";
    applyFilters(true);
    if (focusSearch) searchInput.focus();
  };

  searchInput.addEventListener("input", function () {
    state.query = searchInput.value;
    applyFilters(true);
  });

  searchInput.addEventListener("keydown", function (e) {
    if ((e.key === "Escape" || e.key === "Esc") && searchInput.value) {
      e.preventDefault();
      searchInput.value = "";
      state.query = "";
      applyFilters(true);
    }
  });

  clearBtn.addEventListener("click", function () {
    searchInput.value = "";
    state.query = "";
    applyFilters(true);
    searchInput.focus();
  });

  resetBtn.addEventListener("click", function () {
    resetAll(false);
  });

  emptyResetBtn.addEventListener("click", function () {
    resetAll(true);
  });

  lengthPills.forEach(function (pill) {
    pill.btn.addEventListener("click", function () {
      state.length = pill.value;
      applyFilters(true);
    });
  });

  categoryPills.forEach(function (pill) {
    pill.btn.addEventListener("click", function () {
      state.category = pill.value;
      applyFilters(true);
    });
  });

  var syncFromUrl = function () {
    var parsed = readStateFromUrl();
    state.category = parsed.category;
    state.length = parsed.length;
    state.query = parsed.query;
    searchInput.value = state.query;
    applyFilters(false);
  };

  // Initialize from URL parameters
  syncFromUrl();

  // Runs after site.js listeners in registration order so combined filters always win
  window.addEventListener("popstate", syncFromUrl);
  window.addEventListener("hashchange", syncFromUrl);
})();
