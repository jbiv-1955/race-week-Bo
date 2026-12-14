// Parking map drawing. Columns and rows follow the original Parking_Map_2026.xlsx.
window.ParkingMap = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const el = (t, a = {}, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
  const cn = s => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const num = c => typeof c === "number" ? c : cn(c);

  const LW = { D: 6, E: 26, F: 52, G: 52, H: 24, I: 26, J: 26 }, U = 16, X = {}, WD = {};
  let x = 0;
  for (const c of "DEFGHIJ") { X[cn(c)] = x; WD[cn(c)] = LW[c]; x += LW[c]; }
  for (const n of range(cn("K"), cn("EB"))) { X[n] = x; WD[n] = U; x += U; }
  X[cn("EC")] = x; WD[cn("EC")] = 6; x += 6;
  const MW = x;
  const RH = { 2: 24, 3: 24, 4: 20, 5: 6, 6: 6, 7: 26, 8: 26, 9: 26, 10: 26, 11: 14, 12: 24, 13: 24, 14: 22, 15: 20, 16: 20, 17: 20, 18: 12, 19: 26, 20: 22, 21: 28, 22: 28, 23: 28, 24: 12, 25: 6, 26: 28, 27: 28, 28: 22, 29: 44, 30: 18, 31: 10, 32: 20, 33: 20, 34: 20 };
  const Y = {}; let y = 0; for (const r of range(2, 34)) { Y[r] = y; y += RH[r]; }
  const MH = y;
  const box = (c1, r1, c2 = c1, r2 = r1) => { const a = num(c1), b = num(c2); return { x: X[a], y: Y[r1], w: X[b] + WD[b] - X[a], h: Y[r2] + RH[r2] - Y[r1] }; };

  const ROWS = { A: "Row A · by the entrance road", B: "Row B · below the track", G: "Row G", V: "Vendor parking", Z: "Areas" };
  const SP = [], BY = {};
  const add = (id, label, row, b, kind, green) => { const s = { id, label, row, b, kind, green }; SP.push(s); BY[id] = s; };
  const aCols = [...range(cn("AA"), cn("AV")), ...range(cn("AX"), cn("BF")), ...range(cn("BH"), cn("BO"))];
  const aLab = ["OO", "0", ...range(1, 37).map(String)];
  aCols.forEach((c, i) => add("A-" + aLab[i], aLab[i], "A", box(c, 7, c, 10), "v", true));
  let n = 1;
  for (const c of range(cn("K"), cn("DS"))) {
    if (c === cn("V")) continue;
    const b = c <= cn("O") ? box(c, 19, c, 23) : c <= cn("AC") ? box(c, 21, c, 23) : box(c, 20, c, 23);
    add("B-" + n, String(n), "B", b, "v", c >= cn("AX")); n++;
  }
  range(cn("AF"), cn("BF")).forEach((c, i) => add("G-" + (i + 1), "G" + (i + 1), "G", box(c, 26, c, 29), "v", true));
  { const t = Y[5], h = (Y[28] + RH[28] - t) / 24, w = LW.E + LW.F + LW.G;
    for (let i = 0; i < 24; i++) add("V-" + (i + 1), String(i + 1), "V", { x: X[cn("E")], y: t + i * h, w, h }, "h", false); }
  Object.entries({ F: 25, G: 26, K: 27, L: 28, M: 29, N: 30, P: 31, Q: 32, R: 33, S: 34, T: 35, V: 36, W: 37, X: 38, Y: 39 })
    .forEach(([c, v]) => add("V-" + v, String(v), "V", box(c, 29), "v", false));
  [["Z-rvpremier", "RV premier parking R1–R27", box("AC", 12, "AV", 14)], ["Z-racer", "Racer parking R28–R42", box("AX", 12, "BF", 14)],
   ["Z-r43-48", "R43–R48", box("BG", 12, "BI", 14)], ["Z-rv49-61", "RV parking R49–R61", box("BK", 12, "BW", 14)],
   ["Z-rv-east", "RV parking (east end)", box("DT", 20, "DX", 23)], ["Z-lot3", "Lot 3", box("BM", 26, "CZ", 29)]]
    .forEach(([id, l, b]) => add(id, l, "Z", b, "area", false));
  const fullLabel = s => s.row === "Z" ? s.label : s.row === "V" ? "Vendor " + s.label : s.row === "G" ? s.label : s.row + "-" + s.label;
  const shortLabel = s => s.row === "Z" ? "Area" : s.row === "V" ? "V" + s.label : s.row === "G" ? s.label : s.row + "-" + s.label;

  function build(host, onTap) {
    const svg = el("svg", { viewBox: `0 0 ${MW} ${MH}`, role: "img", "aria-label": "Parking map" });
    host.append(svg);
    const R = (b, fill, stroke, extra = {}) => svg.append(el("rect", { x: b.x, y: b.y, width: b.w, height: b.h, fill, stroke: stroke || "none", ...extra }));
    const T = (b, txt, size, fill, rot, weight = 700) => { const cx = b.x + b.w / 2, cy = b.y + b.h / 2; svg.append(el("text", { x: cx, y: cy, "font-size": size, "font-weight": weight, fill, "text-anchor": "middle", "dominant-baseline": "central", "font-family": "Barlow, sans-serif", transform: rot ? `rotate(-90 ${cx} ${cy})` : "" }, txt)); };
    const ROAD = "#3a3f47", INK = "#f6efe1";
    R(box("D", 4, "D", 29), "#6c624f"); R(box("EC", 2, "EC", 34), "#6c624f");
    let b = box("F", 2, "BP", 3); R(b, ROAD, null, { rx: 4 });
    svg.append(el("line", { x1: b.x + 8, x2: b.x + b.w - 8, y1: b.y + b.h / 2, y2: b.y + b.h / 2, stroke: "#f2c14e", "stroke-dasharray": "10 8", "stroke-width": 1.5 }));
    [.15, .5, .85].forEach(f => { const c = { x: b.x + b.w * f - 60, y: b.y + 8, w: 120, h: b.h - 16 }; R(c, ROAD); T(c, "ENTRANCE ROAD", 11, "#fff"); });
    b = box("BQ", 2, "BR", 5); R(b, "#f2c14e"); T(b, "PIT GATE", 10, "#1a1205", true, 800);
    T(box("E", 4, "G", 4), "VENDOR PARKING", 10, "#d9906f");
    b = box("P", 12, "T", 13); R(b, "#2a2f36", "#5d6b7c"); T(b, "GRANDSTANDS", 9, INK);
    b = box("U", 12, "V", 13); R(b, "#c49a2c"); T(b, "CONC.", 8, "#1a1205");
    b = box("W", 12, "AA", 13); R(b, "#2a2f36", "#5d6b7c"); T(b, "GRANDSTANDS", 9, INK);
    b = box("BJ", 12, "BJ", 14); R(b, "#000", "#6c624f"); T(b, "SCORE", 7, "#fff", true);
    b = box("EA", 6, "EB", 8); R(b, "#2a0d0b", "#e23b2e", { "stroke-width": 1.5 }); T(b, "AMBULANCE", 8, "#ff7b70", true);
    b = box("DW", 11, "DX", 13); R(b, "#1b160e", "#b9aa8f", { "stroke-width": 1.5 }); T(b, "TOW TRUCK", 8, INK, true);
    b = box("N", 15, "DY", 17); R(b, "#2b2b2e", "#55555a", { rx: b.h / 2, "stroke-width": 1.5 });
    svg.append(el("line", { x1: b.x + b.h, x2: b.x + b.w - b.h, y1: b.y + b.h / 2, y2: b.y + b.h / 2, stroke: "#8a8a90", "stroke-dasharray": "5 7" }));
    [.1, .3, .5, .7, .9].forEach(f => { const c = { x: b.x + b.w * f - 34, y: b.y + 12, w: 68, h: b.h - 24 }; R(c, "#2b2b2e"); T(c, "TRACK", 13, "#f2c14e", false, 800); });
    b = box("P", 19, "AC", 20); R(b, "#2a2f36", "#5d6b7c"); T(b, "GRANDSTANDS", 11, INK);
    b = box("V", 21, "V", 23); R(b, "#2a0d0b", "#e23b2e", { "stroke-dasharray": "3 3" }); T(b, "FIRE LANE", 7.5, "#ff7b70", true);
    b = box("BH", 26, "BI", 34); R(b, ROAD); T(b, "LOT 3 ENTRANCE", 10, "#fff", true);
    b = box("DC", 26, "DD", 28); R(b, "#1d2f4d", "#5f8fd9"); T(b, "TECH BLDG", 8, "#a9c6f5", true);
    b = box("I", 27, "J", 29); R(b, "#c49a2c");
    [["CONCES-", -18], ["SIONS /", -8], ["SPECTA-", 2], ["TOR", 12], ["GATE", 22]].forEach(([t, dy]) => svg.append(el("text", { x: b.x + b.w / 2, y: b.y + b.h / 2 + dy, "font-size": 8, "font-weight": 700, "text-anchor": "middle", "dominant-baseline": "central", fill: "#1a1205", "font-family": "Barlow, sans-serif" }, t)));
    b = box("H", 29); R(b, "#e23b2e"); T(b, "EXIT", 9, "#fff", true);
    b = box("K", 28, "Y", 28); R(b, "#4a4740"); T(b, "WALKWAY", 10, INK);
    ["O", "U"].forEach(c => R(box(c, 29), "#4a4740"));
    { const a = box("K", 30, "AX", 30), yy = a.y + a.h / 2;
      svg.append(el("line", { x1: a.x, x2: a.x + a.w, y1: yy, y2: yy, stroke: "#b9aa8f", "stroke-dasharray": "2 4", "stroke-width": 1.5 }));
      svg.append(el("text", { x: a.x + a.w + 6, y: yy, "font-size": 9, "font-weight": 700, fill: "#b9aa8f", "dominant-baseline": "central", "font-family": "Barlow, sans-serif" }, "FENCE")); }
    b = box("K", 32, "AZ", 34); R(b, ROAD, null, { rx: 4 });
    svg.append(el("line", { x1: b.x + 8, x2: b.x + b.w - 8, y1: b.y + b.h / 2, y2: b.y + b.h / 2, stroke: "#f2c14e", "stroke-dasharray": "10 8", "stroke-width": 1.5 }));
    [.2, .5, .8].forEach(f => { const c = { x: b.x + b.w * f - 75, y: b.y + 12, w: 150, h: b.h - 24 }; R(c, ROAD); T(c, "LOT 3 ENTRANCE ROAD", 11, "#fff"); });

    const G = {};
    for (const s of SP) {
      const g = el("g", { class: "sp", tabindex: 0, role: "button" });
      const { x, y, w, h } = s.b;
      const r = el("rect", { class: "b", x: x + .5, y: y + .5, width: w - 1, height: h - 1, rx: s.kind === "area" ? 6 : 2, "stroke-width": 1 });
      const t = el("text", { "font-size": s.kind === "h" ? 11 : 9.5, "dominant-baseline": "central", "font-family": "Barlow, sans-serif" });
      const xm = el("path", { d: `M${x + 3} ${y + 3}L${x + w - 3} ${y + h - 3}M${x + w - 3} ${y + 3}L${x + 3} ${y + h - 3}`, stroke: "#e23b2e", "stroke-width": 2, visibility: "hidden" });
      const ti = el("title");
      g.append(ti, r, xm, t);
      if (s.kind === "v") { t.setAttribute("x", x + w / 2); t.setAttribute("y", y + h - 5); t.setAttribute("text-anchor", "start"); t.setAttribute("transform", `rotate(-90 ${x + w / 2} ${y + h - 5})`); }
      else if (s.kind === "h") { t.setAttribute("x", x + 6); t.setAttribute("y", y + h / 2); }
      else { t.setAttribute("x", x + w / 2); t.setAttribute("y", y + h / 2); t.setAttribute("text-anchor", "middle"); }
      g.addEventListener("click", () => onTap(s.id));
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(s.id); } });
      svg.append(g); G[s.id] = { g, r, t, xm, ti };
    }
    return { svg, G };
  }

  return { SP, BY, ROWS, MW, MH, build, el, fullLabel, shortLabel };
})();
