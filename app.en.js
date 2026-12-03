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
          const labels = { note: "Note", tip: "Practical tip / Workshop", important: "Important", warning: "Warning", caution: "Critical rule" };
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
            <span style="font-size:11px;color:var(--text-muted)">Pathway →</span>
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
        <div class="hero-badge">Fahy &amp; Rau (SAGE, 2013) • 5 Parts • 10 Chapters • 4 Interactive Labs</div>
        <h1>Sustainability Research Methods — Practical Academy</h1>
        <p>The complete practical toolkit for social science sustainability research: scale- and time-sensitive design, Exeter-style household survey, Arnstein Participation Ladder and natural focus groups, dialogue research, HPI / MEFA / HANPP / Ecological Footprint, urban GIS noise mapping, and biographical time transitions.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn emerald" id="startP1">Start Part I Pathway →</button>
          <button class="btn secondary" id="goLabs">Interactive Labs (4)</button>
          <button class="btn secondary" id="goCap">Capstone Workbook</button>
          <button class="btn secondary" id="goQuiz">Self-Check Quizzes (20+5)</button>
        </div>
      </section>

      <section class="stat-row">
        <div class="stat-card"><div class="stat-val">${p.chDone} / ${p.chTotal}</div><div class="stat-label">Chapters completed</div></div>
        <div class="stat-card"><div class="stat-val">${p.qCorrect} / ${p.qTotal}</div><div class="stat-label">Correct quiz answers</div></div>
        <div class="stat-card"><div class="stat-val">${p.aDone} / ${p.aTotal}</div><div class="stat-label">10-Point Audit</div></div>
        <div class="stat-card"><div class="stat-val" style="color:var(--emerald)">${p.pct}%</div><div class="stat-label">Overall progress</div></div>
      </section>

      <h2 style="margin-bottom:6px;color:var(--text-strong);">Full 5-Part Learning Pathway</h2>
      <p style="margin-top:0;color:var(--text-muted);font-size:14px;">Click any part to see your detailed learning pathway, modules, and chapters!</p>

      <div class="pathway-grid">
        ${window.SUST_META.parts.map(part => {
          const done = part.chapters.filter(n => state.completedChapters.includes(`ch${n}`)).length;
          return `
            <div class="pathway-card" style="border-top-color:${part.color}" data-open-part="${part.id}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="pathway-tag" style="color:${part.color}">${part.roman} • ${part.hours}</span>
                <span style="font-size:12px;color:var(--text-muted)">${done}/${part.chapters.length} done</span>
              </div>
              <h3 class="pathway-title">${esc(part.title)}</h3>
              <p style="font-size:13px;color:var(--text-muted);margin:0;">${esc(part.summary)}</p>
              <div class="pathway-outcome"><strong>Outcome:</strong> ${esc(part.outcome)}</div>
              <div style="margin-top:auto;font-size:12.5px;font-weight:700;color:${part.color};">Open pathway →</div>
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
        <div class="hero-badge" style="color:${part.color}">${part.roman} • Learning Pathway • ${part.hours}</div>
        <h1>${esc(part.title)}</h1>
        <p>${esc(part.summary)}</p>
        <div style="font-size:13.5px;color:var(--text-strong);"><strong>Expected practical outcome:</strong> ${esc(part.outcome)}</div>
      </div>

      <h2 style="color:var(--text-strong);margin-bottom:8px;">Step-by-step learning pathway</h2>
      <div class="step-flow">
        ${part.roadmap.map(s => {
          const isDone = state.completedChapters.includes(`ch${s.ch}`);
          return `
            <div class="step-node" data-go-ch="${s.ch}">
              <div class="step-badge" style="background:${isDone ? "var(--emerald)" : part.color}">${isDone ? "✓" : s.step}</div>
              <div>
                <div style="font-weight:700;color:var(--text-strong);font-size:15px;">Chapter ${s.ch}: ${esc(s.title)} <span style="font-size:12px;color:var(--text-muted);font-weight:500;">(${s.time})</span></div>
                <div class="step-meta"><strong>Learning goal:</strong> ${esc(s.goal)}</div>
                <div class="step-meta"><strong>Practical outcome:</strong> ${esc(s.deliverable)}</div>
              </div>
              <button class="btn secondary">Open →</button>
            </div>
          `;
        }).join("")}
      </div>

      <div class="gate-box">
        <div>
          <div style="font-weight:800;color:var(--emerald);font-size:12px;text-transform:uppercase;">${part.roman} – SELF-CHECK GATE</div>
          <div style="font-weight:600;color:var(--text-strong);margin-top:3px;">${esc(part.gateQuestion)}</div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:3px;">Quiz result: <strong>${qc}/${pq.length}</strong></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn emerald" id="pQuizBtn">${part.roman} Quiz &amp; Case</button>
          <button class="btn secondary" id="pCapBtn">Capstone Worksheet</button>
          ${part.id < 5 ? `<button class="btn" id="pNextBtn">Next: Part ${part.id + 1} →</button>` : `<button class="btn" id="pAuditBtn">10-Point Audit →</button>`}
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
        <button class="ghost-btn" id="backPartBtn">← ${part.roman}: ${esc(part.title)} (Pathway)</button>
        <button class="btn ${isDone ? "emerald" : "secondary"}" id="toggleDoneBtn">
          ${isDone ? "✓ Chapter completed" : "○ Mark as completed"}
        </button>
      </div>
      <article class="card md-body">${renderMarkdown(ch.markdown)}</article>
      <div class="ch-footer">
        <div>${chNum > 1 ? `<button class="btn secondary" id="prevChBtn">← Chapter ${chNum - 1}</button>` : ""}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn secondary" id="chQuizBtn">${part.roman} Quiz</button>
          ${chNum < 10 ? `<button class="btn" id="nextChBtn">Next: Chapter ${chNum + 1} →</button>` : `<button class="btn emerald" id="finBtn">10-Point Audit →</button>`}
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
        <div class="hero-badge">4 Interactive Sustainability Research Labs</div>
        <h1>Practical Planners and Simulators</h1>
        <p>Try out the book's key tools live: Arnstein Participation Ladder, Exeter systematic sampling and analysis matcher, multidimensional indicator matrix, and life event transition simulator!</p>
      </div>

      <!-- LAB 1: ARNSTEIN -->
      <section class="lab-card">
        <h2>Lab 1: Arnstein Participation Ladder &amp; Engagement Planner (Ch. 3 – Anna Davies)</h2>
        <p style="font-size:13.5px;color:var(--text-muted);">Drag the slider from rung 1 to 8 and see what sustainability research/planning practice corresponds to each!</p>
        <div class="slider-row">
          <label for="arnSlider"><strong>Participation rung (1–8):</strong></label>
          <input type="range" id="arnSlider" min="1" max="8" step="1" value="6" />
          <strong id="arnVal">6 / 8</strong>
        </div>
        <div id="arnOut" class="card" style="background:var(--bg);box-shadow:none;"></div>
      </section>

      <!-- LAB 2: EXETER SAMPLING -->
      <section class="lab-card">
        <h2>Lab 2: Exeter Household Survey – Systematic Sampling &amp; Analysis Matcher (Ch. 2)</h2>
        <p style="font-size:13.5px;color:var(--text-muted);">Calculate the systematic sampling interval (<em>k = N / n</em>) for Royal Mail / address-based <strong>Contact-and-Collect</strong> fieldwork!</p>
        <div class="slider-row">
          <label for="popSlider"><strong>Households at site (N):</strong></label>
          <input type="range" id="popSlider" min="500" max="10000" step="250" value="4000" />
          <strong id="popVal">4 000</strong>
        </div>
        <div class="slider-row">
          <label for="sampSlider"><strong>Target sample (n):</strong></label>
          <input type="range" id="sampSlider" min="50" max="1000" step="50" value="400" />
          <strong id="sampVal">400</strong>
        </div>
        <div id="exeterOut" class="stat-row" style="margin-top:12px;"></div>
      </section>

      <!-- LAB 3: INDICATOR MATRIX -->
      <section class="lab-card">
        <h2>Lab 3: Sustainability Indicator Comparison Matrix (Ch. 5–7)</h2>
        <div class="pill-tabs">
          <button class="pill-tab active" data-ind="all">All (7)</button>
          <button class="pill-tab" data-ind="social">Well-being / Economic (GDP, HDI, HPI, ES)</button>
          <button class="pill-tab" data-ind="bio">Biophysical &amp; GIS (MEFA, HANPP, EF, GIS)</button>
        </div>
        <div id="indTableWrap"></div>
      </section>

      <!-- LAB 4: LIFE EVENTS -->
      <section class="lab-card">
        <h2>Lab 4: Life Event Transition &amp; Time Use Simulator (Ch. 8–9)</h2>
        <div class="field-group">
          <label for="lifeSelect">Choose a critical life event (Jaeger-Erben, Ch. 8):</label>
          <select id="lifeSelect">
            <option value="move">Moving home / Relocating to a new neighborhood</option>
            <option value="baby">Birth of first child</option>
            <option value="job">Changing jobs / Switching to remote work</option>
            <option value="retire">Retirement</option>
          </select>
        </div>
        <div id="lifeOut" class="card" style="background:var(--bg);box-shadow:none;"></div>
      </section>
    `;

    // Lab 1 logic
    const rungs = [
      null,
      { name: "1. Manipulation", band: "Non-participation", color: "var(--rose)", desc: "The public is only used for post-hoc 'education' or to legitimize a pre-decided investment.", ex: "PR advisory board without real influence." },
      { name: "2. Therapy", band: "Non-participation", color: "var(--rose)", desc: "Protesters are seen as 'uninformed' or irrational, and their concerns are to be 'cured'.", ex: "Dismissing public resistance as mere NIMBYism (cf. Garavan Ch. 4)." },
      { name: "3. Informing", band: "Tokenism", color: "var(--amber)", desc: "One-way information; no feedback or negotiation channel.", ex: "Exhibitions, flyers, awareness campaigns." },
      { name: "4. Consultation", band: "Tokenism", color: "var(--amber)", desc: "Opinions are asked, but there is no guarantee they will be reflected in decisions.", ex: "Traditional opinion polls (MORI), one-off public forums." },
      { name: "5. Placation", band: "Tokenism", color: "var(--amber)", desc: "Some community representatives are allowed on committees, but decision-makers retain veto power.", ex: "Advisory focus groups whose results are not binding for planners." },
      { name: "6. Partnership", band: "Citizen power", color: "var(--emerald)", desc: "Shared planning and decision-making responsibility between institutions and communities.", ex: "Two-session natural focus groups + joint visioning and backcasting integrated into city strategy." },
      { name: "7. Delegated power", band: "Citizen power", color: "var(--emerald)", desc: "Community representatives have majority decision power in a given local program.", ex: "Participatory budgeting for green space or citizens' jury with binding recommendations." },
      { name: "8. Citizen control", band: "Citizen power", color: "var(--emerald)", desc: "The community fully controls the planning and operation of local resources and programs.", ex: "Community-owned energy cooperatives, Transition Towns self-governance initiatives." }
    ];
    const updateArn = () => {
      const v = Number(document.getElementById("arnSlider").value);
      const r = rungs[v];
      document.getElementById("arnVal").textContent = `${v} / 8`;
      document.getElementById("arnOut").innerHTML = `
        <div style="font-size:12px;font-weight:800;text-transform:uppercase;color:${r.color};">${esc(r.band)}</div>
        <h3 style="margin:4px 0 8px;">${esc(r.name)}</h3>
        <p style="margin:6px 0;font-size:13.5px;">${esc(r.desc)}</p>
        <p style="margin:6px 0;font-size:13px;color:var(--text-muted);"><strong>Sustainability example:</strong> ${esc(r.ex)}</p>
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
      document.getElementById("popVal").textContent = N.toLocaleString("en-US");
      document.getElementById("sampVal").textContent = `${n} households`;
      document.getElementById("exeterOut").innerHTML = `
        <div class="stat-card"><div class="stat-val" style="color:var(--emerald)">Every ${k}th house</div><div class="stat-label">Sampling interval (k = N/n)</div></div>
        <div class="stat-card"><div class="stat-val" style="color:var(--sky)">±${se}%</div><div class="stat-label">Estimated 95% margin of error (50/50)</div></div>
        <div class="stat-card"><div class="stat-val">3–4 days</div><div class="stat-label">Contact-and-Collect return time</div></div>
      `;
    };
    document.getElementById("popSlider").oninput = updateExeter;
    document.getElementById("sampSlider").oninput = updateExeter;
    updateExeter();

    // Lab 3 logic
    const inds = [
      { cat: "social", name: "GDP / GNP", ch: "Ch. 1, 5", measures: "Market economic output in money", pros: "Globally standardized, quickly available.", cons: "Hides environmental destruction, well-being, and inequality." },
      { cat: "social", name: "HDI (Human Development Index)", ch: "Ch. 1, 5", measures: "Income + life expectancy + education", pros: "Goes beyond mere economic growth.", cons: "Does not include ecological limits by itself." },
      { cat: "social", name: "HPI (Happy Planet Index)", ch: "Ch. 1, 5", measures: "Life expectancy × subjective well-being / Ecological footprint", pros: "Links human well-being to planetary boundaries.", cons: "Comparability of subjective well-being is debated." },
      { cat: "social", name: "Ecological Space", ch: "Ch. 5", measures: "Fair, within-planet resource share", pros: "Highlights North–South distributional justice.", cons: "Politically sensitive, harder to reach consensus." },
      { cat: "bio", name: "MEFA (Material and Energy Flow Analysis)", ch: "Ch. 6", measures: "Societal metabolism (tons, joules)", pros: "Physically based, not distorted by prices.", cons: "Does not separately measure toxicity or social distribution." },
      { cat: "bio", name: "HANPP (Human Appropriation of Net Primary Production)", ch: "Ch. 6", measures: "Human share of ecosystem net primary production", pros: "Directly indicates land use and biodiversity pressure.", cons: "High data demand, harder to communicate to laypeople." },
      { cat: "bio", name: "Ecological Footprint (EF) + GIS", ch: "Ch. 6–7", measures: "Required productive area (gha) / Spatial environmental load (e.g. noise)", pros: "Very strong visual communication and awareness-raising power.", cons: "Aggregation simplifications; gives a full picture only with social stratification." }
    ];
    const renderInds = (filter) => {
      const rows = filter === "all" ? inds : inds.filter(x => x.cat === filter);
      document.getElementById("indTableWrap").innerHTML = `
        <div class="table-wrap"><table>
          <thead><tr><th>Indicator</th><th>Chapter</th><th>What does it measure?</th><th>Strength</th><th>Limitation</th></tr></thead>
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
        window: "In a new environment, travel and shopping routines are not yet fixed → ideal time for a free 1-month public transport pass, local bike map, or local market introduction!",
        lockin: "If the new home lacks good public transport, car use habits formed in the first 3 months can become entrenched for years.",
        time: "Increased commuting time causes 'time poverty', pushing toward fast, packaged/carbon-intensive consumption (Rau & Edmondson, Ch. 9)."
      },
      baby: {
        window: "Health and future orientation strengthen (intergenerational responsibility) → openness to chemical-free, local organic food, used baby gear swap circles.",
        lockin: "Classic carbon jump: car purchase, more frequent washing, higher heating, disposable products due to time pressure.",
        time: "Drastic time reorganization and sleep deprivation → convenience solutions (Shove: comfort/convenience) override green attitudes!"
      },
      job: {
        window: "Partial remote work or new downtown job can immediately reduce weekly commuting kilometers and open up cycling opportunities.",
        lockin: "Increase in daytime home heating/cooling, or if freed-up time is spent on weekend flying/driving trips ('rebound effect').",
        time: "More flexible work hours reduce time pressure, enabling slower, local travel and cooking."
      },
      retire: {
        window: "Daily time pressure disappears → more time for local shopping, cooking, walking, community gardening, and volunteering.",
        lockin: "Increased leisure tourism/flying and all-day home heating in older, poorly insulated homes.",
        time: "Complete time culture shift: from accelerated work time to a slower everyday rhythm."
      }
    };
    const updateLife = () => {
      const m = lifeMap[document.getElementById("lifeSelect").value];
      document.getElementById("lifeOut").innerHTML = `
        <p style="margin:6px 0;font-size:13.5px;"><strong style="color:var(--emerald);">★ Sustainability opportunity window:</strong> ${esc(m.window)}</p>
        <p style="margin:6px 0;font-size:13.5px;"><strong style="color:var(--rose);">⚠ Carbon lock-in risk:</strong> ${esc(m.lockin)}</p>
        <p style="margin:6px 0;font-size:13.5px;"><strong style="color:var(--sky);">⏱ Time use dimension (Ch. 9):</strong> ${esc(m.time)}</p>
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
        <div class="hero-badge">Capstone Sustainability Master Project (Parts I–V)</div>
        <h1>Interactive Capstone Workbook</h1>
        <p>Fill in your own sustainability research plan with autosave, or load a prepared starter template (Topic A / B / C), and export to Markdown file in one click!</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
          <button class="btn secondary" id="preA">Topic A: Urban mobility</button>
          <button class="btn secondary" id="preB">Topic B: Household transition</button>
          <button class="btn secondary" id="preC">Topic C: Local conflict</button>
          <button class="btn emerald" id="expMd">⬇ Download worksheet (.md)</button>
        </div>
      </div>
      <div class="card">
        <div class="field-group"><label>Research question / Topic</label><input type="text" data-cap="question" value="${esc(c.question)}" placeholder="E.g.: How can daily car use be replaced by suburban cycling and public transport?" /></div>
        <div class="field-group"><label>Part I – The 4 fundamental questions (Who decides? How do we know? What time frame? Winners/losers?)</label><textarea rows="3" data-cap="fourQuestions">${esc(c.fourQuestions)}</textarea></div>
        <div class="field-group"><label>Part I – Ontological stance and 5-member transdisciplinary team</label><textarea rows="3" data-cap="team">${esc(c.team)}</textarea></div>
        <div class="grid-2">
          <div class="field-group"><label>Part II – Household Survey (Goal, 3 Subgoals, Sampling, Contact-and-Collect)</label><textarea rows="4" data-cap="surveyPlan">${esc(c.surveyPlan)}</textarea></div>
          <div class="field-group"><label>Part II – Arnstein Ladder, Natural Focus Groups &amp; Dialogue</label><textarea rows="4" data-cap="focusDialog">${esc(c.focusDialog)}</textarea></div>
        </div>
        <div class="grid-2">
          <div class="field-group"><label>Part III – Integrated indicators (HPI/MEFA/HANPP/EF) + 4-layer GIS</label><textarea rows="4" data-cap="indicatorsGis">${esc(c.indicatorsGis)}</textarea></div>
          <div class="field-group"><label>Part IV – Time dimension (Life events + 24-hour time diary)</label><textarea rows="4" data-cap="timePlan">${esc(c.timePlan)}</textarea></div>
        </div>
        <div class="field-group"><label>Part V – 1-page Policy Brief main message (short vs. long-term values)</label><textarea rows="3" data-cap="policyBrief">${esc(c.policyBrief)}</textarea></div>
      </div>
    `;
    main.querySelectorAll("[data-cap]").forEach(el => {
      el.oninput = () => { state.capstone[el.dataset.cap] = el.value; saveState(); };
    });
    const setPreset = (obj) => { state.capstone = { ...state.capstone, ...obj }; saveState(); renderCapstone(main); };
    document.getElementById("preA").onclick = () => setPreset({
      question: "How can daily suburban car use be replaced by cycling and public transport?",
      fourQuestions: "Who decides: city leadership + local residents + transport researchers. Time frame: 5–10 years. Winners: clean air, children, lower costs; Losers (short term): comfort of commuter car parking.",
      team: "Critical realist framework. Team: transport sociologist, human geographer (GIS), acoustics/transport engineer, local parent group, municipal transport office.",
      surveyPlan: "Goal: reveal mobility habits and barriers. Subgoals: (1) measure daily modes, (2) cluster segmentation, (3) multiple regression. Systematic sample (n=400/zone), Contact-and-Collect.",
      focusDialog: "Arnstein rung 6 (Partnership): 6 non-activist natural groups (parent community, sports club, pensioners' club) 2-session focus groups at their own venues.",
      indicatorsGis: "Biophysical: CO2/capita and MEFA fuel flow. GIS 4 layers: road network, noise level (dB), school/kindergarten locations, dangerous intersections.",
      timePlan: "Life event interviews with new movers and families with young children + 24-hour mobility time diary to reveal time poverty.",
      policyBrief: "Alongside short-term costs (P+R, safe bike lanes), present 5-year health/noise reduction and resident satisfaction maps."
    });
    document.getElementById("preB").onclick = () => setPreset({
      question: "What social norms and life turning points support household energy and waste transition?",
      fourQuestions: "Who decides: households + energy providers + municipality. Time frame: 3–5 year panel. Winners/losers: protection of those in energy poverty.",
      team: "Practice theory (Shove) + critical realist framework. Team: environmental sociologist, psychologist, building energy expert, condominium representatives, civil energy cooperative.",
      surveyPlan: "Neutral cover household survey (compare home vs. holiday sites of practice!), n=600 stratified sample, detachable form for prize draw.",
      focusDialog: "Arnstein rung 6–7: condominium community focus groups + retrospective visioning workshop (backcasting).",
      indicatorsGis: "MEFA household energy/waste (kWh, kg) + Ecological Footprint + GIS heat map and condominium retrofit priority zones.",
      timePlan: "Longitudinal biographical interviews around moving and retirement (Jaeger-Erben) + seasonal time diary.",
      policyBrief: "Targeted support not via general campaigns, but with 'opportunity window' advice offered at home purchase/move."
    });
    document.getElementById("preC").onclick = () => setPreset({
      question: "How can a local green space development or industrial investment conflict be managed democratically?",
      fourQuestions: "Who decides: local community vs. investor/state. Time frame: multiple generations (intergenerational justice). Winners: capital/tax revenue; Losers: local livelihoods, landscape, identity.",
      team: "Constructivist + critical realist bridge. Team: conflict sociologist, human geographer, ecologist, local community spokespersons, mediator.",
      surveyPlan: "Supplementary local attitude survey with neutral university framing (no political logo!) so the silent majority's voice is visible.",
      focusDialog: "Freire-based dialogue research (Garavan, Ch. 4): open acceptance of emotions, local history, and 'us vs. them' tension; 2-session natural focus groups.",
      indicatorsGis: "HANPP (arable land/biomass loss), HPI/local well-being, GIS noise, water, and green space access maps.",
      timePlan: "Community biographical timeline of 30 years of local landscape change + intergenerational scenarios for future generations.",
      policyBrief: "Replace GDP-only impact assessment with mandatory multi-criteria, participatory socio-ecological evaluation."
    });
    document.getElementById("expMd").onclick = () => {
      const x = state.capstone;
      const out = `# Sustainability Research Capstone Worksheet\n\n**Research question:** ${x.question}\n\n## Part I – Framing and Transdisciplinarity\n- **4 fundamental questions:** ${x.fourQuestions}\n- **Ontology and team:** ${x.team}\n\n## Part II – Local lifeworlds\n- **Household Survey:** ${x.surveyPlan}\n- **Focus Group & Dialogue:** ${x.focusDialog}\n\n## Part III – Indicators & GIS\n${x.indicatorsGis}\n\n## Part IV – Time dimension\n${x.timePlan}\n\n## Part V – Policy Brief\n${x.policyBrief}\n`;
      const blob = new Blob([out], { type: "text/markdown;charset=utf-8" });
      const u = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = u; a.download = "sustainability_capstone_worksheet.md"; a.click();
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
          <div class="hero-badge">Diagnostic Self-Check • 20 Questions + 5 Case Studies</div>
          <h1>Self-Check Quizzes and Case Studies (Parts I–V)</h1>
          <div class="pill-tabs" style="margin-bottom:0;margin-top:12px;">
            <button class="pill-tab ${activePart === 0 ? "active" : ""}" data-qp="0">All (20+5)</button>
            <button class="pill-tab ${activePart === 1 ? "active" : ""}" data-qp="1">Part I</button>
            <button class="pill-tab ${activePart === 2 ? "active" : ""}" data-qp="2">Part II</button>
            <button class="pill-tab ${activePart === 3 ? "active" : ""}" data-qp="3">Part III</button>
            <button class="pill-tab ${activePart === 4 ? "active" : ""}" data-qp="4">Part IV</button>
            <button class="pill-tab ${activePart === 5 ? "active" : ""}" data-qp="5">Part V</button>
          </div>
        </div>
        <div class="stat-row">
          <div class="stat-card"><div class="stat-val">${answered} / ${list.length}</div><div class="stat-label">Answered</div></div>
          <div class="stat-card"><div class="stat-val" style="color:var(--emerald)">${correct} / ${list.length}</div><div class="stat-label">Correct answers</div></div>
          <div class="stat-card"><div class="stat-val" style="color:${pct >= 80 ? "var(--emerald)" : "var(--amber)"}">${pct}%</div><div class="stat-label">${pct >= 80 ? "✓ Completed (≥80%)" : "Goal: ≥80%"}</div></div>
        </div>
        ${list.map((q, idx) => {
          const chosen = state.quizAnswers[q.id];
          const isAns = chosen !== undefined;
          return `
            <div class="quiz-card">
              <div style="font-size:11.5px;color:var(--text-muted);font-weight:700;margin-bottom:4px;">Part ${q.part} • Chapter ${q.ch} • Question #${idx + 1}</div>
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
                  <strong>${chosen === q.answer ? "✓ Correct!" : "✗ Not quite."}</strong> ${esc(q.explain)}
                  <div style="margin-top:6px;"><button class="ghost-btn" style="padding:4px 9px;font-size:12px;" data-jch="${q.ch}">→ Go to Chapter ${q.ch}</button></div>
                </div>
              ` : ""}
            </div>
          `;
        }).join("")}
        <h2 style="color:var(--text-strong);margin-top:26px;">Case Study Analyses (${cases.length})</h2>
        ${cases.map((cs, ci) => `
          <div class="card" style="margin-bottom:14px;">
            <h3 style="margin-top:0;color:var(--sky);">${esc(cs.title)}</h3>
            <blockquote style="margin:10px 0;padding:12px 14px;border-left:4px solid var(--amber);background:rgba(245,158,11,0.1);border-radius:0 9px 9px 0;">${esc(cs.prompt)}</blockquote>
            <p style="font-weight:700;font-size:14px;">Task: ${esc(cs.task)}</p>
            <button class="btn secondary" data-cbtn="${ci}">Show / Hide Sample Solution</button>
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
        <div class="hero-badge">10-Week Self-Study and Seminar Schedule</div>
        <h1>Structured 10-Week Course Plan</h1>
        <p>Follow this 10-week schedule for self-study (3–4 hours/week) or to lead a university seminar course!</p>
      </div>
      <div class="card">
        <div class="table-wrap"><table>
          <thead><tr><th>Week</th><th>Part / Chapter</th><th>Topic</th><th>Practical milestone</th></tr></thead>
          <tbody>
            ${window.SUST_META.syllabus10.map(w => `
              <tr>
                <td><strong>${esc(w.week)}</strong></td>
                <td>Part ${w.part} • ${esc(w.ch)}</td>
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
        <div class="hero-badge">Final Toolkit • ${done} / 10 checked</div>
        <h1>10-Point Sustainability Research Audit</h1>
        <p>Before starting or submitting any real sustainability research, check and tick off all 10 criteria!</p>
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
          hits.push({ title: `Chapter ${ch.num}: ${ch.title}`, meta: `...${snip}...`, action: () => navigate({ type: "chapter", id: ch.num }) });
        }
      }
      for (const qz of window.SUST_META.quizzes) {
        if (qz.q.toLowerCase().includes(q) || qz.explain.toLowerCase().includes(q)) {
          hits.push({ title: `Quiz (Part ${qz.part} / Ch. ${qz.ch})`, meta: qz.q.slice(0, 95) + "...", action: () => navigate({ type: "quiz", id: qz.part }) });
        }
      }
      box.innerHTML = hits.length
        ? hits.slice(0, 10).map((h, i) => `<div class="search-hit" data-hit="${i}"><span class="search-hit-title">${esc(h.title)}</span><span class="search-hit-meta">${esc(h.meta)}</span></div>`).join("")
        : `<div class="search-hit"><span class="search-hit-meta">No results for: “${esc(q)}”</span></div>`;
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
      if (confirm("Are you sure you want to delete your saved progress and worksheet?")) {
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