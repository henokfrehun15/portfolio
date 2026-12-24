/* ==========================================================================
   SIGNAL / STRUCTURE — page behaviour
   Navigation, scroll progress, reveals, depth parallax, copy-email and the
   contact form. Everything degrades to plain HTML without JavaScript.
   ========================================================================== */

import { initTilt } from "./tilt.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/* Footer year -------------------------------------------------------------- */
document.querySelectorAll("[data-year]").forEach((node) => {
  node.textContent = String(new Date().getFullYear());
});

/* Header state + scroll progress ------------------------------------------ */
const header = document.querySelector(".site-header");
const progressBar = document.querySelector(".scroll-progress span");

function onScrollFrame() {
  const scrollY = window.scrollY || document.documentElement.scrollTop;
  if (header) header.classList.toggle("is-scrolled", scrollY > 12);

  if (progressBar) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(scrollY / max, 1) : 0;
    progressBar.style.transform = `scaleX(${ratio})`;
  }
}

if (header || progressBar) {
  let ticking = false;
  window.addEventListener(
    "scroll",
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        onScrollFrame();
        ticking = false;
      });
    },
    { passive: true }
  );
  onScrollFrame();
}

/* Mobile navigation panel -------------------------------------------------- */
const menuToggle = document.querySelector(".menu-toggle");
const navPanel = document.querySelector(".nav-panel");

if (menuToggle && navPanel) {
  const panelLinks = Array.from(navPanel.querySelectorAll("a"));
  navPanel.inert = true;

  function setNav(open) {
    document.body.classList.toggle("nav-open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    navPanel.inert = !open;
    if (open) {
      const first = panelLinks[0];
      if (first) first.focus({ preventScroll: true });
    } else if (navPanel.contains(document.activeElement)) {
      menuToggle.focus({ preventScroll: true });
    }
  }

  menuToggle.addEventListener("click", () => {
    setNav(!document.body.classList.contains("nav-open"));
  });

  panelLinks.forEach((link) => {
    link.addEventListener("click", () => setNav(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("nav-open")) {
      setNav(false);
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 900 && document.body.classList.contains("nav-open")) {
      setNav(false);
    }
  });
}

/* Active section in the header nav --------------------------------------- */
const sectionLinks = Array.from(document.querySelectorAll("[data-section]"));
const sections = sectionLinks
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean);

if (sections.length && "IntersectionObserver" in window) {
  const visible = new Set();

  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visible.add(entry.target.id);
        else visible.delete(entry.target.id);
      });

      sectionLinks.forEach((link) => {
        const active = visible.has(link.getAttribute("href").slice(1));
        link.setAttribute("aria-current", active ? "true" : "false");
      });
    },
    { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
  );

  sections.forEach((section) => sectionObserver.observe(section));
}

/* Scroll reveals ---------------------------------------------------------- */
const revealTargets = Array.from(document.querySelectorAll(".reveal"));

if (revealTargets.length) {
  if (reduceMotion.matches || !("IntersectionObserver" in window)) {
    revealTargets.forEach((node) => node.classList.add("is-visible"));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 }
    );

    revealTargets.forEach((node) => revealObserver.observe(node));
  }
}

/* Interactive About pipeline nodes -------------------------------------- */
const pipeNodes = Array.from(document.querySelectorAll(".pipe-node[data-pipe-title]"));
const pipeDetail = document.getElementById("pipe-detail");
const pipeOutTitle = document.querySelector("[data-pipe-out-title]");
const pipeOutDesc = document.querySelector("[data-pipe-out-desc]");

if (pipeNodes.length && pipeDetail && pipeOutTitle && pipeOutDesc) {
  const defaultTitle = pipeOutTitle.textContent;
  const defaultDesc = pipeOutDesc.textContent;

  function showNode(node) {
    pipeNodes.forEach((item) => item.classList.toggle("is-active", item === node));
    pipeOutTitle.textContent = node.getAttribute("data-pipe-title") || defaultTitle;
    pipeOutDesc.textContent = node.getAttribute("data-pipe-desc") || defaultDesc;
    const color = node.getAttribute("data-pipe-color") || "#5ce8d2";
    pipeDetail.style.setProperty("--pipe-accent", color);
    pipeDetail.style.borderColor = color;
  }

  function resetDetail() {
    const focused = pipeNodes.find((item) => item === document.activeElement);
    if (focused) {
      showNode(focused);
      return;
    }
    pipeNodes.forEach((item) => item.classList.remove("is-active"));
    pipeOutTitle.textContent = defaultTitle;
    pipeOutDesc.textContent = defaultDesc;
    pipeDetail.style.removeProperty("--pipe-accent");
    pipeDetail.style.borderColor = "";
  }

  pipeNodes.forEach((node) => {
    node.addEventListener("pointerenter", () => showNode(node));
    node.addEventListener("focus", () => showNode(node));
    node.addEventListener("click", () => {
      node.focus({ preventScroll: true });
      showNode(node);
    });
    node.addEventListener("pointerleave", resetDetail);
    node.addEventListener("blur", () => {
      window.requestAnimationFrame(resetDetail);
    });
  });
}

