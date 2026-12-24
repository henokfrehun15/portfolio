(() => {
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Mobile navigation toggle
  const menuToggle = document.querySelector(".menu-toggle");
  const siteNav = document.getElementById("site-nav");

  if (menuToggle && siteNav) {
    menuToggle.addEventListener("click", () => {
      const isOpen = siteNav.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    siteNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        siteNav.classList.remove("is-open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Copy email helper
  const copyButton = document.querySelector("[data-copy-email]");
  const copyStatus = document.querySelector(".copy-status");

  if (copyButton && copyStatus) {
    copyButton.addEventListener("click", async () => {
      const email = copyButton.getAttribute("data-copy-email") || "";
      try {
        await navigator.clipboard.writeText(email);
        copyStatus.textContent = "Email copied.";
      } catch {
        copyStatus.textContent = `Copy failed. Use ${email}.`;
      }
      window.setTimeout(() => {
        copyStatus.textContent = "";
      }, 3000);
    });
  }

  // Client-side contact form feedback (no backend wired yet)
  const form = document.getElementById("contact-form");
  const formStatus = document.getElementById("form-status");

  if (form instanceof HTMLFormElement && formStatus) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      formStatus.classList.remove("is-error", "is-success");

      const name = form.elements.namedItem("name");
      const email = form.elements.namedItem("email");
      const message = form.elements.namedItem("message");

      const nameVal = name instanceof HTMLInputElement ? name.value.trim() : "";
      const emailVal = email instanceof HTMLInputElement ? email.value.trim() : "";
      const messageVal = message instanceof HTMLTextAreaElement ? message.value.trim() : "";

      if (!nameVal || !emailVal || !messageVal) {
        formStatus.textContent = "Fill in your name, email, and message.";
        formStatus.classList.add("is-error");
        return;
      }

      if (email instanceof HTMLInputElement && !email.validity.valid) {
        formStatus.textContent = "Enter a valid email address.";
        formStatus.classList.add("is-error");
        return;
      }

      form.reset();
      formStatus.textContent =
        "Form validated. Connect a backend or form service to deliver messages.";
      formStatus.classList.add("is-success");
    });
  }
})();
