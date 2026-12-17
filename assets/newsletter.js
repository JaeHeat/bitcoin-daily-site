(() => {
  const root = document.getElementById("newsletter");
  if (!root) return;

  const form = root.querySelector("form");
  const button = form.querySelector("button");
  const status = form.querySelector("[role=status]");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = "Subscribing…";
    status.textContent = "";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const data = new URLSearchParams(new FormData(form));
      data.set("form-name", form.name);
      const response = await fetch("/", {
        method: "POST",
        body: data,
        signal: controller.signal
      });
      if (!response.ok) throw new Error("Signup failed");
      form.reset();
      form.firstElementChild.hidden = true;
      status.textContent = "Thanks for signing up for Bitcoin Daily!";
      status.focus({ preventScroll: true });
    } catch {
      status.textContent = "We couldn’t confirm your signup. Please try again later.";
      status.focus({ preventScroll: true });
    } finally {
      clearTimeout(timer);
      button.disabled = false;
      button.textContent = "Subscribe free";
    }
  });
})();
