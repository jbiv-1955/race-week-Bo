(() => {
  const $ = s => document.querySelector(s);
  // Safe element builder: strings become text nodes, never HTML.
  const h = (t, p = {}, ...kids) => {
    const e = document.createElement(t);
    for (const [k, v] of Object.entries(p)) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    e.append(...kids.flat().filter(c => c != null && c !== false));
    return e;
  };
  const CFG = window.RACE_CONFIG || {}, API = (CFG.API_URL || "").trim();
  const DEF = window.RACE_DEFAULTS, DET = window.RACE_DETAILS, PM = window.ParkingMap;
  const pad = n => String(n).padStart(2, "0");
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const parseDay = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const fmtDay = (s, o = { weekday: "long", month: "short", day: "numeric" }) => { const d = parseDay(s); return d ? d.toLocaleDateString([], o) : (s || ""); };
  const fmtWhen = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
  const safeUrl = u => /^https?:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "";
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const truthy = v => v === true || /^(true|yes|1|x)$/i.test(String(v || "").trim());
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };

  /* ---------------- state ---------------- */
  const normalize = raw => {
    const o = { Info: { ...DEF.Info, ...(raw.Info || {}) }, Schedule: (raw.Schedule || []).filter(r => r && r.title), Updates: (raw.Updates || []).filter(r => r && (r.title || r.body)), Sponsors: (raw.Sponsors || []).filter(r => r && r.name), Parking: {} };
    for (const p of raw.Parking || []) if (p && p.id && PM.BY[p.id]) o.Parking[p.id] = p;
    return o;
  };
  let S = normalize(DEF), live = false, pin = store.get("rw-pin"), staff = false;
  if (API) { const c = store.get("rw-cache"); if (c) { try { S = normalize(JSON.parse(c)); } catch (e) {} } }

  /* ---------------- backend ---------------- */
  async function pull() {
    if (!API) return;
    try {
      const r = await fetch(API + (API.includes("?") ? "&" : "?") + "t=" + Date.now());
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "bad");
      apply(j.data); live = true; setSync();
    } catch (e) { setSync("err"); }
  }
  function apply(raw) { S = normalize(raw); store.set("rw-cache", JSON.stringify(raw)); renderAll(); }
  async function push(body, usePin = pin) {
    if (!API) { const e = new Error("noapi"); e.code = "noapi"; throw e; }
    let j;
    try { const r = await fetch(API, { method: "POST", body: JSON.stringify({ ...body, pin: usePin }) }); j = await r.json(); }
    catch (e) { const er = new Error("net"); er.code = "net"; throw er; }
    if (!j.ok) { const e = new Error(j.error || "failed"); e.code = j.error; throw e; }
    if (j.data) apply(j.data);
    return j;
  }
  const errText = e => ({ pin: "That PIN didn't work.", locked: "Too many wrong PIN tries. Wait 10 minutes and try again.", net: "Couldn't reach the race sheet. Check your signal and try again.", noapi: "Editing isn't connected yet. Finish the Google Sheet setup in the README." }[e && e.code] || "Something went wrong saving. Try again.");
  function setSync(state) {
    const s = $("#sync"); s.className = "sync";
    if (!API) { s.textContent = ""; return; }
    if (state === "err") { s.textContent = live ? "Offline · last update shown" : "Offline · saved copy"; return; }
    s.classList.add("ok"); s.textContent = "Live";
  }

  /* ---------------- toast ---------------- */
  let tT;
  function toast(msg, undo) {
    $("#tMsg").textContent = msg; const u = $("#tUndo"); u.hidden = !undo;
    u.onclick = () => { $("#toast").hidden = true; undo(); };
    $("#toast").hidden = false; clearTimeout(tT); tT = setTimeout(() => $("#toast").hidden = true, undo ? 6000 : 4000);
  }

  /* ---------------- generic editor ---------------- */
  let ed = null;
  document.body.append(h("datalist", { id: "groups" }));
  function openEditor({ title, sub = "", fields, values = {}, onSave, onDelete, meta = "", saveLabel = "Save" }) {
    $("#edTitle").textContent = title; $("#edSub").textContent = sub; $("#edMeta").textContent = meta; $("#edSave").textContent = saveLabel;
    const host = $("#edFields"); host.replaceChildren();
    for (const f of fields) {
      let inp;
      if (f.type === "textarea") inp = h("textarea", { id: "f_" + f.k, placeholder: f.ph || "" });
      else if (f.type === "select") inp = h("select", { id: "f_" + f.k }, f.options.map(([v, l]) => h("option", { value: v }, l)));
      else if (f.type === "check") inp = h("input", { type: "checkbox", id: "f_" + f.k });
      else inp = h("input", { type: f.type || "text", id: "f_" + f.k, placeholder: f.ph || "", autocomplete: "off", list: f.list, inputmode: f.inputmode, enterkeyhint: "done" });
      if (f.type === "check") inp.checked = truthy(values[f.k]); else inp.value = values[f.k] ?? "";
      host.append(f.type === "check" ? h("label", { class: "f check" }, inp, h("span", {}, f.label))
        : h("label", { class: "f" }, h("span", {}, f.label), inp, f.hint ? h("small", { class: "hint" }, f.hint) : null));
    }
    host.append(h("p", { class: "err", id: "edErr", hidden: true }));
    $("#edDel").hidden = !onDelete;
    ed = { fields, onSave, onDelete, opener: document.activeElement };
    $("#ov").hidden = false;
    setTimeout(() => { const f = host.querySelector("input,textarea,select"); if (f) f.focus(); }, 40);
  }
  function closeEditor() { $("#ov").hidden = true; if (ed && ed.opener && ed.opener.focus) ed.opener.focus({ preventScroll: true }); ed = null; }
  const edBusy = on => { for (const b of ["#edSave", "#edDel", "#edCancel"]) $(b).disabled = on; if (on) $("#edSave").dataset.l = $("#edSave").textContent; $("#edSave").textContent = on ? "Saving…" : ($("#edSave").dataset.l || "Save"); };
  const edErr = m => { const e = $("#edErr"); if (e) { e.textContent = m; e.hidden = !m; } };
  $("#ed").addEventListener("submit", async e => {
    e.preventDefault(); if (!ed) return;
    const vals = {};
    for (const f of ed.fields) { const i = $("#f_" + f.k); vals[f.k] = f.type === "check" ? i.checked : i.value.trim(); }
    edErr(""); edBusy(true);
    try { await ed.onSave(vals); edBusy(false); closeEditor(); }
    catch (er) { edBusy(false); edErr(er.message && !er.code ? er.message : errText(er)); if (er.code === "pin") signOut(true); }
  });
  $("#edDel").onclick = async () => {
    if (!ed || !ed.onDelete) return;
    if ($("#edDel").dataset.sure !== "1") { $("#edDel").dataset.sure = "1"; $("#edDel").textContent = "Tap again to delete"; setTimeout(() => { $("#edDel").dataset.sure = ""; $("#edDel").textContent = "Delete"; }, 3000); return; }
    $("#edDel").dataset.sure = ""; $("#edDel").textContent = "Delete";
    edBusy(true);
    try { await ed.onDelete(); edBusy(false); closeEditor(); } catch (er) { edBusy(false); edErr(errText(er)); }
  };
  $("#edCancel").onclick = closeEditor;
  $("#ov").addEventListener("click", e => { if (e.target.id === "ov") closeEditor(); });
  addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("#ov").hidden) closeEditor(); if (!$("#txtOv").hidden) $("#txtOv").hidden = true; } });

  /* ---------------- staff mode ---------------- */
  function setStaff(on) { const was = staff; staff = on; document.body.classList.toggle("staff", on); $("#staffChip").hidden = !on; $("#staffBtn").textContent = on ? "Staff mode is on" : "Staff sign in"; if (was !== on) renderAll(); }
  function signOut(silent) { pin = null; store.set("rw-pin", null); setStaff(false); if (!silent) toast("Signed out of staff mode."); }
  $("#staffChip").onclick = () => signOut();
  $("#staffBtn").onclick = () => {
    if (staff) return;
    if (!API) { toast("Staff editing turns on after the Google Sheet setup in the README."); return; }
    openEditor({
      title: "Staff sign in", sub: "Enter the staff PIN to edit parking, the schedule, updates and sponsors.", saveLabel: "Sign in",
      fields: [{ k: "pin", label: "Staff PIN", type: "password", inputmode: "numeric" }, { k: "keep", label: "Keep me signed in on this phone", type: "check" }],
      values: { keep: true },
      onSave: async v => {
        if (!v.pin) throw new Error("Enter the PIN.");
        await push({ action: "check" }, v.pin);
        pin = v.pin; if (v.keep) store.set("rw-pin", pin); setStaff(true); toast("Staff mode on. Tap anything to edit it.");
      }
    });
  };

  /* ---------------- routing ---------------- */
  const VIEWS = ["home", "schedule", "parking", "updates", "sponsors"];
  let curView = "", mapReady = false, schedScrolled = false;
  function route() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (PM.BY[id]) { show("parking"); setQ(id); setTimeout(() => showSpot(id), 250); return; }
    show(VIEWS.includes(id) ? id : "home");
  }
  function show(v) {
    if (v === curView) return;
    curView = v;
    for (const x of VIEWS) $("#view-" + x).hidden = x !== v;
    document.querySelectorAll(".tabs a").forEach(a => { if (a.dataset.v === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    scrollTo(0, 0);
    if (v === "parking") initMap();
    if (v === "updates") markSeen();
    if (v === "schedule" && !schedScrolled) { schedScrolled = true; const t = document.querySelector(".day.today"); if (t) setTimeout(() => t.scrollIntoView({ block: "start" }), 50); }
  }
  addEventListener("hashchange", route);

  /* ---------------- home ---------------- */
  function renderInfo() {
    const I = S.Info;
    const al = $("#alert"); al.textContent = I.alert || ""; al.hidden = !I.alert;
    $("#heroWhere").textContent = [I.venue, I.dates].filter(Boolean).join(" · ");
    const t = todayStr(), st = I.start || "2026-12-27", en = I.end || "2027-01-03";
    let msg = "";
    if (t < st) { const d = Math.round((parseDay(st) - parseDay(t)) / 864e5); msg = d === 1 ? "Racer parking opens tomorrow" : `${d} days until racer parking opens · ${fmtDay(st)}`; }
    else if (t <= en) msg = "Race week is on · " + fmtDay(t);
    else msg = "Thanks for racing with us!";
    $("#heroStatus").textContent = msg;
  }
  const sortedSched = () => [...S.Schedule].sort((a, b) => (a.date || "").localeCompare(b.date || "") || (+a.sort || 0) - (+b.sort || 0));
  const itemEl = it => h("button", { class: "item", type: "button", onclick: () => staff && editSched(it) },
    h("span", { class: "t" }, it.time || ""), h("span", { class: "w" }, h("b", {}, it.title), it.details ? h("span", {}, it.details) : null));
  function renderHome() {
    const t = todayStr(), items = sortedSched();
    const todays = items.filter(i => i.date === t);
    const next = todays.length ? null : items.find(i => i.date > t);
    const host = $("#homeToday"); host.replaceChildren();
    const day = todays.length ? t : next && next.date;
    if (day) {
      host.append(h("div", { class: "panel" },
        h("h3", {}, (todays.length ? "Today · " : "First up · ") + fmtDay(day)),
        h("div", { class: "items" }, items.filter(i => i.date === day).map(itemEl)),
        h("a", { class: "more", href: "#schedule" }, "Full schedule →")));
    }
    const lat = $("#homeLatest"); lat.replaceChildren();
    const u = sortedUpdates()[0];
    if (u) lat.append(h("div", { class: "panel" }, h("h3", {}, "Latest update"), h("div", { class: "when", style: "color:var(--mut);font-size:14px" }, fmtWhen(u.posted)),
      h("b", { style: "display:block;font-size:19px;margin:2px 0 4px" }, u.title || ""), h("p", { style: "margin:0;white-space:pre-wrap" }, (u.body || "").length > 220 ? u.body.slice(0, 217) + "…" : (u.body || "")),
      h("a", { class: "more", href: "#updates" }, "All updates →")));

    $("#fifty").replaceChildren(...DET.fifty.map(f => h("div", { class: "fk" }, h("div", { class: "day" }, f.day), h("div", { class: "amt" }, "$50K"),
      h("ul", {}, DET.fiftyPay.map(([a, b]) => h("li", {}, h("span", {}, a), b))))));
    $("#entries").replaceChildren(...DET.entries.map(c => h("div", { class: "card" }, h("h3", {}, c.title),
      c.rows.map(([a, b]) => h("div", { class: "row" }, h("span", {}, a), h("span", {}, b))),
      c.note ? h("p", {}, c.note) : null,
      c.tickets && safeUrl(S.Info.tickets) ? h("a", { class: "btn gold", href: safeUrl(S.Info.tickets), rel: "noopener", style: "display:inline-flex;align-items:center;text-decoration:none" }, "Buy pre-entry") : null)));
    $("#rules").replaceChildren(...DET.rules.map(r => h("li", {}, r)));
    const I = S.Info, cards = [];
    if (I.address) cards.push(h("div", { class: "card" }, h("b", {}, "Location"), h("a", { href: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(I.venue + ", " + I.address), rel: "noopener" }, I.venue || ""), h("span", { style: "display:block;font-weight:500;font-size:15px;color:var(--mut)" }, I.address)));
    if (I.phone) cards.push(h("div", { class: "card" }, h("b", {}, "Phone"), h("a", { href: "tel:" + I.phone.replace(/[^\d+]/g, "") }, I.phone)));
    if (I.email) cards.push(h("div", { class: "card" }, h("b", {}, "Email"), h("a", { href: "mailto:" + I.email }, I.email)));
    if (safeUrl(I.website)) cards.push(h("div", { class: "card" }, h("b", {}, "Website"), h("a", { href: safeUrl(I.website), rel: "noopener" }, I.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))));
    if (safeUrl(I.facebook)) cards.push(h("div", { class: "card" }, h("b", {}, "Facebook"), h("a", { href: safeUrl(I.facebook), rel: "noopener" }, "Event page")));
    $("#contact").replaceChildren(...cards);
    $("#sponStrip").replaceChildren(...sortedSpons().map(s => safeUrl(s.link) ? h("a", { href: safeUrl(s.link), rel: "noopener" }, s.name) : h("span", {}, s.name)), h("a", { href: "#sponsors" }, "All sponsors →"));
  }
  $("#homeFindGo").onclick = () => homeFind();
  $("#homeFind").addEventListener("keydown", e => { if (e.key === "Enter") homeFind(); });
  function homeFind() { const v = $("#homeFind").value.trim(); renderFound($("#homeFound"), v, true); }

  /* ---------------- schedule ---------------- */
  function renderSchedule() {
    const host = $("#schedule"); host.replaceChildren();
    const t = todayStr(), items = sortedSched(), days = [...new Set(items.map(i => i.date))];
    if (!days.length) host.append(h("p", { class: "none" }, "No schedule posted yet."));
    for (const d of days) {
      const its = items.filter(i => i.date === d);
      host.append(h("div", { class: "day" + (d === t ? " today" : "") + (d < t ? " past" : "") },
        h("div", { class: "dhead" }, h("h2", {}, fmtDay(d)), d === t ? h("span", { class: "badge" }, "Today") : null),
        h("div", { class: "items" }, its.map(itemEl)),
        staff ? h("button", { class: "btn line add", type: "button", onclick: () => editSched({ date: d, sort: Math.max(0, ...its.map(i => +i.sort || 0)) + 1 }) }, "+ Add to " + fmtDay(d, { weekday: "short", month: "short", day: "numeric" })) : null));
    }
    if (staff) host.append(h("button", { class: "btn gold", type: "button", style: "margin-top:20px", onclick: () => editSched({ date: todayStr(), sort: 1 }) }, "+ Add an item on another day"));
  }
  function editSched(it) {
    const isNew = !it.id;
    openEditor({
      title: isNew ? "New schedule item" : "Edit schedule item", sub: "Shows on the Schedule and Home pages.",
      fields: [{ k: "date", label: "Day", type: "date" }, { k: "time", label: "Time", ph: "e.g. 8 AM or 12 PM – 4 PM" }, { k: "title", label: "What's happening", ph: "e.g. $50K Round 1" },
        { k: "details", label: "Details (optional)", type: "textarea" }, { k: "sort", label: "Order in the day", type: "number", inputmode: "numeric", hint: "Lower numbers show first." }],
      values: it,
      onSave: async v => { if (!v.title) throw new Error("Add what's happening."); if (!parseDay(v.date)) throw new Error("Pick a day."); await push({ action: "upsert", tab: "Schedule", row: { id: it.id || uid(), ...v } }); toast("Schedule updated."); },
      onDelete: isNew ? null : async () => { await push({ action: "delete", tab: "Schedule", id: it.id }); toast("Removed from the schedule."); }
    });
  }

  /* ---------------- updates ---------------- */
  const sortedUpdates = () => [...S.Updates].sort((a, b) => (truthy(b.pinned) - truthy(a.pinned)) || String(b.posted || "").localeCompare(String(a.posted || "")));
  function renderUpdates() {
    const host = $("#updates"); host.replaceChildren();
    const ups = sortedUpdates();
    if (!ups.length) host.append(h("p", { class: "none" }, API ? "No updates yet. Check back during race week." : "Updates from the track will show here during race week."));
    for (const u of ups) host.append(h("button", { class: "post" + (truthy(u.pinned) ? " pin" : ""), type: "button", onclick: () => staff && editPost(u) },
      h("div", { class: "when" }, (truthy(u.pinned) ? "Pinned · " : "") + fmtWhen(u.posted)), h("h3", {}, u.title || ""), u.body ? h("p", {}, u.body) : null));
    const latest = ups.map(u => String(u.posted || "")).sort().pop() || "";
    $("#newDot").hidden = !latest || latest <= (store.get("rw-seen") || "") || curView === "updates";
  }
  function markSeen() { const latest = S.Updates.map(u => String(u.posted || "")).sort().pop(); if (latest) store.set("rw-seen", latest); $("#newDot").hidden = true; }
  function editPost(u) {
    const isNew = !u.id;
    openEditor({
      title: isNew ? "Post an update" : "Edit update", sub: "Everyone sees this on the Updates page and the Home page.", saveLabel: isNew ? "Post" : "Save",
      fields: [{ k: "title", label: "Headline", ph: "e.g. Round 2 starting at 1 PM" }, { k: "body", label: "Message", type: "textarea" }, { k: "pinned", label: "Pin to the top", type: "check" }],
      values: u, meta: u.posted ? "Posted " + fmtWhen(u.posted) : "",
      onSave: async v => { if (!v.title && !v.body) throw new Error("Write a headline or message."); await push({ action: "upsert", tab: "Updates", row: { id: u.id || uid(), posted: u.posted || new Date().toISOString(), title: v.title, body: v.body, pinned: v.pinned ? "TRUE" : "" } }); markSeen(); toast(isNew ? "Update posted." : "Update saved."); },
      onDelete: isNew ? null : async () => { await push({ action: "delete", tab: "Updates", id: u.id }); toast("Update deleted."); }
    });
  }
  $("#newPost").onclick = () => editPost({});
  $("#editAlert").onclick = () => openEditor({
    title: "Alert banner", sub: "A red banner across the top of every page, for things like weather delays. Leave it empty to hide it.",
    fields: [{ k: "value", label: "Banner text", type: "textarea", ph: "e.g. Rain delay. Racing resumes at 2 PM." }], values: { value: S.Info.alert || "" },
    onSave: async v => { await push({ action: "upsert", tab: "Info", row: { key: "alert", value: v.value } }); toast(v.value ? "Banner is up." : "Banner removed."); }
  });

  /* ---------------- sponsors ---------------- */
  const sortedSpons = () => [...S.Sponsors].sort((a, b) => (+a.tier || 9) - (+b.tier || 9));
  function renderSponsors() {
    const host = $("#sponsors"); host.replaceChildren();
    for (const s of sortedSpons()) {
      const logo = safeUrl(s.logo);
      const initials = s.name.split(/\s+/).filter(w => /^[A-Za-z0-9]/.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join("");
      const card = h(staff ? "button" : "div", { class: "spon" + (String(s.tier) === "1" ? " t1" : ""), type: staff ? "button" : null, onclick: staff ? () => editSpon(s) : null },
        h("div", { class: "logo" }, logo ? h("img", { src: logo, alt: s.name + " logo", loading: "lazy" }) : h("div", { class: "mono", "aria-hidden": "true" }, initials)),
        h("b", {}, s.name), s.role ? h("span", {}, s.role) : null,
        !staff && safeUrl(s.link) ? h("a", { href: safeUrl(s.link), rel: "noopener" }, "Visit website →") : null);
      host.append(card);
    }
    if (!S.Sponsors.length) host.append(h("p", { class: "none" }, "Sponsors will be listed here."));
    const I = S.Info;
    $("#sponContact").textContent = I.phone || I.email ? `Want to sponsor race week? Call ${I.phone || ""}${I.phone && I.email ? " or email " : ""}${I.email || ""}.` : "";
  }
  function editSpon(s) {
    const isNew = !s.id;
    openEditor({
      title: isNew ? "Add a sponsor" : "Edit sponsor", sub: "Shows on the Sponsors page and the Home page.",
      fields: [{ k: "name", label: "Sponsor name" }, { k: "role", label: "What they sponsor", ph: "e.g. Tuesday Trailer Race" },
        { k: "link", label: "Website (optional)", type: "url", ph: "https://…" }, { k: "logo", label: "Logo image link (optional)", type: "url", ph: "https://…", hint: "A web link to their logo image. Leave empty to show their initials." },
        { k: "tier", label: "Placement", type: "select", options: [["1", "Featured (gold card, listed first)"], ["2", "Partner"]] }],
      values: { tier: "2", ...s },
      onSave: async v => { if (!v.name) throw new Error("Add the sponsor's name."); await push({ action: "upsert", tab: "Sponsors", row: { id: s.id || uid(), ...v } }); toast("Sponsor saved."); },
      onDelete: isNew ? null : async () => { await push({ action: "delete", tab: "Sponsors", id: s.id }); toast("Sponsor removed."); }
    });
  }
  $("#newSpon").onclick = () => editSpon({});

  /* ---------------- parking ---------------- */
  const SP = PM.SP, BY = PM.BY, fullLabel = PM.fullLabel;
  const PAL = ["#e23b2e", "#2f7de1", "#d98a00", "#8a4fd1", "#12a084", "#c2185b", "#3d5a80", "#5a8f00", "#e0609a", "#8d6236", "#0094c6", "#a07d00"];
  const hash = s => { let x = 0; for (const ch of s.toLowerCase()) x = (x * 31 + ch.charCodeAt(0)) | 0; return Math.abs(x); };
  const gcol = g => g ? PAL[hash(g) % PAL.length] : "#55504a";
  const has = d => d && (d.name || d.group || d.note || d.status === "blocked" || d.status === "reserved");
  let q = "", zoom = 1, showEmpty = false, map = null;
  const matchesQ = (s, qq) => { if (!qq) return true; const d = S.Parking[s.id] || {}; const t = qq.toLowerCase(); return [fullLabel(s), s.id, d.name, d.group, d.note].some(v => v && String(v).toLowerCase().includes(t)); };

  function initMap() {
    if (mapReady) { return; }
    mapReady = true;
    map = PM.build($("#svgHost"), id => editSpot(id));
    setZoom(innerWidth >= 1100 ? fitZ() : 1, false);
    paintAll();
  }
  const wrap = $("#mapwrap");
  function setZoom(z, keep = true) {
    if (!map) return;
    const cx = (wrap.scrollLeft + wrap.clientWidth / 2) / zoom, cy = (wrap.scrollTop + wrap.clientHeight / 2) / zoom;
    zoom = Math.min(3, Math.max(.3, z)); map.svg.setAttribute("width", PM.MW * zoom); map.svg.setAttribute("height", PM.MH * zoom);
    if (keep) { wrap.scrollLeft = cx * zoom - wrap.clientWidth / 2; wrap.scrollTop = cy * zoom - wrap.clientHeight / 2; }
  }
  const fitZ = () => (wrap.clientWidth - 4) / PM.MW;
  $("#zIn").onclick = () => setZoom(zoom * 1.35); $("#zOut").onclick = () => setZoom(zoom / 1.35); $("#zFit").onclick = () => { setZoom(fitZ(), false); wrap.scrollTo(0, 0); };
  const center = s => wrap.scrollTo({ left: (s.b.x + s.b.w / 2) * zoom - wrap.clientWidth / 2, top: (s.b.y + s.b.h / 2) * zoom - wrap.clientHeight / 2, behavior: "smooth" });
  { let drag = null;
    wrap.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" || e.target.closest(".zoom")) return; drag = { x: e.clientX, y: e.clientY, l: wrap.scrollLeft, t: wrap.scrollTop, moved: false }; });
    addEventListener("pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true; wrap.scrollLeft = drag.l - dx; wrap.scrollTop = drag.t - dy; });
    addEventListener("pointerup", () => { if (drag && drag.moved) { const stop = e => { e.stopPropagation(); e.preventDefault(); }; wrap.addEventListener("click", stop, { capture: true, once: true }); setTimeout(() => wrap.removeEventListener("click", stop, { capture: true }), 0); } drag = null; }); }

  const fit = (str, px, size) => { const m = Math.max(1, Math.floor(px / (size * .58))); return str.length > m ? str.slice(0, Math.max(1, m - 1)) + "…" : str; };
  function paint(s) {
    const o = map.G[s.id], d = S.Parking[s.id], on = has(d), { w, h: hh } = s.b, el = PM.el;
    let fill, stroke, ink;
    if (on && d.status === "reserved") { fill = "#4a3d12"; stroke = "#f2c14e"; ink = "#f6efe1"; }
    else if (on && (d.name || d.group)) { fill = gcol(d.group); stroke = fill; ink = "#fff"; }
    else if (s.kind === "area") { fill = "var(--zone)"; stroke = "var(--zones)"; ink = "#f6efe1"; }
    else if (s.row === "V") { fill = "var(--vend)"; stroke = "var(--vends)"; ink = "var(--vends)"; }
    else { fill = s.green ? "var(--spotg)" : "var(--spot)"; stroke = s.green ? "var(--spotgs)" : "var(--spots)"; ink = "#f6efe1"; }
    o.r.setAttribute("style", `fill:${fill};stroke:${stroke}`);
    o.xm.setAttribute("visibility", on && d.status === "blocked" ? "visible" : "hidden");
    const who = on ? (d.name || d.group || (d.status === "blocked" ? "Blocked" : d.status === "reserved" ? "Reserved" : "")) : "";
    o.t.replaceChildren(); o.t.setAttribute("style", `fill:${ink}`);
    if (s.kind === "area") {
      o.t.append(el("tspan", { x: s.b.x + w / 2, dy: who ? "-0.6em" : "0", "font-weight": 700 }, s.label));
      if (who) o.t.append(el("tspan", { x: s.b.x + w / 2, dy: "1.3em", "font-weight": 800 }, fit("→ " + who, w - 10, 9.5)));
    } else {
      const len = s.kind === "h" ? w - 12 : hh - 10, size = s.kind === "h" ? 11 : 9.5;
      o.t.append(el("tspan", { "font-weight": 800 }, s.label));
      if (who) { const rest = fit(who, len - (s.label.length + 1) * size * .62, size); if (rest.length > 1 || s.kind === "h") o.t.append(el("tspan", { "font-weight": 500, dx: 4 }, rest)); }
    }
    const ttl = fullLabel(s) + (who ? ": " + who : " (empty)"); o.ti.textContent = ttl; o.g.setAttribute("aria-label", ttl);
    const m = matchesQ(s, q); o.g.classList.toggle("dim", !!q && !m); o.g.classList.toggle("hit", !!q && m);
  }
  const paintAll = () => { if (map) SP.forEach(paint); };

  function renderFound(host, qq, fromHome) {
    host.replaceChildren(); if (!qq) return;
    const hits = SP.filter(s => matchesQ(s, qq) && (has(S.Parking[s.id]) || s.id.toLowerCase() === qq.toLowerCase()));
    if (!hits.length) {
      const anyAssigned = Object.keys(S.Parking).some(k => S.Parking[k].name || S.Parking[k].group);
      host.append(h("div", { class: "fmore" }, anyAssigned ? "No parking spot matches that yet. Check the spelling, or ask race staff at the gate." : "Parking assignments haven't been posted yet. Check back closer to race week."));
      return;
    }
    for (const s of hits.slice(0, 3)) {
      const d = S.Parking[s.id] || {};
      host.append(h("div", { class: "fcard" },
        h("div", { class: "big" }, fullLabel(s)),
        h("div", { class: "txt" }, h("b", {}, [d.name || "Empty space", d.group ? " · " + d.group : ""].join("")), h("span", {}, (s.row === "Z" ? "Area on the map" : PM.ROWS[s.row]) + (d.note ? " · " + d.note : ""))),
        h("button", { type: "button", onclick: () => { if (fromHome) { location.hash = "#" + s.id; } else showSpot(s.id); } }, "Show on map"),
        h("button", { type: "button", class: "s", onclick: () => copyLink(s.id) }, "Copy link")));
    }
    if (hits.length > 3) host.append(h("div", { class: "fmore" }, `+ ${hits.length - 3} more ${fromHome ? "on the Parking page" : "highlighted on the map"}`));
  }
  function showSpot(id) {
    const s = BY[id]; if (!s) return;
    if (curView !== "parking") show("parking");
    initMap(); setPView("map");
    setTimeout(() => { wrap.scrollIntoView({ block: "center", behavior: "smooth" }); center(s); const g = map.G[id].g; g.classList.remove("flash"); void g.getBBox(); g.classList.add("flash"); setTimeout(() => g.classList.remove("flash"), 3200); }, 60);
  }
  async function copyLink(id) {
    const url = location.origin + location.pathname + "#" + id;
    try { await navigator.clipboard.writeText(url); toast("Link copied. It opens straight to " + fullLabel(BY[id]) + "."); }
    catch (e) { openText("Link to " + fullLabel(BY[id]), url); }
  }
  function chips() {
    const counts = {}; for (const id in S.Parking) { const g = S.Parking[id].group; if (g) counts[g] = (counts[g] || 0) + 1; }
    $("#chips").replaceChildren(...Object.keys(counts).sort((a, b) => a.localeCompare(b)).map(g => {
      const on = q.toLowerCase() === g.toLowerCase(), i = h("i"); i.style.background = gcol(g);
      return h("button", { class: "chip", type: "button", "aria-pressed": String(on), onclick: () => setQ(on ? "" : g) }, i, `${g} · ${counts[g]}`);
    }));
    $("#groups").replaceChildren(...Object.keys(counts).map(v => h("option", { value: v })));
  }
  function plist() {
    const host = $("#plist"); host.replaceChildren(); let any = false;
    for (const row of ["Z", "A", "B", "G", "V"]) {
      const items = SP.filter(s => s.row === row && (showEmpty || has(S.Parking[s.id])) && matchesQ(s, q));
      if (!items.length) continue; any = true;
      host.append(h("div", { class: "lhead" }, h("h2", {}, PM.ROWS[row]), h("span", {}, items.length + (items.length === 1 ? " space" : " spaces"))));
      for (const s of items) {
        const d = S.Parking[s.id] || {};
        const right = d.group ? h("span", { class: "grp", style: "background:" + gcol(d.group) }, d.group) : (d.status === "blocked" || d.status === "reserved") ? h("span", { class: "st" }, d.status.toUpperCase()) : h("span");
        const extra = [d.status === "blocked" && d.group ? "Blocked" : "", d.status === "reserved" && d.group ? "Reserved" : "", d.note || ""].filter(Boolean).join(" · ");
        host.append(h("button", { class: "prow", type: "button", onclick: () => staff ? editSpot(s.id) : showSpot(s.id) },
          h("span", { class: "tag" }, PM.shortLabel(s)),
          h("span", { class: "who" + (d.name ? "" : " empty") }, s.row === "Z" ? (d.name ? s.label + " → " + d.name : s.label) : (d.name || (has(d) ? "—" : "Empty"))),
          right, extra ? h("span", { class: "pnote" }, extra) : null));
      }
    }
    if (!any) host.append(h("p", { class: "none" }, q ? "Nothing matches that search." : "No parking assignments posted yet."));
  }
  function renderParking() { paintAll(); chips(); renderFound($("#found"), q, false); if (!$("#pListView").hidden) plist(); }
  function setQ(v) { q = v.trim(); $("#q").value = v; $("#qx").hidden = !v; renderParking(); if (q && !$("#pMapView").hidden && map) { const s = SP.find(x => matchesQ(x, q) && has(S.Parking[x.id])) || SP.find(x => matchesQ(x, q)); if (s) center(s); } }
  let qt; $("#q").addEventListener("input", e => { clearTimeout(qt); qt = setTimeout(() => setQ(e.target.value), 150); });
  $("#qx").onclick = () => { setQ(""); $("#q").focus(); };
  function setPView(v) { const m = v === "map"; $("#pMapView").hidden = !m; $("#pListView").hidden = m; $("#pMap").setAttribute("aria-pressed", m); $("#pList").setAttribute("aria-pressed", !m); if (!m) plist(); }
  $("#pMap").onclick = () => setPView("map"); $("#pList").onclick = () => setPView("list");
  $("#showEmpty").onchange = e => { showEmpty = e.target.checked; plist(); };

  function editSpot(id) {
    const s = BY[id], d = S.Parking[id] || {};
    if (!staff) {
      if (has(d)) { showSpot(id); toast(fullLabel(s) + ": " + (d.name || d.group || d.status) + (d.group && d.name ? " · " + d.group : "")); }
      else toast(fullLabel(s) + " is open.");
      return;
    }
    const prev = has(d) ? { ...d } : null;
    openEditor({
      title: fullLabel(s), sub: s.row === "Z" ? "Area on the map" : PM.ROWS[s.row],
      fields: [{ k: "name", label: "Who's parked here", ph: "Name, team or car number" }, { k: "group", label: "Class / group", list: "groups", ph: "e.g. Box, No Box, Jr Dragster, Vendor" },
        { k: "note", label: "Notes", type: "textarea", ph: "Phone, trailer length, arrival day…" },
        { k: "status", label: "Status", type: "select", options: [["assigned", "Assigned"], ["reserved", "Reserved (hold for someone)"], ["blocked", "Blocked (don't use)"]] }],
      values: { status: "assigned", ...d }, meta: d.updated ? "Last updated " + fmtWhen(d.updated) : "",
      onSave: async v => {
        const keep = v.name || v.group || v.note || v.status !== "assigned";
        if (keep) await push({ action: "upsert", tab: "Parking", row: { id, ...v, updated: new Date().toISOString() } });
        else await push({ action: "delete", tab: "Parking", id });
        toast((keep ? "Saved " : "Cleared ") + fullLabel(s), () => undoSpot(id, prev));
      },
      onDelete: prev ? async () => { await push({ action: "delete", tab: "Parking", id }); toast("Cleared " + fullLabel(s), () => undoSpot(id, prev)); } : null
    });
  }
  async function undoSpot(id, prev) {
    try { if (prev) await push({ action: "upsert", tab: "Parking", row: { ...prev, id } }); else await push({ action: "delete", tab: "Parking", id }); toast("Undone."); }
    catch (e) { toast(errText(e)); }
  }

  /* ---------------- copy text ---------------- */
  function openText(title, text) { $("#txtTitle").textContent = title; $("#txtBox").value = text; $("#txtOv").hidden = false; $("#txtCopy").focus(); }
  $("#txtClose").onclick = () => $("#txtOv").hidden = true;
  $("#txtOv").addEventListener("click", e => { if (e.target.id === "txtOv") $("#txtOv").hidden = true; });
  $("#txtCopy").onclick = async () => { try { await navigator.clipboard.writeText($("#txtBox").value); toast("Copied."); } catch (e) { $("#txtBox").focus(); $("#txtBox").select(); toast("Select all and copy from the box."); } };
  $("#copyPark").onclick = () => {
    const out = [S.Info.name + " · Parking"];
    for (const row of ["Z", "A", "B", "G", "V"]) {
      const items = SP.filter(s => s.row === row && has(S.Parking[s.id])); if (!items.length) continue;
      out.push("", PM.ROWS[row].toUpperCase());
      for (const s of items) { const d = S.Parking[s.id]; out.push(`${fullLabel(s)}: ${[d.name, d.group && "(" + d.group + ")", d.status && d.status !== "assigned" ? d.status.toUpperCase() : "", d.note && "- " + d.note].filter(Boolean).join(" ")}`); }
    }
    if (out.length === 1) out.push("", "No spaces assigned yet.");
    openText("Parking list", out.join("\n"));
  };

  /* ---------------- start ---------------- */
  function renderAll() { renderInfo(); renderHome(); renderSchedule(); renderUpdates(); renderSponsors(); renderParking(); }
  renderAll(); setSync(); route();
  if (API) {
    pull();
    setInterval(() => { if (document.visibilityState === "visible") pull(); }, 30000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") pull(); });
    if (pin) push({ action: "check" }).then(() => setStaff(true)).catch(e => { if (e.code === "pin" || e.code === "locked") signOut(true); else setStaff(true); });
  }
})();
