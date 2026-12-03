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
          const labels = { note: "注释", tip: "实用技巧 / 实验", important: "重要", warning: "警告", caution: "关键规则" };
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
            <span style="font-size:11px;color:var(--text-muted)">学习路径 →</span>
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
        <div class="hero-badge">Fahy &amp; Rau (SAGE, 2013) • 5 部分 • 10 章 • 4 个交互实验室</div>
        <h1>可持续性研究方法——实践学院</h1>
        <p>社会科学可持续性研究的完整实践工具箱：尺度与时间敏感的规划、Exeter式家庭调查、Arnstein参与阶梯与自然焦点小组、对话研究、HPI / MEFA / HANPP / 生态足迹、城市GIS噪声制图与生命历程时间转变。</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button class="btn emerald" id="startP1">I. 部分 开始学习路径 →</button>
          <button class="btn secondary" id="goLabs">交互实验室 (4)</button>
          <button class="btn secondary" id="goCap">Capstone 工作手册</button>
          <button class="btn secondary" id="goQuiz">自测测验 (20+5)</button>
        </div>
      </section>

      <section class="stat-row">
        <div class="stat-card"><div class="stat-val">${p.chDone} / ${p.chTotal}</div><div class="stat-label">已完成章节</div></div>
        <div class="stat-card"><div class="stat-val">${p.qCorrect} / ${p.qTotal}</div><div class="stat-label">答对测验题数</div></div>
        <div class="stat-card"><div class="stat-val">${p.aDone} / ${p.aTotal}</div><div class="stat-label">10 分审核</div></div>
        <div class="stat-card"><div class="stat-val" style="color:var(--emerald)">${p.pct}%</div><div class="stat-label">综合进度</div></div>
      </section>

      <h2 style="margin-bottom:6px;color:var(--text-strong);">完整 5 部分学习路径</h2>
      <p style="margin-top:0;color:var(--text-muted);font-size:14px;">点击任意部分，查看你的详细学习路径、模块和章节！</p>

      <div class="pathway-grid">
        ${window.SUST_META.parts.map(part => {
          const done = part.chapters.filter(n => state.completedChapters.includes(`ch${n}`)).length;
          return `
            <div class="pathway-card" style="border-top-color:${part.color}" data-open-part="${part.id}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="pathway-tag" style="color:${part.color}">${part.roman} • ${part.hours}</span>
                <span style="font-size:12px;color:var(--text-muted)">${done}/${part.chapters.length} 已完成</span>
              </div>
              <h3 class="pathway-title">${esc(part.title)}</h3>
              <p style="font-size:13px;color:var(--text-muted);margin:0;">${esc(part.summary)}</p>
              <div class="pathway-outcome"><strong>学习成果：</strong> ${esc(part.outcome)}</div>
              <div style="margin-top:auto;font-size:12.5px;font-weight:700;color:${part.color};">打开学习路径 →</div>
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
        <div class="hero-badge" style="color:${part.color}">${part.roman} • 学习路径 • ${part.hours}</div>
        <h1>${esc(part.title)}</h1>
        <p>${esc(part.summary)}</p>
        <div style="font-size:13.5px;color:var(--text-strong);"><strong>预期实践成果：</strong> ${esc(part.outcome)}</div>
      </div>

      <h2 style="color:var(--text-strong);margin-bottom:8px;">分步学习路径</h2>
      <div class="step-flow">
        ${part.roadmap.map(s => {
          const isDone = state.completedChapters.includes(`ch${s.ch}`);
          return `
            <div class="step-node" data-go-ch="${s.ch}">
              <div class="step-badge" style="background:${isDone ? "var(--emerald)" : part.color}">${isDone ? "✓" : s.step}</div>
              <div>
                <div style="font-weight:700;color:var(--text-strong);font-size:15px;">第${s.ch}章：${esc(s.title)} <span style="font-size:12px;color:var(--text-muted);font-weight:500;">（${s.time}）</span></div>
                <div class="step-meta"><strong>学习目标：</strong> ${esc(s.goal)}</div>
                <div class="step-meta"><strong>实践成果：</strong> ${esc(s.deliverable)}</div>
              </div>
              <button class="btn secondary">打开 →</button>
            </div>
          `;
        }).join("")}
      </div>

      <div class="gate-box">
        <div>
          <div style="font-weight:800;color:var(--emerald);font-size:12px;text-transform:uppercase;">${part.roman} – 自测关卡</div>
          <div style="font-weight:600;color:var(--text-strong);margin-top:3px;">${esc(part.gateQuestion)}</div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:3px;">测验成绩：<strong>${qc}/${pq.length}</strong></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn emerald" id="pQuizBtn">${part.roman} 测验 &amp; 案例</button>
          <button class="btn secondary" id="pCapBtn">Capstone 工作表</button>
          ${part.id < 5 ? `<button class="btn" id="pNextBtn">下一部分：${part.id + 1} →</button>` : `<button class="btn" id="pAuditBtn">10 分审核 →</button>`}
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
        <button class="ghost-btn" id="backPartBtn">← ${part.roman}：${esc(part.title)}（学习路径）</button>
        <button class="btn ${isDone ? "emerald" : "secondary"}" id="toggleDoneBtn">
          ${isDone ? "✓ 已完成章节" : "○ 标记为已完成"}
        </button>
      </div>
      <article class="card md-body">${renderMarkdown(ch.markdown)}</article>
      <div class="ch-footer">
        <div>${chNum > 1 ? `<button class="btn secondary" id="prevChBtn">← 第${chNum - 1}章</button>` : ""}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn secondary" id="chQuizBtn">${part.roman} 测验</button>
          ${chNum < 10 ? `<button class="btn" id="nextChBtn">下一章：${chNum + 1} →</button>` : `<button class="btn emerald" id="finBtn">10 分审核 →</button>`}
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
        <div class="hero-badge">4 个可持续性研究交互实验室</div>
        <h1>实践设计器与模拟器</h1>
        <p>现场体验书中关键工具：Arnstein参与阶梯、Exeter系统抽样与分析配对、多维指标矩阵与生命事件转变模拟器！</p>
      </div>

      <!-- LAB 1: ARNSTEIN -->
      <section class="lab-card">
        <h2>实验 1：Arnstein 参与阶梯 &amp; 参与设计器（第3章 – Anna Davies）</h2>
        <p style="font-size:13.5px;color:var(--text-muted);">拖动滑块从第1级到第8级，查看对应的可持续性研究/规划实践！</p>
        <div class="slider-row">
          <label for="arnSlider"><strong>参与等级（1–8）：</strong></label>
          <input type="range" id="arnSlider" min="1" max="8" step="1" value="6" />
          <strong id="arnVal">6 / 8</strong>
        </div>
        <div id="arnOut" class="card" style="background:var(--bg);box-shadow:none;"></div>
      </section>

      <!-- LAB 2: EXETER SAMPLING -->
      <section class="lab-card">
        <h2>实验 2：Exeter 家庭调查——系统抽样与分析配对（第2章）</h2>
        <p style="font-size:13.5px;color:var(--text-muted);">计算系统抽样间隔（<em>k = N / n</em>）用于 Royal Mail / 地址簿基础的 <strong>Contact-and-Collect</strong> 实地调查！</p>
        <div class="slider-row">
          <label for="popSlider"><strong>地点家庭数（N）：</strong></label>
          <input type="range" id="popSlider" min="500" max="10000" step="250" value="4000" />
          <strong id="popVal">4 000</strong>
        </div>
        <div class="slider-row">
          <label for="sampSlider"><strong>目标样本量（n）：</strong></label>
          <input type="range" id="sampSlider" min="50" max="1000" step="50" value="400" />
          <strong id="sampVal">400</strong>
        </div>
        <div id="exeterOut" class="stat-row" style="margin-top:12px;"></div>
      </section>

      <!-- LAB 3: INDICATOR MATRIX -->
      <section class="lab-card">
        <h2>实验 3：可持续性指标对比矩阵（第5–7章）</h2>
        <div class="pill-tabs">
          <button class="pill-tab active" data-ind="all">全部 (7)</button>
          <button class="pill-tab" data-ind="social">福祉/经济（GDP、HDI、HPI、ES）</button>
          <button class="pill-tab" data-ind="bio">生物物理 &amp; GIS（MEFA、HANPP、EF、GIS）</button>
        </div>
        <div id="indTableWrap"></div>
      </section>

      <!-- LAB 4: LIFE EVENTS -->
      <section class="lab-card">
        <h2>实验 4：生命事件转变与时间利用模拟器（第8–9章）</h2>
        <div class="field-group">
          <label for="lifeSelect">选择一个关键生命事件（Jaeger-Erben，第8章）：</label>
          <select id="lifeSelect">
            <option value="move">搬家/迁入新社区</option>
            <option value="baby">第一个孩子出生</option>
            <option value="job">换工作/转为远程办公</option>
            <option value="retire">退休</option>
          </select>
        </div>
        <div id="lifeOut" class="card" style="background:var(--bg);box-shadow:none;"></div>
      </section>
    `;

    // Lab 1 logic
    const rungs = [
      null,
      { name: "1. 操控", band: "非参与", color: "var(--rose)", desc: "居民仅被用于事后“教育”或为已决定的项目背书。", ex: "无实际发言权的公关顾问委员会。" },
      { name: "2. 治疗", band: "非参与", color: "var(--rose)", desc: "将反对者视为“无知”或非理性，试图“治愈”他们的担忧。", ex: "将居民反对简单归为NIMBY（邻避效应）。" },
      { name: "3. 信息", band: "象征性参与", color: "var(--amber)", desc: "单向信息传递；无反馈或协商渠道。", ex: "展览、传单、宣传活动。" },
      { name: "4. 咨询", band: "象征性参与", color: "var(--amber)", desc: "征求意见但不保证纳入决策。", ex: "传统民意调查、一次性居民论坛。" },
      { name: "5. 安抚", band: "象征性参与", color: "var(--amber)", desc: "允许部分社区代表进入委员会，但决策权仍掌握在决策者手中。", ex: "咨询性焦点小组，其结果不一定被采纳。" },
      { name: "6. 合作伙伴关系", band: "公民权力", color: "var(--emerald)", desc: "机构与社区共同承担规划和决策责任。", ex: "两轮自然焦点小组+共同愿景制定并纳入城市战略。" },
      { name: "7. 授权", band: "公民权力", color: "var(--emerald)", desc: "居民代表在特定项目中拥有多数决策权。", ex: "参与式预算用于绿地开发或市民陪审团有强制建议权。" },
      { name: "8. 公民控制", band: "公民权力", color: "var(--emerald)", desc: "社区完全主导本地资源和项目的规划与运营。", ex: "社区所有的能源合作社、过渡城镇自治项目。" }
    ];
    const updateArn = () => {
      const v = Number(document.getElementById("arnSlider").value);
      const r = rungs[v];
      document.getElementById("arnVal").textContent = `${v} / 8`;
      document.getElementById("arnOut").innerHTML = `
        <div style="font-size:12px;font-weight:800;text-transform:uppercase;color:${r.color};">${esc(r.band)}</div>
        <h3 style="margin:4px 0 8px;">${esc(r.name)}</h3>
        <p style="margin:6px 0;font-size:13.5px;">${esc(r.desc)}</p>
        <p style="margin:6px 0;font-size:13px;color:var(--text-muted);"><strong>可持续性案例：</strong> ${esc(r.ex)}</p>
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
      document.getElementById("sampVal").textContent = `${n} 户`;
      document.getElementById("exeterOut").innerHTML = `
        <div class="stat-card"><div class="stat-val" style="color:var(--emerald)">每${k}户</div><div class="stat-label">抽样间隔（k = N/n）</div></div>
        <div class="stat-card"><div class="stat-val" style="color:var(--sky)">±${se}%</div><div class="stat-label">估算95%置信区间误差（50/50）</div></div>
        <div class="stat-card"><div class="stat-val">3–4天</div><div class="stat-label">Contact-and-Collect 回收时间</div></div>
      `;
    };
    document.getElementById("popSlider").oninput = updateExeter;
    document.getElementById("sampSlider").oninput = updateExeter;
    updateExeter();

    // Lab 3 logic
    const inds = [
      { cat: "social", name: "GDP / GNP", ch: "第1、5章", measures: "市场经济产出（货币）", pros: "全球统一，数据获取快。", cons: "忽略环境破坏、福祉与不平等。" },
      { cat: "social", name: "HDI（人类发展指数）", ch: "第1、5章", measures: "收入+预期寿命+教育", pros: "超越单一经济增长。", cons: "本身不包含生态约束。" },
      { cat: "social", name: "HPI（快乐星球指数）", ch: "第1、5章", measures: "寿命×主观福祉/生态足迹", pros: "将人类福祉与地球边界结合。", cons: "主观福祉的跨文化可比性有争议。" },
      { cat: "social", name: "生态空间（Ecological Space）", ch: "第5章", measures: "公平、在地球边界内的资源分配", pros: "突出南北分配正义。", cons: "政治敏感，难以达成共识。" },
      { cat: "bio", name: "MEFA（物质与能量流）", ch: "第6章", measures: "社会物质代谢（吨、焦耳）", pros: "基于物理，不受价格扭曲。", cons: "不单独衡量毒性或社会分布。" },
      { cat: "bio", name: "HANPP（生物量占用）", ch: "第6章", measures: "生态系统净初级生产的人类占比", pros: "直接反映土地利用与生物多样性压力。", cons: "数据需求高，公众沟通难度大。" },
      { cat: "bio", name: "生态足迹（EF）+ GIS", ch: "第6–7章", measures: "所需生产性土地（gha）/空间环境压力（如噪声）", pros: "极强的可视化与意识提升作用。", cons: "聚合简化；需结合社会分层才全面。" }
    ];
    const renderInds = (filter) => {
      const rows = filter === "all" ? inds : inds.filter(x => x.cat === filter);
      document.getElementById("indTableWrap").innerHTML = `
        <div class="table-wrap"><table>
          <thead><tr><th>指标</th><th>章节</th><th>衡量内容</th><th>优势</th><th>局限</th></tr></thead>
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
        window: "新环境尚未形成固定出行和购物习惯——此时最适合赠送1个月免费公交卡、本地骑行地图或介绍本地集市！",
        lockin: "若新居住地公共交通不便，前3个月形成的驾车习惯会固化多年。",
        time: "通勤时间增加导致“时间贫困”，易转向快速、包装化/高碳消费（Rau & Edmondson，第9章）。"
      },
      baby: {
        window: "健康与未来导向增强（代际责任）——更愿意选择无化学品、本地有机食品、二手婴儿用品交换圈。",
        lockin: "典型碳跃迁：购车、洗衣频率增加、取暖温度升高、因时间压力而使用一次性产品。",
        time: "时间结构剧变与睡眠不足——便利性需求（Shove：舒适/便利）压倒绿色态度！"
      },
      job: {
        window: "部分远程办公或新市中心工作可立刻减少每周通勤里程，并开启骑行可能性。",
        lockin: "居家日间取暖/制冷增加，或将节省的时间用于周末飞行/自驾出游（“反弹效应”）。",
        time: "更灵活的工作时间减少时间压力，使慢节奏本地出行和烹饪成为可能。"
      },
      retire: {
        window: "日常时间压力消失——有更多时间本地购物、做饭、步行、社区园艺和志愿服务。",
        lockin: "休闲旅游/飞行增多，老旧房屋全天取暖。",
        time: "时间文化彻底转变：从快节奏工作到慢节奏日常。"
      }
    };
    const updateLife = () => {
      const m = lifeMap[document.getElementById("lifeSelect").value];
      document.getElementById("lifeOut").innerHTML = `
        <p style="margin:6px 0;font-size:13.5px;"><strong style="color:var(--emerald);">★ 可持续性窗口期：</strong> ${esc(m.window)}</p>
        <p style="margin:6px 0;font-size:13.5px;"><strong style="color:var(--rose);">⚠ 碳锁定风险：</strong> ${esc(m.lockin)}</p>
        <p style="margin:6px 0;font-size:13.5px;"><strong style="color:var(--sky);">⏱ 时间利用维度（第9章）：</strong> ${esc(m.time)}</p>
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
        <div class="hero-badge">贯穿全程的可持续性Capstone项目（I–V部分）</div>
        <h1>交互式Capstone工作手册</h1>
        <p>填写你自己的可持续性研究计划（自动保存），或加载预设模板（A/B/C主题），一键导出为Markdown文件！</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
          <button class="btn secondary" id="preA">A 主题：城市出行</button>
          <button class="btn secondary" id="preB">B 主题：家庭转型</button>
          <button class="btn secondary" id="preC">C 主题：本地冲突</button>
          <button class="btn emerald" id="expMd">⬇ 下载工作表 (.md)</button>
        </div>
      </div>
      <div class="card">
        <div class="field-group"><label>研究问题 / 主题</label><input type="text" data-cap="question" value="${esc(c.question)}" placeholder="例如：如何用郊区自行车和公共交通替代日常驾车？" /></div>
        <div class="field-group"><label>I. 部分——四大核心问题（谁决策？我们如何知道？时间跨度？赢家/输家？）</label><textarea rows="3" data-cap="fourQuestions">${esc(c.fourQuestions)}</textarea></div>
        <div class="field-group"><label>I. 部分——本体论立场与5人跨学科团队</label><textarea rows="3" data-cap="team">${esc(c.team)}</textarea></div>
        <div class="grid-2">
          <div class="field-group"><label>II. 部分——家庭调查（目标、3个子目标、抽样、Contact-and-Collect）</label><textarea rows="4" data-cap="surveyPlan">${esc(c.surveyPlan)}</textarea></div>
          <div class="field-group"><label>II. 部分——Arnstein阶梯、自然焦点小组 &amp; 对话</label><textarea rows="4" data-cap="focusDialog">${esc(c.focusDialog)}</textarea></div>
        </div>
        <div class="grid-2">
          <div class="field-group"><label>III. 部分——集成指标（HPI/MEFA/HANPP/EF）+ 四层GIS</label><textarea rows="4" data-cap="indicatorsGis">${esc(c.indicatorsGis)}</textarea></div>
          <div class="field-group"><label>IV. 部分——时间维度（生命事件+24小时时间日志）</label><textarea rows="4" data-cap="timePlan">${esc(c.timePlan)}</textarea></div>
        </div>
        <div class="field-group"><label>V. 部分——1页政策简报核心信息（短期vs长期价值）</label><textarea rows="3" data-cap="policyBrief">${esc(c.policyBrief)}</textarea></div>
      </div>
    `;
    main.querySelectorAll("[data-cap]").forEach(el => {
      el.oninput = () => { state.capstone[el.dataset.cap] = el.value; saveState(); };
    });
    const setPreset = (obj) => { state.capstone = { ...state.capstone, ...obj }; saveState(); renderCapstone(main); };
    document.getElementById("preA").onclick = () => setPreset({
      question: "如何用郊区自行车和公共交通替代日常驾车？",
      fourQuestions: "谁决策：市政府+本地居民+交通研究者。时间跨度：5–10年。赢家：清洁空气、儿童、低成本；短期输家：通勤车主的停车便利。",
      team: "批判现实主义框架。团队：交通社会学家、地理信息学者、声学/交通工程师、家长组织、政府交通部门。",
      surveyPlan: "目标：了解出行习惯与障碍。子目标：（1）测量日常出行方式，（2）聚类细分，（3）多元回归。系统抽样（n=400/区），Contact-and-Collect。",
      focusDialog: "Arnstein第6级（合作）：6个非激进自然小组（家长、体育、退休俱乐部）各自两轮焦点小组。",
      indicatorsGis: "生物物理：人均CO2与MEFA燃料流。GIS四层：路网、噪声（dB）、学校/幼儿园分布、危险路口。",
      timePlan: "新搬迁与有小孩家庭的生命事件访谈+24小时出行时间日志，揭示时间贫困。",
      policyBrief: "除短期成本（P+R、安全自行车道）外，展示5年健康/噪声改善与居民满意度地图。"
    });
    document.getElementById("preB").onclick = () => setPreset({
      question: "哪些社会规范和人生转折点有助于家庭能源与垃圾转型？",
      fourQuestions: "谁决策：家庭+能源公司+市政府。时间跨度：3–5年面板。赢家/输家：保护能源贫困者。",
      team: "实践理论（Shove）+批判现实主义。团队：环境社会学家、心理学家、建筑能效专家、物业代表、能源合作社。",
      surveyPlan: "中性封面家庭调查（对比家/度假实践场所），n=600分层样本，抽奖用可分离表单。",
      focusDialog: "Arnstein第6–7级：小区居民焦点小组+回溯愿景工作坊（backcasting）。",
      indicatorsGis: "家庭能源/垃圾MEFA（kWh, kg）+生态足迹+GIS热力图与小区改造优先区。",
      timePlan: "搬家与退休的纵向生命访谈（Jaeger-Erben）+季节性时间日志。",
      policyBrief: "不是普遍宣传，而是在购房/搬家时提供“窗口期”咨询。"
    });
    document.getElementById("preC").onclick = () => setPreset({
      question: "如何以民主方式处理本地绿地开发或工业项目的环境冲突？",
      fourQuestions: "谁决策：本地社区vs投资者/国家。时间跨度：多代（代际正义）。赢家：资本/税收；输家：本地生计、景观、身份。",
      team: "建构主义+批判现实主义桥梁。团队：冲突社会学家、人文地理学家、生态学家、社区代表、调解员。",
      surveyPlan: "补充本地态度调查（中性大学身份，无政治标志），让沉默多数发声。",
      focusDialog: "基于Freire的对话研究（Garavan，第4章）：正视情感、本地历史与“我们vs他们”张力；两轮自然焦点小组。",
      indicatorsGis: "HANPP（土地/生物量损失）、HPI/本地福祉、GIS噪声/水/绿地可达性地图。",
      timePlan: "社区生命线，记录本地景观30年变化+代际未来情景。",
      policyBrief: "用强制多标准、参与式社会-生态评估替代单一GDP影响评估。"
    });
    document.getElementById("expMd").onclick = () => {
      const x = state.capstone;
      const out = `# 可持续性研究Capstone工作表\n\n**研究问题：** ${x.question}\n\n## I. 部分——框架与跨学科\n- **四大核心问题：** ${x.fourQuestions}\n- **本体论与团队：** ${x.team}\n\n## II. 部分——本地生活世界\n- **家庭调查：** ${x.surveyPlan}\n- **焦点小组与对话：** ${x.focusDialog}\n\n## III. 部分——指标与GIS\n${x.indicatorsGis}\n\n## IV. 部分——时间维度\n${x.timePlan}\n\n## V. 部分——政策简报\n${x.policyBrief}\n`;
      const blob = new Blob([out], { type: "text/markdown;charset=utf-8" });
      const u = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = u; a.download = "可持续性_capstone_工作表.md"; a.click();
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
          <div class="hero-badge">诊断自测 • 20题+5案例</div>
          <h1>自测测验与案例分析（I–V部分）</h1>
          <div class="pill-tabs" style="margin-bottom:0;margin-top:12px;">
            <button class="pill-tab ${activePart === 0 ? "active" : ""}" data-qp="0">全部 (20+5)</button>
            <button class="pill-tab ${activePart === 1 ? "active" : ""}" data-qp="1">I. 部分</button>
            <button class="pill-tab ${activePart === 2 ? "active" : ""}" data-qp="2">II. 部分</button>
            <button class="pill-tab ${activePart === 3 ? "active" : ""}" data-qp="3">III. 部分</button>
            <button class="pill-tab ${activePart === 4 ? "active" : ""}" data-qp="4">IV. 部分</button>
            <button class="pill-tab ${activePart === 5 ? "active" : ""}" data-qp="5">V. 部分</button>
          </div>
        </div>
        <div class="stat-row">
          <div class="stat-card"><div class="stat-val">${answered} / ${list.length}</div><div class="stat-label">已作答</div></div>
          <div class="stat-card"><div class="stat-val" style="color:var(--emerald)">${correct} / ${list.length}</div><div class="stat-label">答对题数</div></div>
          <div class="stat-card"><div class="stat-val" style="color:${pct >= 80 ? "var(--emerald)" : "var(--amber)"}">${pct}%</div><div class="stat-label">${pct >= 80 ? "✓ 达标 (≥80%)" : "目标：≥80%"}</div></div>
        </div>
        ${list.map((q, idx) => {
          const chosen = state.quizAnswers[q.id];
          const isAns = chosen !== undefined;
          return `
            <div class="quiz-card">
              <div style="font-size:11.5px;color:var(--text-muted);font-weight:700;margin-bottom:4px;">第${q.part}部分 • 第${q.ch}章 • 问题 #${idx + 1}</div>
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
                  <strong>${chosen === q.answer ? "✓ 正确！" : "✗ 不完全正确。"}</strong> ${esc(q.explain)}
                  <div style="margin-top:6px;"><button class="ghost-btn" style="padding:4px 9px;font-size:12px;" data-jch="${q.ch}">→ 跳转到第${q.ch}章</button></div>
                </div>
              ` : ""}
            </div>
          `;
        }).join("")}
        <h2 style="color:var(--text-strong);margin-top:26px;">案例分析（共${cases.length}个）</h2>
        ${cases.map((cs, ci) => `
          <div class="card" style="margin-bottom:14px;">
            <h3 style="margin-top:0;color:var(--sky);">${esc(cs.title)}</h3>
            <blockquote style="margin:10px 0;padding:12px 14px;border-left:4px solid var(--amber);background:rgba(245,158,11,0.1);border-radius:0 9px 9px 0;">${esc(cs.prompt)}</blockquote>
            <p style="font-weight:700;font-size:14px;">任务：${esc(cs.task)}</p>
            <button class="btn secondary" data-cbtn="${ci}">显示/隐藏参考答案</button>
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
        <div class="hero-badge">10周自主与研讨课进度表</div>
        <h1>结构化10周学习计划</h1>
        <p>按照此10周进度表自主学习（每周3–4小时）或用于大学研讨课教学！</p>
      </div>
      <div class="card">
        <div class="table-wrap"><table>
          <thead><tr><th>周</th><th>部分/章节</th><th>主题</th><th>实践里程碑</th></tr></thead>
          <tbody>
            ${window.SUST_META.syllabus10.map(w => `
              <tr>
                <td><strong>${esc(w.week)}</strong></td>
                <td>第${w.part}部分 • ${esc(w.ch)}</td>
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
        <div class="hero-badge">结业工具箱 • ${done} / 10 已勾选</div>
        <h1>10分可持续性研究审核</h1>
        <p>在启动或提交任何真正的可持续性研究前，请检查并勾选全部10项标准！</p>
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
      if (q.length < 1) { box.classList.add("hidden"); return; }
      const hits = [];
      for (const ch of window.SUST_DOCS.chapters) {
        const idx = ch.markdown.toLowerCase().indexOf(q);
        if (idx !== -1 || ch.title.toLowerCase().includes(q)) {
          const snip = idx !== -1 ? ch.markdown.slice(Math.max(0, idx - 40), idx + 85).replace(/[#*>`\n]+/g, " ") : ch.title;
          hits.push({ title: `第${ch.num}章：${ch.title}`, meta: `...${snip}...`, action: () => navigate({ type: "chapter", id: ch.num }) });
        }
      }
      for (const qz of window.SUST_META.quizzes) {
        if (qz.q.toLowerCase().includes(q) || qz.explain.toLowerCase().includes(q)) {
          hits.push({ title: `测验（第${qz.part}部分 / 第${qz.ch}章）`, meta: qz.q.slice(0, 95) + "...", action: () => navigate({ type: "quiz", id: qz.part }) });
        }
      }
      box.innerHTML = hits.length
        ? hits.slice(0, 10).map((h, i) => `<div class="search-hit" data-hit="${i}"><span class="search-hit-title">${esc(h.title)}</span><span class="search-hit-meta">${esc(h.meta)}</span></div>`).join("")
        : `<div class="search-hit"><span class="search-hit-meta">未找到与“${esc(q)}”相关的内容</span></div>`;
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
      if (confirm("确定要删除已保存的进度和工作表吗？")) {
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