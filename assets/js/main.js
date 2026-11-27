/* Maison Management — progressive enhancement only. The site works without it. */
(function () {
  "use strict";
  var doc = document;
  var lang = doc.documentElement.lang && doc.documentElement.lang.indexOf("nl") === 0 ? "nl" : "en";

  /* ---- Mobile menu ---- */
  var toggle = doc.querySelector(".nav-toggle");
  var nav = doc.getElementById("site-nav");
  if (toggle && nav) {
    var label = toggle.querySelector(".nav-toggle__label");
    var setOpen = function (open) {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      nav.classList.toggle("is-open", open);
      if (label) label.textContent = label.getAttribute(open ? "data-close" : "data-open");
    };
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });
    doc.addEventListener("click", function (e) {
      if (toggle.getAttribute("aria-expanded") === "true" && !nav.contains(e.target) && !toggle.contains(e.target)) {
        setOpen(false);
      }
    });
  }

  /* ---- Reveal on scroll (only for elements below the fold, so nothing above it flickers) ---- */
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce && "IntersectionObserver" in window) {
    var items = doc.querySelectorAll("[data-reveal]");
    var vh = window.innerHeight;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("reveal-in");
          entry.target.classList.remove("reveal-pending");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el) {
      if (el.getBoundingClientRect().top > vh) {
        el.classList.add("reveal-pending");
        io.observe(el);
      }
    });
  }

  /* ---- Floating WhatsApp: appears once the visitor is past the first screen ---- */
  var float = doc.querySelector(".wa-float");
  if (float) {
    var threshold = function () { return window.innerHeight * 0.6; };
    var sync = function () { float.classList.toggle("wa-float--hidden", window.scrollY < threshold()); };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
  }

  /* ---- Linked FAQ answer opens itself ---- */
  var openFromHash = function () {
    if (!location.hash) return;
    var target = doc.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target && target.tagName === "DETAILS") target.open = true;
  };
  openFromHash();
  window.addEventListener("hashchange", openFromHash);

  /* ---- Apply form ---- */
  var form = doc.getElementById("apply-form");
  if (!form) return;
  form.noValidate = true; // JS takes over; without JS the browser's own validation still applies

  var t = {
    nl: {
      required: "Dit veld is verplicht.",
      email: "Vul een geldig e-mailadres in.",
      age: "Je moet bevestigen dat je 18 jaar of ouder bent.",
      consent: "Je moet akkoord gaan met de verwerking van je gegevens.",
      choice: "Kies hoe we contact met je mogen opnemen.",
      fix: "Controleer de gemarkeerde velden.",
      sending: "Versturen…",
      success: "Dank je. We hebben je aanmelding ontvangen en nemen binnen enkele werkdagen contact met je op via je voorkeurskanaal.",
      error: "Versturen is niet gelukt. Probeer het later opnieuw of stuur ons een bericht via WhatsApp of Telegram.",
      notConfigured: "Het formulier is nog niet gekoppeld. Stuur ons voorlopig een bericht via WhatsApp of Telegram."
    },
    en: {
      required: "This field is required.",
      email: "Enter a valid email address.",
      age: "You must confirm that you are 18 or older.",
      consent: "You must agree to the processing of your data.",
      choice: "Choose how we may contact you.",
      fix: "Please check the highlighted fields.",
      sending: "Sending…",
      success: "Thank you. We have received your application and will contact you through your preferred channel within a few working days.",
      error: "Sending failed. Please try again later or message us on WhatsApp or Telegram.",
      notConfigured: "The form is not connected yet. For now, please message us on WhatsApp or Telegram."
    }
  }[lang];

  var status = doc.getElementById("form-status");
  var submit = form.querySelector('button[type="submit"]');
  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function setError(field, message) {
    var box = doc.getElementById(field.getAttribute("data-error"));
    if (message) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
    if (box) box.textContent = message || "";
  }

  function validateField(field) {
    var value = (field.value || "").trim();
    if (field.type === "checkbox") {
      if (field.required && !field.checked) {
        return setError(field, field.name === "age_confirm" ? t.age : t.consent), false;
      }
    } else if (field.required && !value) {
      return setError(field, t.required), false;
    } else if (field.type === "email" && value && !emailRe.test(value)) {
      return setError(field, t.email), false;
    }
    setError(field, "");
    return true;
  }

  function validateChoice() {
    var group = form.querySelector('[data-group="contact_pref"]');
    var picked = form.querySelector('input[name="contact_pref"]:checked');
    var box = doc.getElementById("err-contact_pref");
    if (box) box.textContent = picked ? "" : t.choice;
    if (group) group.setAttribute("aria-invalid", picked ? "false" : "true");
    return !!picked;
  }

  var fields = form.querySelectorAll("[data-error]");
  fields.forEach(function (field) {
    var evt = field.type === "checkbox" || field.tagName === "SELECT" ? "change" : "blur";
    field.addEventListener(evt, function () { validateField(field); });
  });
  form.querySelectorAll('input[name="contact_pref"]').forEach(function (r) {
    r.addEventListener("change", validateChoice);
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    status.className = "form-status";
    status.textContent = "";

    var ok = true, first = null;
    fields.forEach(function (field) {
      if (!validateField(field)) { ok = false; first = first || field; }
    });
    if (!validateChoice()) { ok = false; first = first || form.querySelector('input[name="contact_pref"]'); }

    if (!ok) {
      status.className = "form-status form-status--error";
      status.textContent = t.fix;
      if (first) first.focus();
      return;
    }

    // Honeypot: real people never see or fill this field.
    var hp = form.querySelector('input[name="website"]');
    if (hp && hp.value) {
      status.className = "form-status form-status--success";
      status.textContent = t.success;
      form.reset();
      return;
    }

    var endpoint = form.getAttribute("action") || "";
    if (endpoint.indexOf("[") !== -1 || endpoint === "") {
      status.className = "form-status form-status--error";
      status.textContent = t.notConfigured;
      return;
    }

    var label = submit.textContent;
    submit.disabled = true;
    submit.textContent = t.sending;

    fetch(endpoint, {
      method: "POST",
      body: new FormData(form),
      headers: { "Accept": "application/json" }
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      status.className = "form-status form-status--success";
      status.textContent = t.success;
      form.reset();
      form.classList.add("is-sent");
    }).catch(function () {
      status.className = "form-status form-status--error";
      status.textContent = t.error;
    }).then(function () {
      submit.disabled = false;
      submit.textContent = label;
      status.focus();
    });
  });
})();
