/* ============================================================
   Winter in Sichuan — app logic (vanilla JS, no build step)
   ============================================================ */
(function () {
  "use strict";
  var T = window.TRIP;
  var view = document.getElementById("view");
  var cdTimer = null;
  var toastTimer = null;
  var lastFocus = null;

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function byId(id) { return T.travellers.find(function (t) { return t.id === id; }); }
  function docHref(name) { return "documents/" + encodeURIComponent(name); }
  function money(v) {
    if (v == null) return null;
    return v.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function parseDate(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function fmtDate(s) { var d = parseDate(s); return DOW[d.getDay()] + ", " + d.getDate() + " " + MONTHS[d.getMonth()]; }
  function fmtDateLong(s) { var d = parseDate(s); return DOW[d.getDay()] + " \u00b7 " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear(); }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  /* ---------------- icons ---------------- */
  var IC = {
    plane: '<path d="M10 21l2-5 7 3V5l-7 3-2-5"/>',
    car: '<path d="M5 13l1.5-4.5A2 2 0 0 1 8.4 7h7.2a2 2 0 0 1 1.9 1.5L19 13"/><rect x="3" y="13" width="18" height="5" rx="1"/><circle cx="7.5" cy="18.5" r="1"/><circle cx="16.5" cy="18.5" r="1"/>',
    bus: '<rect x="4" y="4" width="16" height="13" rx="2"/><path d="M4 11h16M8 17v2M16 17v2"/><circle cx="8" cy="14" r=".6"/><circle cx="16" cy="14" r=".6"/>',
    train: '<rect x="6" y="4" width="12" height="12" rx="3"/><path d="M6 11h12M9 20l-2 2M15 20l2 2"/><circle cx="9" cy="14" r=".6"/><circle cx="15" cy="14" r=".6"/>',
    bed: '<path d="M3 18V8M3 12h12a4 4 0 0 1 4 4v2M3 18h18"/><path d="M6 12V9h4v3"/>',
    food: '<path d="M5 3v8M8 3v8M6.5 11v10M8 3a2 2 0 0 1-3 2M17 3c-2 0-3 2-3 5s1 3 3 3v10"/>',
    camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13" r="3.2"/><path d="M8 7l1.5-2h5L16 7"/>',
    panda: '<circle cx="12" cy="13" r="7"/><circle cx="7" cy="6.5" r="2"/><circle cx="17" cy="6.5" r="2"/><circle cx="9.5" cy="12" r="1"/><circle cx="14.5" cy="12" r="1"/>',
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    nav: '<path d="M3 11l18-8-8 18-2-8-8-2z"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'
  };
  function svg(name, cls) {
    return '<svg viewBox="0 0 24 24" class="' + (cls || "ic") + '" aria-hidden="true">' + (IC[name] || "") + "</svg>";
  }

  /* ---------------- toast & clipboard ---------------- */
  var toastEl = document.getElementById("toast");
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastEl.style.animation = "none";
    void toastEl.offsetWidth;
    toastEl.style.animation = "";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 1900);
  }
  function copyText(text, label) {
    var done = function () { showToast((label || "Copied") + " copied"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else { fallback(); }
    function fallback() {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        done();
      } catch (e) {
        showToast("Couldn\u2019t copy");
      }
    }
  }

  /* ---------------- document sheet ---------------- */
  var sheet = document.getElementById("sheet");
  var sheetTitle = document.getElementById("sheet-title");
  var sheetBody = document.getElementById("sheet-body");
  function openDoc(name, title, trigger) {
    lastFocus = trigger || document.activeElement;
    sheetTitle.textContent = title || name;
    var href = docHref(name);
    var isImg = /\.(jpe?g|png|gif|webp)$/i.test(name);
    var inner;
    if (isImg) {
      inner = '<img src="' + href + '" alt="' + esc(title || name) + '" />';
    } else {
      inner = '<iframe src="' + href + '" title="' + esc(title || name) + '"></iframe>';
    }
    inner += '<div class="sheet-foot">' +
      '<a href="' + href + '" target="_blank" rel="noopener">Open original file \u2197</a></div>';
    sheetBody.innerHTML = inner;
    sheet.hidden = false;
    document.body.style.overflow = "hidden";
    var closeBtn = sheet.querySelector(".sheet-x");
    if (closeBtn) closeBtn.focus();
  }
  function closeDoc() {
    if (sheet.hidden) return;
    sheet.hidden = true;
    sheetBody.innerHTML = "";
    document.body.style.overflow = "";
    if (lastFocus && typeof lastFocus.focus === "function") {
      try { lastFocus.focus(); } catch (e) {}
    }
    lastFocus = null;
  }
  sheet.addEventListener("click", function (e) {
    if (e.target.hasAttribute("data-close")) closeDoc();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !sheet.hidden) closeDoc();
  });

  /* ---------------- trip position ---------------- */
  function tripPosition() {
    var today = todayISO();
    var start = T.meta.startDate, end = T.meta.endDate;
    if (today < start) {
      var parts = today.split("-");
      var ms = parseDate(start) - new Date(+parts[0], +parts[1] - 1, +parts[2]);
      var days = Math.round(ms / 86400000);
      return { phase: "before", daysToGo: days };
    }
    if (today > end) return { phase: "after" };
    var idx = T.itinerary.findIndex(function (d) { return d.date === today; });
    return { phase: "during", dayNumber: idx >= 0 ? idx + 1 : null, dayIndex: idx };
  }
  function nextActivity() {
    var today = todayISO();
    var nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    for (var i = 0; i < T.itinerary.length; i++) {
      var day = T.itinerary[i];
      if (day.date < today) continue;
      for (var j = 0; j < day.items.length; j++) {
        var it = day.items[j];
        var m = /^(\d{1,2}):(\d{2})$/.exec(it.time);
        if (day.date === today && m) {
          var min = +m[1] * 60 + +m[2];
          if (min < nowMin) continue;
        }
        return { day: day, item: it };
      }
    }
    return null;
  }
  function countdownMarkup() {
    var pos = tripPosition();
    if (pos.phase === "before") {
      var diff = Math.max(0, new Date(T.meta.departureDateTime) - new Date());
      return '<p class="countdown" id="cd-live-wrap">' +
        (diff >= 86400000 ? cell(Math.floor(diff / 86400000), "days") : "") +
        cell(Math.floor((diff % 86400000) / 3600000), "hours") +
        cell(Math.floor((diff % 3600000) / 60000), "min") +
        "<em>until departure from Kuala Lumpur</em></p>";
    }
    if (pos.phase === "during") {
      return '<p class="cd-live" id="cd-live-wrap"><span class="live-dot" aria-hidden="true"></span><span>You\u2019re on <b>day ' + pos.dayNumber + " of " + T.itinerary.length + "</b> \u2014 " +
        esc(T.itinerary[pos.dayIndex].title) + ".</span></p>";
    }
    return '<p class="cd-live" id="cd-live-wrap"><span>Trip complete. Welcome home.</span></p>';
  }

  /* ---------------- HOME ---------------- */
  function renderHome() {
    var next = nextActivity();
    var words = T.meta.title.split(" ");
    var last = words.pop();

    view.innerHTML =
      '<header class="hero">' +
        '<p class="dates">' + shortDate(T.meta.startDate) + " \u2013 " + shortDate(T.meta.endDate) + " " + parseDate(T.meta.endDate).getFullYear() + "</p>" +
        "<h1><span>" + esc(words.join(" ")) + " </span><span>" + esc(last) + "</span></h1>" +
        '<p class="sub">' + esc(T.meta.subtitle) + "</p>" +
        '<p class="byline">' + T.meta.travellersCount + " travellers, with " + esc(T.meta.agency) + "</p>" +
        countdownMarkup() +
      "</header>" +

      (next ? nextBlock(next) : "") +

      '<section class="block"><dl class="figures">' +
        figure(T.itinerary.length, "days") +
        figure(totalNights(), "nights") +
        figure(T.hotels.length, "hotels") +
        figure(T.meta.destinations.length, "destinations") +
      "</dl></section>" +

      entry("itinerary", "Itinerary", T.itinerary.length + " days, day by day") +
      entry("wallet", "Booking wallet", walletCount() + " bookings and tickets") +
      entry("expenses", "Expenses", T.meta.homeCurrency + " " + money(confirmedPerPerson()) + " per person, confirmed") +

      '<section class="block"><h2>The route, day by day</h2><ol class="days">' +
        T.itinerary.map(function (d) {
          return '<li><a href="#/itinerary?day=' + d.day + '"><time datetime="' + d.date + '">' + shortDate(d.date) +
            "</time><span>" + esc(d.title) + '</span><em aria-hidden="true">\u2192</em></a></li>';
        }).join("") +
      "</ol></section>" +

      '<section class="block"><h2>Before you go</h2><ul class="notes">' +
        T.reminders.map(function (r) { return "<li>" + esc(r.text) + "</li>"; }).join("") +
      "</ul></section>" +

      foot();

    clearInterval(cdTimer);
    cdTimer = setInterval(function () {
      var el = document.getElementById("cd-live-wrap");
      if (!el) { clearInterval(cdTimer); return; }
      el.outerHTML = countdownMarkup();
    }, 30000);
  }
  function nextBlock(next) {
    var it = next.item;
    var f = it.ref && it.ref.kind === "flight" && /^Depart/.test(it.title) &&
      T.flights.find(function (x) { return x.id === it.ref.id; });
    var route = f
      ? '<span class="route">' +
          '<span class="pt"><span class="code">' + esc(f.depCode) + '</span><span class="time">' + esc(f.depTime) + "</span></span>" +
          '<span class="leg" aria-hidden="true"></span>' +
          '<span class="pt pt-r"><span class="code">' + esc(f.arrCode) + '</span><span class="time">' + esc(f.arrTime) + "</span></span>" +
        "</span>"
      : "";
    return '<section class="block"><h2>Next up</h2>' +
      '<a class="next" href="#/itinerary?day=' + next.day.day + '">' + route +
      '<span class="t">' + esc(it.title) + "</span>" +
      (it.detail ? '<span class="d">' + esc(it.detail) + "</span>" : "") +
      '<span class="when">Day ' + next.day.day + " \u00b7 " + fmtDate(next.day.date) + " \u00b7 " + esc(it.time) + "</span></a></section>";
  }
  function shortDate(s) { var d = parseDate(s); return d.getDate() + " " + MONTHS[d.getMonth()]; }
  function cell(n, lab) { return "<span><b>" + n + "</b>" + lab + "</span>"; }
  function figure(n, lab) { return "<div><dt>" + n + "</dt><dd>" + lab + "</dd></div>"; }
  function entry(route, label, sub) {
    return '<a class="entry" href="#/' + route + '"><span><strong>' + label + "</strong><small>" + sub + '</small></span><i aria-hidden="true">\u2192</i></a>';
  }
  function totalNights() { return T.hotels.reduce(function (s, hh) { return s + hh.nights; }, 0); }
  function walletCount() {
    return T.flights.length / 2 + T.trains.length + T.transfers.length + T.shuttles.length + T.hotels.length + T.attractions.length;
  }

  /* ---------------- ITINERARY ---------------- */
  function renderItinerary(params) {
    var activeDay = params && params.day ? +params.day : currentOrFirstDay();
    var chips = T.itinerary.map(function (d) {
      var isAct = d.day === activeDay;
      return '<a class="day-chip' + (isAct ? " active" : "") + '" href="#/itinerary?day=' + d.day + '"' + (isAct ? ' aria-current="true"' : "") + ">" +
        '<div class="dn">Day ' + d.day + '</div><div class="dd">' + parseDate(d.date).getDate() + "</div></a>";
    }).join("");

    var day = T.itinerary.find(function (d) { return d.day === activeDay; }) || T.itinerary[0];

    var items = day.items.map(function (it) {
      var cat = it.type;
      var ref = it.ref ? refExtra(it.ref) : "";
      var hasExtra = !!ref;
      return '<div class="tl-item">' +
        '<div class="tl-card tl-cat-' + esc(cat) + (hasExtra ? " has" : "") + '" data-exp="' + (hasExtra ? 1 : 0) + '">' +
          '<button type="button" class="tl-main" ' + (hasExtra ? 'data-toggle aria-expanded="false"' : "disabled") + ">" +
            '<div class="tl-time">' + esc(it.time) + "</div>" +
            '<div class="tl-body"><div class="tt">' + esc(it.title) + "</div>" +
              (it.detail ? '<div class="td">' + esc(it.detail) + "</div>" : "") +
              '<div class="tl-badge-row">' + catBadge(cat) + "</div>" +
            "</div>" +
            (hasExtra ? '<span class="tl-expand" aria-hidden="true">' + svg("chevron", "") + "</span>" : "") +
          "</button>" +
          (hasExtra ? '<div class="tl-extra"><div class="tl-extra-in">' + ref + "</div></div>" : "") +
        "</div></div>";
    }).join("");

    var notes = day.notes && day.notes.length
      ? '<div class="notes-box"><div class="nt">Notes</div><ul>' +
        day.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul></div>"
      : "";

    view.innerHTML =
      '<div class="page-head"><div class="eyebrow">Itinerary</div><h1>' + esc(T.meta.title) + "</h1>" +
      "<p>" + fmtDateLong(T.meta.startDate) + " \u2192 " + fmtDateLong(T.meta.endDate) + "</p></div>" +
      '<div class="day-nav" role="tablist" aria-label="Trip days">' + chips + "</div>" +
      '<div class="day-block">' +
        '<div class="day-title"><span class="dayn">Day ' + day.day + '</span><h2>' + esc(day.title) + "</h2></div>" +
        '<div class="day-date">' + fmtDateLong(day.date) + ' \u00b7 <span class="muted">Base: ' + esc(day.base) + "</span></div>" +
        '<div class="timeline">' + items + "</div>" +
        notes +
      "</div>" + foot();
  }
  function currentOrFirstDay() {
    var pos = tripPosition();
    if (pos.phase === "during" && pos.dayNumber) return pos.dayNumber;
    return 1;
  }
  function catBadge(cat) {
    var labels = { transport: "Transport", hotel: "Accommodation", sight: "Sightseeing", meal: "Meal", flight: "Flight", train: "Train" };
    return '<span class="badge b-' + esc(cat) + '">' + esc(labels[cat] || cat) + "</span>";
  }
  function refExtra(ref) {
    if (ref.kind === "flight") return flightMini(T.flights.find(function (f) { return f.id === ref.id; }));
    if (ref.kind === "train") return trainMini(T.trains.find(function (t) { return t.id === ref.id; }));
    if (ref.kind === "hotel") return hotelMini(T.hotels.find(function (hh) { return hh.id === ref.id; }));
    if (ref.kind === "transfer") return transferMini(T.transfers.find(function (t) { return t.id === ref.id; }));
    if (ref.kind === "shuttle") return shuttleMini(T.shuttles.find(function (s) { return s.id === ref.id; }));
    if (ref.kind === "attraction") return attractionMini(T.attractions.find(function (a) { return a.id === ref.id; }));
    return "";
  }
  function miniLine(k, v) { return '<div class="info-line"><div class="il-k">' + esc(k) + '</div><div class="il-v">' + v + "</div></div>"; }
  function docChips() { return ""; }
  function copyBtn(val, label, display) {
    return '<button type="button" class="copy-inline" data-copy="' + esc(val) + '" data-copy-label="' + esc(label) + '" title="Copy ' + esc(label) + '">' +
      "<span>" + display + "</span>" + svg("copy", "ic") + "</button>";
  }
  function flightMini(f) {
    if (!f) return "";
    return miniLine("Service", esc(f.airline) + " " + esc(f.flightNo)) +
      miniLine("Route", esc(f.depCode) + " " + esc(f.depTime) + " \u2192 " + esc(f.arrCode) + " " + esc(f.arrTime) + ' <span class="muted">(' + esc(f.duration) + ")</span>") +
      '<div class="tl-actions">' + docChips([f.doc], f.airline + " " + f.flightNo) +
      '<a class="doc-link" href="#/wallet?seg=flights">Open in wallet \u2192</a></div>';
  }
  function trainMini(t) {
    if (!t) return "";
    return miniLine("Service", esc(t.trainNo)) +
      miniLine("Route", esc(t.fromName) + " " + esc(t.depTime) + " \u2192 " + esc(t.toName) + " " + esc(t.arrTime)) +
      miniLine("Gate", esc(t.gate)) +
      '<div class="tl-actions">' + docChips(t.docs, t.trainNo) +
      '<a class="doc-link" href="#/wallet?seg=trains">Open in wallet \u2192</a></div>';
  }
  function hotelMini(hh) {
    if (!hh) return "";
    return miniLine("Property", esc(hh.name)) +
      miniLine("Stay", fmtDate(hh.checkIn) + " \u2192 " + fmtDate(hh.checkOut) + " \u00b7 " + hh.nights + "N") +
      miniLine("Address", copyBtn(hh.addressEn, "Address", esc(hh.addressEn))) +
      '<div class="tl-actions">' + navBtn(hh.addressEn) +
      '<a class="doc-link" href="#/wallet?seg=hotels">Open in wallet \u2192</a></div>';
  }
  function transferMini(t) {
    if (!t) return "";
    return miniLine("Service", esc(t.type)) +
      miniLine("Route", esc(t.summary)) +
      miniLine("Vehicle", esc(t.car)) +
      '<div class="tl-actions">' + docChips([t.doc], t.type) +
      '<a class="doc-link" href="#/wallet?seg=transfers">Open in wallet \u2192</a></div>';
  }
  function shuttleMini(s) {
    if (!s) return "";
    return miniLine("Service", esc(s.summary)) +
      miniLine("Departs", esc(s.time) + " \u00b7 " + fmtDate(s.date)) +
      '<div class="tl-actions">' + docChips([s.doc], "Shuttle") +
      '<a class="doc-link" href="#/wallet?seg=transfers">Open in wallet \u2192</a></div>';
  }
  function attractionMini(a) {
    if (!a) return "";
    return miniLine("Venue", esc(a.name)) +
      miniLine("When", fmtDate(a.date) + (a.timeSlot ? " \u00b7 " + esc(a.timeSlot) : "")) +
      miniLine("Tickets", esc(a.tickets)) +
      '<div class="tl-actions">' + docChips(a.docs, a.name) +
      '<a class="doc-link" href="#/wallet?seg=attractions">Open in wallet \u2192</a></div>';
  }
  function navBtn(address) {
    return '<a class="nav-btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(address) + '">' + svg("nav", "") + "<span>Navigate</span></a>";
  }

  /* ---------------- WALLET ---------------- */
  var WSEGS = [
    { id: "flights", label: "Flights" },
    { id: "trains", label: "Trains" },
    { id: "hotels", label: "Hotels" },
    { id: "transfers", label: "Transfers" },
    { id: "attractions", label: "Attractions" }
  ];
  function renderWallet(params) {
    var seg = (params && params.seg) || "flights";
    var segBar = WSEGS.map(function (s) {
      var act = s.id === seg;
      return '<button type="button" data-seg="' + s.id + '" class="' + (act ? "active" : "") + '" aria-pressed="' + act + '">' + s.label + "</button>";
    }).join("");
    var body = "";
    if (seg === "flights") body = T.flights.map(walletFlight).join("");
    else if (seg === "trains") body = T.trains.map(walletTrain).join("");
    else if (seg === "hotels") body = T.hotels.map(walletHotel).join("");
    else if (seg === "transfers") body = T.transfers.map(walletTransfer).join("") + T.shuttles.map(walletShuttle).join("");
    else if (seg === "attractions") body = T.attractions.map(walletAttraction).join("");
    if (!body) body = '<div class="empty">Nothing here yet.</div>';

    view.innerHTML =
      '<div class="page-head"><div class="eyebrow">Booking wallet</div><h1>All bookings</h1>' +
      "<p>Bookings grouped by type. Tickets and booking codes are not on this page.</p></div>" +
      '<div class="seg" role="group" aria-label="Booking categories">' + segBar + "</div>" + body + foot();
  }
  function walletFlight(f) {
    return '<div class="card wcard">' +
      '<div class="wc-top"><div><div class="t">' + esc(f.airline) + " " + esc(f.flightNo) + "</div>" +
        '<div class="s">' + esc(f.direction) + " \u00b7 " + fmtDate(f.date) + "</div></div>" +
        catBadge("flight") + "</div>" +
      '<div class="wc-route">' +
        '<div class="wc-pt"><div class="tm">' + esc(f.depTime) + '</div><div class="pl">' + esc(f.depCode) + " \u00b7 " + esc(f.depTerminal) + "</div></div>" +
        '<div class="wc-arrow"><div class="wc-track" aria-hidden="true"></div><div class="dur">' + esc(f.duration) + "</div></div>" +
        '<div class="wc-pt wc-pt-r"><div class="tm">' + esc(f.arrTime) + '</div><div class="pl">' + esc(f.arrCode) + " \u00b7 " + esc(f.arrTerminal) + "</div></div>" +
      "</div>" +
      '<div class="wc-meta">' +
        meta("Cabin", esc(f.cabin)) +
        meta("Aircraft", esc(f.aircraft)) +
      "</div>" +
      (f.passengersNote ? '<div class="exp-note">' + svg("info", "") + "<p>" + esc(f.passengersNote) + "</p></div>" : "") +
      '<div class="wc-foot">' + docChips([f.doc], f.airline + " " + f.flightNo) + "</div>" +
    "</div>";
  }
  function meta(k, v, mono) { return '<div><div class="mk">' + k + '</div><div class="mv' + (mono ? " mono" : "") + '">' + v + "</div></div>"; }
  function walletTrain(t) {
    return '<div class="card wcard">' +
      '<div class="wc-top"><div><div class="t">Train ' + esc(t.trainNo) + "</div>" +
        '<div class="s">' + fmtDate(t.date) + " \u00b7 " + esc(t.carClass) + "</div></div>" + catBadge("train") + "</div>" +
      '<div class="wc-route">' +
        '<div class="wc-pt"><div class="tm">' + esc(t.depTime) + '</div><div class="pl">' + esc(t.fromName) + ' <span class="zh">' + esc(t.fromZh) + "</span></div></div>" +
        '<div class="wc-arrow"><div class="wc-track" aria-hidden="true"></div><div class="dur">' + esc(t.duration) + "</div></div>" +
        '<div class="wc-pt wc-pt-r"><div class="tm">' + esc(t.arrTime) + '</div><div class="pl">' + esc(t.toName) + ' <span class="zh">' + esc(t.toZh) + "</span></div></div>" +
      "</div>" +
      '<div class="wc-meta">' +
        meta("Gate", esc(t.gate)) + meta("Price", t.price != null ? esc(t.currency) + " " + money(t.price) : '<span class="na-pill">not documented</span>') +
      "</div>" +
      (t.note ? '<div class="exp-note">' + svg("info", "") + "<p>" + esc(t.note) + "</p></div>" : "") +
      '<div class="wc-foot">' + docChips(t.docs, "Train " + t.trainNo) + "</div>" +
    "</div>";
  }
  function walletHotel(hh) {
    var rooms = hh.roomDetails.map(function (r) {
      return '<div class="room"><div class="rt">' + esc(r.type) + "</div></div>";
    }).join("");
    return '<div class="card wcard">' +
      '<div class="wc-top"><div><div class="t">' + esc(hh.name) + "</div>" +
        '<div class="s">' + esc(hh.city) + (hh.locationNote ? " \u00b7 " + esc(hh.locationNote) : "") + "</div></div>" + catBadge("hotel") + "</div>" +
      '<div class="wc-meta">' +
        meta("Check-in", fmtDate(hh.checkIn) + '<div class="tiny muted">' + esc(hh.checkInTime) + "</div>") +
        meta("Check-out", fmtDate(hh.checkOut) + '<div class="tiny muted">' + esc(hh.checkOutTime) + "</div>") +
        meta("Rooms / Nights", hh.rooms + " rooms \u00b7 " + hh.nights + "N") +
        meta("Total", esc(hh.currency) + " " + money(hh.price)) +
      "</div>" +
      '<div class="room"><div class="rg"><b>Address:</b> ' + copyBtn(hh.addressEn, "Address", esc(hh.addressEn)) + "</div>" +
        '<div class="rg"><b>Phone:</b> ' + esc(hh.phone) + "</div>" +
        (hh.package ? '<div class="rg"><b>Included:</b> ' + esc(hh.package.join(" \u00b7 ")) + "</div>" : "") +
        '<div class="rg"><b>Cancellation:</b> ' + esc(hh.cancellation) + "</div>" +
        (hh.note ? '<div class="rg rg-note"><b>Note:</b> ' + esc(hh.note) + "</div>" : "") +
        '<div class="room-actions">' + navBtn(hh.addressEn) + "</div>" +
      "</div>" + rooms +
    "</div>";
  }
  function walletTransfer(t) {
    return '<div class="card wcard">' +
      '<div class="wc-top"><div><div class="t">' + esc(t.type) + "</div>" +
        '<div class="s">' + fmtDate(t.date) + " \u00b7 " + esc(t.time) + "</div></div>" + catBadge("transport") + "</div>" +
      '<div class="room"><div class="rg">' + esc(t.summary) + "</div></div>" +
      '<div class="wc-meta">' +
        meta("Car", esc(t.car)) + meta("Price", t.price != null ? esc(t.currency) + " " + money(t.price) : '<span class="na-pill">not documented</span>') +
      "</div>" +
      '<div class="room"><div class="rg">' + esc(t.meetPoint) + "</div>" +
        (t.forFlight ? '<div class="rg"><b>Flight:</b> ' + esc(t.forFlight) + "</div>" : "") + "</div>" +
      '<div class="wc-foot">' + docChips([t.doc], t.type) + "</div>" +
    "</div>";
  }
  function walletShuttle(s) {
    return '<div class="card wcard">' +
      '<div class="wc-top"><div><div class="t">' + esc(s.type) + "</div>" +
        '<div class="s">' + fmtDate(s.date) + " \u00b7 " + esc(s.time) + "</div></div>" + catBadge("transport") + "</div>" +
      '<div class="room"><div class="rg">' + esc(s.summary) + "</div>" +
        '<div class="rg">' + esc(s.detail) + "</div>" +
        '<div class="rg">' + esc(s.pickupInfo) + "</div>" +
      "</div>" +
      '<div class="wc-foot">' + docChips([s.doc], s.type) + "</div>" +
    "</div>";
  }
  function walletAttraction(a) {
    return '<div class="card wcard">' +
      '<div class="wc-top"><div><div class="t">' + esc(a.name) + "</div>" +
        '<div class="s">' + esc(a.subtitle) + "</div></div>" + catBadge("sight") + "</div>" +
      '<div class="wc-meta">' +
        meta("Date", fmtDate(a.date)) + meta("Entry", a.timeSlot ? esc(a.timeSlot) : "\u2014") +
        meta("Tickets", esc(a.tickets)) + meta("Price", a.price != null ? esc(a.currency) + " " + money(a.price) : '<span class="na-pill">not documented</span>') +
      "</div>" +
      '<div class="room"><div class="rg"><b>Location:</b> ' + copyBtn(a.locationEn, "Location", esc(a.locationEn)) + "</div>" +
        '<div class="rg"><b>Entry:</b> ' + esc(a.entry) + "</div>" +
        '<div class="room-actions">' + navBtn(a.locationEn) + "</div></div>" +
      '<div class="wc-foot">' + docChips(a.docs, a.name) + "</div>" +
    "</div>";
  }

  /* ---------------- EXPENSES ---------------- */
  var EXPCOLOR = {
    "Hotels": "var(--good)",
    "Flights": "var(--violet)",
    "Trains": "var(--teal)",
    "Transfers & shuttle": "var(--blue)",
    "Attractions": "var(--accent)"
  };
  /* Not on any receipt: RM for all 6, from online listings at about RM 0.62 per yuan. */
  var ESTIMATE = {
    "at-jiuzhaigou": 472.72,  // 1 x CNY 160 + 5 x CNY 120
    "at-bipeng": 634.44,      // 6 x CNY 170
    "at-shuangqiao": 416.74,  // 1 x CNY 120 + 5 x CNY 110
    "sh-1": 190.33           // 6 x CNY 51
  };
  function renderExpenses() {
    var cur = T.meta.homeCurrency, n = T.meta.travellersCount;
    var items = buildExpenseItems();
    var order = ["Hotels", "Trains", "Transfers & shuttle", "Attractions"];
    var sure = {}, guess = {}, total = 0, extra = 0;
    items.forEach(function (i) {
      var each = i.amount / n;
      var into = i.est ? guess : sure;
      into[i.cat] = (into[i.cat] || 0) + each;
      if (i.est) extra += each; else total += each;
    });
    function sum(c) { return (sure[c] || 0) + (guess[c] || 0); }
    var max = Math.max.apply(null, order.map(sum));
    var bars = order.map(function (c) {
      var col = EXPCOLOR[c] || "var(--accent)";
      return '<div class="bar-row"><div class="bar-top"><span class="cat">' + c + "</span>" +
        '<span class="amt">' + cur + " " + money(sure[c] || 0) + "</span></div>" +
        '<div class="bar-track" style="display:flex">' +
          '<div class="bar-fill" style="width:' + ((sure[c] || 0) / max * 100) + "%;background:" + col + '"></div>' +
          '<div class="bar-fill" style="width:' + ((guess[c] || 0) / max * 100) + "%;background:" + col + ';opacity:.4"></div></div>' +
        (guess[c] ? '<div class="sub">+ about ' + cur + " " + money(guess[c]) + " estimated</div>" : "") +
        "</div>";
    }).join("");
    var list = items.map(function (it) {
      return '<div class="exp-li"><div class="el-l"><div class="el-t">' + esc(it.label) + "</div>" +
        '<div class="el-s">' + esc(it.sub) + (it.est ? " \u00b7 estimate" : " \u00b7 confirmed") + "</div></div>" +
        '<div class="el-a">' + (it.est ? "\u2248 " : "") + cur + " " + money(it.amount / n) + "</div></div>";
    }).join("");

    view.innerHTML =
      '<div class="page-head">' +
        '<a class="back-link" href="#/home">\u2190 Back to Home</a>' +
        '<div class="eyebrow">Expenses</div><h1>Cost per person</h1>' +
        "<p>Confirmed amounts, and estimates for the rest. Flights are not included.</p>" +
      "</div>" +
      '<div class="card exp-total"><div class="k">Confirmed, per person</div>' +
        '<div class="v">' + cur + " " + money(total) + "</div>" +
        '<div class="n">' + cur + " " + money(total * n) + " for all " + n + "</div></div>" +
      '<div class="card">' +
        '<div class="bar-row"><div class="bar-top"><span class="cat">Estimated, not on receipts</span><span class="amt">\u2248 ' + cur + " " + money(extra) + "</span></div></div>" +
        '<div class="bar-row"><div class="bar-top"><span class="cat">Both together</span><span class="amt">\u2248 ' + cur + " " + money(total + extra) + "</span></div>" +
        '<div class="sub">About ' + cur + " " + money((total + extra) * n) + " for all " + n + "</div></div>" +
      "</div>" +
      '<div class="section-head"><h2>By category, per person</h2></div>' +
      '<div class="card">' + bars + "</div>" +
      '<div class="exp-note">' + svg("info", "") +
        "<p>Each booking is split equally between the " + n + " of you. Only your " + n + " train tickets are counted. Estimates come from online listings, so treat them as rough.</p></div>" +
      '<div class="section-head"><h2>Every line, per person</h2></div>' +
      '<div class="card exp-list">' + list + "</div>" + foot();
  }
  function confirmedPerPerson() {
    return buildExpenseItems().reduce(function (s, i) { return s + (i.est ? 0 : i.amount); }, 0) / T.meta.travellersCount;
  }
  function buildExpenseItems() {
    var items = [], n = T.meta.travellersCount;
    function add(cat, label, sub, price, id) {
      var est = price == null;
      items.push({ cat: cat, label: label, sub: sub, amount: est ? ESTIMATE[id] || 0 : price, est: est });
    }
    T.trains.forEach(function (t) {
      // count only the travellers' own tickets
      add("Trains", "Train " + t.trainNo, t.fromName + " \u2192 " + t.toName + " \u00b7 " + n + " tickets",
        t.price == null ? null : t.price * n / t.ticketCount, t.id);
    });
    T.hotels.forEach(function (hh) { add("Hotels", hh.name, hh.city + " \u00b7 " + hh.rooms + " rooms \u00b7 " + hh.nights + "N", hh.price, hh.id); });
    T.transfers.forEach(function (t) {
      var model = t.car && t.car.indexOf(" \u00b7 ") >= 0 ? t.car.split(" \u00b7 ")[1] : "";
      add("Transfers & shuttle", t.type + (model ? " \u2014 " + model : ""), t.summary, t.price, t.id);
    });
    T.shuttles.forEach(function (x) { add("Transfers & shuttle", "Shuttle to Jiuzhaigou", x.summary, x.price, x.id); });
    T.attractions.forEach(function (x) { add("Attractions", x.name, x.tickets, x.price, x.id); });
    return items;
  }

  /* ---------------- MAP ---------------- */
  var MAPCAT = { transport: "#8fa8bd", hotel: "#93b095", sight: "#c89d68" };
  var mapFilter = "all";
  function renderMap() {
    var filters = [
      { id: "all", label: "All" },
      { id: "hotel", label: "Hotels" },
      { id: "sight", label: "Attractions" },
      { id: "transport", label: "Stations & airport" }
    ];
    var fbar = filters.map(function (f) {
      var act = f.id === mapFilter;
      return '<button type="button" data-mf="' + f.id + '" class="' + (act ? "active" : "") + '" aria-pressed="' + act + '">' + f.label + "</button>";
    }).join("");
    var locs = T.locations.filter(function (l) { return mapFilter === "all" || l.cat === mapFilter; });
    var cards = locs.map(function (l) {
      var days = l.days.map(function (d) { return '<span class="badge b-muted">Day ' + d + "</span>"; }).join("");
      return '<div class="card loc-card">' +
        '<div class="loc-dot" style="background:' + (MAPCAT[l.cat] || "#888") + '"></div>' +
        '<div class="loc-body"><div class="ln">' + esc(l.name) + "</div>" +
          (l.zh ? '<div class="lz">' + copyBtn(l.zh, "Chinese name", esc(l.zh)) + "</div>" : "") +
          '<div class="la">' + esc(l.address) + "</div>" +
          '<div class="ld">' + days + catBadge(l.cat) + "</div>" +
          '<div class="loc-actions">' + navBtn(l.address) + "</div>" +
        "</div></div>";
    }).join("");

    view.innerHTML =
      '<div class="page-head"><div class="eyebrow">Map</div><h1>Where you\u2019re going</h1>' +
      "<p>Pins are area-level for orientation. Tap <b>Navigate</b> on any place for turn-by-turn directions to the exact booked address.</p></div>" +
      '<div id="leaflet"><div class="map-fallback">Loading map\u2026</div></div>' +
      '<div class="map-filters" role="group" aria-label="Filter locations">' + fbar + "</div>" +
      cards + foot();

    initLeaflet();
  }
  function initLeaflet() {
    function build() {
      var el = document.getElementById("leaflet");
      if (!el || !window.L) return;
      el.innerHTML = "";
      try {
        var map = L.map(el, { scrollWheelZoom: false }).setView([31.6, 103.6], 6);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 17, attribution: "\u00a9 OpenStreetMap"
        }).addTo(map);
        var group = [];
        T.locations.forEach(function (l) {
          if (mapFilter !== "all" && l.cat !== mapFilter) return;
          var color = MAPCAT[l.cat] || "#888";
          var m = L.circleMarker([l.lat, l.lng], {
            radius: 7, color: "#0f1011", weight: 2, fillColor: color, fillOpacity: 0.95
          }).addTo(map);
          m.bindPopup("<b>" + esc(l.name) + "</b>" + (l.zh ? "<br>" + esc(l.zh) : "") +
            '<br><a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l.address) + '" target="_blank" rel="noopener">Navigate \u2197</a>');
          group.push([l.lat, l.lng]);
        });
        if (group.length) map.fitBounds(group, { padding: [36, 36], maxZoom: 13 });
        setTimeout(function () { map.invalidateSize(); }, 200);
      } catch (e) {
        el.innerHTML = '<div class="map-fallback">Map couldn\u2019t load. Use the <b>Navigate</b> links below \u2014 they work directly in your map app.</div>';
      }
    }
    if (window.L) { build(); return; }
    var el = document.getElementById("leaflet");
    if (!document.getElementById("leaflet-css")) {
      var css = document.createElement("link");
      css.id = "leaflet-css"; css.rel = "stylesheet";
      css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(css);
    }
    var js = document.createElement("script");
    js.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    js.onload = build;
    js.onerror = function () {
      if (el) el.innerHTML = '<div class="map-fallback">No connection for the map tiles. The place list below still works \u2014 tap <b>Navigate</b> to open directions.</div>';
    };
    document.body.appendChild(js);
  }

  /* ---------------- GUIDE ---------------- */
  function renderGuide() {
    var g = T.guide;
    var sections = [];
    var packTotal = g.packing.length;
    var packDone = countPacked(packTotal);

    sections.push(acc("Emergency numbers",
      g.emergency.map(function (e) {
        var tel = e.value.replace(/[^+\d]/g, "");
        return '<div class="emg"><span class="el">' + esc(e.label) + '</span><a href="tel:' + tel + '">' + esc(e.value) + "</a></div>";
      }).join(""), true));

    sections.push(acc("Hotel addresses (EN / ZH)",
      T.hotels.map(function (hh) {
        return '<div class="hotel-guide-row">' +
          '<div class="hg-name">' + esc(hh.name) + ' \u00b7 <span class="muted" style="font-weight:400">' + esc(hh.city) + "</span></div>" +
          '<div class="hg-addr">' + copyBtn(hh.addressEn, "Address", esc(hh.addressEn)) + "</div>" +
          '<div class="hg-phone">\u260e ' + esc(hh.phone) + "</div>" +
          '<div class="room-actions">' + navBtn(hh.addressEn) + "</div></div>";
      }).join("")));

    sections.push(acc("Useful Chinese phrases",
      g.phrases.map(function (p) {
        return '<div class="phrase">' +
          '<div class="phrase-top"><div class="en">' + esc(p.en) + "</div>" +
          '<button type="button" class="copy-btn" data-copy="' + esc(p.zh) + '" data-copy-label="Phrase" aria-label="Copy Chinese phrase">' +
          svg("copy", "ic") + "<span>Copy</span></button></div>" +
          '<div class="zh">' + esc(p.zh) + '</div><div class="py">' + esc(p.pinyin) + "</div></div>";
      }).join("")));

    sections.push(acc("Halal food", glist(g.halal)));
    sections.push(acc("Prayer notes", glist(g.prayer)));
    sections.push(acc("Packing checklist", checklist(g.packing), false, '<span class="acc-meta" id="pack-meta">' + packDone + " / " + packTotal + "</span>"));
    sections.push(acc("Winter & altitude", glist(g.winter)));
    sections.push(acc("Transport notes", glist(g.transport)));

    view.innerHTML =
      '<div class="page-head"><div class="eyebrow">Travel guide</div><h1>Good to know</h1>' +
      "<p>Hotel details and emergency numbers come from your bookings. Phrases, packing and tips are general suggestions \u2014 use your judgement.</p></div>" +
      sections.join("") + foot();
  }
  function acc(title, inner, openFirst, metaHTML) {
    return '<div class="card acc' + (openFirst ? " open" : "") + '">' +
      '<button type="button" class="acc-head" data-acc aria-expanded="' + (openFirst ? "true" : "false") + '">' +
        '<span class="at">' + esc(title) + "</span>" +
        (metaHTML || "") +
        '<span class="ax" aria-hidden="true">' + svg("chevron", "") + "</span>" +
      "</button>" +
      '<div class="acc-body"><div class="acc-in">' + inner + "</div></div></div>";
  }
  function glist(arr) { return arr.map(function (x) { return '<div class="gli"><span class="gb" aria-hidden="true"></span><span>' + esc(x) + "</span></div>"; }).join(""); }
  function checklist(arr) {
    var total = arr.length;
    var done = countPacked(total);
    var pct = total ? Math.round((done / total) * 100) : 0;
    var state = packState();
    return '<div class="pack-prog" aria-hidden="true"><div class="pack-prog-fill" id="pack-prog-fill" style="width:' + pct + '%"></div></div>' +
      arr.map(function (x, i) {
        var on = !!state[i];
        return '<button type="button" class="check' + (on ? " on" : "") + '" role="checkbox" aria-checked="' + on + '" data-check="' + i + '">' +
          '<span class="cb" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg></span>' +
          '<span class="cl">' + esc(x) + "</span></button>";
      }).join("");
  }
  function packState() {
    try { return JSON.parse(localStorage.getItem("sichuan_pack") || "{}"); } catch (e) { return {}; }
  }
  function countPacked(total) {
    var s = packState(), n = 0;
    for (var i = 0; i < total; i++) if (s[i]) n++;
    return n;
  }
  function togglePack(i) {
    var s = packState(); s[i] = !s[i];
    try { localStorage.setItem("sichuan_pack", JSON.stringify(s)); } catch (e) {}
    return !!s[i];
  }
  function updatePackProgress() {
    var total = T.guide.packing.length;
    var done = countPacked(total);
    var meta = document.getElementById("pack-meta");
    var fill = document.getElementById("pack-prog-fill");
    if (meta) meta.textContent = done + " / " + total;
    if (fill) fill.style.width = (total ? Math.round((done / total) * 100) : 0) + "%";
  }

  /* ---------------- shared footer ---------------- */
  function foot() {
    return '<div class="foot">Built from your trip documents \u2014 flights, trains, hotels, transfers and attraction tickets. ' +
      "Nothing is invented; missing details are marked \u201cnot documented\u201d, and estimates are labelled. All times are China local (GMT+8). " +
      "Works offline; the map needs a connection for its tiles, but every <b>Navigate</b> link opens your own map app.</div>";
  }

  /* ---------------- router ---------------- */
  function parseHash() {
    var hash = location.hash.replace(/^#\/?/, "") || "home";
    var qi = hash.indexOf("?");
    var path = qi >= 0 ? hash.slice(0, qi) : hash;
    var params = {};
    if (qi >= 0) {
      hash.slice(qi + 1).split("&").forEach(function (kv) {
        var p = kv.split("="); params[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || "");
      });
    }
    return { path: path, params: params };
  }
  var ROUTES = {
    home: renderHome, itinerary: renderItinerary, wallet: renderWallet,
    map: renderMap, expenses: renderExpenses, guide: renderGuide
  };
  function route() {
    clearInterval(cdTimer);
    var r = parseHash();
    var fn = ROUTES[r.path] || renderHome;
    fn(r.params);
    view.classList.remove("view-enter");
    void view.offsetWidth;
    view.classList.add("view-enter");
    try { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); } catch (e) { window.scrollTo(0, 0); }
    // active tab (no tab highlighted on secondary #/expenses route)
    var tabFor = r.path === "expenses" ? "" : (ROUTES[r.path] ? r.path : "home");
    document.querySelectorAll(".tab").forEach(function (t) {
      var act = t.getAttribute("data-tab") === tabFor;
      t.classList.toggle("active", act);
      if (act) t.setAttribute("aria-current", "page");
      else t.removeAttribute("aria-current");
    });
  }
  window.addEventListener("hashchange", route);

  /* ---------------- global click handling ---------------- */
  document.addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-copy]"))) {
      copyText(t.getAttribute("data-copy"), t.getAttribute("data-copy-label"));
      return;
    }
    if ((t = e.target.closest("[data-doc]"))) {
      openDoc(t.getAttribute("data-doc"), t.getAttribute("data-title"), t);
      return;
    }
    if ((t = e.target.closest("[data-toggle]"))) {
      var card = t.closest(".tl-card");
      if (card) {
        var open = card.classList.toggle("open");
        t.setAttribute("aria-expanded", String(open));
      }
      return;
    }
    if ((t = e.target.closest("[data-acc]"))) {
      var accEl = t.closest(".acc");
      if (accEl) {
        var isOpen = accEl.classList.toggle("open");
        t.setAttribute("aria-expanded", String(isOpen));
      }
      return;
    }
    if ((t = e.target.closest("[data-check]"))) {
      var on = togglePack(+t.getAttribute("data-check"));
      t.classList.toggle("on", on);
      t.setAttribute("aria-checked", String(on));
      updatePackProgress();
      return;
    }
    if ((t = e.target.closest("[data-seg]"))) {
      location.hash = "#/wallet?seg=" + t.getAttribute("data-seg");
      return;
    }
    if ((t = e.target.closest("[data-mf]"))) {
      mapFilter = t.getAttribute("data-mf");
      renderMap();
      return;
    }
  });

  /* ---------------- boot ---------------- */
  if (!location.hash) location.hash = "#/home";
  route();
})();
