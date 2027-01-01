(() => {
  const menu = document.querySelector("#sectionMenu"),
    nav = document.querySelector("#workspaceNav");
  if (!menu || !nav) return;
  const management = document.querySelector("#managementLink");
  if (management) nav.append(management);
  const close = () => menu.setAttribute("aria-expanded", "false");
  const refresh = () => {
    const current = nav.querySelector("button.active");
    menu.querySelector("span").textContent = current?.textContent.trim() || "Sections";
    menu.setAttribute("aria-label", "Workspace sections, " + menu.querySelector("span").textContent);
  };
  refresh();
  new MutationObserver(refresh).observe(nav, { attributes: true, attributeFilter: ["class"], subtree: true });
  menu.addEventListener("click", () =>
    menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true")),
  );
  document.addEventListener("click", (event) => {
    if (!event.target.closest("#sectionMenu,#workspaceNav,.mobile-quick")) close();
  });
  document.addEventListener("focusin", (event) => {
    if (!event.target.closest("#sectionMenu,#workspaceNav,.mobile-quick")) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      close();
      (menu.offsetWidth ? menu : document.querySelector(".mobile-quick button:last-child"))?.focus();
    }
  });
  nav.addEventListener("click", (event) => {
    const control = event.target.closest("button");
    if (!control) return;
    close();
    if (control.dataset.tab) {
      const panel = document.getElementById(control.dataset.tab);
      if (!panel) return;
      requestAnimationFrame(() => {
        panel.tabIndex = -1;
        panel.focus({ preventScroll: true });
        const y = panel.getBoundingClientRect().top;
        if (y < 140 || y > innerHeight * 0.55) panel.scrollIntoView({ block: "start" });
      });
    }
  });
  // Keep access to the second dashboard when the header switches to the compact layout.
  const extra = document.querySelector('header a[href="/admin"]');
  if (extra) {
    const shortcut = extra.cloneNode(true);
    shortcut.className = "compact-admin";
    nav.append(shortcut);
  }
  const pic = document.getElementById("employeeDetailModal");
  if (pic) {
    let prior;
    new MutationObserver(() => {
      if (pic.hidden) {
        prior?.focus();
        return;
      }
      prior = document.activeElement;
      pic.querySelector("button[data-close-detail]")?.focus();
    }).observe(pic, { attributes: true, attributeFilter: ["hidden"] });
    document.addEventListener("keydown", (event) => {
      if (pic.hidden || document.querySelector(".employee-image-viewer.is-open")) return;
      if (event.key === "Escape") pic.hidden = true;
      if (event.key !== "Tab") return;
      const stops = [
        ...pic.querySelectorAll("button:not(:disabled),a[href],input:not([disabled]),select,textarea"),
      ].filter((el) => el.getClientRects().length);
      if (!stops.length) return;
      const first = stops[0],
        last = stops.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }
})();
// Keep record values and their column names together on smaller screens.
(() => {
  const narrow = matchMedia("(max-width:760px)");
  const main = document.querySelector("main");
  const labelRows = (table) => {
    const headers = Array.from(table.tHead?.rows[0]?.cells || [], (cell) => cell.textContent.trim());
    if (!headers.length) return;
    table.classList.add("records");
    table.setAttribute("role", "table");
    for (const body of table.tBodies) {
      for (const row of body.rows) {
        if (row.hasAttribute("data-ready")) continue;
        row.setAttribute("role", "row");
        row.setAttribute("data-ready", "");
        Array.from(row.cells).forEach((cell, index) => {
          cell.setAttribute("role", "cell");
          if (cell.colSpan === 1) {
            cell.dataset.label = headers[index] || "";
            if (cell.dataset.label.length > 14) cell.classList.add("long-label");
          }
        });
      }
    }
  };
  function sync() {
    if (!narrow.matches) return;
    main.querySelectorAll("table").forEach(labelRows);
    const history = main.querySelector("#employee-attendance");
    if (history) {
      const body = history.querySelector("tbody");
      let more = history.querySelector(".show-history");
      if (!more) {
        more = document.createElement("button");
        more.type = "button";
        more.className = "btn btn-light show-history";
        more.setAttribute("aria-expanded", "false");
        more.setAttribute("aria-controls", "attendance");
        more.addEventListener("click", () => {
          const open = history.classList.toggle("expanded");
          more.setAttribute("aria-expanded", String(open));
          more.textContent = open ? "Show fewer records" : "Show all records";
          if (!open) history.scrollIntoView({ block: "start" });
        });
        more.textContent = "Show all records";
        history.append(more);
      }
      more.hidden = body.rows.length <= 3;
    }
  }
  let pending = false;
  const watch = new MutationObserver((items) => {
    if (
      !narrow.matches ||
      pending ||
      !items.some(
        (entry) =>
          entry.target.closest?.("table") ||
          [...entry.addedNodes].some((node) => node.matches?.("table") || node.querySelector?.("table")),
      )
    )
      return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      sync();
    });
  });
  watch.observe(main, { childList: true, subtree: true });
  sync();
  narrow.addEventListener?.("change", sync);

  const nav = document.querySelector("#workspaceNav"),
    menu = document.querySelector("#sectionMenu");
  if (!nav || !menu) return;
  const bar = document.createElement("nav");
  bar.className = "mobile-quick";
  bar.setAttribute("aria-label", "Quick access");
  const admin = !!nav.querySelector("[data-tab]");
  const items = admin
    ? [
        ["employees", "People"],
        ["attendance", "Attendance"],
        ["leaves", "Leave"],
        ["chat", "Chat"],
      ]
    : [
        ["employee-overview", "Home"],
        ["employee-attendance", "Attendance"],
        ["employee-leave", "Leave"],
        ["employee-chat", "Chat"],
      ];
  const pairs = [];
  for (const [id, title] of items) {
    const target = nav.querySelector('[aria-controls="' + id + '"]');
    if (!target) continue;
    const shortcut = document.createElement("button");
    shortcut.type = "button";
    shortcut.setAttribute("aria-controls", id);
    shortcut.append(target.querySelector(".ico").cloneNode(true), document.createTextNode(title));
    shortcut.addEventListener("click", () => target.click());
    bar.append(shortcut);
    pairs.push([target, shortcut]);
  }
  const more = document.createElement("button");
  more.type = "button";
  more.setAttribute("aria-controls", "workspaceNav");
  more.append(menu.querySelector(".ico").cloneNode(true), document.createTextNode("More"));
  bar.append(more);
  document.body.append(bar);
  function active() {
    for (const [item, shortcut] of pairs) {
      if (item.classList.contains("active")) shortcut.setAttribute("aria-current", "true");
      else shortcut.removeAttribute("aria-current");
    }
    more.setAttribute("aria-expanded", menu.getAttribute("aria-expanded"));
    more.classList.toggle("lit", !bar.querySelector("[aria-current]"));
  }
  more.addEventListener("click", () => {
    menu.click();
    if (menu.getAttribute("aria-expanded") === "true") {
      nav.scrollTop = 0;
      nav.querySelector("button")?.focus({ preventScroll: true });
    }
  });
  active();
  const tracker = new MutationObserver(active);
  tracker.observe(nav, { attributes: true, subtree: true, attributeFilter: ["class"] });
  tracker.observe(menu, { attributes: true, attributeFilter: ["aria-expanded"] });
})();
