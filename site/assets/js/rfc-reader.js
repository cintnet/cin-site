// cintnet.org — progressive client-side filtering for /labs/rfc-reader/ and /labs/log/.
// Zero external requests, zero innerHTML/eval; operates strictly on pre-rendered static DOM.
(function () {
  "use strict";

  function normalizeText(value) {
    return String(value || "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function tokenizeQuery(query) {
    var clean = normalizeText(query);
    if (!clean) return [];
    return clean.split(" ").filter(Boolean);
  }

  function matchesAllTokens(haystack, tokens) {
    for (var i = 0; i < tokens.length; i++) {
      if (haystack.indexOf(tokens[i]) === -1) return false;
    }
    return true;
  }

  function initRfcReader() {
    var root = document.getElementById("rfc-reader-app");
    if (!root) return;

    var clauses = Array.prototype.slice.call(root.querySelectorAll(".rfc-clause"));
    var levelBtns = Array.prototype.slice.call(root.querySelectorAll(".rfc-level-btn"));
    var sectionSelect = document.getElementById("rfc-section-select");
    var coverageSelect = document.getElementById("rfc-coverage-select");
    var searchInput = document.getElementById("rfc-search-input");
    var resetBtn = document.getElementById("rfc-reset-btn");
    var toggleDetailsBtn = document.getElementById("rfc-toggle-details-btn");
    var statusEl = document.getElementById("rfc-status");
    var emptyEl = document.getElementById("rfc-empty");

    var state = {
      level: "ALL",
      section: "all",
      coverage: "all",
      query: "",
      allExpanded: false
    };

    var indexed = clauses.map(function (el) {
      return {
        el: el,
        level: (el.getAttribute("data-level") || "").toUpperCase(),
        section: el.getAttribute("data-section") || "",
        coverage: el.getAttribute("data-coverage") || "",
        haystack: normalizeText(
          (el.getAttribute("data-keywords") || "") + " " + (el.textContent || "")
        )
      };
    });

    function updateLevelButtons() {
      levelBtns.forEach(function (btn) {
        var btnLevel = (btn.getAttribute("data-level") || "ALL").toUpperCase();
        var active = btnLevel === state.level;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function applyFilters() {
      var tokens = tokenizeQuery(state.query);
      var shown = 0;

      indexed.forEach(function (item) {
        var okLevel = state.level === "ALL" || item.level === state.level;
        var okSection = state.section === "all" || item.section === state.section;
        var okCoverage = state.coverage === "all" || item.coverage === state.coverage;
        var okQuery = !tokens.length || matchesAllTokens(item.haystack, tokens);
        var visible = okLevel && okSection && okCoverage && okQuery;
        item.el.hidden = !visible;
        if (visible) shown += 1;
      });

      var isDefault =
        state.level === "ALL" &&
        state.section === "all" &&
        state.coverage === "all" &&
        !tokens.length;

      if (resetBtn) resetBtn.disabled = isDefault;
      if (emptyEl) emptyEl.hidden = shown > 0;

      if (statusEl) {
        var summary = "Showing " + shown + " of " + indexed.length + " normative clauses";
        var parts = [];
        if (state.level !== "ALL") parts.push("level " + state.level);
        if (state.section !== "all") parts.push("section " + state.section);
        if (state.coverage !== "all") parts.push("status " + state.coverage);
        if (tokens.length) parts.push('matching "' + state.query.trim() + '"');
        statusEl.textContent = parts.length
          ? summary + " (" + parts.join(", ") + ")."
          : summary + " across sections 2 through 9.";
      }
    }

    levelBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.level = (btn.getAttribute("data-level") || "ALL").toUpperCase();
        updateLevelButtons();
        applyFilters();
      });
    });

    if (sectionSelect) {
      sectionSelect.addEventListener("change", function () {
        state.section = sectionSelect.value || "all";
        applyFilters();
      });
    }

    if (coverageSelect) {
      coverageSelect.addEventListener("change", function () {
        state.coverage = coverageSelect.value || "all";
        applyFilters();
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value || "";
        applyFilters();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state.level = "ALL";
        state.section = "all";
        state.coverage = "all";
        state.query = "";
        if (sectionSelect) sectionSelect.value = "all";
        if (coverageSelect) coverageSelect.value = "all";
        if (searchInput) searchInput.value = "";
        updateLevelButtons();
        applyFilters();
      });
    }

    if (toggleDetailsBtn) {
      toggleDetailsBtn.addEventListener("click", function () {
        state.allExpanded = !state.allExpanded;
        clauses.forEach(function (clause) {
          if (clause.hidden) return;
          var det = clause.querySelector("details");
          if (!det) return;
          if (state.allExpanded) {
            det.setAttribute("open", "");
          } else {
            det.removeAttribute("open");
          }
        });
        toggleDetailsBtn.textContent = state.allExpanded
          ? "Collapse schema notes"
          : "Expand schema notes";
        toggleDetailsBtn.setAttribute("aria-pressed", state.allExpanded ? "true" : "false");
      });
    }

    updateLevelButtons();
    applyFilters();
  }

  function initAdrLog() {
    var root = document.getElementById("adr-log-app");
    if (!root) return;

    var cards = Array.prototype.slice.call(root.querySelectorAll(".adr-card"));
    var catBtns = Array.prototype.slice.call(root.querySelectorAll(".adr-cat-btn"));
    var statusSelect = document.getElementById("adr-status-select");
    var searchInput = document.getElementById("adr-search-input");
    var resetBtn = document.getElementById("adr-reset-btn");
    var toggleDetailsBtn = document.getElementById("adr-toggle-details-btn");
    var statusEl = document.getElementById("adr-status");
    var emptyEl = document.getElementById("adr-empty");

    var state = {
      category: "all",
      status: "all",
      query: "",
      allExpanded: false
    };

    var indexed = cards.map(function (el) {
      return {
        el: el,
        category: el.getAttribute("data-category") || "",
        status: el.getAttribute("data-status") || "",
        haystack: normalizeText(
          (el.getAttribute("data-keywords") || "") + " " + (el.textContent || "")
        )
      };
    });

    function updateCatButtons() {
      catBtns.forEach(function (btn) {
        var cat = btn.getAttribute("data-category") || "all";
        var active = cat === state.category;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function applyFilters() {
      var tokens = tokenizeQuery(state.query);
      var shown = 0;

      indexed.forEach(function (item) {
        var okCat = state.category === "all" || item.category === state.category;
        var okStatus = state.status === "all" || item.status === state.status;
        var okQuery = !tokens.length || matchesAllTokens(item.haystack, tokens);
        var visible = okCat && okStatus && okQuery;
        item.el.hidden = !visible;
        if (visible) shown += 1;
      });

      var isDefault =
        state.category === "all" &&
        state.status === "all" &&
        !tokens.length;

      if (resetBtn) resetBtn.disabled = isDefault;
      if (emptyEl) emptyEl.hidden = shown > 0;

      if (statusEl) {
        var summary =
          "Showing " + shown + " of " + indexed.length + " Architecture Decision Records";
        var parts = [];
        if (state.category !== "all") parts.push("track " + state.category);
        if (state.status !== "all") parts.push("status " + state.status);
        if (tokens.length) parts.push('matching "' + state.query.trim() + '"');
        statusEl.textContent = parts.length
          ? summary + " (" + parts.join(", ") + ")."
          : summary + " (8 numbered core ADRs and 15 prototype decision notes).";
      }
    }

    catBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.category = btn.getAttribute("data-category") || "all";
        updateCatButtons();
        applyFilters();
      });
    });

    if (statusSelect) {
      statusSelect.addEventListener("change", function () {
        state.status = statusSelect.value || "all";
        applyFilters();
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value || "";
        applyFilters();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state.category = "all";
        state.status = "all";
        state.query = "";
        if (statusSelect) statusSelect.value = "all";
        if (searchInput) searchInput.value = "";
        updateCatButtons();
        applyFilters();
      });
    }

    if (toggleDetailsBtn) {
      toggleDetailsBtn.addEventListener("click", function () {
        state.allExpanded = !state.allExpanded;
        cards.forEach(function (card) {
          if (card.hidden) return;
          var det = card.querySelector("details");
          if (!det) return;
          if (state.allExpanded) {
            det.setAttribute("open", "");
          } else {
            det.removeAttribute("open");
          }
        });
        toggleDetailsBtn.textContent = state.allExpanded
          ? "Collapse kill criteria"
          : "Expand kill criteria";
        toggleDetailsBtn.setAttribute("aria-pressed", state.allExpanded ? "true" : "false");
      });
    }

    updateCatButtons();
    applyFilters();
  }

  initRfcReader();
  initAdrLog();
})();