/* Depth parallax on the about composition --------------------------------- */
const parallaxModules = Array.from(
  document.querySelectorAll(".about-figure [data-depth]")
);

if (parallaxModules.length && !reduceMotion.matches) {
  let parallaxFrame = 0;

  function paintParallax() {
    const figure = parallaxModules[0].closest(".about-figure");
    if (!figure) return;
    const rect = figure.getBoundingClientRect();
    const viewport = window.innerHeight || 1;
    const progress = (rect.top + rect.height / 2 - viewport / 2) / viewport;

    parallaxModules.forEach((module) => {
      const depth = Number(module.dataset.depth || 0);
      module.style.transform = `translate3d(0, ${(progress * depth * 90).toFixed(2)}px, 0)`;
    });
    parallaxFrame = 0;
  }

  function requestParallax() {
    if (parallaxFrame) return;
    parallaxFrame = requestAnimationFrame(paintParallax);
  }

  window.addEventListener("scroll", requestParallax, { passive: true });
  window.addEventListener("resize", requestParallax);
  requestParallax();
}

/* Case study chapter index ------------------------------------------------ */
const caseIndexLinks = Array.from(document.querySelectorAll(".case-index a"));

if (caseIndexLinks.length && "IntersectionObserver" in window) {
  const chapters = caseIndexLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  const chapterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        caseIndexLinks.forEach((link) => {
          link.classList.toggle(
            "is-active",
            link.getAttribute("href") === `#${entry.target.id}`
          );
        });
      });
    },
    { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
  );

  chapters.forEach((chapter) => chapterObserver.observe(chapter));
}

/* Copy email -------------------------------------------------------------- */
const copyButton = document.querySelector("[data-copy-email]");
const copyStatus = document.querySelector(".copy-status");

if (copyButton && copyStatus) {
  copyButton.addEventListener("click", async () => {
    const email = copyButton.getAttribute("data-copy-email") || "";
    let copied = false;

    try {
      await navigator.clipboard.writeText(email);
      copied = true;
    } catch (error) {
      const field = document.createElement("textarea");
      field.value = email;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      try {
        copied = document.execCommand("copy");
      } catch (fallbackError) {
        copied = false;
      }
      document.body.removeChild(field);
    }

    copyStatus.textContent = copied
      ? `Copied — ${email}`
      : `Copy unavailable. Email is ${email}`;

    window.setTimeout(() => {
      copyStatus.textContent = "";
    }, 4000);
  });
}

/* Contact form ------------------------------------------------------------ */
const form = document.querySelector("#contact-form");

