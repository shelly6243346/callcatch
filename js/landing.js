(function () {
  var KEY = "callcatch.waitlist.v1";
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  var form = document.getElementById("waitlist-form");
  if (!form) return;
  var success = document.getElementById("waitlist-success");
  var successCopy = document.getElementById("success-copy");
  var successTitle = document.getElementById("success-title");

  function readList() {
    try {
      var raw = localStorage.getItem(KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function setError(id, message) {
    var node = document.getElementById(id);
    if (node) node.textContent = message || "";
  }

  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var name = document.getElementById("wl-name").value.trim();
    var email = document.getElementById("wl-email").value.trim();
    var businessType = document.getElementById("wl-type").value;
    var teamSize = document.getElementById("wl-size").value;
    var ok = true;

    setError("err-name", "");
    setError("err-email", "");
    setError("err-type", "");
    setError("err-size", "");
    document.getElementById("form-alert").textContent = "";

    if (name.length < 2) {
      setError("err-name", "Enter the name we should use.");
      ok = false;
    }
    if (!validEmail(email)) {
      setError("err-email", "Enter a valid email address.");
      ok = false;
    }
    if (!businessType) {
      setError("err-type", "Choose a business type.");
      ok = false;
    }
    if (!teamSize) {
      setError("err-size", "Choose a team size.");
      ok = false;
    }
    if (!ok) {
      document.getElementById("form-alert").textContent = "Check the highlighted fields and try again.";
      var first = form.querySelector(".error:not(:empty)");
      if (first && first.previousElementSibling && first.previousElementSibling.focus) {
        first.previousElementSibling.focus();
      }
      return;
    }

    var list = readList();
    var existing = list.find(function (row) { return row.email.toLowerCase() === email.toLowerCase(); });
    if (!existing) {
      try {
        list.push({
          name: name,
          email: email,
          businessType: businessType,
          teamSize: teamSize,
          createdAt: new Date().toISOString()
        });
        localStorage.setItem(KEY, JSON.stringify(list));
      } catch (error) {
        document.getElementById("form-alert").textContent = "This browser blocked local storage, so the signup could not be saved on this device.";
        return;
      }
      successTitle.textContent = "You’re on the list.";
      successCopy.textContent = "Thanks, " + name + ". We’ll write to " + email + " when a spot opens for " + businessType.toLowerCase() + " shops (" + teamSize + "). It’s saved on this device only.";
    } else {
      successTitle.textContent = "You’re already on the list.";
      successCopy.textContent = "That email is already saved on this device" + (existing.name ? " for " + existing.name : "") + ". You’re set.";
    }
    form.hidden = true;
    success.hidden = false;
    success.focus();
  });
})();
