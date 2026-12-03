(() => {
  const STORAGE_KEY = "sust_academy_v1";
  const defaultState = {
    theme: "dark",
    completedChapters: [],
    quizAnswers: {},
    auditDone: [],
    capstone: {
      question: "",
      fourQuestions: "",
      team: "",
      surveyPlan: "",
      focusDialog: "",
      indicatorsGis: "",
      timePlan: "",
      policyBrief: ""
    }
  };

  let state = loadState();
  let currentView = { type: "home", id: null };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(defaultState),
        ...parsed,
        capstone: { ...defaultState.capstone, ...(parsed.capstone || {}) }
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
    updateProgressUI();
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function prettifyMath(expr) {
    return expr
      .replace(/CO_2/g, "CO<sub>2</sub>")
      .replace(/\\times/g, "×")
      .replace(/\\pm/g, "±")
      .replace(/\\rightarrow/g, "→")
      .replace(/_\{([^}]*)\}/g, "<sub>$1</sub>")
      .replace(/_([0-9a-zA-Z]+)/g, "<sub>$1</sub>");
  }

  function renderInline(text) {
    let s = esc(text);
    const codeTokens = [];
    s = s.replace(/`([^`]+)`/g, (_, c) => {
      codeTokens.push(`<code>${c}</code>`);
      return `@@CODE${codeTokens.length - 1}@@`;
    });
    s = s.replace(/\$([^$\n]+)\$/g, (_, m) => `<span class="math-inline">${prettifyMath(m)}</span>`);
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) =>
      url.startsWith("file://") ? `<strong>${label}</strong>` : `<a href="${url}" target="_blank" rel="noopener">${label}</a>`
    );
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    s = s.replace(/@@CODE(\d+)@@/g, (_, i) => codeTokens[Number(i)]);
    return s;
  }

  function renderMarkdown(md) {
    const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    let html = "";
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (line.trim().startsWith("```")) {
        const lang = line.trim().slice(3).trim();
        i++;
        const buf = [];
        while (i < lines.length && !lines[i].trim().startsWith("```")) {
          buf.push(lines[i]);
          i++;
        }
        i++;
        if (lang === "mermaid") continue;
        html += `<pre><code>${esc(buf.join("\n"))}</code></pre>`;
        continue;
      }
      if (/^---+\s*$/.test(line.trim())) {
        html += "<hr style='border:none;border-top:1px solid var(--border);margin:20px 0;' />";
        i++;
        continue;
      }
      const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const secM = hMatch[2].match(/^(\d+)\.(\d+)/);
        const idAttr = secM ? ` id="sec-${secM[1]}-${secM[2]}"` : "";
        html += `<h${hMatch[1].length}${idAttr}>${renderInline(hMatch[2])}</h${hMatch[1].length}>`;
        i++;
        continue;
      }
      if (line.trim().startsWith(">")) {
        const qLines = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          qLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i++;
        }
        const alertMatch = qLines[0].match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]$/i);
        if (alertMatch) {
          const kind = alertMatch[1].toLowerCase();
          const labels = { note: "Megjegyzés", tip: "Gyakorlati tipp / Műhely", important: "Fontos", warning: "Figyelem", caution: "Kritikus szabály" };
          html += `<div class="alert alert-${kind}"><div class="alert-title">${labels[kind] || kind}</div>${renderMarkdown(qLines.slice(1).join("\n"))}</div>`;
        } else {
          html += `<blockquote>${renderMarkdown(qLines.join("\n"))}</blockquote>`;
        }
        continue;
      }
      if (line.trim().startsWith("|") && i + 1 < lines.length && /^\|\s*[:\-| ]+\|$/.test(lines[i + 1].trim())) {
        const parseRow = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());
        const headers = parseRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        html += `<div class="table-wrap"><table><thead><tr>${headers.map(h => `<th>${renderInline(h)}</th>`).join("")}</tr></thead><tbody>`;
        for (const r of rows) html += `<tr>${r.map(c => `<td>${renderInline(c)}</td>`).join("")}</tr>`;
        html += `</tbody></table></div>`;
        continue;
      }
      if (/^\s*[-*]\s+/.test(line)) {
        html += "<ul>";
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          html += `<li>${renderInline(lines[i].replace(/^\s*[-*]\s+/, ""))}</li>`;
          i++;
        }
        html += "</ul>";
        continue;
      }
      if (/^\s*\d+\.\s+/.test(line)) {
        html += "<ol>";
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          html += `<li>${renderInline(lines[i].replace(/^\s*\d+\.\s+/, ""))}</li>`;
          i++;
        }
        html += "</ol>";
        continue;
      }
      if (!line.trim()) { i++; continue; }
      const pLines = [];
      while (
        i < lines.length && lines[i].trim() &&
        !lines[i].trim().startsWith("#") && !lines[i].trim().startsWith(">") &&
        !lines[i].trim().startsWith("```") && !lines[i].trim().startsWith("|") &&
        !/^\s*[-*]\s+/.test(lines[i]) && !/^\s*\d+\.\s+/.test(lines[i]) &&
        !/^---+\s*$/.test(lines[i].trim())
      ) {
        pLines.push(lines[i]);
        i++;
      }
      html += `<p>${renderInline(pLines.join(" "))}</p>`;
    }
    return html;
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const btn = document.getElementById("themeToggle");
    if (btn) btn.textContent = state.theme === "dark" ? "☀" : "☾";
  }

  function calcProgress() {
    const chTotal = window.SUST_DOCS.chapters.length;
    const qTotal = window.SUST_META.quizzes.length;
    const aTotal = window.SUST_META.audit10.length;
    const chDone = state.completedChapters.length;
    const qCorrect = window.SUST_META.quizzes.filter(q => state.quizAnswers[q.id] === q.answer).length;
    const aDone = state.auditDone.length;
    const pct = Math.round(((chDone + qCorrect + aDone) / (chTotal + qTotal + aTotal)) * 100);
    return { pct, chDone, chTotal, qCorrect, qTotal, aDone, aTotal };
  }

  function updateProgressUI() {
    const p = calcProgress();
    const el = document.getElementById("progressText");
    if (el) el.textContent = `${p.pct}%`;
    renderSidebarChapters();
  }

  function renderSidebarChapters() {
    const nav = document.getElementById("chapterNav");
    if (!nav) return;
    nav.innerHTML = window.SUST_META.parts.map(part => {
      const chs = window.SUST_DOCS.chapters.filter(c => c.part === part.id);
      const done = chs.filter(c => state.completedChapters.includes(c.id)).length;
      return `
        <div class="part-group">
          <button class="part-group-btn" data-part="${part.id}">
            <span><span class="part-dot" style="background:${part.color}"></span>${part.roman} (${done}/${chs.length})</span>
            <span style="font-size:11px;color:var(--text-muted)">Útvonal →</span>
          </button>
          ${chs.map(c => {
            const isDone = state.completedChapters.includes(c.id);
            const isActive = currentView.type === "chapter" && currentView.id === c.num;
            return `
              <button class="ch-btn ${isActive ? "active" : ""}" data-ch="${c.num}">
                <span>${c.num}. ${esc(c.title.replace(/\s*\([^)]*\)$/, ""))}</span>
                ${isDone ? '<span class="ch-check">✓</span>' : ""}
              </button>
            `;
          }).join("")}
        </div>
      `;
    }).join("");

    nav.querySelectorAll(".part-group-btn").forEach(btn => {
      btn.onclick = () => navigate({ type: "part", id: Number(btn.dataset.part) });
    });
    nav.querySelectorAll(".ch-btn").forEach(btn => {
      btn.onclick = () => navigate({ type: "chapter", id: Number(btn.dataset.ch) });
    });
  }

  function navigate(view) {
    currentView = view;
    document.querySelectorAll(".sidebar .nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.view === currentView.type);
    });
    renderSidebarChapters();
    const sidebar = document.getElementById("sidebar");
    if (sidebar) sidebar.classList.remove("open");

    const main = document.getElementById("mainContent");
    if (view.type === "home") renderHome(main);
    else if (view.type === "part") renderPart(main, view.id);
    else if (view.type === "chapter") renderChapter(main, view.id);
    else if (view.type === "labs") renderLabs(main);
    else if (view.type === "capstone") renderCapstone(main);
    else if (view.type === "quiz") renderQuiz(main, view.id || 0);
    else if (view.type === "syllabus") renderSyllabus(main);
    else if (view.type === "audit") renderAudit(main);
    else if (view.type === "media" && window.SUST_ENHANCEMENTS) window.SUST_ENHANCEMENTS.renderMediaView(main);
    window.scrollTo({ top: 0, behavior: "instant" });
    if (window.SUST_ENHANCEMENTS) window.SUST_ENHANCEMENTS.onViewRendered(view, main);
  }

  // ==================== HOME ====================
  function renderHome(main) {
    const p = calcProgress();
    main.innerHTML = `
      <section class="hero">
        <div class="hero-badge">Fahy &amp; Rau (SAGE, 2013) • 5 Rész • 10 Fejezet • 4 Interaktív Labor</div>
        <h1>Fenntarthatósági Kutatásmódszertan — Gyakorlati Akadémia</h1>
        <p>A társadalomtudományi fenntarthatósági kutatás teljes gyakorlati eszköztára: lépték- és időérzékeny tervezés, Exeter-mintájú háztartási survey, Arnstein Részvételi Létra és természetes fókuszcsoportok, dialógus-kutatás, HPI / MEFA / HANPP / Ökológiai Lábnyom, városi GIS zajtérképezés és életrajzi időátmenetek.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn emerald" id="startP1">I. Rész Oktatási Útvonal indítása →</button>
          <button class="btn secondary" id="goLabs">Interaktív Laborok (4)</button>
          <button class="btn secondary" id="goCap">Capstone Munkafüzet</button>
          <button class="btn secondary" id="goQuiz">Önellenőrző Kvízek (20+5)</button>
        </div>
      </section>

      <section class="stat-row">
        <div class="stat-card"><div class="stat-val">${p.chDone} / ${p.chTotal}</div><div class="stat-label">Elvégzett fejezetek</div></div>
        <div class="stat-card"><div class="stat-val">${p.qCorrect} / ${p.qTotal}</div><div class="stat-label">Helyes kvízválaszok</div></div>
        <div class="stat-card"><div class="stat-val">${p.aDone} / ${p.aTotal}</div><div class="stat-label">10 pontos Audit</div></div>
        <div class="stat-card"><div class="stat-val" style="color:var(--emerald)">${p.pct}%</div><div class="stat-label">Összesített haladás</div></div>
      </section>

      <h2 style="margin-bottom:6px;color:var(--text-strong);">Teljes 5 Részes Oktatási Útvonal</h2>
      <p style="margin-top:0;color:var(--text-muted);font-size:14px;">Kattints bármelyik részre a saját részletes képzési útvonalához, moduljaihoz és fejezeteihez!</p>

      <div class="pathway-grid">
        ${window.SUST_META.parts.map(part => {
          const done = part.chapters.filter(n => state.completedChapters.includes(`ch${n}`)).length;
          return `
            <div class="pathway-card" style="border-top-color:${part.color}" data-open-part="${part.id}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="pathway-tag" style="color:${part.color}">${part.roman} • ${part.hours}</span>
                <span style="font-size:12px;color:var(--text-muted)">${done}/${part.chapters.length} kész</span>
              </div>
              <h3 class="pathway-title">${esc(part.title)}</h3>
              <p style="font-size:13px;color:var(--text-muted);margin:0;">${esc(part.summary)}</p>
              <div class="pathway-outcome"><strong>Kimenet:</strong> ${esc(part.outcome)}</div>
              <div style="margin-top:auto;font-size:12.5px;font-weight:700;color:${part.color};">Útvonal megnyitása →</div>
            </div>
          `;
        }).join("")}
      </div>
    `;
    document.getElementById("startP1").onclick = () => navigate({ type: "part", id: 1 });
    document.getElementById("goLabs").onclick = () => navigate({ type: "labs" });
    document.getElementById("goCap").onclick = () => navigate({ type: "capstone" });
    document.getElementById("goQuiz").onclick = () => navigate({ type: "quiz", id: 0 });
    main.querySelectorAll("[data-open-part]").forEach(el => {
      el.onclick = () => navigate({ type: "part", id: Number(el.dataset.openPart) });
    });
  }

  // ==================== PART ROADMAP ====================
  function renderPart(main, partId) {
    const part = window.SUST_META.parts.find(p => p.id === partId);
    if (!part) return renderHome(main);
    const pq = window.SUST_META.quizzes.filter(q => q.part === part.id);
    const qc = pq.filter(q => state.quizAnswers[q.id] === q.answer).length;

    main.innerHTML = `
      <div class="hero" style="border-left:5px solid ${part.color}">
        <div class="hero-badge" style="color:${part.color}">${part.roman} • Oktatási Útvonal • ${part.hours}</div>
        <h1>${esc(part.title)}</h1>
        <p>${esc(part.summary)}</p>
        <div style="font-size:13.5px;color:var(--text-strong);"><strong>Elvárt gyakorlati kimenet:</strong> ${esc(part.outcome)}</div>
      </div>

      <h2 style="color:var(--text-strong);margin-bottom:8px;">Lépésről lépésre oktatási útvonal</h2>
      <div class="step-flow">
        ${part.roadmap.map(s => {
          const isDone = state.completedChapters.includes(`ch${s.ch}`);
          return `
            <div class="step-node" data-go-ch="${s.ch}">
              <div class="step-badge" style="background:${isDone ? "var(--emerald)" : part.color}">${isDone ? "✓" : s.step}</div>
              <div>
                <div style="font-weight:700;color:var(--text-strong);font-size:15px;">${s.ch}. fejezet: ${esc(s.title)} <span style="font-size:12px;color:var(--text-muted);font-weight:500;">(${s.time})</span></div>
                <div class="step-meta"><strong>Tanulási cél:</strong> ${esc(s.goal)}</div>
                <div class="step-meta"><strong>Gyakorlati kimenet:</strong> ${esc(s.deliverable)}</div>
              </div>
              <button class="btn secondary">Megnyitás →</button>
            </div>
          `;
        }).join("")}
      </div>

      <div class="gate-box">
        <div>
          <div style="font-weight:800;color:var(--emerald);font-size:12px;text-transform:uppercase;">${part.roman} – ÖNELLENŐRZŐ KAPU</div>
          <div style="font-weight:600;color:var(--text-strong);margin-top:3px;">${esc(part.gateQuestion)}</div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:3px;">Kvíz eredményed: <strong>${qc}/${pq.length}</strong></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn emerald" id="pQuizBtn">${part.roman} Kvíz &amp; Eset</button>
          <button class="btn secondary" id="pCapBtn">Capstone Munkalap</button>
          ${part.id < 5 ? `<button class="btn" id="pNextBtn">Tovább: ${part.id + 1}. Rész →</button>` : `<button class="btn" id="pAuditBtn">10 Pontos Audit →</button>`}
        </div>
      </div>
    `;
    main.querySelectorAll("[data-go-ch]").forEach(el => {
      el.onclick = () => navigate({ type: "chapter", id: Number(el.dataset.goCh) });
    });
    document.getElementById("pQuizBtn").onclick = () => navigate({ type: "quiz", id: part.id });
    document.getElementById("pCapBtn").onclick = () => navigate({ type: "capstone" });
    const nBtn = document.getElementById("pNextBtn");
    if (nBtn) nBtn.onclick = () => navigate({ type: "part", id: part.id + 1 });
    const aBtn = document.getElementById("pAuditBtn");
    if (aBtn) aBtn.onclick = () => navigate({ type: "audit" });
  }

  // ==================== CHAPTER ====================
  function renderChapter(main, chNum) {
    const ch = window.SUST_DOCS.chapters.find(c => c.num === chNum);
    if (!ch) return renderHome(main);
    const part = window.SUST_META.parts.find(p => p.id === ch.part);
    const isDone = state.completedChapters.includes(ch.id);

    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <button class="ghost-btn" id="backPartBtn">← ${part.roman}: ${esc(part.title)} (Útvonal)</button>
        <button class="btn ${isDone ? "emerald" : "secondary"}" id="toggleDoneBtn">
          ${isDone ? "✓ Fejezet teljesítve" : "○ Megjelölés teljesítettként"}
        </button>
      </div>
      <article class="card md-body">${renderMarkdown(ch.markdown)}</article>
      <div class="ch-footer">
        <div>${chNum > 1 ? `<button class="btn secondary" id="prevChBtn">← ${chNum - 1}. fejezet</button>` : ""}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn secondary" id="chQuizBtn">${part.roman} Kvíz</button>
          ${chNum < 10 ? `<button class="btn" id="nextChBtn">Következő: ${chNum + 1}. fejezet →</button>` : `<button class="btn emerald" id="finBtn">10 Pontos Audit →</button>`}
        </div>
      </div>
    `;
    document.getElementById("backPartBtn").onclick = () => navigate({ type: "part", id: ch.part });
    document.getElementById("toggleDoneBtn").onclick = () => {
      if (state.completedChapters.includes(ch.id)) state.completedChapters = state.completedChapters.filter(x => x !== ch.id);
      else state.completedChapters.push(ch.id);
      saveState();
      renderChapter(main, chNum);
    };
    const prev = document.getElementById("prevChBtn");
    if (prev) prev.onclick = () => navigate({ type: "chapter", id: chNum - 1 });
    const next = document.getElementById("nextChBtn");
    if (next) next.onclick = () => navigate({ type: "chapter", id: chNum + 1 });
    const fin = document.getElementById("finBtn");
    if (fin) fin.onclick = () => navigate({ type: "audit" });
    document.getElementById("chQuizBtn").onclick = () => navigate({ type: "quiz", id: ch.part });
  }

  // ==================== 4 INTERACTIVE LABS ====================
  function renderLabs(main) {
    main.innerHTML = `
      <div class="hero">
        <div class="hero-badge">4 Interaktív Fenntarthatósági Kutatási Labor</div>
        <h1>Gyakorlati Tervezők és Szimulátorok</h1>
        <p>Próbáld ki élőben a könyv kulcseszközeit: Arnstein Részvételi Létra, Exeter szisztematikus mintavétel és elemzéspárosító, többdimenziós indikátor-mátrix és életesemény-átmeneti szimulátor!</p>
      </div>

      <!-- LAB 1: ARNSTEIN -->
      <section class="lab-card">
        <h2>Labor 1: Arnstein Részvételi Létra &amp; Bevonástervező (3. fejezet – Anna Davies)</h2>
        <p style="font-size:13.5px;color:var(--text-muted);">Húzd a csúszkát az 1. foktól a 8. fokig, és nézd meg, milyen fenntarthatósági kutatási/tervezési gyakorlat tartozik hozzá!</p>
        <div class="slider-row">
          <label for="arnSlider"><strong>Részvételi fok (1–8):</strong></label>
          <input type="range" id="arnSlider" min="1" max="8" step="1" value="6" />
          <strong id="arnVal">6 / 8</strong>
        </div>
        <div id="arnOut" class="card" style="background:var(--bg);box-shadow:none;"></div>
      </section>

      <!-- LAB 2: EXETER SAMPLING -->
      <section class="lab-card">
        <h2>Labor 2: Exeter Háztartási Survey – Szisztematikus Mintavétel &amp; Elemzéspárosító (2. fejezet)</h2>
        <p style="font-size:13.5px;color:var(--text-muted);">Számold ki a szisztematikus mintavételi intervallumot (<em>k = N / n</em>) a Royal Mail / címjegyzék-alapú <strong>Contact-and-Collect</strong> terepmunkához!</p>
        <div class="slider-row">
          <label for="popSlider"><strong>Helyszín háztartásai (N):</strong></label>
          <input type="range" id="popSlider" min="500" max="10000" step="250" value="4000" />
          <strong id="popVal">4 000</strong>
        </div>
        <div class="slider-row">
          <label for="sampSlider"><strong>Célminta (n):</strong></label>
          <input type="range" id="sampSlider" min="50" max="1000" step="50" value="400" />
          <strong id="sampVal">400</strong>
        </div>
        <div id="exeterOut" class="stat-row" style="margin-top:12px;"></div>
      </section>

      <!-- LAB 3: INDICATOR MATRIX -->
      <section class="lab-card">
        <h2>Labor 3: Fenntarthatósági Indikátor Összehasonlító Mátrix (5–7. fejezet)</h2>
        <div class="pill-tabs">
          <button class="pill-tab active" data-ind="all">Összes (7)</button>
          <button class="pill-tab" data-ind="social">Jólléti / Gazdasági (GDP, HDI, HPI, ES)</button>
          <button class="pill-tab" data-ind="bio">Biofizikai &amp; GIS (MEFA, HANPP, EF, GIS)</button>
        </div>
        <div id="indTableWrap"></div>
      </section>

      <!-- LAB 4: LIFE EVENTS -->
      <section class="lab-card">
        <h2>Labor 4: Életesemény-Átmenet &amp; Időfelhasználás Szimulátor (8–9. fejezet)</h2>
        <div class="field-group">
          <label for="lifeSelect">Válassz egy kritikus életeseményt (Jaeger-Erben, 8. fej.):</label>
          <select id="lifeSelect">
            <option value="move">Lakóhely-váltás / Költözés új városrészbe</option>
            <option value="baby">Első gyermek születése</option>
            <option value="job">Munkahelyváltás / Távmunkára átállás</option>
            <option value="retire">Nyugdíjba vonulás</option>
          </select>
        </div>
        <div id="lifeOut" class="card" style="background:var(--bg);box-shadow:none;"></div>
      </section>
    `;

    // Lab 1 logic
    const rungs = [
      null,
      { name: "1. Manipuláció", band: "Nem-részvétel", color: "var(--rose)", desc: "A lakosságot csak utólagos „nevelésre” vagy egy már eldöntött beruházás legitimálására használják.", ex: "PR-tanácsadó testület valódi beleszólás nélkül." },
      { name: "2. Terápia", band: "Nem-részvétel", color: "var(--rose)", desc: "A tiltakozókat „tájékozatlannak” vagy irracionálisnak tekintik, és „meg akarják gyógyítani” az aggodalmaikat.", ex: "Lakossági ellenállás puszta NIMBY-ként való lesöprése (vö. Garavan 4. fej.)." },
      { name: "3. Tájékoztatás", band: "Látszat-részvétel (Tokenism)", color: "var(--amber)", desc: "Egyirányú információközlés; nincs visszacsatolási vagy tárgyalási csatorna.", ex: "Kiállítások, szórólapok, figyelemfelhívó kampányok." },
      { name: "4. Konzultáció", band: "Látszat-részvétel (Tokenism)", color: "var(--amber)", desc: "Megkérdezik a véleményeket, de semmi garancia nincs arra, hogy a döntésben megjelennek.", ex: "Hagyományos közvélemény-kutatások (MORI), egyszeri lakossági fórumok." },
      { name: "5. Megnyugtatás (Placation)", band: "Látszat-részvétel (Tokenism)", color: "var(--amber)", desc: "Néhány közösségi képviselőt beengednek a bizottságba, de a döntéshozók megtartják a vétójogot.", ex: "Tanácsadó fókuszcsoportok, amelyek eredményeit a tervezési rendszer nem köteles beépíteni." },
      { name: "6. Partnerség", band: "Állampolgári hatalom", color: "var(--emerald)", desc: "Megosztott tervezési és döntéshozatali felelősség az intézmények és a közösségek között.", ex: "Kétüléses természetes fókuszcsoportok + közös jövőképalkotás (visioning) és backcasting bekötve a városstratégiába." },
      { name: "7. Delegált hatalom", band: "Állampolgári hatalom", color: "var(--emerald)", desc: "A lakossági képviselők többségi döntési jogot kapnak egy adott helyi programban.", ex: "Részvételi költségvetés zöldfelület-fejlesztésre vagy polgári esküdtszék kötelező ajánlással." },
      { name: "8. Állampolgári kontroll", band: "Állampolgári hatalom", color: "var(--emerald)", desc: "A közösség teljes mértékben irányítja a helyi erőforrások és programok tervezését és működtetését.", ex: "Közösségi tulajdonú energiaszövetkezetek, Transition Towns önigazgató kezdeményezések." }
    ];
    const updateArn = () => {
      const v = Number(document.getElementById("arnSlider").value);
      const r = rungs[v];
      document.getElementById("arnVal").textContent = `${v} / 8`;
      document.getElementById("arnOut").innerHTML = `
        <div style="font-size:12px;font-weight:800;text-transform:uppercase;color:${r.color};">${esc(r.band)}</div>
        <h3 style="margin:4px 0 8px;">${esc(r.name)}</h3>
        <p style="margin:6px 0;font-size:13.5px;">${esc(r.desc)}</p>
        <p style="margin:6px 0;font-size:13px;color:var(--text-muted);"><strong>Fenntarthatósági példa:</strong> ${esc(r.ex)}</p>
      `;
    };
    document.getElementById("arnSlider").oninput = updateArn;
    updateArn();

    // Lab 2 logic
    const updateExeter = () => {
      const N = Number(document.getElementById("popSlider").value);
      const n = Number(document.getElementById("sampSlider").value);
      const k = Math.max(1, Math.round(N / n));
      const se = (Math.sqrt(0.25 / n) * 100 * 1.96).toFixed(1).replace(".", ",");
      document.getElementById("popVal").textContent = N.toLocaleString("hu-HU");
      document.getElementById("sampVal").textContent = `${n} háztartás`;
      document.getElementById("exeterOut").innerHTML = `
        <div class="stat-card"><div class="stat-val" style="color:var(--emerald)">Minden ${k}. ház</div><div class="stat-label">Mintavételi intervallum (k = N/n)</div></div>
        <div class="stat-card"><div class="stat-val" style="color:var(--sky)">±${se}%</div><div class="stat-label">Becsült 95%-os hibahatár (50/50)</div></div>
        <div class="stat-card"><div class="stat-val">3–4 nap</div><div class="stat-label">Contact-and-Collect visszagyűjtési idő</div></div>
      `;
    };
    document.getElementById("popSlider").oninput = updateExeter;
    document.getElementById("sampSlider").oninput = updateExeter;
    updateExeter();

    // Lab 3 logic
    const inds = [
      { cat: "social", name: "GDP / GNP", ch: "1., 5. fej.", measures: "Piaci gazdasági kibocsátás pénzben", pros: "Globálisan egységes, gyorsan elérhető.", cons: "Láthatatlanná teszi a környezetpusztítást, jóllétet és egyenlőtlenséget." },
      { cat: "social", name: "HDI (Human Development Index)", ch: "1., 5. fej.", measures: "Jövedelem + várható élettartam + oktatás", pros: "Túllép a puszta gazdasági növekedésen.", cons: "Önmagában nem tartalmazza az ökológiai korlátokat." },
      { cat: "social", name: "HPI (Happy Planet Index)", ch: "1., 5. fej.", measures: "Élettartam × Szubjektív jóllét / Ökológiai lábnyom", pros: "Összeköti az emberi jóllétet a bolygóhatárokkal.", cons: "Szubjektív jóllét kulturális összehasonlíthatósága vitatott." },
      { cat: "social", name: "Ökológiai Tér (Ecological Space)", ch: "5. fej.", measures: "Igazságos, bolygóhatárokon belüli erőforrás-részesedés", pros: "Kiemeli az Észak–Dél elosztási igazságosságot.", cons: "Politikailag érzékeny, nehezebb konszenzust elérni róla." },
      { cat: "bio", name: "MEFA (Anyag- és energiaáramlás)", ch: "6. fej.", measures: "Társadalmi anyagcsere (tonna, joule)", pros: "Fizikai alapú, nem torzítják az árak.", cons: "Nem méri külön a toxicitást vagy társadalmi eloszlást." },
      { cat: "bio", name: "HANPP (Biomassza-kisajátítás)", ch: "6. fej.", measures: "Ökoszisztéma nettó elsődleges termelésének emberi aránya", pros: "Közvetlenül jelzi a földhasználat és biodiverzitás terhelését.", cons: "Magas adatigény, nehezebb laikus kommunikáció." },
      { cat: "bio", name: "Ökológiai Lábnyom (EF) + GIS", ch: "6–7. fej.", measures: "Szükséges produktív terület (gha) / Térbeli környezeti terhelés (pl. zaj)", pros: "Rendkívül erős vizuális kommunikációs és tudatformáló erő.", cons: "Aggregációs egyszerűsítések; társadalmi rétegzéssel együtt ad teljes képet." }
    ];
    const renderInds = (filter) => {
      const rows = filter === "all" ? inds : inds.filter(x => x.cat === filter);
      document.getElementById("indTableWrap").innerHTML = `
        <div class="table-wrap"><table>
          <thead><tr><th>Indikátor</th><th>Fejezet</th><th>Mit mér?</th><th>Erősség</th><th>Korlát</th></tr></thead>
          <tbody>${rows.map(r => `<tr><td><strong>${esc(r.name)}</strong></td><td>${esc(r.ch)}</td><td>${esc(r.measures)}</td><td>${esc(r.pros)}</td><td>${esc(r.cons)}</td></tr>`).join("")}</tbody>
        </table></div>
      `;
    };
    renderInds("all");
    main.querySelectorAll("[data-ind]").forEach(btn => {
      btn.onclick = () => {
        main.querySelectorAll("[data-ind]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        renderInds(btn.dataset.ind);
      };
    });

    // Lab 4 logic
    const lifeMap = {
      move: {
        window: "Új környezetben még nincsenek bejáratott közlekedési és vásárlási rutinok -> ideális időpont ingyenes 1 hónapos tömegközlekedési bérlet, helyi kerékpártérkép vagy helyi piac bemutatására!",
        lockin: "Ha az új lakóhelyen nincs jó tömegközlekedés, az első 3 hónapban rögzülő autóhasználat évekre bebetonozódik.",
        time: "Ingázási idő megnövekedése „időszegénységet” okoz, ami gyors, csomagolt/karbonintenzív fogyasztás felé tol (Rau & Edmondson, 9. fej.)."
      },
      baby: {
        window: "Erősödik az egészség- és jövőorientáció (intergenerációs felelősség) -> nyitottság vegyszermentes, helyi bioélelmiszerre, használt babaeszköz-cserekörökre.",
        lockin: "Klasszikus karbon-ugrás: autóvásárlás, gyakoribb mosás, magasabb fűtési hőmérséklet, eldobható termékek az időnyomás miatt.",
        time: "Drasztikus idő-átszerveződés és alváshiány -> a kényelmi megoldások (Shove: comfort/convenience) felülírják a zöld attitűdöket!"
      },
      job: {
        window: "Részleges távmunka vagy új belvárosi munkahely azonnal csökkentheti a heti ingázási kilométereket és megnyithatja a kerékpározás lehetőségét.",
        lockin: "Otthoni napközbeni fűtés/hűtés növekedése, vagy ha a felszabaduló időt hétvégi repülős/autós szabadidős utakra fordítják („visszapattanó hatás”).",
        time: "A rugalmasabb munkaidő csökkenti az időnyomást, lehetővé téve a lassabb, helyi közlekedést és főzést."
      },
      retire: {
        window: "Megszűnik a napi időnyomás -> több idő jut helyi vásárlásra, főzésre, gyaloglásra, közösségi kertészkedésre és önkéntességre.",
        lockin: "Megnövekedett szabadidős turizmus/repülés és egész napos lakásfűtés idősebb, rosszul szigetelt ingatlanokban.",
        time: "Teljes időkultúra-váltás: a felgyorsult munkaidőből a lassabb hétköznapi ritmus felé."
      }
    };
    const updateLife = () => {
      const m = lifeMap[document.getElementById("lifeSelect").value];
      document.getElementById("lifeOut").innerHTML = `
        <p style="margin:6px 0;font-size:13.5px;"><strong style="color:var(--emerald);">★ Fenntarthatósági lehetőségablak:</strong> ${esc(m.window)}</p>
        <p style="margin:6px 0;font-size:13.5px;"><strong style="color:var(--rose);">⚠ Karbon-bebetonozás kockázata:</strong> ${esc(m.lockin)}</p>
        <p style="margin:6px 0;font-size:13.5px;"><strong style="color:var(--sky);">⏱ Időfelhasználási dimenzió (9. fej.):</strong> ${esc(m.time)}</p>
      `;
    };
    document.getElementById("lifeSelect").onchange = updateLife;
    updateLife();
  }

  // ==================== CAPSTONE ====================
  function renderCapstone(main) {
    const c = state.capstone;
    main.innerHTML = `
      <div class="hero">
        <div class="hero-badge">Végigfutó Fenntarthatósági Mesterprojekt (I–V. Rész)</div>
        <h1>Interaktív Capstone Munkafüzet</h1>
        <p>Töltsd ki a saját fenntarthatósági kutatási tervedet automatikus mentéssel, vagy tölts be egy előkészített indítósablont (A / B / C téma), és exportáld egy kattintással Markdown fájlba!</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
          <button class="btn secondary" id="preA">A téma: Városi mobilitás</button>
          <button class="btn secondary" id="preB">B téma: Háztartási átmenet</button>
          <button class="btn secondary" id="preC">C téma: Helyi konfliktus</button>
          <button class="btn emerald" id="expMd">⬇ Munkalap letöltése (.md)</button>
        </div>
      </div>
      <div class="card">
        <div class="field-group"><label>Kutatási kérdés / Téma</label><input type="text" data-cap="question" value="${esc(c.question)}" placeholder="Pl.: Hogyan váltható ki a napi autóhasználat elővárosi kerékpárral és közösségi közlekedéssel?" /></div>
        <div class="field-group"><label>I. Rész – A 4 alapvető kérdés (Ki dönt? Honnan tudjuk? Milyen időtávon? Nyertesek/vesztesek?)</label><textarea rows="3" data-cap="fourQuestions">${esc(c.fourQuestions)}</textarea></div>
        <div class="field-group"><label>I. Rész – Ontológiai alapállás és 5 fős transzdiszciplináris csapat</label><textarea rows="3" data-cap="team">${esc(c.team)}</textarea></div>
        <div class="grid-2">
          <div class="field-group"><label>II. Rész – Háztartási Survey (Cél, 3 Részcél, Mintavétel, Contact-and-Collect)</label><textarea rows="4" data-cap="surveyPlan">${esc(c.surveyPlan)}</textarea></div>
          <div class="field-group"><label>II. Rész – Arnstein Létra, Természetes Fókuszcsoportok &amp; Dialógus</label><textarea rows="4" data-cap="focusDialog">${esc(c.focusDialog)}</textarea></div>
        </div>
        <div class="grid-2">
          <div class="field-group"><label>III. Rész – Integrált indikátorok (HPI/MEFA/HANPP/EF) + 4 rétegű GIS</label><textarea rows="4" data-cap="indicatorsGis">${esc(c.indicatorsGis)}</textarea></div>
          <div class="field-group"><label>IV. Rész – Idődimenzió (Életesemények + 24 órás időnapló)</label><textarea rows="4" data-cap="timePlan">${esc(c.timePlan)}</textarea></div>
        </div>
        <div class="field-group"><label>V. Rész – 1 oldalas Policy Brief fő üzenete (rövid vs. hosszú távú értékek)</label><textarea rows="3" data-cap="policyBrief">${esc(c.policyBrief)}</textarea></div>
      </div>
    `;
    main.querySelectorAll("[data-cap]").forEach(el => {
      el.oninput = () => { state.capstone[el.dataset.cap] = el.value; saveState(); };
    });
    const setPreset = (obj) => { state.capstone = { ...state.capstone, ...obj }; saveState(); renderCapstone(main); };
    document.getElementById("preA").onclick = () => setPreset({
      question: "Hogyan váltható ki a napi elővárosi autóhasználat kerékpárral és közösségi közlekedéssel?",
      fourQuestions: "Ki dönt: városvezetés + helyi lakosok + közlekedéskutatók. Időtáv: 5–10 év. Nyertesek: tiszta levegő, gyerekek, alacsonyabb költség; Vesztesek (rövid távon): ingázó autósok parkolási komfortja.",
      team: "Kritikai realista keret. Csapat: közlekedésszociológus, társadalomföldrajzos (GIS), akusztikai/közlekedési mérnök, helyi szülői szervezet, önkormányzati közlekedési iroda.",
      surveyPlan: "Cél: mobilitási szokások és akadályok feltárása. Részcélok: (1) napi módok mérése, (2) klaszter-szegmentáció, (3) többszörös regresszió. Szisztematikus minta (n=400/övezet), Contact-and-Collect.",
      focusDialog: "Arnstein 6. fok (Partnerség): 6 nem-aktivista természetes csoport (szülői közösség, sportklub, nyugdíjasklub) 2 üléses fókuszcsoportja saját helyszínükön.",
      indicatorsGis: "Biofizikai: CO2/fő és MEFA üzemanyag-áramlás. GIS 4 réteg: úthálózat, zajszint (dB), iskolák/óvodák elhelyezkedése, veszélyes kereszteződések.",
      timePlan: "Életesemény-interjúk újonnan kiköltözőkkel és kisgyermekes családokkal + 24 órás mobilitási időnapló az időszegénység feltárására.",
      policyBrief: "Rövid távú költség (P+R, biztonságos bicikliút) mellett 5 éves egészségügyi/zajcsökkenési és lakossági elégedettségi térkép bemutatása."
    });
    document.getElementById("preB").onclick = () => setPreset({
      question: "Milyen társadalmi normák és élethelyzeti fordulópontok segítik a háztartások energia- és hulladékátmenetét?",
      fourQuestions: "Ki dönt: háztartások + energiaszolgáltatók + önkormányzat. Időtáv: 3–5 éves panel. Nyertesek/vesztesek: energiaszegénységben élők védelme.",
      team: "Gyakorlatelméleti (Shove) + kritikai realista keret. Csapat: környezetszociológus, pszichológus, épületenergetikus, társasházi közös képviselők, civil energiaszövetkezet.",
      surveyPlan: "Semleges borítójú háztartási survey (otthon vs. nyaralás sites of practice összehasonlítással!), n=600 rétegzett minta, leválasztható adatlap a nyereményjátékhoz.",
      focusDialog: "Arnstein 6–7. fok: társasházi lakóközösségi fókuszcsoportok + visszatekintő jövőkép-műhely (backcasting).",
      indicatorsGis: "MEFA háztartási energia/hulladék (kWh, kg) + Ökológiai Lábnyom + GIS hőtérkép és társasházi korszerűsítési prioritási zónák.",
      timePlan: "Longitudinális életrajzi interjúk költözés és nyugdíjba vonulás mentén (Jaeger-Erben) + szezonális időnapló.",
      policyBrief: "Célzott támogatás nem általános kampányokkal, hanem lakásvásárláskor/költözéskor felkínált „lehetőségablak” tanácsadással."
    });
    document.getElementById("preC").onclick = () => setPreset({
      question: "Hogyan kezelhető demokratikusan egy helyi zöldterület-beépítés vagy ipari beruházás körüli környezeti konfliktus?",
      fourQuestions: "Ki dönt: helyi közösség vs. befektető/állam. Időtáv: több generáció (intergenerációs igazságosság). Nyertesek: tőke/adóbevétel; Vesztesek: helyi megélhetés, táj, identitás.",
      team: "Konstruktivista + kritikai realista híd. Csapat: konfliktusszociológus, emberföldrajzos, ökológus, helyi közösségi szóvivők, mediátor.",
      surveyPlan: "Kiegészítő helyi attitűd-felmérés semleges egyetemi keretezéssel (politikai logó nélkül!), hogy a csendes többség hangja is látszódjon.",
      focusDialog: "Freire-alapú dialógus-kutatás (Garavan, 4. fej.): az érzelmek, helyi történelem és „mi vs. ők” feszültség nyílt elfogadása; 2 üléses természetes fókuszcsoportok.",
      indicatorsGis: "HANPP (termőföld/biomassza veszteség), HPI/helyi jóllét, GIS zaj-, víz- és zöldfelület-hozzáférési térkép.",
      timePlan: "Közösségi életrajzi idővonal a helyi táj 30 éves változásáról + jövő generációkra szóló intergenerációs forgatókönyvek.",
      policyBrief: "A kizárólag GDP-alapú hatástanulmány kiváltása kötelező többkritériumú, részvételi társadalmi-ökológiai értékeléssel."
    });
    document.getElementById("expMd").onclick = () => {
      const x = state.capstone;
      const out = `# Fenntarthatósági Kutatási Capstone Munkalap\n\n**Kutatási kérdés:** ${x.question}\n\n## I. Rész – Keretezés és Transzdiszciplinaritás\n- **4 alapvető kérdés:** ${x.fourQuestions}\n- **Ontológia és csapat:** ${x.team}\n\n## II. Rész – Helyi életvilágok\n- **Háztartási Survey:** ${x.surveyPlan}\n- **Fókuszcsoport & Dialógus:** ${x.focusDialog}\n\n## III. Rész – Indikátorok & GIS\n${x.indicatorsGis}\n\n## IV. Rész – Idődimenzió\n${x.timePlan}\n\n## V. Rész – Policy Brief\n${x.policyBrief}\n`;
      const blob = new Blob([out], { type: "text/markdown;charset=utf-8" });
      const u = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = u; a.download = "fenntarthatosagi_capstone_munkalap.md"; a.click();
      URL.revokeObjectURL(u);
    };
  }

  // ==================== QUIZ ====================
  function renderQuiz(main, filterPart) {
    let activePart = filterPart || 0;
    const renderInner = () => {
      const list = activePart === 0 ? window.SUST_META.quizzes : window.SUST_META.quizzes.filter(q => q.part === activePart);
      const answered = list.filter(q => state.quizAnswers[q.id] !== undefined).length;
      const correct = list.filter(q => state.quizAnswers[q.id] === q.answer).length;
      const pct = list.length ? Math.round((correct / list.length) * 100) : 0;
      const cases = activePart === 0 ? window.SUST_META.caseStudies : window.SUST_META.caseStudies.filter(c => c.part === activePart);

      main.innerHTML = `
        <div class="hero">
          <div class="hero-badge">Diagnosztikai Önellenőrzés • 20 Kérdés + 5 Esettanulmány</div>
          <h1>Önellenőrző Kvízek és Esettanulmányok (I–V. Rész)</h1>
          <div class="pill-tabs" style="margin-bottom:0;margin-top:12px;">
            <button class="pill-tab ${activePart === 0 ? "active" : ""}" data-qp="0">Mind (20+5)</button>
            <button class="pill-tab ${activePart === 1 ? "active" : ""}" data-qp="1">I. Rész</button>
            <button class="pill-tab ${activePart === 2 ? "active" : ""}" data-qp="2">II. Rész</button>
            <button class="pill-tab ${activePart === 3 ? "active" : ""}" data-qp="3">III. Rész</button>
            <button class="pill-tab ${activePart === 4 ? "active" : ""}" data-qp="4">IV. Rész</button>
            <button class="pill-tab ${activePart === 5 ? "active" : ""}" data-qp="5">V. Rész</button>
          </div>
        </div>
        <div class="stat-row">
          <div class="stat-card"><div class="stat-val">${answered} / ${list.length}</div><div class="stat-label">Megválaszolt</div></div>
          <div class="stat-card"><div class="stat-val" style="color:var(--emerald)">${correct} / ${list.length}</div><div class="stat-label">Helyes válasz</div></div>
          <div class="stat-card"><div class="stat-val" style="color:${pct >= 80 ? "var(--emerald)" : "var(--amber)"}">${pct}%</div><div class="stat-label">${pct >= 80 ? "✓ Teljesítve (≥80%)" : "Cél: ≥80%"}</div></div>
        </div>
        ${list.map((q, idx) => {
          const chosen = state.quizAnswers[q.id];
          const isAns = chosen !== undefined;
          return `
            <div class="quiz-card">
              <div style="font-size:11.5px;color:var(--text-muted);font-weight:700;margin-bottom:4px;">${q.part}. RÉSZ • ${q.ch}. fejezet • Kérdés #${idx + 1}</div>
              <div class="quiz-q">${esc(q.q)}</div>
              <div class="quiz-opts">
                ${q.options.map((opt, oi) => {
                  let cls = "quiz-opt";
                  if (isAns) { if (oi === q.answer) cls += " correct"; else if (oi === chosen) cls += " wrong"; }
                  return `<button class="${cls}" data-qid="${q.id}" data-oi="${oi}">${String.fromCharCode(65 + oi)}) ${esc(opt)}</button>`;
                }).join("")}
              </div>
              ${isAns ? `
                <div class="quiz-explain">
                  <strong>${chosen === q.answer ? "✓ Helyes!" : "✗ Nem egészen."}</strong> ${esc(q.explain)}
                  <div style="margin-top:6px;"><button class="ghost-btn" style="padding:4px 9px;font-size:12px;" data-jch="${q.ch}">→ Ugrás a ${q.ch}. fejezethez</button></div>
                </div>
              ` : ""}
            </div>
          `;
        }).join("")}
        <h2 style="color:var(--text-strong);margin-top:26px;">Esettanulmány-elemzések (${cases.length} db)</h2>
        ${cases.map((cs, ci) => `
          <div class="card" style="margin-bottom:14px;">
            <h3 style="margin-top:0;color:var(--sky);">${esc(cs.title)}</h3>
            <blockquote style="margin:10px 0;padding:12px 14px;border-left:4px solid var(--amber);background:rgba(245,158,11,0.1);border-radius:0 9px 9px 0;">${esc(cs.prompt)}</blockquote>
            <p style="font-weight:700;font-size:14px;">Feladat: ${esc(cs.task)}</p>
            <button class="btn secondary" data-cbtn="${ci}">Mintamegoldás mutatása / elrejtése</button>
            <div id="csol${ci}" style="display:none;margin-top:12px;" class="quiz-explain">
              <ul style="margin:0;padding-left:18px;">${cs.solution.map(s => `<li style="margin:6px 0;">${esc(s)}</li>`).join("")}</ul>
            </div>
          </div>
        `).join("")}
      `;
      main.querySelectorAll("[data-qp]").forEach(b => b.onclick = () => { activePart = Number(b.dataset.qp); renderInner(); });
      main.querySelectorAll("[data-qid]").forEach(b => b.onclick = () => { state.quizAnswers[b.dataset.qid] = Number(b.dataset.oi); saveState(); renderInner(); });
      main.querySelectorAll("[data-jch]").forEach(b => b.onclick = () => navigate({ type: "chapter", id: Number(b.dataset.jch) }));
      main.querySelectorAll("[data-cbtn]").forEach(b => b.onclick = () => {
        const el = document.getElementById(`csol${b.dataset.cbtn}`);
        el.style.display = el.style.display === "none" ? "block" : "none";
      });
    };
    renderInner();
  }

  // ==================== SYLLABUS ====================
  function renderSyllabus(main) {
    main.innerHTML = `
      <div class="hero">
        <div class="hero-badge">10 Hetes Önálló és Szemináriumi Ütemterv</div>
        <h1>Strukturált 10 Hetes Képzési Terv</h1>
        <p>Kövesd ezt a 10 hetes ütemtervet önálló tanuláshoz (heti 3–4 óra) vagy egyetemi szemináriumi kurzus vezetéséhez!</p>
      </div>
      <div class="card">
        <div class="table-wrap"><table>
          <thead><tr><th>Hét</th><th>Rész / Fejezet</th><th>Téma</th><th>Gyakorlati mérföldkő</th></tr></thead>
          <tbody>
            ${window.SUST_META.syllabus10.map(w => `
              <tr>
                <td><strong>${esc(w.week)}</strong></td>
                <td>${w.part}. rész • ${esc(w.ch)}</td>
                <td><strong>${esc(w.topic)}</strong></td>
                <td style="color:var(--emerald);font-weight:600;">${esc(w.output)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table></div>
      </div>
    `;
  }

  // ==================== 10-POINT AUDIT ====================
  function renderAudit(main) {
    const done = state.auditDone.length;
    main.innerHTML = `
      <div class="hero">
        <div class="hero-badge">Záró Eszköztár • ${done} / 10 kipipálva</div>
        <h1>10 Pontos Fenntarthatósági Kutatási Audit</h1>
        <p>Minden valódi fenntarthatósági kutatás elindítása vagy leadása előtt ellenőrizd és pipáld ki mind a 10 kritériumot!</p>
      </div>
      <div>
        ${window.SUST_META.audit10.map(it => {
          const chk = state.auditDone.includes(it.id);
          return `
            <label class="check-item ${chk ? "done" : ""}">
              <input type="checkbox" data-aid="${it.id}" ${chk ? "checked" : ""} />
              <div>
                <div style="font-weight:700;color:var(--text-strong);">${esc(it.title)}</div>
                <div style="font-size:13.5px;color:var(--text-muted);">${esc(it.desc)}</div>
              </div>
            </label>
          `;
        }).join("")}
      </div>
    `;
    main.querySelectorAll("[data-aid]").forEach(cb => {
      cb.onchange = () => {
        const id = cb.dataset.aid;
        if (cb.checked && !state.auditDone.includes(id)) state.auditDone.push(id);
        else if (!cb.checked) state.auditDone = state.auditDone.filter(x => x !== id);
        saveState();
        renderAudit(main);
      };
    });
  }

  // ==================== SEARCH ====================
  function initSearch() {
    const input = document.getElementById("globalSearch");
    const box = document.getElementById("searchResults");
    if (!input || !box) return;
    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      if (q.length < 2) { box.classList.add("hidden"); return; }
      const hits = [];
      for (const ch of window.SUST_DOCS.chapters) {
        const idx = ch.markdown.toLowerCase().indexOf(q);
        if (idx !== -1 || ch.title.toLowerCase().includes(q)) {
          const snip = idx !== -1 ? ch.markdown.slice(Math.max(0, idx - 40), idx + 85).replace(/[#*>`\n]+/g, " ") : ch.title;
          hits.push({ title: `${ch.num}. fejezet: ${ch.title}`, meta: `...${snip}...`, action: () => navigate({ type: "chapter", id: ch.num }) });
        }
      }
      for (const qz of window.SUST_META.quizzes) {
        if (qz.q.toLowerCase().includes(q) || qz.explain.toLowerCase().includes(q)) {
          hits.push({ title: `Kvíz (${qz.part}. Rész / ${qz.ch}. fej.)`, meta: qz.q.slice(0, 95) + "...", action: () => navigate({ type: "quiz", id: qz.part }) });
        }
      }
      box.innerHTML = hits.length
        ? hits.slice(0, 10).map((h, i) => `<div class="search-hit" data-hit="${i}"><span class="search-hit-title">${esc(h.title)}</span><span class="search-hit-meta">${esc(h.meta)}</span></div>`).join("")
        : `<div class="search-hit"><span class="search-hit-meta">Nincs találat erre: „${esc(q)}”</span></div>`;
      box.querySelectorAll("[data-hit]").forEach(el => {
        el.onclick = () => { box.classList.add("hidden"); input.value = ""; hits[Number(el.dataset.hit)].action(); };
      });
      box.classList.remove("hidden");
    });
    document.addEventListener("click", e => { if (!e.target.closest(".search-wrap")) box.classList.add("hidden"); });
  }

  function init() {
    applyTheme();
    document.getElementById("themeToggle").onclick = () => { state.theme = state.theme === "dark" ? "light" : "dark"; applyTheme(); saveState(); };
    document.getElementById("brandHome").onclick = () => navigate({ type: "home" });
    document.getElementById("progressPill").onclick = () => navigate({ type: "home" });
    document.getElementById("sidebarToggle").onclick = () => document.getElementById("sidebar").classList.toggle("open");
    document.querySelectorAll(".sidebar .nav-item").forEach(btn => btn.onclick = () => navigate({ type: btn.dataset.view }));
    document.getElementById("resetProgressBtn").onclick = () => {
      if (confirm("Biztosan törlöd az elmentett haladásodat és munkalapodat?")) {
        localStorage.removeItem(STORAGE_KEY);
        state = structuredClone(defaultState);
        applyTheme(); updateProgressUI(); navigate({ type: "home" });
      }
    };
    window.SUST_BRIDGE = { navigate };
    initSearch();
    updateProgressUI();
    navigate({ type: "home" });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