if (form instanceof HTMLFormElement) {
  const status = form.querySelector(".form-status");
  const emailTarget = form.getAttribute("data-mailto") || "";

  const fields = {
    name: form.querySelector("#name"),
    email: form.querySelector("#email"),
    message: form.querySelector("#message"),
  };

  function errorFor(field) {
    return form.querySelector(`[data-error-for="${field.id}"]`);
  }

  function validate() {
    let firstInvalid = null;

    const nameValue = fields.name ? fields.name.value.trim() : "";
    const emailValue = fields.email ? fields.email.value.trim() : "";
    const messageValue = fields.message ? fields.message.value.trim() : "";

    const checks = [
      [fields.name, nameValue.length > 1, "Please add your name."],
      [
        fields.email,
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailValue),
        "Please add a valid email address.",
      ],
      [fields.message, messageValue.length > 4, "Please add a short message."],
    ];

    checks.forEach(([field, valid, message]) => {
      if (!field) return;
      const errorNode = errorFor(field);
      field.setAttribute("aria-invalid", valid ? "false" : "true");
      if (errorNode) errorNode.textContent = valid ? "" : message;
      if (!valid && !firstInvalid) firstInvalid = field;
    });

    return firstInvalid;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (status) {
      status.classList.remove("is-error", "is-success");
      status.textContent = "";
    }

    const firstInvalid = validate();
    if (firstInvalid) {
      if (status) {
        status.textContent = "Please check the highlighted fields.";
        status.classList.add("is-error");
      }
      firstInvalid.focus();
      return;
    }

    const endpoint = form.getAttribute("action") || "";
    const submitBtn = form.querySelector('button[type="submit"]');

    if (!endpoint) {
      const nameValue = fields.name.value.trim();
      const emailValue = fields.email.value.trim();
      const messageValue = fields.message.value.trim();
      const subject = encodeURIComponent(`Portfolio enquiry from ${nameValue}`);
      const body = encodeURIComponent(`${messageValue}\n\n— ${nameValue}\n${emailValue}`);
      if (status) {
        status.textContent = "Opening your email app with the message ready to send.";
        status.classList.add("is-success");
      }
      window.location.href = `mailto:${emailTarget}?subject=${subject}&body=${body}`;
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    if (status) status.textContent = "Sending...";

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });

      if (response.ok) {
        form.reset();
        if (status) {
          status.textContent = "Message sent — thanks for reaching out.";
          status.classList.add("is-success");
        }
        return;
      }

      let errorMessage = `Could not send message. Please email ${emailTarget}.`;
      try {
        const data = await response.json();
        if (data && Array.isArray(data.errors) && data.errors.length) {
          errorMessage = data.errors.map((item) => item.message).join(" ");
        }
      } catch (parseError) {
        /* keep generic fallback message */
      }

      if (status) {
        status.textContent = errorMessage;
        status.classList.add("is-error");
      }
    } catch (error) {
      if (status) {
        status.textContent = `Network error. Please email ${emailTarget} directly.`;
        status.classList.add("is-error");
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  Object.values(fields).forEach((field) => {
    if (!field) return;
    field.addEventListener("input", () => {
      if (field.getAttribute("aria-invalid") === "true") {
        field.setAttribute("aria-invalid", "false");
        const errorNode = errorFor(field);
        if (errorNode) errorNode.textContent = "";
      }
    });
  });
}

/* Document lightbox viewer ----------------------------------------------- */
const docModal = document.getElementById("doc-modal");
const docTriggers = Array.from(document.querySelectorAll("[data-doc-src]"));

if (docModal instanceof HTMLDialogElement && docTriggers.length) {
  const modalTitle = docModal.querySelector("[data-doc-modal-title]");
  const modalMeta = docModal.querySelector("[data-doc-modal-meta]");
  const modalImg = docModal.querySelector("[data-doc-modal-img]");
  const modalOpen = docModal.querySelector("[data-doc-modal-open]");
  const modalDownload = docModal.querySelector("[data-doc-modal-download]");
  const modalClose = docModal.querySelector("[data-doc-modal-close]");

  docTriggers.forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const src = trigger.getAttribute("data-doc-src") || "";
      const title = trigger.getAttribute("data-doc-title") || "Document";
      const meta = trigger.getAttribute("data-doc-meta") || "";
      const dl = trigger.getAttribute("data-doc-download") || "";

      if (modalTitle) modalTitle.textContent = title;
      if (modalMeta) modalMeta.textContent = meta;
      if (modalImg instanceof HTMLImageElement) {
        modalImg.src = src;
        modalImg.alt = title;
      }
      if (modalOpen instanceof HTMLAnchorElement) modalOpen.href = src;
      if (modalDownload instanceof HTMLAnchorElement) {
        modalDownload.href = src;
        modalDownload.setAttribute("download", dl);
      }
      docModal.showModal();
    });
  });

  if (modalClose) {
    modalClose.addEventListener("click", () => docModal.close());
  }

  docModal.addEventListener("click", (event) => {
    if (event.target === docModal) docModal.close();
  });
}

/* Card tilt --------------------------------------------------------------- */
initTilt();

/* Hero portrait: loaded after first paint to keep the page fast ---------- */
const heroHost = document.querySelector(".hero-visual");

if (heroHost) {
  const loadScene = () => {
    import("./hero-scene.js").catch((error) => {
      /* WebGL or module loading failed: the CSS orbit fallback stays. */
      console.warn("Hero 3D scene failed to load:", error);
    });
  };

  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(loadScene, { timeout: 1200 });
  } else {
    window.addEventListener("load", loadScene, { once: true });
  }
}
