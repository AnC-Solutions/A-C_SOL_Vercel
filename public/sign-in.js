(() => {
  const form = document.querySelector("#loginForm, #form");
  if (!form) return;
  const role = form.dataset.role;
  const submit = form.querySelector("[type=submit]");
  const note = form.querySelector("[role=status]");
  const title = submit.textContent;
  async function getLoginIpHeader() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch("https://api.ipify.org?format=json", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) return {};
      const { ip } = await response.json();
      return ip ? { "X-Local-Public-IP": String(ip).trim() } : {};
    } catch {
      return {};
    } finally {
      clearTimeout(timer);
    }
  }
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    if (role) data.role = role;
    if (!role && data.password !== data.confirmPassword) {
      note.textContent = "Passwords do not match.";
      form.elements.confirmPassword.focus();
      return;
    }
    submit.disabled = true;
    submit.textContent = role ? "Signing in…" : "Creating account…";
    note.textContent = "";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(role ? "/api/login" : "/api/register", {
        credentials: "include",
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", ...(role ? await getLoginIpHeader() : {}) },
        body: JSON.stringify(data),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.success)
        throw Error(payload?.message || payload?.error || "Please try again later.");
      if (role)
        location.assign(role === "admin" ? "/admin-workspace" : role === "intern" ? "/intern" : "/employee");
      else {
        form.reset();
        note.className = "success";
        note.textContent = payload.message || "Account created.";
        setTimeout(() => location.assign("/login"), 1200);
      }
    } catch (error) {
      note.className = "error";
      note.textContent =
        error.name === "AbortError" ? "The request timed out. Please try again." : error.message;
      submit.disabled = false;
      submit.textContent = title;
    } finally {
      clearTimeout(timer);
    }
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      submit.disabled = false;
      submit.textContent = title;
      form.elements.password.value = "";
    }
  });
})();
