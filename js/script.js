(() => {
  "use strict";

  // Conditionally load Popover API polyfill only in browsers lacking native support
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js").catch(() => {});
  }

  // 1. Automatic footer year
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // 2. Print triggers
  document.querySelectorAll("[data-print-trigger]").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.print();
    });
  });

  // 3. Responsive navigation layout (inline vs native popover)
  const header = document.querySelector(".site-header");
  const headerInner = header?.querySelector(".header-inner");
  const menuList = document.getElementById("site-menu");

  if (header && headerInner && menuList) {
    let lastMeasuredWidth = 0;

    const syncNavLayout = () => {
      const currentWidth = header.clientWidth;
      const isCurrentlyWide = header.classList.contains("is-wide");

      // Avoid layout thrashing when shrinking an already collapsed menu
      if (!isCurrentlyWide && currentWidth <= lastMeasuredWidth && lastMeasuredWidth !== 0) {
        return;
      }
      lastMeasuredWidth = currentWidth;

      const wasOpen = !isCurrentlyWide && menuList.matches(":popover-open");
      if (wasOpen && typeof menuList.hidePopover === "function") {
        try {
          menuList.hidePopover();
        } catch {}
      }

      header.classList.add("is-measuring", "is-wide");
      menuList.removeAttribute("popover");

      const fitsInline = headerInner.scrollWidth <= headerInner.clientWidth;

      if (!fitsInline) {
        header.classList.remove("is-wide");
        menuList.setAttribute("popover", "auto");
        if (wasOpen && typeof menuList.showPopover === "function") {
          try {
            menuList.showPopover();
          } catch {}
        }
      }

      requestAnimationFrame(() => {
        header.classList.remove("is-measuring");
      });
    };

    const observer = new ResizeObserver(syncNavLayout);
    observer.observe(header);
    observer.observe(menuList);
    syncNavLayout();
  }

  // 4. Two-state theme toggle backed by <meta name="color-scheme">
  const themeMeta = document.querySelector('meta[name="color-scheme"]');
  const themeToggle = document.querySelector("[data-theme-toggle]");
  const systemDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  const getSystemScheme = () => (systemDarkQuery.matches ? "dark" : "light");

  const getStoredScheme = () => {
    try {
      const value = localStorage.getItem("color-scheme");
      return value === "light" || value === "dark" ? value : null;
    } catch {
      return null;
    }
  };

  const applyMetaScheme = (value) => {
    if (themeMeta) {
      themeMeta.content = value ?? "light dark";
    }
  };

  if (themeToggle && themeMeta) {
    themeToggle.addEventListener("click", () => {
      const currentEffective = getStoredScheme() ?? getSystemScheme();
      const target = currentEffective === "dark" ? "light" : "dark";
      const systemNow = getSystemScheme();

      if (target === systemNow) {
        try {
          localStorage.removeItem("color-scheme");
        } catch {}
        applyMetaScheme(null);
      } else {
        try {
          localStorage.setItem("color-scheme", target);
        } catch {}
        applyMetaScheme(target);
      }
    });

    window.addEventListener("storage", (event) => {
      if (event.key === "color-scheme") {
        const next = event.newValue === "light" || event.newValue === "dark" ? event.newValue : null;
        applyMetaScheme(next);
      }
    });
  }

  // 5. Optional Bio-data field customization (localStorage + native <dialog>)
  const BIODATA_KEY = "keshava-biodata-optional";
  const dialog = document.getElementById("biodataDialog");
  const openEditorBtn = document.getElementById("openBiodataEditor");
  const closeDialogBtn = document.getElementById("closeBiodataDialog");
  const cancelDialogBtn = document.getElementById("cancelBiodataDialog");
  const resetFieldsBtn = document.getElementById("resetBiodataFields");
  const biodataForm = document.getElementById("biodataForm");

  const loadOptionalBiodata = () => {
    try {
      const raw = localStorage.getItem(BIODATA_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  const renderOptionalBiodata = (data) => {
    document.querySelectorAll("[data-optional-field]").forEach((row) => {
      const key = row.getAttribute("data-optional-field");
      const valueEl = row.querySelector("[data-field-value]");
      if (!key || !valueEl) return;

      const value = typeof data[key] === "string" ? data[key].trim() : "";
      if (value) {
        valueEl.textContent = value;
        valueEl.classList.remove("optional-unset");
        row.setAttribute("data-empty", "false");
      } else {
        valueEl.textContent = "Not specified (use Customize to add)";
        valueEl.classList.add("optional-unset");
        row.setAttribute("data-empty", "true");
      }
    });
  };

  if (document.querySelector("[data-optional-field]")) {
    renderOptionalBiodata(loadOptionalBiodata());
  }

  if (dialog && biodataForm && openEditorBtn) {
    openEditorBtn.addEventListener("click", () => {
      const saved = loadOptionalBiodata();
      Array.from(biodataForm.elements).forEach((el) => {
        if (el instanceof HTMLInputElement && el.name) {
          el.value = typeof saved[el.name] === "string" ? saved[el.name] : "";
        }
      });
      dialog.showModal();
    });

    closeDialogBtn?.addEventListener("click", () => dialog.close());
    cancelDialogBtn?.addEventListener("click", () => dialog.close());

    resetFieldsBtn?.addEventListener("click", () => {
      Array.from(biodataForm.elements).forEach((el) => {
        if (el instanceof HTMLInputElement) {
          el.value = "";
        }
      });
      try {
        localStorage.removeItem(BIODATA_KEY);
      } catch {}
      renderOptionalBiodata({});
      dialog.close();
    });

    biodataForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const updated = {};
      Array.from(biodataForm.elements).forEach((el) => {
        if (el instanceof HTMLInputElement && el.name) {
          const trimmed = el.value.trim();
          if (trimmed) {
            updated[el.name] = trimmed;
          }
        }
      });

      try {
        if (Object.keys(updated).length > 0) {
          localStorage.setItem(BIODATA_KEY, JSON.stringify(updated));
        } else {
          localStorage.removeItem(BIODATA_KEY);
        }
      } catch {}

      renderOptionalBiodata(updated);
      dialog.close();
    });
  }
})();
