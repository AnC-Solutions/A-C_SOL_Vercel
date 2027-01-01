(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const home = document.body.classList.contains("home");
  const menu = $(".menu"),
    nav = $("#navigation"),
    dropdown = $(".products button");
  const expanded = (el) => el.getAttribute("aria-expanded") === "true";
  function showServices(open) {
    $("#catalog").hidden = !open;
    dropdown.setAttribute("aria-expanded", String(open));
  }
  function showMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    if (!open) showServices(false);
  }
  menu.addEventListener("click", () => showMenu(!expanded(menu)));
  dropdown.addEventListener("click", () => showServices(!expanded(dropdown)));
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (expanded(dropdown)) {
      showServices(false);
      dropdown.focus();
    } else if (expanded(menu)) {
      showMenu(false);
      menu.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".products") || event.target.closest("a")) showServices(false);
    if (!event.target.closest(".bar") || event.target.closest("a")) showMenu(false);
  });
  document.addEventListener("focusin", (e) => {
    if (!e.target.closest(".bar")) showMenu(false);
    if (!e.target.closest(".products")) showServices(false);
  });
  matchMedia("(max-width:970px)").addEventListener?.("change", () => showMenu(false));
  $(".current-year").textContent = new Date().getFullYear();
  const sections = home
    ? ["top", "domains", "about", "internships", "contact"].map((key) => document.getElementById(key))
    : [];
  let last,
    scheduled = false;
  function track() {
    scheduled = false;
    $(".site-head").classList.toggle("compact", scrollY > 25);
    if (!home) return;
    let id = "top";
    for (const el of sections)
      if (el.getBoundingClientRect().top <= Math.min(innerHeight * 0.36, 260)) id = el.id;
    if (id === last) return;
    last = id;
    nav.querySelector("[aria-current]")?.removeAttribute("aria-current");
    const node = id === "domains" ? dropdown : nav.querySelector('a[href="#' + id + '"]');
    node?.setAttribute("aria-current", "location");
  }
  track();
  addEventListener(
    "scroll",
    () => {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(track);
      }
    },
    { passive: true },
  );
  addEventListener("resize", track);
  fetch("/api/me", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!d?.authenticated || !d.user) return;
      const admin = d.user.role === "admin";
      for (const a of $$('a[href="/login"]')) {
        a.href = admin ? "/admin-workspace" : "/portal";
        a.querySelector("span").textContent = admin ? "Admin portal" : "My portal";
      }
    })
    .catch(() => {});
  if (!home) return;

  const portrait = $("#portraitDialog");
  $(".portrait").onclick = () => portrait.showModal();
  portrait.querySelector("button").onclick = () => portrait.close();
  portrait.addEventListener("click", (event) => {
    if (event.target === portrait) portrait.close();
  });
  const choices = $$("[data-choice]");
  function selectService(choice, scroll) {
    for (const link of choices) {
      const active = choice === link;
      link.setAttribute("aria-pressed", String(active));
      document.getElementById("panel-" + link.dataset.choice).hidden = !active;
    }
    if (scroll) $("#domains").scrollIntoView({ block: "start" });
  }
  for (const link of choices) {
    link.setAttribute("role", "button");
    link.setAttribute("aria-controls", "panel-" + link.dataset.choice);
    link.addEventListener("keydown", (e) => {
      if (e.key === " ") {
        e.preventDefault();
        link.click();
      }
    });
    link.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (location.hash !== "#" + link.id) history.pushState(null, "", "#" + link.id);
      selectService(link, true);
    });
  }
  function readChoice() {
    const match = choices.find((a) => "#" + a.id === location.hash);
    selectService(match || choices[0], !!match);
  }
  readChoice();
  addEventListener("hashchange", () => {
    if (location.hash.startsWith("#domain-")) readChoice();
  });

  const form = $("#contactForm"),
    topic = $("#contactService"),
    extras = $("#internshipFields");
  const send = $("#contactSubmitBtn"),
    note = $("#formNote"),
    file = $("#contactResume");
  const applying = () => topic.value === "IT Internship Application";
  function displayFields() {
    const student = applying();
    extras.disabled = extras.hidden = !student;
    $("#contactPhone").required = $("#optional").hidden = student;
    $("#formTitle").textContent = student ? "IT internship application" : "Send an enquiry";
    $("#contactMessage").placeholder = student
      ? "Tell us about your interests and projects"
      : "Tell us what you need";
    $("#contactMessage").maxLength = student ? 2000 : 3000;
    send.textContent = student ? "Submit application" : "Send enquiry";
    note.textContent = "";
  }
  function setTopic(key) {
    const option = [...topic.options].find((o) => o.dataset.id === key);
    if (option && !send.disabled) topic.value = option.value;
    displayFields();
  }
  topic.addEventListener("change", displayFields);
  setTopic(new URLSearchParams(location.search).get("service"));
  if (
    location.hash === "#contact" &&
    new URLSearchParams(location.search).has("service") &&
    matchMedia("(max-width:760px)").matches
  )
    window.addEventListener("load", () => form.scrollIntoView({ block: "start" }), { once: true });
  $$("[data-service]").forEach((link) =>
    link.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (!send.disabled) setTopic(link.dataset.service);
      if (location.hash !== "#contact") history.pushState(null, "", "#contact");
      (matchMedia("(max-width:760px)").matches ? form : $("#contact")).scrollIntoView({ block: "start" });
    }),
  );
  function message(text, state = "error") {
    note.dataset.state = state;
    note.textContent = text;
    if (state !== "pending") note.focus();
  }
  const drop = $(".drop");
  ["dragover", "dragleave", "drop"].forEach((type) =>
    drop.addEventListener(type, (e) => {
      e.preventDefault();
      drop.classList.toggle("over", type === "dragover");
      if (type === "drop" && e.dataTransfer?.files.length) {
        if (e.dataTransfer.files.length > 1) return message("Please choose only one résumé.");
        file.files = e.dataTransfer.files;
        file.dispatchEvent(new Event("change"));
      }
    }),
  );
  function resumeProblem(upload) {
    if (!upload?.size) return "Choose a résumé file that is not empty.";
    if (upload.size > 4 * 1024 * 1024) return "Choose a résumé of 4 MB or less.";
    if (!/\.(pdf|docx?)$/i.test(upload.name)) return "Choose a PDF, DOC or DOCX file.";
    return "";
  }
  file.onchange = () => {
    file.setCustomValidity(file.files.length ? resumeProblem(file.files[0]) : "");
    file.reportValidity();
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (send.disabled) return;
    const fields = new FormData(form);
    const val = (k) => String(fields.get(k) || "").trim();
    const basic = { name: val("name"), email: val("email"), phone: val("phone"), message: val("message") };
    const student = applying();
    if (basic.name.length < 2) return message("Enter your full name.");
    if (basic.message.length < 5) return message("Enter at least five characters in your message.");
    if ((student || basic.phone) && !/^\+?\d{10,15}$/.test(basic.phone.replace(/[\s()\-]/g, "")))
      return message("Enter a phone number with 10 to 15 digits.");
    const opts = { method: "POST", credentials: "same-origin", headers: { Accept: "application/json" } };
    let url;
    if (student) {
      if (!val("college")) return message("Enter your college or university.");
      if (basic.message.length > 2000) return message("Please shorten your message to 2,000 characters.");
      const issue = resumeProblem(fields.get("resume"));
      if (issue) return message(issue);
      url = "/api/internships/apply";
      opts.body = new FormData();
      const data = {
        fullName: basic.name,
        email: basic.email,
        phone: basic.phone,
        message: basic.message,
        college: val("college"),
        course: val("branch"),
        branch: val("branch"),
        yearOfStudy: val("yearOfStudy"),
        skills: val("skills"),
        domain: "IT & Technology",
        resume: fields.get("resume"),
      };
      for (const [key, value] of Object.entries(data)) opts.body.append(key, value);
    } else {
      const general = topic.value === "General Enquiry";
      url = general ? "/api/contact" : "/api/enquiries";
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify({ ...basic, [general ? "subject" : "domain"]: topic.value });
    }
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 60000);
    const controls = [...form.elements].filter((el) => !el.disabled);
    controls.forEach((el) => (el.disabled = true));
    form.setAttribute("aria-busy", "true");
    send.textContent = "Sending…";
    message("Waiting for confirmation…", "pending");
    let result,
      ok = false;
    try {
      const response = await fetch(url, { ...opts, signal: controller.signal });
      const payload = await response.json().catch(() => null);
      ok = response.ok && payload?.success === true;
      result = ok
        ? payload.message || (student ? "Application received." : "Enquiry received.")
        : payload?.message ||
          payload?.error ||
          (response.status === 429
            ? "Please wait a moment before trying again."
            : response.status === 413
              ? "Choose a smaller résumé file."
              : "We could not confirm receipt. Your entries are still here.");
    } catch {
      result =
        "We could not confirm receipt. Check your connection and try again. Your entries are still here.";
    } finally {
      clearTimeout(timer);
      controls.forEach((el) => (el.disabled = false));
      form.removeAttribute("aria-busy");
      if (ok) {
        form.reset();
        file.setCustomValidity("");
      }
      displayFields();
      message(result, ok ? "success" : "error");
    }
  });
})();
