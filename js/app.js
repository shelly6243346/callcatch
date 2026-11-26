(function () {
  var desk = window.CallCatchDesk;
  var VIEWS = ["overview", "inbox", "pipeline", "schedule", "settings"];
  var TITLES = {
    overview: "Overview",
    inbox: "Inbox",
    pipeline: "Pipeline",
    schedule: "Schedule",
    settings: "Settings"
  };
  var TRADES = ["HVAC", "Plumbing", "Roofing", "Electrical"];
  var JOB_OPTIONS = [
    ["gas", "Gas smell"],
    ["no-heat", "No heat"],
    ["no-cool", "No cooling"],
    ["tuneup", "Tune-up"],
    ["burst-pipe", "Burst pipe"],
    ["drain", "Clogged drain"],
    ["water-heater", "Water heater"],
    ["roof-leak", "Roof leak"],
    ["electrical-hazard", "Electrical hazard"],
    ["electrical", "Electrical repair"]
  ];
  var DAY_ROWS = [
    ["mon", "Monday"],
    ["tue", "Tuesday"],
    ["wed", "Wednesday"],
    ["thu", "Thursday"],
    ["fri", "Friday"],
    ["sat", "Saturday"],
    ["sun", "Sunday"]
  ];

  var state = desk.loadState();
  var view = "overview";
  var selectedId = null;
  var weekOffset = 0;
  var inboxFilter = "all";
  var inboxQuery = "";
  var settingsDirty = false;
  var simulating = false;
  var typing = false;
  var toastTimer = 0;

  var main = document.getElementById("main");
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function money(amount) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0
    }).format(Number(amount) || 0);
  }

  function when(iso) {
    if (!iso) return "";
    return new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    }).format(new Date(iso));
  }

  function clock(iso) {
    if (!iso) return "";
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  }

  function shortRange(startIso, endIso) {
    function parts(iso) {
      var date = new Date(iso);
      var hour = date.getHours();
      var minute = date.getMinutes();
      return {
        suffix: hour >= 12 ? "PM" : "AM",
        label: (hour % 12 || 12) + (minute ? ":" + String(minute).padStart(2, "0") : "")
      };
    }
    var start = parts(startIso);
    if (!endIso) return start.label + " " + start.suffix;
    var end = parts(endIso);
    if (start.suffix === end.suffix) return start.label + "–" + end.label + " " + end.suffix;
    return start.label + " " + start.suffix + "–" + end.label + " " + end.suffix;
  }

  function ago(iso) {
    if (!iso) return "";
    var min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (min < 1) return "Just now";
    if (min < 60) return min + " min ago";
    var hr = Math.round(min / 60);
    if (hr < 24) return hr + " hr ago";
    var days = Math.round(hr / 24);
    if (days < 14) return days + " days ago";
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(iso));
  }

  function jobFor(lead) {
    if (!lead || !lead.jobId) return null;
    return state.jobs.find(function (job) { return job.id === lead.jobId; }) || null;
  }

  function leadStatus(lead) {
    var job = jobFor(lead);
    if (job && job.stage === "done") return "Done";
    if (lead.status === "closed") return "Outside area";
    if (lead.emergency && lead.status !== "booked") return "Emergency";
    if (lead.status === "waiting") return "Waiting on reply";
    if (lead.status === "qualifying") return "Qualifying";
    if (lead.status === "qualified") return "Qualified";
    if (lead.status === "booked") return "Booked";
    return lead.status || "New";
  }

  function sortedLeads() {
    return state.leads.slice().sort(function (a, b) {
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });
  }

  function save() {
    try {
      desk.saveState(state);
    } catch (error) {
      toast("This browser didn’t store the change. It will last until you reload.");
    }
  }

  function toast(message) {
    var node = document.getElementById("toast");
    node.hidden = false;
    node.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.hidden = true; }, 4200);
  }

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function paintChrome() {
    document.getElementById("page-title").textContent = TITLES[view] || "Overview";
    document.getElementById("shop-name").textContent = state.settings.businessName || "Your shop";
    document.title = (TITLES[view] || "Desk") + " · CallCatch · Sample data";
    document.querySelectorAll("[data-nav]").forEach(function (link) {
      if (link.getAttribute("data-nav") === view) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    var attention = state.leads.filter(function (lead) {
      return lead.status === "waiting" || lead.status === "qualifying" || lead.status === "emergency";
    }).length;
    document.getElementById("nav-inbox-count").textContent = String(attention);
    document.getElementById("simulate").disabled = simulating;
    var status = document.getElementById("sim-status");
    if (!simulating) status.textContent = "";
  }

  function go(next) {
    if (VIEWS.indexOf(next) === -1) next = "overview";
    if (location.hash !== "#" + next) location.hash = next;
    else {
      view = next;
      render();
    }
  }

  function syncHash() {
    var next = (location.hash || "#overview").replace("#", "");
    if (VIEWS.indexOf(next) === -1) next = "overview";
    view = next;
    render();
  }

  function render() {
    paintChrome();
    if (view === "overview") main.innerHTML = renderOverview();
    else if (view === "inbox") main.innerHTML = renderInbox();
    else if (view === "pipeline") main.innerHTML = renderPipeline();
    else if (view === "schedule") main.innerHTML = renderSchedule();
    else main.innerHTML = renderSettings();
    var thread = document.getElementById("thread");
    if (thread) thread.scrollTop = thread.scrollHeight;
  }

  function renderOverview() {
    var stats = desk.kpis(state);
    var bars = stats.pipeline.map(function (col) {
      return "<span style=\"flex:" + Math.max(col.count, 0.15) + "\" title=\"" + esc(col.label) + " " + col.count + "\"></span>";
    }).join("");
    var legend = stats.pipeline.map(function (col) {
      return "<li><span>" + esc(col.label) + "</span><strong>" + col.count + "</strong></li>";
    }).join("");
    var upcoming = state.jobs
      .filter(function (job) { return (job.stage === "booked" || job.stage === "done") && job.start; })
      .slice()
      .sort(function (a, b) { return new Date(a.start) - new Date(b.start); })
      .slice(0, 5);
    var agenda = upcoming.map(function (job) {
      return "<a class=\"agenda-row\" href=\"#inbox\" data-open-lead=\"" + esc(job.leadId) + "\"><span><strong>" + esc(job.callerName) + "</strong><br><small>" + esc(job.title) + " · " + esc(job.techName || "Unassigned") + "</small></span><span>" + esc(when(job.start)) + "</span></a>";
    }).join("") || "<p class=\"muted\">No booked windows yet. Qualify a lead and accept a time.</p>";
    var recent = sortedLeads().slice(0, 5).map(function (lead) {
      var q = lead.qualification || {};
      return "<a class=\"call-row\" href=\"#inbox\" data-open-lead=\"" + esc(lead.id) + "\"><span><strong>" + esc(lead.callerName) + "</strong><br><small>" + esc(q.jobType || "Missed call") + " · " + esc(leadStatus(lead)) + "</small></span><small>" + esc(ago(lead.updatedAt)) + "</small></a>";
    }).join("");
    return ""
      + "<p class=\"muted\">Figures below are computed from the sample shop on this browser. They are not live revenue.</p>"
      + "<section class=\"kpis\" aria-label=\"Sample data figures\">"
      + kpi("Calls caught", stats.callsCaught)
      + kpi("Jobs booked", stats.jobsBooked)
      + kpi("Est. revenue recovered", money(stats.revenue))
      + kpi("Emergencies routed", stats.emergencies)
      + "</section>"
      + "<div class=\"layout-2\">"
      + "<section class=\"panel\"><h2>Pipeline</h2><div class=\"bars\" role=\"img\" aria-label=\"Pipeline counts\">" + bars + "</div><ul class=\"pipeline-legend\">" + legend + "</ul><p class=\"muted\">A yes moves a job to Booked. Done jobs stay in recovered revenue.</p></section>"
      + "<section class=\"panel\"><h2>On the schedule</h2><div class=\"list-reset\">" + agenda + "</div></section>"
      + "</div>"
      + "<section class=\"panel\" style=\"margin-top:12px\"><h2>Recent missed calls</h2><div class=\"list-reset\">" + recent + "</div></section>";
  }

  function kpi(label, value) {
    return "<article class=\"kpi\"><p>" + esc(label) + "</p><strong>" + esc(value) + "</strong><p>Sample data</p></article>";
  }

  function filteredLeads() {
    var query = inboxQuery.trim().toLowerCase();
    return sortedLeads().filter(function (lead) {
      var job = jobFor(lead);
      if (inboxFilter === "emergencies" && !lead.emergency) return false;
      if (inboxFilter === "open" && ["waiting", "qualifying", "qualified", "emergency"].indexOf(lead.status) === -1) return false;
      if (inboxFilter === "booked") {
        var onBook = lead.status === "booked" || (job && (job.stage === "booked" || job.stage === "done"));
        if (!onBook) return false;
      }
      if (!query) return true;
      var blob = [lead.callerName, lead.callerPhone, (lead.qualification || {}).jobType, (lead.qualification || {}).areaLabel].join(" ").toLowerCase();
      return blob.indexOf(query) !== -1;
    });
  }

  function renderInbox() {
    var leads = filteredLeads();
    var narrow = window.matchMedia("(max-width: 860px)").matches;
    if (!selectedId || !state.leads.some(function (lead) { return lead.id === selectedId; })) {
      selectedId = !narrow && leads[0] ? leads[0].id : selectedId;
    }
    var active = state.leads.find(function (lead) { return lead.id === selectedId; }) || null;
    if (active && leads.every(function (lead) { return lead.id !== active.id; }) && inboxFilter === "all" && !inboxQuery) {
      active = leads[0] || null;
      selectedId = active ? active.id : null;
    }
    var reading = !!(active && (narrow ? selectedId : true));
    return ""
      + "<div class=\"inbox" + (reading && narrow ? " is-reading" : "") + "\">"
      + "<div class=\"lead-column\"><div class=\"filters\" role=\"toolbar\" aria-label=\"Filter calls\">"
      + filterBtn("all", "All") + filterBtn("open", "Open") + filterBtn("emergencies", "Emergencies") + filterBtn("booked", "Booked")
      + "</div><label class=\"visually-hidden\" for=\"inbox-search\" style=\"position:absolute;left:-999px\">Search calls</label>"
      + "<input id=\"inbox-search\" type=\"search\" placeholder=\"Search name, phone, job\" value=\"" + esc(inboxQuery) + "\">"
      + "<div class=\"lead-list\" id=\"lead-list\">" + leadButtons(leads) + "</div></div>"
      + threadPanel(active)
      + qualPanel(active)
      + "</div>";
  }

  function filterBtn(id, label) {
    return "<button type=\"button\" data-filter=\"" + id + "\" aria-pressed=\"" + (inboxFilter === id ? "true" : "false") + "\">" + label + "</button>";
  }

  function leadButtons(leads) {
    if (!leads.length) return "<p class=\"muted\">No calls in this view.</p>";
    return leads.map(function (lead) {
      var q = lead.qualification || {};
      var flag = lead.emergency ? "<em> Emergency</em>" : "";
      return "<button type=\"button\" class=\"lead-btn" + (lead.id === selectedId ? " is-active" : "") + "\" data-select-lead=\"" + esc(lead.id) + "\"><strong>" + esc(lead.callerName) + flag + "</strong><small>" + esc(q.jobType || "Missed call") + " · " + esc(leadStatus(lead)) + "</small><br><small>" + esc(ago(lead.updatedAt)) + "</small></button>";
    }).join("");
  }

  function threadPanel(lead) {
    if (!lead) {
      return "<section class=\"thread-panel\"><div class=\"thread-head\"><h2>Select a call</h2></div><div class=\"thread\" id=\"thread\"><p class=\"muted\">The inbox holds missed calls. Simulate one to watch the desk qualify it.</p></div></section>";
    }
    var bubbles = lead.messages.map(function (message) {
      return "<div class=\"bubble " + esc(message.role) + "\"><div>" + esc(message.text) + "</div><time datetime=\"" + esc(message.at) + "\">" + esc(clock(message.at)) + "</time></div>";
    }).join("");
    if (typing) bubbles += "<div class=\"bubble desk typing\">Typing…</div>";
    return "<section class=\"thread-panel\"><div class=\"thread-head\"><div><button type=\"button\" class=\"text-btn back-list\" id=\"back-to-list\">All calls</button><h2>" + esc(lead.callerName) + "</h2><p class=\"muted\">" + esc(lead.callerPhone) + " · " + esc(leadStatus(lead)) + "</p></div></div><div class=\"thread\" id=\"thread\">" + bubbles + "</div></section>";
  }

  function qualPanel(lead) {
    if (!lead) return "<aside class=\"qual-panel\"><h2>Qualification</h2><p class=\"muted\">Job type, urgency, area, and budget show up here as the caller answers.</p></aside>";
    var q = lead.qualification || {};
    var area = q.city ? (q.inServiceArea ? "Inside area" : "Outside area") : "Not yet";
    return "<aside class=\"qual-panel\"><h2>Qualification</h2><p class=\"muted\">Sample data · filled by the rules, not by a model.</p><dl>"
      + row("Job type", q.jobType)
      + row("Trade", q.trade)
      + row("Urgency", q.urgency)
      + row("Area", q.areaLabel)
      + row("Service area", area)
      + row("Budget", q.budget)
      + row("Estimate", q.jobType ? money(desk.estimateFor(q, state.settings)) : "")
      + "<div class=\"" + (lead.emergency ? "is-hot" : "") + "\"><dt>Emergency</dt><dd>" + (lead.emergency ? "Yes" : "No") + "</dd></div>"
      + "<div class=\"" + (lead.routedToOwner ? "is-hot" : "") + "\"><dt>Routed to owner</dt><dd>" + (lead.routedToOwner ? esc(state.settings.ownerName + " · " + state.settings.ownerPhone) : "Not yet") + "</dd></div>"
      + "</dl></aside>";
  }

  function row(label, value) {
    return "<div><dt>" + esc(label) + "</dt><dd>" + esc(value || "Not yet") + "</dd></div>";
  }

  function renderPipeline() {
    var columns = desk.STAGES.map(function (stage) {
      var cards = state.jobs.filter(function (job) { return job.stage === stage.id; }).map(jobCard).join("");
      return "<section class=\"column\" data-drop-stage=\"" + stage.id + "\" aria-label=\"" + esc(stage.label) + "\"><h2>" + esc(stage.label) + "</h2>" + (cards || "<p class=\"empty-cell\">Nothing in this column.</p>") + "</section>";
    }).join("");
    return "<p class=\"muted\">Sample data. Drag a card to another column, or use the buttons. Booking a card without a time holds the next open window.</p><div class=\"board\">" + columns + "</div>";
  }

  function jobCard(job) {
    var order = desk.STAGES.map(function (stage) { return stage.id; });
    var index = order.indexOf(job.stage);
    var back = index > 0 ? "<button type=\"button\" data-shift=\"-1\" data-job=\"" + esc(job.id) + "\">Back to " + esc(desk.STAGES[index - 1].label) + "</button>" : "";
    var next = index < order.length - 1 ? "<button type=\"button\" data-shift=\"1\" data-job=\"" + esc(job.id) + "\">Move to " + esc(desk.STAGES[index + 1].label) + "</button>" : "";
    var flag = job.emergency ? "<span class=\"pill\">Emergency</span>" : "";
    return "<article class=\"job-card\" draggable=\"true\" data-job-id=\"" + esc(job.id) + "\"><header><h3>" + esc(job.title || "Missed call") + "</h3>" + flag + "</header><p><strong>" + esc(job.callerName) + "</strong><br>" + esc(job.area || "Area not set") + "<br>" + esc(job.techName || "Tech not set") + (job.start ? "<br>" + esc(when(job.start)) : "") + "</p><p>" + (job.estimate ? esc(money(job.estimate)) + " est." : "No estimate yet") + "</p><div class=\"card-moves\">" + back + next + "</div></article>";
  }

  function startOfWeek(offset) {
    var now = new Date();
    var day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var mondayOffset = (day.getDay() + 6) % 7;
    day.setDate(day.getDate() - mondayOffset + (offset * 7));
    return day;
  }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function renderSchedule() {
    var start = startOfWeek(weekOffset);
    var end = new Date(start);
    end.setDate(end.getDate() + 6);
    var title = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(start) + " – " + new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(end);
    var days = [];
    for (var i = 0; i < 7; i++) {
      var date = new Date(start);
      date.setDate(start.getDate() + i);
      days.push(date);
    }
    var techs = state.settings.technicians || [];
    var rows = "<div class=\"cal-name\">Technician</div>" + days.map(function (date) {
      var today = sameDay(date, new Date());
      var label = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date);
      var num = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date);
      return "<div class=\"cal-day" + (today ? " is-today" : "") + "\">" + esc(label) + "<small>" + esc(num) + "</small></div>";
    }).join("");
    rows += techs.map(function (tech) {
      var trades = (tech.trades || []).join(", ");
      var name = "<div class=\"cal-name\">" + esc(tech.name) + "<br><small class=\"muted\">" + esc(trades) + (tech.onCall ? " · On call" : "") + "</small></div>";
      var cells = days.map(function (date) {
        var label = new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric" }).format(date);
        var apps = state.jobs.filter(function (job) {
          if (job.techId !== tech.id || !job.start) return false;
          if (job.stage !== "booked" && job.stage !== "done") return false;
          return sameDay(new Date(job.start), date);
        });
        var chips = apps.map(function (job) {
          return "<button type=\"button\" class=\"appt" + (job.stage === "done" ? " is-done" : "") + "\" data-trade=\"" + esc(job.trade) + "\" data-open-lead=\"" + esc(job.leadId) + "\"><strong>" + esc(shortRange(job.start, job.end)) + "</strong><span>" + esc(job.callerName) + "</span><span>" + esc(job.title) + "</span></button>";
        }).join("");
        return "<div class=\"cal-cell\"><span class=\"cell-day\">" + esc(label) + "</span>" + (chips || "<div class=\"empty-cell\">Open</div>") + "</div>";
      }).join("");
      return name + cells;
    }).join("");
    return "<div class=\"week-head\"><div><h2 style=\"margin:0\">" + esc(title) + "</h2><p class=\"muted\">Sample data. Booked and done jobs only. Done visits are dimmed.</p></div><div class=\"card-moves\"><button type=\"button\" data-week=\"-1\">Previous week</button><button type=\"button\" data-week=\"0\">This week</button><button type=\"button\" data-week=\"1\">Next week</button></div></div><div class=\"calendar\">" + rows + "</div>";
  }

  function renderSettings() {
    var s = state.settings;
    return "<form id=\"settings-form\" class=\"settings-form\" novalidate>"
      + "<div class=\"settings-intro\"><p class=\"muted\">Sample data. These fields are what the simulated desk reads. Save before you simulate a call. Nothing is sent.</p><button class=\"btn\" type=\"submit\">Save settings</button></div>"
      + "<div id=\"settings-errors\" role=\"alert\"></div>"
      + "<section><h2>Shop</h2><div class=\"form-grid\">"
      + field("Business name", "<input name=\"businessName\" required value=\"" + esc(s.businessName) + "\">")
      + field("City", "<input name=\"city\" value=\"" + esc(s.city || "") + "\">")
      + field("Owner", "<input name=\"ownerName\" required value=\"" + esc(s.ownerName) + "\">")
      + field("Owner phone", "<input name=\"ownerPhone\" value=\"" + esc(s.ownerPhone) + "\">")
      + field("Shop phone", "<input name=\"businessPhone\" value=\"" + esc(s.businessPhone || "") + "\">")
      + "</div></section>"
      + "<section><h2>Business hours</h2><table class=\"hours-table\"><thead><tr><th>Day</th><th>Closed</th><th>Open</th><th>Close</th></tr></thead><tbody>"
      + DAY_ROWS.map(function (day) {
        var spec = s.hours[day[0]] || { open: "08:00", close: "17:00", closed: false };
        return "<tr><th scope=\"row\">" + day[1] + "</th><td><input type=\"checkbox\" data-day=\"" + day[0] + "\" data-hour=\"closed\" " + (spec.closed ? "checked" : "") + " aria-label=\"" + day[1] + " closed\"></td><td><input type=\"time\" data-day=\"" + day[0] + "\" data-hour=\"open\" value=\"" + esc(spec.open) + "\" aria-label=\"" + day[1] + " open\"></td><td><input type=\"time\" data-day=\"" + day[0] + "\" data-hour=\"close\" value=\"" + esc(spec.close) + "\" aria-label=\"" + day[1] + " close\"></td></tr>";
      }).join("")
      + "</tbody></table></section>"
      + "<section><h2>Service area</h2><label class=\"field\">Cities the desk will book<span class=\"muted\">Comma-separated</span><input name=\"serviceAreas\" value=\"" + esc((s.serviceAreas || []).join(", ")) + "\"></label><label class=\"field\">Note<textarea name=\"serviceAreaNote\">" + esc(s.serviceAreaNote || "") + "</textarea></label></section>"
      + "<section><h2>Price list</h2><div id=\"price-rows\">" + (s.priceList || []).map(priceRowHtml).join("") + "</div><button class=\"btn secondary small\" type=\"button\" id=\"add-price\">Add a price</button></section>"
      + "<section><h2>Policies</h2><label class=\"field\">Emergency policy<textarea name=\"emergencyPolicy\">" + esc(s.emergencyPolicy || "") + "</textarea></label><label class=\"field\">Other policies<textarea name=\"policies\">" + esc(s.policies || "") + "</textarea></label></section>"
      + "<section><h2>Text-back template</h2><label class=\"field\">First message<textarea name=\"textTemplate\" id=\"text-template\">" + esc(s.textTemplate || "") + "</textarea></label><p class=\"muted\">Tokens: {{first_name}}, {{business}}, {{owner}}. Preview uses Alex Rivera.</p><p id=\"template-preview\"><strong>Preview.</strong> " + esc(desk.renderTemplate(s, { callerName: "Alex Rivera" })) + "</p></section>"
      + "<section><h2>Crew</h2><div id=\"tech-rows\">" + (s.technicians || []).map(techRowHtml).join("") + "</div><button class=\"btn secondary small\" type=\"button\" id=\"add-tech\">Add a technician</button></section>"
      + "<div class=\"savebar\"><p class=\"muted\">Saved in this browser. The next simulated reply uses this copy.</p><button class=\"btn\" type=\"submit\">Save settings</button></div>"
      + "</form>";
  }

  function field(label, control) {
    return "<label class=\"field\"><span>" + label + "</span>" + control + "</label>";
  }

  function priceRowHtml(item) {
    var picks = JOB_OPTIONS.map(function (opt) {
      var on = (item.forJobs || []).indexOf(opt[0]) !== -1;
      return "<label><input type=\"checkbox\" value=\"" + opt[0] + "\" " + (on ? "checked" : "") + "> " + esc(opt[1]) + "</label>";
    }).join("");
    return "<div class=\"price-row\" data-price-row data-id=\"" + esc(item.id) + "\"><div class=\"row-3\">"
      + "<label class=\"field\"><span>Name</span><input data-price=\"name\" value=\"" + esc(item.name) + "\"></label>"
      + "<label class=\"field\"><span>Price shown in texts</span><input data-price=\"price\" value=\"" + esc(item.price) + "\"></label>"
      + "<label class=\"field\"><span>Board estimate</span><input data-price=\"amount\" type=\"number\" min=\"0\" step=\"1\" value=\"" + esc(item.amount || 0) + "\"></label>"
      + "</div><label class=\"field\"><span>Note the desk can quote</span><input data-price=\"note\" value=\"" + esc(item.note || "") + "\"></label>"
      + "<div class=\"picks\">" + picks + "</div><button class=\"text-btn\" type=\"button\" data-remove-price>Remove</button></div>";
  }

  function techRowHtml(tech) {
    var picks = TRADES.map(function (trade) {
      var on = (tech.trades || []).indexOf(trade) !== -1;
      return "<label><input type=\"checkbox\" value=\"" + esc(trade) + "\" " + (on ? "checked" : "") + "> " + esc(trade) + "</label>";
    }).join("");
    return "<div class=\"tech-row\" data-tech-row data-id=\"" + esc(tech.id) + "\"><div class=\"row-3\">"
      + "<label class=\"field\"><span>Name</span><input data-tech=\"name\" value=\"" + esc(tech.name) + "\"></label>"
      + "<label class=\"field\"><span>On call</span><input data-tech=\"onCall\" type=\"checkbox\" " + (tech.onCall ? "checked" : "") + "></label>"
      + "<div></div></div><div class=\"picks\">" + picks + "</div><button class=\"text-btn\" type=\"button\" data-remove-tech>Remove</button></div>";
  }

  function readSettingsFromForm() {
    var form = document.getElementById("settings-form");
    var hours = {};
    DAY_ROWS.forEach(function (day) {
      var closed = form.querySelector("[data-day=\"" + day[0] + "\"][data-hour=\"closed\"]").checked;
      hours[day[0]] = {
        closed: closed,
        open: form.querySelector("[data-day=\"" + day[0] + "\"][data-hour=\"open\"]").value || "08:00",
        close: form.querySelector("[data-day=\"" + day[0] + "\"][data-hour=\"close\"]").value || "17:00"
      };
    });
    var priceList = Array.prototype.map.call(form.querySelectorAll("[data-price-row]"), function (row) {
      var jobs = Array.prototype.filter.call(row.querySelectorAll(".picks input:checked"), function (box) { return box.checked; }).map(function (box) { return box.value; });
      return {
        id: row.getAttribute("data-id"),
        name: row.querySelector("[data-price=\"name\"]").value.trim(),
        price: row.querySelector("[data-price=\"price\"]").value.trim(),
        amount: Number(row.querySelector("[data-price=\"amount\"]").value) || 0,
        note: row.querySelector("[data-price=\"note\"]").value.trim(),
        forJobs: jobs
      };
    });
    var technicians = Array.prototype.map.call(form.querySelectorAll("[data-tech-row]"), function (row) {
      var trades = Array.prototype.map.call(row.querySelectorAll(".picks input:checked"), function (box) { return box.value; });
      return {
        id: row.getAttribute("data-id"),
        name: row.querySelector("[data-tech=\"name\"]").value.trim(),
        onCall: row.querySelector("[data-tech=\"onCall\"]").checked,
        trades: trades
      };
    });
    return {
      businessName: form.businessName.value.trim(),
      city: form.city.value.trim(),
      ownerName: form.ownerName.value.trim(),
      ownerPhone: form.ownerPhone.value.trim(),
      businessPhone: form.businessPhone.value.trim(),
      hours: hours,
      serviceAreas: form.serviceAreas.value.split(",").map(function (part) { return part.trim(); }).filter(Boolean),
      serviceAreaNote: form.serviceAreaNote.value.trim(),
      emergencyPolicy: form.emergencyPolicy.value.trim(),
      policies: form.policies.value.trim(),
      textTemplate: form.textTemplate.value,
      priceList: priceList,
      technicians: technicians
    };
  }

  function showSettingsErrors(errors) {
    var box = document.getElementById("settings-errors");
    if (!box) return;
    box.innerHTML = errors.length ? "<ul class=\"form-errors\">" + errors.map(function (error) { return "<li>" + esc(error) + "</li>"; }).join("") + "</ul>" : "";
  }

  function blankPrice() {
    return { id: "p_" + Date.now().toString(36), forJobs: [], name: "", price: "", amount: 0, note: "" };
  }

  function blankTech() {
    return { id: "tech_" + Date.now().toString(36), name: "", trades: ["HVAC"], onCall: false };
  }

  async function simulate() {
    if (simulating) return;
    if (settingsDirty) {
      toast("Save settings first so the desk uses the latest hours and prices.");
      if (view !== "settings") go("settings");
      return;
    }
    simulating = true;
    typing = false;
    var scenario = desk.nextSimulation(state);
    var lead = desk.openLeadFromCall(state, scenario);
    selectedId = lead.id;
    inboxFilter = "all";
    save();
    go("inbox");
    document.getElementById("sim-status").textContent = "Texting with " + lead.callerName + "…";
    var lines = scenario.lines || [];
    for (var i = 0; i < lines.length; i++) {
      desk.addMessage(lead, "customer", lines[i]);
      typing = true;
      save();
      render();
      await wait(reducedMotion ? 40 : 700);
      var replies = desk.respond(lead, state);
      replies.forEach(function (message) { desk.addMessage(lead, message.role, message.text); });
      typing = false;
      save();
      render();
      await wait(reducedMotion ? 30 : 450);
    }
    simulating = false;
    var outcome = lead.status === "booked" ? "Booked." : lead.status === "closed" ? "Outside the service area." : lead.emergency ? "Emergency routed to the owner." : "Waiting on a reply.";
    toast(lead.callerName + " — " + outcome);
    render();
  }

  function shiftJob(jobId, direction) {
    var job = state.jobs.find(function (item) { return item.id === jobId; });
    if (!job) return;
    var order = desk.STAGES.map(function (stage) { return stage.id; });
    var next = order[order.indexOf(job.stage) + direction];
    if (!next) return;
    desk.moveJob(state, jobId, next);
    save();
    var label = desk.STAGES.find(function (stage) { return stage.id === next; }).label;
    toast(job.callerName + " moved to " + label + ".");
    render();
  }

  document.getElementById("simulate").addEventListener("click", function () { simulate(); });
  document.getElementById("reset-open").addEventListener("click", function () {
    document.getElementById("confirm-reset").showModal();
  });
  document.getElementById("confirm-reset").addEventListener("close", function () {
    if (this.returnValue !== "reset") return;
    state = desk.createSeed();
    selectedId = null;
    weekOffset = 0;
    inboxFilter = "all";
    inboxQuery = "";
    settingsDirty = false;
    save();
    toast("Sample data restored.");
    if (view !== "overview") go("overview");
    else render();
  });

  window.addEventListener("hashchange", function () {
    if (view === "settings" && settingsDirty && document.getElementById("settings-form")) {
      state.settings = readSettingsFromForm();
    }
    syncHash();
  });

  document.addEventListener("click", function (event) {
    var open = event.target.closest("[data-open-lead]");
    if (open) {
      selectedId = open.getAttribute("data-open-lead");
      inboxFilter = "all";
      if (location.hash !== "#inbox") go("inbox");
      else render();
      return;
    }
    var select = event.target.closest("[data-select-lead]");
    if (select) {
      selectedId = select.getAttribute("data-select-lead");
      render();
      return;
    }
    if (event.target.id === "back-to-list") {
      selectedId = null;
      render();
      return;
    }
    var filter = event.target.closest("[data-filter]");
    if (filter) {
      inboxFilter = filter.getAttribute("data-filter");
      render();
      return;
    }
    var shift = event.target.closest("[data-shift]");
    if (shift) {
      shiftJob(shift.getAttribute("data-job"), Number(shift.getAttribute("data-shift")));
      return;
    }
    var week = event.target.closest("[data-week]");
    if (week) {
      var delta = Number(week.getAttribute("data-week"));
      weekOffset = delta === 0 ? 0 : weekOffset + delta;
      render();
      return;
    }
    if (event.target.id === "add-price") {
      document.getElementById("price-rows").insertAdjacentHTML("beforeend", priceRowHtml(blankPrice()));
      settingsDirty = true;
      return;
    }
    if (event.target.id === "add-tech") {
      document.getElementById("tech-rows").insertAdjacentHTML("beforeend", techRowHtml(blankTech()));
      settingsDirty = true;
      return;
    }
    if (event.target.closest("[data-remove-price]")) {
      var prices = document.querySelectorAll("[data-price-row]");
      if (prices.length < 2) { toast("Keep at least one price."); return; }
      event.target.closest("[data-price-row]").remove();
      settingsDirty = true;
      return;
    }
    if (event.target.closest("[data-remove-tech]")) {
      var techs = document.querySelectorAll("[data-tech-row]");
      if (techs.length < 2) { toast("Keep at least one technician."); return; }
      event.target.closest("[data-tech-row]").remove();
      settingsDirty = true;
    }
  });

  document.addEventListener("input", function (event) {
    if (event.target.id === "inbox-search") {
      inboxQuery = event.target.value;
      var list = document.getElementById("lead-list");
      if (list) list.innerHTML = leadButtons(filteredLeads());
      return;
    }
    if (event.target.closest("#settings-form")) {
      settingsDirty = true;
      if (event.target.id === "text-template" || event.target.name === "businessName" || event.target.name === "ownerName") {
        var preview = document.getElementById("template-preview");
        var form = document.getElementById("settings-form");
        if (preview && form) {
          preview.innerHTML = "<strong>Preview.</strong> " + esc(desk.renderTemplate({
            textTemplate: form.textTemplate.value,
            businessName: form.businessName.value,
            ownerName: form.ownerName.value
          }, { callerName: "Alex Rivera" }));
        }
      }
    }
  });

  document.addEventListener("submit", function (event) {
    if (event.target.id !== "settings-form") return;
    event.preventDefault();
    var next = readSettingsFromForm();
    var errors = desk.validateSettings(next);
    showSettingsErrors(errors);
    if (errors.length) {
      toast("Settings need a quick fix before they save.");
      return;
    }
    state.settings = next;
    settingsDirty = false;
    save();
    toast("Settings saved. The next simulated text uses them.");
    render();
  });

  document.addEventListener("dragstart", function (event) {
    var card = event.target.closest("[data-job-id]");
    if (!card) return;
    event.dataTransfer.setData("text/plain", card.getAttribute("data-job-id"));
    event.dataTransfer.effectAllowed = "move";
  });

  document.addEventListener("dragover", function (event) {
    var column = event.target.closest("[data-drop-stage]");
    if (!column) return;
    event.preventDefault();
    column.classList.add("is-over");
  });

  document.addEventListener("dragleave", function (event) {
    var column = event.target.closest("[data-drop-stage]");
    if (!column || column.contains(event.relatedTarget)) return;
    column.classList.remove("is-over");
  });

  document.addEventListener("drop", function (event) {
    var column = event.target.closest("[data-drop-stage]");
    if (!column) return;
    event.preventDefault();
    column.classList.remove("is-over");
    var id = event.dataTransfer.getData("text/plain");
    var stage = column.getAttribute("data-drop-stage");
    var job = desk.moveJob(state, id, stage);
    if (!job) return;
    save();
    toast(job.callerName + " moved to " + column.querySelector("h2").textContent + ".");
    render();
  });

  try {
    if (!localStorage.getItem(desk.STORAGE_KEY)) save();
  } catch (error) {
    /* storage optional */
  }

  if (!location.hash) location.hash = "overview";
  syncHash();
})();
