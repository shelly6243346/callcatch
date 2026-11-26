/* CallCatch desk: sample shop, qualification rules, and booking. No network calls. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.CallCatchDesk = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var STORAGE_KEY = "callcatch.app.v1";
  var DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  var STAGES = [
    { id: "new", label: "New" },
    { id: "qualified", label: "Qualified" },
    { id: "booked", label: "Booked" },
    { id: "done", label: "Done" }
  ];

  var PLACES = [
    { match: "lake oswego", city: "Lake Oswego" },
    { match: "oregon city", city: "Oregon City" },
    { match: "foster-powell", city: "Portland" },
    { match: "foster powell", city: "Portland" },
    { match: "st. johns", city: "Portland" },
    { match: "saint johns", city: "Portland" },
    { match: "beaverton", city: "Beaverton" },
    { match: "milwaukie", city: "Milwaukie" },
    { match: "gresham", city: "Gresham" },
    { match: "tigard", city: "Tigard" },
    { match: "sellwood", city: "Portland" },
    { match: "hawthorne", city: "Portland" },
    { match: "alberta", city: "Portland" },
    { match: "division", city: "Portland" },
    { match: "woodstock", city: "Portland" },
    { match: "mississippi", city: "Portland" },
    { match: "pearl district", city: "Portland" },
    { match: "vancouver", city: "Vancouver" },
    { match: "seattle", city: "Seattle" },
    { match: "eugene", city: "Eugene" },
    { match: "salem", city: "Salem" },
    { match: "bend", city: "Bend" },
    { match: "portland", city: "Portland" }
  ].sort(function (a, b) { return b.match.length - a.match.length; });

  var ZIPS = {
    "97214": "Portland",
    "97202": "Portland",
    "97211": "Portland",
    "97206": "Portland",
    "97005": "Beaverton",
    "97034": "Lake Oswego",
    "97030": "Gresham",
    "97222": "Milwaukie",
    "97223": "Tigard",
    "97301": "Salem",
    "98661": "Vancouver",
    "97401": "Eugene",
    "97701": "Bend"
  };

  var JOB_RULES = [
    { code: "gas", label: "Gas smell", trade: "HVAC", emergency: true, safety: true, keywords: ["gas smell", "smell gas", "smell of gas", "carbon monoxide", "co alarm"] },
    { code: "tuneup", label: "Maintenance tune-up", trade: "HVAC", keywords: ["tune-up", "tune up", "maintenance", "seasonal service"] },
    { code: "water-heater", label: "Water heater", trade: "Plumbing", keywords: ["water heater", "hot water", "tankless"] },
    { code: "burst-pipe", label: "Burst pipe", trade: "Plumbing", emergency: true, keywords: ["burst", "pipe broke", "water everywhere", "flooding", "won't shut", "cant shut", "can't shut", "shutoff", "shut-off"] },
    { code: "electrical-hazard", label: "Electrical hazard", trade: "Electrical", emergency: true, keywords: ["spark", "sparked", "sparking", "burning smell", "buzzing panel", "panel is buzzing", "panel buzzing", "smoke from"] },
    { code: "roof-leak", label: "Roof leak", trade: "Roofing", keywords: ["roof", "shingle", "ceiling stain", "ceiling leak"] },
    { code: "no-heat", label: "No heat", trade: "HVAC", emergency: true, keywords: ["no heat", "heat is out", "heater died", "freezing", "won't ignite", "furnace died", "furnace is out", "furnace won't", "furnace stopped", "furnace quit"] },
    { code: "no-cool", label: "No cooling", trade: "HVAC", keywords: ["no ac", "not cooling", "air conditioner", "a/c is", "ac is"] },
    { code: "drain", label: "Clogged drain", trade: "Plumbing", keywords: ["clog", "backed up", "slow drain", "toilet", "sink"] },
    { code: "electrical", label: "Electrical repair", trade: "Electrical", keywords: ["outlet", "breaker", "panel", "wiring", "circuit", "dryer", "ev charger", "fixture"] }
  ];

  function uid(prefix) {
    return prefix + "_" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function mentioned(text, phrase) {
    var lower = String(text || "").toLowerCase();
    var from = 0;
    while (from < lower.length) {
      var i = lower.indexOf(phrase, from);
      if (i < 0) return false;
      var before = lower.slice(Math.max(0, i - 24), i);
      if (!/\b(no|not|isn't|isnt|without|don't|dont|never)(?:\s+\w+){0,2}\s*$/.test(before)) return true;
      from = i + phrase.length;
    }
    return false;
  }

  function firstName(full) {
    var part = String(full || "").trim().split(/\s+/)[0];
    return part || "there";
  }

  function renderTemplate(settings, lead) {
    var template = settings.textTemplate || "Hi {{first_name}}, this is {{business}}. Sorry we missed your call.";
    return template
      .replaceAll("{{first_name}}", firstName(lead.callerName))
      .replaceAll("{{business}}", settings.businessName || "the shop")
      .replaceAll("{{owner}}", settings.ownerName || "the owner");
  }

  function defaultSettings() {
    return {
      businessName: "Alder & Co.",
      ownerName: "Maya Chen",
      ownerPhone: "(503) 555-0194",
      businessPhone: "(503) 555-0108",
      city: "Portland, Oregon",
      hours: {
        mon: { open: "07:30", close: "17:00", closed: false },
        tue: { open: "07:30", close: "17:00", closed: false },
        wed: { open: "07:30", close: "17:00", closed: false },
        thu: { open: "07:30", close: "17:00", closed: false },
        fri: { open: "07:30", close: "17:00", closed: false },
        sat: { open: "08:00", close: "13:00", closed: false },
        sun: { open: "08:00", close: "13:00", closed: true }
      },
      serviceAreas: ["Portland", "Beaverton", "Lake Oswego", "Gresham", "Milwaukie", "Tigard"],
      serviceAreaNote: "We book inside these cities only. Vancouver, Salem, Bend, and Eugene are outside the sample area.",
      emergencyPolicy: "Active leaks, no-heat calls, gas smells, and sparking or smoking electrical gear are emergencies. They are flagged and sent to the owner, ahead of the regular book. After-hours emergency dispatch is $149 and is waived when you approve the repair. If anyone is in danger, call 911 first.",
      policies: "Arrival windows are two hours, three for a water heater replacement. The tech texts about 30 minutes out. We do not give a flat roof or panel price before someone is on site. We do not offer financing. Gate codes and pets belong in the job notes.",
      textTemplate: "Hi {{first_name}}, this is {{business}} — sorry we missed your call. I can book from here. What's going on, and what neighborhood are you in?",
      priceList: [
        { id: "p_diag_hvac", forJobs: ["no-heat", "no-cool"], name: "HVAC diagnostic", price: "$89", amount: 89, note: "Credited toward the repair if you approve the work the same visit." },
        { id: "p_tune", forJobs: ["tuneup"], name: "Furnace or AC tune-up", price: "$189", amount: 189, note: "One system. Filters are extra if we supply them." },
        { id: "p_emerg", forJobs: ["burst-pipe", "gas"], name: "Emergency dispatch", price: "$149", amount: 149, note: "Nights, Sundays, and holidays. Waived when you approve the repair." },
        { id: "p_drain", forJobs: ["drain"], name: "Drain clearing", price: "from $189", amount: 189, note: "Main-line clearing and camera inspections are quoted on site." },
        { id: "p_wh", forJobs: ["water-heater"], name: "Water heater replacement", price: "from $1,450", amount: 1450, note: "Standard 40–50 gallon tank, installed. Tankless is a site quote." },
        { id: "p_roof", forJobs: ["roof-leak"], name: "Roof leak inspection", price: "$129", amount: 129, note: "Inspection only. Tarping and repairs are quoted on the roof." },
        { id: "p_elec", forJobs: ["electrical", "electrical-hazard"], name: "Electrical diagnostic", price: "$99", amount: 99, note: "Panel, circuit, or fixture troubleshooting. Repairs are approved before we start." }
      ],
      technicians: [
        { id: "tech_jordan", name: "Jordan Hale", trades: ["HVAC"], onCall: false },
        { id: "tech_priya", name: "Priya Shah", trades: ["Plumbing"], onCall: true },
        { id: "tech_luis", name: "Luis Ortega", trades: ["Roofing"], onCall: false },
        { id: "tech_sam", name: "Sam Ortiz", trades: ["Electrical"], onCall: true }
      ]
    };
  }

  function emptyQualification() {
    return {
      jobCode: "",
      jobType: "",
      trade: "",
      urgency: "",
      areaLabel: "",
      city: "",
      inServiceArea: null,
      budget: "",
      budgetAmount: 0,
      safety: false
    };
  }

  function cityAllowed(city, settings) {
    var areas = settings.serviceAreas || [];
    var target = String(city || "").toLowerCase();
    return areas.some(function (area) { return String(area).toLowerCase() === target; });
  }

  function detectArea(text) {
    var raw = String(text || "");
    var lower = raw.toLowerCase();
    var zipMatch = raw.match(/\b(9\d{4})\b/);
    if (zipMatch && ZIPS[zipMatch[1]]) {
      return { city: ZIPS[zipMatch[1]], label: ZIPS[zipMatch[1]] + " " + zipMatch[1] };
    }
    for (var i = 0; i < PLACES.length; i++) {
      if (mentioned(lower, PLACES[i].match)) {
        var label = PLACES[i].match === PLACES[i].city.toLowerCase()
          ? PLACES[i].city
          : titlePlace(PLACES[i].match) + ", " + PLACES[i].city;
        return { city: PLACES[i].city, label: label };
      }
    }
    return null;
  }

  function titlePlace(match) {
    return match.replace(/\b[a-z]/g, function (letter) { return letter.toUpperCase(); });
  }

  function detectJob(text) {
    for (var i = 0; i < JOB_RULES.length; i++) {
      var rule = JOB_RULES[i];
      for (var k = 0; k < rule.keywords.length; k++) {
        if (mentioned(text, rule.keywords[k])) return rule;
      }
    }
    return null;
  }

  function detectUrgency(text, job) {
    var rules = [
      { level: "Emergency", phrases: ["emergency", "right now", "asap", "as soon as possible", "tonight", "flooding", "water everywhere", "can't shut", "cant shut"] },
      { level: "Today", phrases: ["today", "this afternoon", "this morning"] },
      { level: "Flexible", phrases: ["next week", "no rush", "whenever", "flexible", "not urgent"] },
      { level: "This week", phrases: ["this week", "tomorrow", "in a few days", "saturday", "sunday", "monday", "tuesday", "wednesday", "thursday", "friday"] }
    ];
    for (var i = 0; i < rules.length; i++) {
      for (var p = 0; p < rules[i].phrases.length; p++) {
        if (mentioned(text, rules[i].phrases[p])) return rules[i].level;
      }
    }
    if (job && job.emergency) return "Emergency";
    return "";
  }

  function detectBudget(text) {
    var rules = [
      { label: "About $1,500", amount: 1500, re: /fifteen hundred|1,?500|around\s*\$?\s*1,?500/i },
      { label: "About $189", amount: 189, re: /\$\s*189|\b189\b/i },
      { label: "A few hundred", amount: 350, re: /few hundred|couple hundred|around\s*\$?\s*300|\$\s*300|\$\s*400/i },
      { label: "Under $200", amount: 150, re: /under\s*\$?\s*200|cheapest|smallest bill/i },
      { label: "$600–$2,500", amount: 1200, re: /\bthousand\b|\$\s*1,?000|\$\s*2,?000/i },
      { label: "Asked for a quote", amount: 0, re: /how much|what do you charge|what does it cost|price|cost to|quote|estimate|diagnostic first/i }
    ];
    for (var i = 0; i < rules.length; i++) {
      if (rules[i].re.test(text)) return rules[i];
    }
    return null;
  }

  function extractQualification(text, settings, focusText) {
    var q = emptyQualification();
    var job = detectJob(text);
    if (job) {
      q.jobCode = job.code;
      q.jobType = job.label;
      q.trade = job.trade;
      q.safety = !!job.safety;
    }
    q.urgency = detectUrgency(text, job);
    if ((job && job.emergency) || q.urgency === "Emergency") {
      q.urgency = "Emergency";
    }
    if (mentioned(text, "carbon monoxide") || mentioned(text, "co alarm") || mentioned(text, "smell gas") || mentioned(text, "gas smell") || mentioned(text, "smell of gas")) {
      q.safety = true;
    }
    var area = detectArea(focusText || "") || detectArea(text);
    if (area) {
      q.city = area.city;
      q.areaLabel = area.label;
      q.inServiceArea = cityAllowed(area.city, settings);
    }
    var budget = detectBudget(text);
    if (budget) {
      q.budget = budget.label;
      q.budgetAmount = budget.amount;
    }
    return q;
  }

  function matchPrice(q, settings) {
    var list = settings.priceList || [];
    for (var i = 0; i < list.length; i++) {
      var jobs = list[i].forJobs || [];
      if (jobs.indexOf(q.jobCode) !== -1) return list[i];
    }
    return null;
  }

  function estimateFor(q, settings) {
    var item = matchPrice(q, settings);
    var book = item ? Number(item.amount) || 0 : 0;
    var specific = q.budget === "About $1,500" || q.budget === "About $189";
    if (specific && q.budgetAmount > 0) return q.budgetAmount;
    return book || q.budgetAmount || 0;
  }

  function hoursFor(date, settings) {
    var key = DAY_KEYS[date.getDay()];
    var spec = (settings.hours && settings.hours[key]) || { open: "08:00", close: "17:00", closed: false };
    return {
      closed: !!spec.closed,
      open: spec.open || "08:00",
      close: spec.close || "17:00"
    };
  }

  function startOfDay(date) {
    var x = new Date(date);
    x.setHours(0, 0, 0, 0);
    return x;
  }

  function roundUp(date, step) {
    var x = new Date(date);
    x.setSeconds(0, 0);
    var mod = x.getMinutes() % step;
    if (mod !== 0) x.setMinutes(x.getMinutes() + (step - mod));
    return x;
  }

  function overlaps(aStart, aEnd, bStart, bEnd) {
    return aStart < bEnd && bStart < aEnd;
  }

  function techBusy(state, techId, start, end, ignoreJobId) {
    return state.jobs.some(function (job) {
      if (job.id === ignoreJobId) return false;
      if (job.techId !== techId || !job.start || !job.end) return false;
      if (job.stage !== "booked" && job.stage !== "done") return false;
      return overlaps(start, end, new Date(job.start), new Date(job.end));
    });
  }

  function pickTech(state, trade, emergency) {
    var techs = (state.settings.technicians || []).filter(function (tech) {
      return (tech.trades || []).indexOf(trade) !== -1;
    });
    if (!techs.length) techs = state.settings.technicians.slice();
    if (!techs.length) {
      return { id: "tech_unassigned", name: "Unassigned", trades: [], onCall: false };
    }
    if (emergency) {
      var onCall = techs.filter(function (tech) { return tech.onCall; });
      if (onCall.length) techs = onCall;
    }
    techs.sort(function (a, b) {
      return upcomingCount(state, a.id) - upcomingCount(state, b.id);
    });
    return techs[0];
  }

  function upcomingCount(state, techId) {
    var now = Date.now();
    return state.jobs.filter(function (job) {
      return job.techId === techId && job.stage === "booked" && job.start && new Date(job.start).getTime() >= now;
    }).length;
  }

  function findNextStart(state, tech, durationMin, emergency, ignoreJobId) {
    var duration = durationMin * 60000;
    var now = new Date();
    if (emergency) {
      var start = roundUp(new Date(now.getTime() + 20 * 60000), 15);
      for (var n = 0; n < 20; n++) {
        var end = new Date(start.getTime() + duration);
        if (!techBusy(state, tech.id, start, end, ignoreJobId)) return start;
        start = new Date(start.getTime() + 30 * 60000);
      }
    }
    for (var dayOffset = 0; dayOffset < 21; dayOffset++) {
      var day = startOfDay(now);
      day.setDate(day.getDate() + dayOffset);
      var spec = hoursFor(day, state.settings);
      if (spec.closed) continue;
      var openParts = spec.open.split(":").map(Number);
      var closeParts = spec.close.split(":").map(Number);
      var cursor = new Date(day);
      cursor.setHours(openParts[0], openParts[1], 0, 0);
      var close = new Date(day);
      close.setHours(closeParts[0], closeParts[1], 0, 0);
      if (dayOffset === 0 && cursor < now) cursor = roundUp(now, 30);
      while (cursor.getTime() + duration <= close.getTime()) {
        var windowEnd = new Date(cursor.getTime() + duration);
        if (!techBusy(state, tech.id, cursor, windowEnd, ignoreJobId)) return new Date(cursor);
        cursor = new Date(cursor.getTime() + 30 * 60000);
      }
    }
    var fallback = startOfDay(now);
    fallback.setDate(fallback.getDate() + 1);
    fallback.setHours(8, 0, 0, 0);
    return fallback;
  }

  function formatWindow(start, end) {
    var day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(start);
    var t1 = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(start);
    var t2 = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(end);
    return day + " · " + t1 + "–" + t2;
  }

  function hoursSummary(settings) {
    var labels = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };
    var open = [];
    var closed = [];
    Object.keys(labels).forEach(function (key) {
      var spec = settings.hours[key];
      if (!spec || spec.closed) closed.push(labels[key]);
      else open.push(labels[key] + " " + clockLabel(spec.open) + "–" + clockLabel(spec.close));
    });
    return "Hours: " + open.join(", ") + (closed.length ? ". Closed " + closed.join(", ") + "." : ".");
  }

  function clockLabel(value) {
    var parts = String(value || "00:00").split(":");
    var hour = Number(parts[0]);
    var minute = parts[1] || "00";
    var suffix = hour >= 12 ? "PM" : "AM";
    var h12 = hour % 12 || 12;
    return h12 + ":" + minute + " " + suffix;
  }

  function computeOffer(lead, state) {
    var q = lead.qualification;
    var trade = q.trade || "HVAC";
    var duration = lead.preferredDuration || (q.jobCode === "water-heater" ? 180 : 120);
    var tech = null;
    if (lead.preferredTech) {
      tech = (state.settings.technicians || []).find(function (item) { return item.name === lead.preferredTech; }) || null;
    }
    if (!tech) tech = pickTech(state, trade, !!lead.emergency);
    var start = lead.preferredStart ? new Date(lead.preferredStart) : findNextStart(state, tech, duration, !!lead.emergency, lead.jobId);
    var end = new Date(start.getTime() + duration * 60000);
    return {
      techId: tech.id,
      techName: tech.name,
      start: start.toISOString(),
      end: end.toISOString(),
      label: formatWindow(start, end)
    };
  }

  function affirms(text) {
    return /^(yes|yep|yeah|yup|ok|okay|sure|please|that works|sounds good|do it|fine|perfect|book it|book that)\b/i.test(String(text || "").trim());
  }

  function wantsBook(text) {
    return /\b(book|schedule|send someone|come out|dispatch)\b/i.test(String(text || ""));
  }

  function asksPrice(text) {
    return /how much|what do you charge|what does it cost|price|cost|quote|estimate/i.test(String(text || ""));
  }

  function asksHours(text) {
    return /\b(hours|open saturday|open sunday|are you open|what time|saturday|sunday)\b/i.test(String(text || ""));
  }

  function asksWho(text) {
    return /\b(who is this|who are you|is this a person|real person|human)\b/i.test(String(text || ""));
  }

  function priceSentence(q, settings) {
    var item = matchPrice(q, settings);
    if (!item) return "I’ll have the tech price the repair on site after a look.";
    return "Our book rate for " + item.name + " is " + item.price + ". " + item.note;
  }

  function jobPhrase(label) {
    var map = {
      "No heat": "the no-heat call",
      "No cooling": "the cooling call",
      "Burst pipe": "the burst pipe",
      "Maintenance tune-up": "a tune-up",
      "Water heater": "the water heater",
      "Roof leak": "the roof leak",
      "Electrical hazard": "the electrical hazard",
      "Electrical repair": "the electrical job",
      "Clogged drain": "the clogged drain",
      "Gas smell": "the gas call"
    };
    return map[label] || "this job";
  }

  function hoursAnswer(settings, text) {
    var pairs = [
      ["saturday", "sat", "Saturday"],
      ["sunday", "sun", "Sunday"],
      ["monday", "mon", "Monday"],
      ["tuesday", "tue", "Tuesday"],
      ["wednesday", "wed", "Wednesday"],
      ["thursday", "thu", "Thursday"],
      ["friday", "fri", "Friday"]
    ];
    var lower = String(text || "").toLowerCase();
    for (var i = 0; i < pairs.length; i++) {
      if (!mentioned(lower, pairs[i][0])) continue;
      var spec = settings.hours[pairs[i][1]];
      if (!spec || spec.closed) return pairs[i][2] + " we’re closed.";
      return pairs[i][2] + " we’re open " + clockLabel(spec.open) + " to " + clockLabel(spec.close) + ".";
    }
    return hoursSummary(settings);
  }

  function ensureJob(lead, state, stage) {
    var q = lead.qualification || emptyQualification();
    var existing = lead.jobId ? state.jobs.find(function (job) { return job.id === lead.jobId; }) : null;
    if (!existing) {
      existing = {
        id: uid("job"),
        leadId: lead.id,
        stage: stage,
        title: q.jobType || "Missed call",
        callerName: lead.callerName,
        callerPhone: lead.callerPhone,
        area: q.areaLabel || "",
        trade: q.trade || "",
        techId: "",
        techName: "",
        estimate: estimateFor(q, state.settings),
        emergency: !!lead.emergency,
        start: null,
        end: null,
        createdAt: lead.createdAt,
        updatedAt: new Date().toISOString()
      };
      state.jobs.push(existing);
      lead.jobId = existing.id;
    }
    existing.title = q.jobType || existing.title || "Missed call";
    existing.callerName = lead.callerName;
    existing.callerPhone = lead.callerPhone;
    existing.area = q.areaLabel || existing.area;
    existing.trade = q.trade || existing.trade;
    existing.emergency = !!lead.emergency;
    existing.estimate = estimateFor(q, state.settings) || existing.estimate || 0;
    existing.updatedAt = new Date().toISOString();
    var rank = { new: 0, qualified: 1, booked: 2, done: 3 };
    if (rank[stage] > rank[existing.stage] && existing.stage !== "done") existing.stage = stage;
    if (lead.offer) {
      existing.techId = lead.offer.techId;
      existing.techName = lead.offer.techName;
      existing.start = lead.offer.start;
      existing.end = lead.offer.end;
    }
    return existing;
  }

  function dropJob(lead, state) {
    if (!lead.jobId) return;
    state.jobs = state.jobs.filter(function (job) { return job.id !== lead.jobId; });
    lead.jobId = null;
  }

  function acceptBookRate(q, settings) {
    var item = matchPrice(q, settings);
    q.budget = item ? "Accepted " + item.price : "Accepted book rate";
    q.budgetAmount = item ? Number(item.amount) || 0 : 0;
  }

  function pushDesk(list, text) {
    list.push({ role: "desk", text: text });
  }

  function respond(lead, state) {
    var settings = state.settings;
    var customers = lead.messages.filter(function (message) { return message.role === "customer"; });
    var last = customers.length ? customers[customers.length - 1].text : "";
    var all = customers.map(function (message) { return message.text; }).join("\n");
    var q = customers.length ? extractQualification(all, settings, last) : emptyQualification();
    lead.qualification = q;
    lead.emergency = q.urgency === "Emergency" || q.jobCode === "burst-pipe" || q.jobCode === "gas" || q.jobCode === "electrical-hazard" || q.jobCode === "no-heat";
    if (q.safety) lead.emergency = true;

    var out = [];
    if (!customers.length) return out;

    var readyFields = !!(q.jobType && q.urgency && q.city && q.inServiceArea === true);
    if (readyFields && !q.budget && (affirms(last) || wantsBook(last)) && !lead.offer) {
      acceptBookRate(q, settings);
    }

    var complete = !!(q.jobType && q.urgency && q.city && q.inServiceArea === true && (q.budget || lead.emergency));

    if (lead.offer && (affirms(last) || wantsBook(last)) && lead.status !== "booked") {
      var bookedJob = bookLead(lead, state);
      lead.status = "booked";
      pushDesk(out, bookedSentence(lead, bookedJob));
      out.push({ role: "system", text: "Booked with " + bookedJob.techName + " · " + lead.offer.label + "." });
      return out;
    }

    if (lead.offer && /^(no|nope|not then|another time|different day)\b/i.test(last.trim())) {
      lead.offer = null;
      lead.status = lead.emergency ? "emergency" : "qualifying";
      pushDesk(out, "No problem. Tell me a day or a part of the day that works better and I’ll look again.");
      return out;
    }

    if (lead.status === "booked" && /thank/i.test(last)) {
      pushDesk(out, "You’re welcome. " + (lead.offer ? lead.offer.techName : settings.ownerName) + " has the visit. We’ll text when they’re about 30 minutes out.");
      return out;
    }

    if (lead.status === "booked") {
      pushDesk(out, "You’re already on the board for " + (lead.offer ? lead.offer.label : "that visit") + ". Tell me what changed and I’ll adjust it.");
      return out;
    }

    if (q.city && q.inServiceArea === false) {
      lead.status = "closed";
      lead.offer = null;
      dropJob(lead, state);
      pushDesk(out, q.city + " is outside the area " + settings.businessName + " covers right now (" + settings.serviceAreas.join(", ") + "). I won’t send a tech past that line. If the address is in one of those cities, reply with the city and I’ll reopen it.");
      return out;
    }

    if (lead.emergency && !lead.routedToOwner) {
      lead.routedToOwner = true;
      lead.status = "emergency";
      out.push({
        role: "system",
        text: "Emergency flagged. Routed to " + settings.ownerName + " at " + settings.ownerPhone + "."
      });
    }

    var bits = [];
    if (q.safety) {
      bits.push("If you smell gas, hear a CO alarm, or see fire, leave and call 911 before anything else.");
    } else if (lead.emergency && !customers.slice(0, -1).length) {
      bits.push("If you see fire or smell gas, call 911.");
    }
    if (asksWho(last)) {
      bits.push("This is the front desk at " + settings.businessName + ". " + settings.ownerName + " owns the shop, and I book from the same price list the crew uses.");
    }
    if (asksHours(last)) bits.push(hoursAnswer(settings, last));
    if (asksPrice(last)) bits.push(priceSentence(q, settings));

    if (!q.jobType) {
      bits.push("What should we send someone for — heat, cooling, plumbing, a roof, or electrical — and what’s going on?");
      lead.status = lead.emergency ? "emergency" : "qualifying";
      pushDesk(out, bits.join(" "));
      ensureJob(lead, state, "new");
      return out;
    }

    if (lead.emergency && !q.city) {
      bits.push("I’m treating this as an emergency and I’ve notified " + settings.ownerName + ". Which neighborhood should the on-call tech head to?");
      pushDesk(out, bits.join(" "));
      ensureJob(lead, state, "new");
      return out;
    }

    if (!q.urgency) {
      bits.push(q.jobType + " — got it. Is this an emergency, do you need someone today, or is this week all right?");
      lead.status = "qualifying";
      pushDesk(out, bits.join(" "));
      ensureJob(lead, state, "new");
      return out;
    }

    if (!q.city) {
      bits.push("Which city or neighborhood? We cover " + settings.serviceAreas.join(", ") + ".");
      lead.status = lead.emergency ? "emergency" : "qualifying";
      pushDesk(out, bits.join(" "));
      ensureJob(lead, state, "new");
      return out;
    }

    if (!q.budget && !lead.emergency) {
      var item = matchPrice(q, settings);
      var rate = item ? "The book rate for " + item.name + " is " + item.price + ". " + item.note + " " : "";
      if (asksPrice(last)) rate = "";
      bits.push(rate + "If that range works, say so. If you’d rather start with a look, tell me that too.");
      lead.status = "qualifying";
      pushDesk(out, bits.join(" "));
      ensureJob(lead, state, "new");
      return out;
    }

    if (!lead.offer) lead.offer = computeOffer(lead, state);
    lead.status = lead.emergency ? "emergency" : "qualified";
    var hold = "I can hold " + lead.offer.label + " for " + jobPhrase(q.jobType) + " with " + lead.offer.techName + ". Reply YES and I’ll put it on the board.";
    if (lead.emergency) {
      hold = settings.ownerName + " has this as an emergency. " + hold;
    }
    var bookNow = complete && wantsBook(last);
    if (bookNow) {
      var sameTurn = bookLead(lead, state);
      lead.status = "booked";
      bits.push("You’re booked for " + lead.offer.label + " with " + sameTurn.techName + ".");
      pushDesk(out, bits.join(" "));
      out.push({ role: "system", text: "Booked with " + sameTurn.techName + " · " + lead.offer.label + "." });
      return out;
    }
    bits.push(hold);
    pushDesk(out, bits.join(" "));
    ensureJob(lead, state, "qualified");
    return out;
  }

  function bookedSentence(lead, job) {
    var money = job.estimate ? " The visit is on the book at about $" + Number(job.estimate).toLocaleString("en-US") + "." : "";
    return "You’re booked for " + lead.offer.label + ". " + job.techName + " will text when they’re about 30 minutes out." + money;
  }

  function bookLead(lead, state) {
    if (!lead.offer) lead.offer = computeOffer(lead, state);
    var job = ensureJob(lead, state, "booked");
    job.stage = "booked";
    job.techId = lead.offer.techId;
    job.techName = lead.offer.techName;
    job.start = lead.offer.start;
    job.end = lead.offer.end;
    job.estimate = estimateFor(lead.qualification, state.settings);
    job.emergency = !!lead.emergency;
    job.updatedAt = new Date().toISOString();
    return job;
  }

  function addMessage(lead, role, text, at) {
    lead.messages.push({
      id: uid("msg"),
      role: role,
      text: text,
      at: at || new Date().toISOString()
    });
    lead.updatedAt = lead.messages[lead.messages.length - 1].at;
  }

  function createLead(scenario, createdAt) {
    return {
      id: uid("lead"),
      callerName: scenario.callerName,
      callerPhone: scenario.callerPhone,
      createdAt: createdAt,
      updatedAt: createdAt,
      status: "waiting",
      emergency: false,
      routedToOwner: false,
      jobId: null,
      offer: null,
      preferredStart: scenario.preferredStart || null,
      preferredTech: scenario.preferredTech || "",
      preferredDuration: scenario.preferredDuration || 0,
      qualification: emptyQualification(),
      messages: [],
      voicemailSeconds: scenario.voicemailSeconds || 0,
      sample: true
    };
  }

  function missedCallText(scenario) {
    if (scenario.voicemail) {
      return "Missed call · " + scenario.callerPhone + " · " + (scenario.voicemailSeconds || 18) + "s voicemail: “" + scenario.voicemail + "”";
    }
    return "Missed call · " + scenario.callerPhone + " · hung up before the beep.";
  }

  function openLeadFromCall(state, scenario, at) {
    var createdAt = at || scenario.createdAt || new Date().toISOString();
    var lead = createLead(scenario, createdAt);
    state.leads.unshift(lead);
    addMessage(lead, "system", missedCallText(scenario), createdAt);
    addMessage(lead, "desk", renderTemplate(state.settings, lead), createdAt);
    ensureJob(lead, state, "new");
    return lead;
  }

  function takeCustomerLine(state, lead, line, at) {
    addMessage(lead, "customer", line, at);
    respond(lead, state).forEach(function (message) {
      addMessage(lead, message.role, message.text, at);
    });
    return lead;
  }

  function playScenario(state, scenario) {
    var createdAt = scenario.createdAt || new Date().toISOString();
    var clock = new Date(createdAt).getTime();
    function stamp() {
      clock += 35000;
      return new Date(clock).toISOString();
    }
    var lead = openLeadFromCall(state, scenario, stamp());
    (scenario.lines || []).forEach(function (line) {
      takeCustomerLine(state, lead, line, stamp());
    });
    return lead;
  }

  function atWeekday(dow, hours, minutes) {
    var now = new Date();
    var mondayOffset = (now.getDay() + 6) % 7;
    var day = startOfDay(now);
    day.setDate(day.getDate() - mondayOffset + dow);
    day.setHours(hours, minutes, 0, 0);
    return day.toISOString();
  }

  function createSeed() {
    var settings = defaultSettings();
    var state = { version: 1, sample: true, settings: settings, leads: [], jobs: [], simCursor: 0 };
    var scenarios = [
      {
        callerName: "Hannah Peck",
        callerPhone: "(503) 555-0144",
        voicemail: "Kitchen sink won’t drain. It’s not a flood, just standing water.",
        voicemailSeconds: 11,
        createdAt: atWeekday(0, 8, 5),
        preferredStart: atWeekday(0, 9, 0),
        preferredTech: "Priya Shah",
        lines: [
          "Kitchen sink is backed up. Water sits in the basin.",
          "Portland, Foster-Powell. This week is ok.",
          "A few hundred is fine.",
          "Yes, book it."
        ]
      },
      {
        callerName: "Andre Cole",
        callerPhone: "(503) 555-0162",
        voicemail: "Looking for a furnace tune-up before it really gets cold.",
        voicemailSeconds: 9,
        createdAt: atWeekday(1, 7, 40),
        preferredStart: atWeekday(1, 9, 0),
        preferredTech: "Jordan Hale",
        lines: [
          "Can I get a furnace tune-up before it gets colder?",
          "Beaverton. This morning works if you have a window.",
          "The $189 tune-up is what we want.",
          "Yes."
        ]
      },
      {
        callerName: "Renee Cho",
        callerPhone: "(503) 555-0119",
        voicemail: "The panel started buzzing and an outlet sparked.",
        voicemailSeconds: 8,
        createdAt: atWeekday(2, 9, 10),
        preferredStart: atWeekday(2, 10, 30),
        preferredTech: "Sam Ortiz",
        lines: [
          "Our panel is buzzing and an outlet sparked in the kitchen.",
          "Milwaukie. This is today — it just happened.",
          "Yes, book the emergency visit."
        ]
      },
      {
        callerName: "Chris Dalton",
        callerPhone: "(503) 555-0177",
        voicemail: "Pipe burst in the basement. Water everywhere.",
        voicemailSeconds: 14,
        createdAt: atWeekday(3, 13, 5),
        preferredStart: atWeekday(3, 15, 0),
        preferredTech: "Priya Shah",
        preferredDuration: 120,
        lines: [
          "There's a burst pipe in the basement and water everywhere. We can't shut it off.",
          "Alberta, right now.",
          "Yes please send someone."
        ]
      },
      {
        callerName: "Elena Vasquez",
        callerPhone: "(503) 555-0133",
        voicemail: "No hot water since last night. The tank is leaking a little.",
        voicemailSeconds: 16,
        createdAt: atWeekday(3, 16, 20),
        preferredStart: atWeekday(4, 8, 0),
        preferredTech: "Priya Shah",
        preferredDuration: 180,
        lines: [
          "Hi, my water heater is leaking and we have no hot water.",
          "It's not flooding, but we need it this week. We're in Sellwood.",
          "We were hoping to stay around fifteen hundred if it's a replacement.",
          "Yes, that works."
        ]
      },
      {
        callerName: "Simone Park",
        callerPhone: "(503) 555-0188",
        voicemail: "Dryer breaker keeps tripping. We need a dedicated circuit.",
        voicemailSeconds: 12,
        createdAt: atWeekday(3, 17, 10),
        preferredStart: atWeekday(5, 9, 0),
        preferredTech: "Sam Ortiz",
        lines: [
          "The breaker trips every time the dryer starts. We need a dedicated circuit.",
          "Gresham. Saturday morning works if you're open.",
          "We expect the diagnostic first.",
          "Yes, book it."
        ]
      },
      {
        callerName: "Noah Briggs",
        callerPhone: "(503) 555-0128",
        voicemail: "Stain on the ceiling after the wind. I think the roof is leaking.",
        voicemailSeconds: 13,
        createdAt: atWeekday(3, 11, 15),
        preferredStart: atWeekday(4, 13, 0),
        preferredTech: "Luis Ortega",
        lines: [
          "We have a ceiling stain and I think the roof is leaking.",
          "Lake Oswego. It can wait until this week.",
          "How much is a visit?"
        ]
      },
      {
        callerName: "Dana Iqbal",
        callerPhone: "(503) 555-0151",
        voicemail: "AC is running but the house is not cooling.",
        voicemailSeconds: 10,
        createdAt: atWeekday(3, 12, 5),
        preferredStart: atWeekday(4, 10, 30),
        preferredTech: "Jordan Hale",
        lines: [
          "The AC is not cooling. The house is warm but it's not an emergency.",
          "Tigard. Tomorrow morning works.",
          "How much to come look?"
        ]
      },
      {
        callerName: "Owen Blake",
        callerPhone: "(360) 555-0104",
        voicemail: "Do you all come to Vancouver for a water heater?",
        voicemailSeconds: 7,
        createdAt: atWeekday(2, 15, 40),
        lines: [
          "Do you service water heaters?",
          "We're in Vancouver.",
          "How soon can you come? It's not an emergency."
        ]
      },
      {
        callerName: "Marcus Hale",
        callerPhone: "(503) 555-0190",
        voicemail: "",
        createdAt: new Date(Date.now() - 8 * 60000).toISOString(),
        lines: []
      }
    ];

    scenarios.forEach(function (scenario) { playScenario(state, scenario); });

    function byName(name) {
      return state.leads.find(function (lead) { return lead.callerName === name; });
    }
    ["Hannah Peck", "Andre Cole", "Renee Cho"].forEach(function (name) {
      var lead = byName(name);
      var job = state.jobs.find(function (item) { return item.id === lead.jobId; });
      if (job) job.stage = "done";
    });
    state.leads.forEach(function (lead) {
      if (lead.messages.length) lead.updatedAt = lead.messages[lead.messages.length - 1].at;
    });
    return state;
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createSeed();
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.settings || !Array.isArray(parsed.leads) || !Array.isArray(parsed.jobs)) return createSeed();
      parsed.sample = true;
      return parsed;
    } catch (error) {
      return createSeed();
    }
  }

  function saveState(state) {
    var copy = {
      version: 1,
      sample: true,
      settings: state.settings,
      leads: state.leads,
      jobs: state.jobs,
      simCursor: state.simCursor || 0
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(copy));
  }

  function moveJob(state, jobId, stage) {
    var job = state.jobs.find(function (item) { return item.id === jobId; });
    if (!job) return null;
    var lead = state.leads.find(function (item) { return item.id === job.leadId; });
    if (stage === "booked" && !job.start && lead) {
      if (!lead.offer) lead.offer = computeOffer(lead, state);
      job.techId = lead.offer.techId;
      job.techName = lead.offer.techName;
      job.start = lead.offer.start;
      job.end = lead.offer.end;
      lead.status = "booked";
    }
    if (stage === "done" && lead) lead.status = "booked";
    if (stage === "qualified" && lead && lead.status === "waiting") lead.status = "qualified";
    job.stage = stage;
    job.updatedAt = new Date().toISOString();
    return job;
  }

  function kpis(state) {
    var booked = state.jobs.filter(function (job) { return job.stage === "booked" || job.stage === "done"; });
    var revenue = booked.reduce(function (sum, job) { return sum + (Number(job.estimate) || 0); }, 0);
    return {
      callsCaught: state.leads.length,
      jobsBooked: booked.length,
      revenue: revenue,
      emergencies: state.leads.filter(function (lead) { return lead.emergency && lead.routedToOwner; }).length,
      pipeline: STAGES.map(function (stage) {
        return {
          id: stage.id,
          label: stage.label,
          count: state.jobs.filter(function (job) { return job.stage === stage.id; }).length
        };
      })
    };
  }

  function validateSettings(input) {
    var errors = [];
    if (!String(input.businessName || "").trim()) errors.push("Business name is required.");
    if (!String(input.ownerName || "").trim()) errors.push("Owner name is required.");
    if (!String(input.textTemplate || "").trim()) errors.push("The text-back template can’t be empty.");
    if (!input.serviceAreas || !input.serviceAreas.length) errors.push("Add at least one city in the service area.");
    DAY_KEYS.forEach(function (key) {
      var spec = input.hours[key];
      if (!spec || spec.closed) return;
      if (!spec.open || !spec.close || spec.open >= spec.close) {
        var dayName = { sun: "Sunday", mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday" }[key] || key;
        errors.push(dayName + " needs a close time after the open time.");
      }
    });
    (input.priceList || []).forEach(function (item, index) {
      if (!String(item.name || "").trim() || !String(item.price || "").trim()) {
        errors.push("Price row " + (index + 1) + " needs a name and a price.");
      }
    });
    (input.technicians || []).forEach(function (tech, index) {
      if (!String(tech.name || "").trim()) errors.push("Technician " + (index + 1) + " needs a name.");
      if (!tech.trades || !tech.trades.length) errors.push(tech.name || "Technician " + (index + 1) + " needs a trade.");
    });
    return errors;
  }

  var SIM_POOL = [
    {
      callerName: "Helen Cho",
      callerPhone: "(503) 555-0166",
      voicemail: "Furnace died. The house is getting cold.",
      voicemailSeconds: 9,
      lines: [
        "Our furnace died and there is no heat. It feels like it is freezing in here.",
        "We are in Hawthorne. Can someone come tonight?",
        "Yes, send them."
      ]
    },
    {
      callerName: "Pete Alvarez",
      callerPhone: "(503) 555-0102",
      voicemail: "Checking whether you come down to Salem for a clogged toilet.",
      voicemailSeconds: 8,
      lines: [
        "Toilet is clogged and nothing is moving.",
        "We're in Salem. How much to come out?"
      ]
    },
    {
      callerName: "Grace Kim",
      callerPhone: "(503) 555-0141",
      voicemail: "Shingles lifted in the wind. Water is staining the bedroom ceiling.",
      voicemailSeconds: 12,
      lines: [
        "The roof is leaking into an upstairs bedroom after the wind.",
        "Woodstock in Portland. This week is fine if you can look soon.",
        "What does an inspection cost?",
        "Yes, book that."
      ]
    },
    {
      callerName: "Ivan Moss",
      callerPhone: "(503) 555-0170",
      voicemail: "Outlet in the garage sparked when I plugged in a charger.",
      voicemailSeconds: 10,
      lines: [
        "An outlet sparked in the garage. There was a small burning smell but no smoke now.",
        "Beaverton, and I need someone today.",
        "Yes please book it."
      ]
    },
    {
      callerName: "Lila Berg",
      callerPhone: "(503) 555-0122",
      voicemail: "Wanted your Saturday hours and a tune-up if you have one.",
      voicemailSeconds: 11,
      lines: [
        "Are you open Saturday for a furnace tune-up?",
        "Tigard. Next week is fine, no rush.",
        "The tune-up price is fine if it's the $189 one.",
        "Yes."
      ]
    },
    {
      callerName: "Ruth Adelman",
      callerPhone: "(503) 555-0181",
      voicemail: "I smell gas by the furnace. We stepped outside.",
      voicemailSeconds: 6,
      lines: [
        "We smell gas near the furnace. We are outside on the porch.",
        "Sellwood. Right now.",
        "Yes, please dispatch."
      ]
    }
  ];

  function nextSimulation(state) {
    var scenario = clone(SIM_POOL[state.simCursor % SIM_POOL.length]);
    state.simCursor = (state.simCursor || 0) + 1;
    scenario.createdAt = new Date().toISOString();
    var base = scenario.callerName;
    var taken = {};
    state.leads.forEach(function (lead) { taken[lead.callerName] = true; });
    if (taken[scenario.callerName]) {
      var n = 2;
      while (taken[base + " " + n]) n += 1;
      scenario.callerName = base + " " + n;
    }
    return scenario;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    STAGES: STAGES,
    DAY_KEYS: DAY_KEYS,
    createSeed: createSeed,
    loadState: loadState,
    saveState: saveState,
    respond: respond,
    playScenario: playScenario,
    openLeadFromCall: openLeadFromCall,
    takeCustomerLine: takeCustomerLine,
    moveJob: moveJob,
    kpis: kpis,
    validateSettings: validateSettings,
    renderTemplate: renderTemplate,
    nextSimulation: nextSimulation,
    formatWindow: formatWindow,
    hoursSummary: hoursSummary,
    estimateFor: estimateFor,
    extractQualification: extractQualification,
    defaultSettings: defaultSettings,
    addMessage: addMessage,
    ensureJob: ensureJob
  };
});
