(() => {
  const DATA = window.SUST_ENHANCEMENTS_DATA;
  if (!DATA) return;

  const htmlLang = (document.documentElement.lang || "hu").toLowerCase();
  const LANG = htmlLang.startsWith("zh") ? "zh" : htmlLang.startsWith("en") ? "en" : "hu";
  const T = DATA.ui[LANG];
  const SPEECH_LANG = LANG === "zh" ? "zh-CN" : LANG === "en" ? "en-US" : "hu-HU";

  let pendingSectionId = null;
  let returnQuizPart = null;
  let activePlayerCleanup = null;

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stopAnyVideo() {
    if (typeof activePlayerCleanup === "function") {
      activePlayerCleanup();
      activePlayerCleanup = null;
    }
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch {}
  }

  // ==================== ANIMATED MICRO-VIDEO SCENE GRAPHICS ====================
  function renderVideoStageSvg(visualKey) {
    const L = {
      hu: {
        silo: "1 tudományág (szűk)", inter: "INTERDISZCIPLINÁRIS", trans: "TRANSZDISZCIPLINÁRIS",
        acad: "Ökológia + Szociológia", soc: "+ Lakosok, Civilek, Város", who: "KI dönti el, mi fenntartható?",
        homeG: "Otthon: Szelektív gyűjtés ✓", fly: "Nyaralás: Repülőút ✈ (+CO₂)", gap: "Attitűd–Viselkedés Szakadék", mix: "Survey + Utazási napló ✓",
        tok: "LÁTSZAT-RÉSZVÉTEL (3–5)", pow: "VALÓDI HATALOM (6–8)", nat: "12 természetes csoport × 2 találkozó",
        gdp: "GDP ↑ (akár erdőirtással is!)", hpi: "HPI = (Élet × Jóllét) / Lábnyom", bio: "MEFA (t, J) + HANPP (%) + EF (gha)",
        db: "Akusztikai dB(A) térkép", eq: "+ Társadalmi egyenlőtlenség", pol: "→ Csendes zónák & zajvédelem ✓",
        auto: "Automatikus napi rutin", evt: "⚡ ÉLETESEMÉNY (Költözés / Baba)", grn: "✓ Zöld átállás", car: "✗ Autó-bezáródás + Időprés"
      },
      en: {
        silo: "Single Discipline Silo", inter: "INTERDISCIPLINARY", trans: "TRANSDISCIPLINARY",
        acad: "Ecology + Sociology", soc: "+ Citizens, NGOs & City", who: "WHO defines 'sustainable'?",
        homeG: "At Home: Recycles Daily ✓", fly: "Vacation: Frequent Flights ✈", gap: "Attitude–Behavior Context Gap", mix: "Survey + Travel Diary ✓",
        tok: "TOKENISM (Rungs 3–5)", pow: "CITIZEN POWER (Rungs 6–8)", nat: "12 Natural Groups × 2 Sessions",
        gdp: "GDP ↑ (even via deforestation!)", hpi: "HPI = (Life × Wellbeing) / Footprint", bio: "MEFA (t, J) + HANPP (%) + EF (gha)",
        db: "Acoustic dB(A) Map", eq: "+ Socioeconomic Equity Layer", pol: "→ Quiet Zones & Barriers ✓",
        auto: "Autopilot Daily Routine", evt: "⚡ LIFE EVENT (Move / First Child)", grn: "✓ Green Shift", car: "✗ Car Lock-In + Time Crunch"
      },
      zh: {
        silo: "单一学科孤岛", inter: "跨学科 (Interdisciplinary)", trans: "超学科 (Transdisciplinary)",
        acad: "生态学 + 社会学融合", soc: "+ 社区居民、NGO 与政府共创", who: "核心追问：谁定义“可持续”？",
        homeG: "居家日常：积极垃圾分类 ✓", fly: "假期出行：高频乘机 ✈", gap: "态度—行为情境落差", mix: "家庭问卷 + 出行日志 ✓",
        tok: "象征性参与（第 3–5 级）", pow: "公民实质掌权（第 6–8 级）", nat: "12 个自然群体 × 2 轮深度协商",
        gdp: "GDP ↑（砍伐森林也会拉高！）", hpi: "HPI = (寿命 × 幸福感) ÷ 足迹", bio: "MEFA (吨/焦耳) + HANPP (%) + 生态足迹",
        db: "声学分贝 dB(A) 监测图", eq: "+ 叠加社会收入公平图层", pol: "→ 静音区与精准隔音政策 ✓",
        auto: "自动驾驶式日常惯例", evt: "⚡ 人生转折（搬家 / 迎新生儿）", grn: "✓ 绿色转型窗口", car: "✗ 高碳购车锁定 + 时间挤压"
      }
    }[LANG];

    const step = Number(visualKey.split("-")[1] || 1);
    const anim = "mv-fade-in";

    if (visualKey.startsWith("disc-")) {
      return `<svg viewBox="0 0 600 220" class="mv-svg ${anim}">
        <rect x="24" y="42" width="160" height="120" rx="12" fill="var(--bg-soft)" stroke="${step === 1 ? "#f43f5e" : "var(--border)"}" stroke-width="${step === 1 ? 2.6 : 1.4}"/>
        <text x="104" y="106" text-anchor="middle" fill="var(--text-strong)" font-size="12" font-weight="800">${L.silo}</text>
        <rect x="210" y="34" width="175" height="136" rx="12" fill="rgba(99,102,241,0.16)" stroke="${step === 2 ? "#6366f1" : "var(--border)"}" stroke-width="${step === 2 ? 2.8 : 1.5}"/>
        <text x="297" y="88" text-anchor="middle" fill="#6366f1" font-size="12" font-weight="800">${L.inter}</text>
        <text x="297" y="118" text-anchor="middle" fill="var(--text-muted)" font-size="11">${L.acad}</text>
        <rect x="410" y="24" width="172" height="156" rx="14" fill="rgba(16,185,129,0.2)" stroke="${step >= 3 ? "#10b981" : "var(--border)"}" stroke-width="${step >= 3 ? 3 : 1.5}" class="${step >= 3 ? "mv-pop" : ""}"/>
        <text x="496" y="76" text-anchor="middle" fill="#10b981" font-size="12" font-weight="800">${L.trans}</text>
        <text x="496" y="106" text-anchor="middle" fill="var(--text-strong)" font-size="11" font-weight="700">${L.acad}</text>
        <text x="496" y="132" text-anchor="middle" fill="#10b981" font-size="11" font-weight="800">${L.soc}</text>
        ${step === 4 ? `<rect x="130" y="186" width="340" height="26" rx="8" fill="rgba(245,158,11,0.2)" stroke="#f59e0b"/><text x="300" y="203" text-anchor="middle" fill="var(--text-strong)" font-size="11.5" font-weight="800">★ ${L.who}</text>` : ""}
      </svg>`;
    }

    if (visualKey.startsWith("ex-")) {
      return `<svg viewBox="0 0 600 220" class="mv-svg ${anim}">
        <rect x="30" y="34" width="245" height="90" rx="14" fill="rgba(16,185,129,0.18)" stroke="#10b981" stroke-width="2.2"/>
        <text x="152" y="84" text-anchor="middle" fill="var(--text-strong)" font-size="13" font-weight="800">♻ ${L.homeG}</text>
        <rect x="325" y="34" width="245" height="90" rx="14" fill="${step >= 2 ? "rgba(244,63,94,0.16)" : "var(--bg-soft)"}" stroke="${step >= 2 ? "#f43f5e" : "var(--border)"}" stroke-width="2.2" class="${step === 2 ? "mv-pop" : ""}"/>
        <text x="447" y="84" text-anchor="middle" fill="var(--text-strong)" font-size="13" font-weight="800">${L.fly}</text>
        <rect x="115" y="148" width="370" height="46" rx="11" fill="${step === 4 ? "rgba(16,185,129,0.2)" : "rgba(245,158,11,0.16)"}" stroke="${step === 4 ? "#10b981" : "#f59e0b"}" stroke-width="2"/>
        <text x="300" y="176" text-anchor="middle" fill="var(--text-strong)" font-size="13" font-weight="800">${step === 4 ? L.mix : "⚠ " + L.gap}</text>
      </svg>`;
    }

    if (visualKey.startsWith("arn-")) {
      return `<svg viewBox="0 0 600 220" class="mv-svg ${anim}">
        <rect x="80" y="18" width="440" height="54" rx="12" fill="rgba(16,185,129,${step >= 3 ? 0.25 : 0.1})" stroke="#10b981" stroke-width="${step >= 3 ? 3 : 1.5}"/>
        <text x="300" y="50" text-anchor="middle" fill="#10b981" font-size="13.5" font-weight="800">▲ ${L.pow}</text>
        <rect x="80" y="86" width="440" height="54" rx="12" fill="rgba(245,158,11,${step <= 2 ? 0.22 : 0.1})" stroke="#f59e0b" stroke-width="${step <= 2 ? 3 : 1.5}"/>
        <text x="300" y="118" text-anchor="middle" fill="#f59e0b" font-size="13.5" font-weight="800">◆ ${L.tok}</text>
        <rect x="80" y="154" width="440" height="46" rx="12" fill="${step === 3 ? "rgba(99,102,241,0.2)" : "rgba(244,63,94,0.12)"}" stroke="${step === 3 ? "#6366f1" : "#f43f5e"}" stroke-width="2"/>
        <text x="300" y="182" text-anchor="middle" fill="var(--text-strong)" font-size="12.5" font-weight="800">${step >= 3 ? "★ " + L.nat : "▼ Non-Participation (1–2)"}</text>
      </svg>`;
    }

    if (visualKey.startsWith("ind-")) {
      return `<svg viewBox="0 0 600 220" class="mv-svg ${anim}">
        <rect x="30" y="24" width="540" height="48" rx="11" fill="rgba(244,63,94,${step === 1 ? 0.24 : 0.1})" stroke="#f43f5e" stroke-width="${step === 1 ? 2.6 : 1.4}"/>
        <text x="300" y="53" text-anchor="middle" fill="var(--text-strong)" font-size="13" font-weight="800">✗ ${L.gdp}</text>
        <rect x="30" y="86" width="540" height="48" rx="11" fill="rgba(16,185,129,${step === 2 || step === 4 ? 0.22 : 0.1})" stroke="#10b981" stroke-width="${step === 2 || step === 4 ? 2.6 : 1.4}"/>
        <text x="300" y="115" text-anchor="middle" fill="var(--text-strong)" font-size="13" font-weight="800">✓ ${L.hpi}</text>
        <rect x="30" y="148" width="540" height="48" rx="11" fill="rgba(99,102,241,${step >= 3 ? 0.22 : 0.1})" stroke="#6366f1" stroke-width="${step >= 3 ? 2.6 : 1.4}"/>
        <text x="300" y="177" text-anchor="middle" fill="var(--text-strong)" font-size="13" font-weight="800">⚙ ${L.bio}</text>
      </svg>`;
    }

    if (visualKey.startsWith("gis-")) {
      return `<svg viewBox="0 0 600 220" class="mv-svg ${anim}">
        <rect x="40" y="24" width="245" height="84" rx="12" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" stroke-width="2.2"/>
        <text x="162" y="71" text-anchor="middle" fill="var(--text-strong)" font-size="13" font-weight="800">🗺 ${L.db}</text>
        <rect x="315" y="24" width="245" height="84" rx="12" fill="${step >= 3 ? "rgba(245,158,11,0.22)" : "var(--bg-soft)"}" stroke="${step >= 3 ? "#f59e0b" : "var(--border)"}" stroke-width="2.2"/>
        <text x="437" y="71" text-anchor="middle" fill="var(--text-strong)" font-size="12.5" font-weight="800">${L.eq}</text>
        <rect x="75" y="136" width="450" height="54" rx="12" fill="rgba(16,185,129,${step === 4 ? 0.25 : 0.12})" stroke="#10b981" stroke-width="2.4"/>
        <text x="300" y="168" text-anchor="middle" fill="var(--text-strong)" font-size="13.5" font-weight="800">${L.pol}</text>
      </svg>`;
    }

    // tm-1..4
    return `<svg viewBox="0 0 600 220" class="mv-svg ${anim}">
      <rect x="24" y="76" width="145" height="62" rx="12" fill="var(--bg-soft)" stroke="var(--border)" stroke-width="2"/>
      <text x="96" y="111" text-anchor="middle" fill="var(--text-strong)" font-size="11.5" font-weight="700">${L.auto}</text>
      <rect x="195" y="62" width="175" height="90" rx="14" fill="rgba(245,158,11,0.22)" stroke="#f59e0b" stroke-width="${step >= 2 ? 2.8 : 1.5}"/>
      <text x="282" y="112" text-anchor="middle" fill="var(--text-strong)" font-size="11.5" font-weight="800">${L.evt}</text>
      <rect x="398" y="26" width="182" height="62" rx="11" fill="rgba(16,185,129,${step === 4 ? 0.26 : 0.14})" stroke="#10b981" stroke-width="2.2"/>
      <text x="489" y="62" text-anchor="middle" fill="#10b981" font-size="12" font-weight="800">${L.grn}</text>
      <rect x="398" y="124" width="182" height="62" rx="11" fill="rgba(244,63,94,${step === 3 ? 0.24 : 0.12})" stroke="#f43f5e" stroke-width="2.2"/>
      <text x="489" y="160" text-anchor="middle" fill="#f43f5e" font-size="11.5" font-weight="800">${L.car}</text>
    </svg>`;
  }

  // ==================== INTERACTIVE MICRO-VIDEO PLAYER ====================
  function buildVideoCardHtml(v, compact) {
    return `
      <div class="mv-player" data-video-id="${v.id}">
        <div class="mv-header">
          <div>
            <span class="mv-badge">▶ ${v.duration} • Ch. ${v.ch}</span>
            <h3 class="mv-title">${esc(v.title[LANG])}</h3>
          </div>
          ${compact ? "" : `<button class="ghost-btn mv-jump-ch" data-vch="${v.ch}">${T.jumpToLesson} (${v.ch})</button>`}
        </div>
        <div class="mv-stage" data-mv-stage></div>
        <div class="mv-subtitle" data-mv-sub></div>
        <div class="mv-progress-bar" data-mv-bar role="slider" aria-label="Progress">
          <div class="mv-progress-fill" data-mv-fill style="width:0%"></div>
        </div>
        <div class="mv-controls">
          <div class="mv-ctrl-group">
            <button type="button" class="btn mv-play-btn" data-mv-play>${T.play}</button>
            <button type="button" class="ghost-btn" data-mv-prev>${T.prevScene}</button>
            <button type="button" class="ghost-btn" data-mv-next>${T.nextScene}</button>
          </div>
          <div class="mv-ctrl-group">
            <span class="mv-scene-ind" data-mv-ind>1 / ${v.scenes.length}</span>
            <button type="button" class="ghost-btn" data-mv-speed>1.0×</button>
            <button type="button" class="ghost-btn" data-mv-voice>${T.voiceOff}</button>
          </div>
        </div>
      </div>
    `;
  }

  function bindVideoPlayer(container, videoObj) {
    let sceneIdx = 0;
    let playing = false;
    let speed = 1.0;
    let voiceOn = false;
    let elapsedInScene = 0;
    let tickHandle = null;

    const stageEl = container.querySelector("[data-mv-stage]");
    const subEl = container.querySelector("[data-mv-sub]");
    const fillEl = container.querySelector("[data-mv-fill]");
    const indEl = container.querySelector("[data-mv-ind]");
    const playBtn = container.querySelector("[data-mv-play]");
    const prevBtn = container.querySelector("[data-mv-prev]");
    const nextBtn = container.querySelector("[data-mv-next]");
    const speedBtn = container.querySelector("[data-mv-speed]");
    const voiceBtn = container.querySelector("[data-mv-voice]");
    const barEl = container.querySelector("[data-mv-bar]");
    const jumpBtn = container.querySelector("[data-vch]");
    const totalDur = videoObj.scenes.reduce((a, s) => a + s.dur, 0);

    function speakCaption(text) {
      if (!voiceOn || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text.replace(/^\d+\/\d+\s*•\s*/, ""));
        u.lang = SPEECH_LANG;
        u.rate = speed;
        window.speechSynthesis.speak(u);
      } catch {}
    }

    function updateProgressBar() {
      let prior = 0;
      for (let i = 0; i < sceneIdx; i++) prior += videoObj.scenes[i].dur;
      fillEl.style.width = `${Math.min(100, ((prior + elapsedInScene) / totalDur) * 100).toFixed(1)}%`;
    }

    function renderScene(shouldSpeak) {
      const sc = videoObj.scenes[sceneIdx];
      stageEl.innerHTML = renderVideoStageSvg(sc.visual);
      subEl.textContent = sc.caption[LANG];
      indEl.textContent = `${sceneIdx + 1} / ${videoObj.scenes.length}`;
      updateProgressBar();
      if (shouldSpeak) speakCaption(sc.caption[LANG]);
    }

    function stopPlayback() {
      playing = false;
      if (tickHandle) { clearInterval(tickHandle); tickHandle = null; }
      playBtn.textContent = T.play;
      try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch {}
    }

    function startPlayback() {
      stopAnyVideo();
      activePlayerCleanup = stopPlayback;
      playing = true;
      playBtn.textContent = T.pause;
      speakCaption(videoObj.scenes[sceneIdx].caption[LANG]);
      tickHandle = setInterval(() => {
        elapsedInScene += 0.25 * speed;
        if (elapsedInScene >= videoObj.scenes[sceneIdx].dur) {
          elapsedInScene = 0;
          if (sceneIdx < videoObj.scenes.length - 1) {
            sceneIdx++;
            renderScene(true);
          } else {
            stopPlayback();
            sceneIdx = 0;
            elapsedInScene = 0;
            fillEl.style.width = "100%";
          }
        } else {
          updateProgressBar();
        }
      }, 250);
    }

    playBtn.onclick = () => (playing ? stopPlayback() : startPlayback());
    prevBtn.onclick = () => { sceneIdx = Math.max(0, sceneIdx - 1); elapsedInScene = 0; renderScene(playing); };
    nextBtn.onclick = () => { sceneIdx = Math.min(videoObj.scenes.length - 1, sceneIdx + 1); elapsedInScene = 0; renderScene(playing); };
    speedBtn.onclick = () => { speed = speed === 1.0 ? 1.25 : speed === 1.25 ? 0.8 : 1.0; speedBtn.textContent = `${speed}×`; };
    voiceBtn.onclick = () => {
      voiceOn = !voiceOn;
      voiceBtn.textContent = voiceOn ? T.voiceOn : T.voiceOff;
      voiceBtn.classList.toggle("active-toggle", voiceOn);
      if (voiceOn && playing) speakCaption(videoObj.scenes[sceneIdx].caption[LANG]);
      else if (!voiceOn) try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch {}
    };
    barEl.onclick = (e) => {
      const rect = barEl.getBoundingClientRect();
      const target = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * totalDur;
      let acc = 0;
      for (let i = 0; i < videoObj.scenes.length; i++) {
        if (target <= acc + videoObj.scenes[i].dur || i === videoObj.scenes.length - 1) {
          sceneIdx = i;
          elapsedInScene = Math.max(0, target - acc);
          break;
        }
        acc += videoObj.scenes[i].dur;
      }
      renderScene(playing);
    };
    if (jumpBtn) {
      jumpBtn.onclick = () => {
        stopPlayback();
        window.SUST_BRIDGE && window.SUST_BRIDGE.navigate({ type: "chapter", id: Number(jumpBtn.dataset.vch) });
      };
    }

    renderScene(false);
  }

  // ==================== EXACT SECTION JUMP ====================
  function jumpToChapterSection(chNum, secId, fromQuizPart) {
    pendingSectionId = secId ? `sec-${secId}` : null;
    returnQuizPart = fromQuizPart !== undefined ? fromQuizPart : null;
    window.SUST_BRIDGE && window.SUST_BRIDGE.navigate({ type: "chapter", id: Number(chNum) });
  }

  function scrollToPendingSection() {
    if (!pendingSectionId) return;
    const id = pendingSectionId;
    pendingSectionId = null;
    requestAnimationFrame(() => {
      const target = document.getElementById(id) || document.querySelector("article.md-body h2");
      if (!target) return;
      const top = target.getBoundingClientRect().top + window.scrollY - 82;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      target.classList.add("sec-highlight");
      setTimeout(() => target.classList.remove("sec-highlight"), 2800);
    });
  }

  // ==================== QUICK GLOSSARY MODAL ====================
  function openGlossaryModal() {
    let modal = document.getElementById("sustGlossaryModal");
    if (modal) modal.remove();
    modal = document.createElement("div");
    modal.id = "sustGlossaryModal";
    modal.className = "sra-modal-backdrop";
    modal.innerHTML = `
      <div class="sra-modal" role="dialog" aria-modal="true">
        <div class="sra-modal-head">
          <h3>≡ ${T.tabGlossary}</h3>
          <button type="button" class="icon-btn" id="closeGlossModal" aria-label="${T.close}">✕</button>
        </div>
        ${T.langNote ? `<div class="lang-polish-note">✓ ${esc(T.langNote)}</div>` : ""}
        <input type="search" id="glossModalSearch" class="gloss-search-input" placeholder="${esc(T.glossaryPlaceholder)}" />
        <div id="glossModalList" class="gloss-list"></div>
      </div>
    `;
    document.body.appendChild(modal);
    const listEl = modal.querySelector("#glossModalList");
    const searchEl = modal.querySelector("#glossModalSearch");

    const renderList = (q) => {
      const term = (q || "").trim().toLowerCase();
      const filtered = DATA.glossary.filter(g =>
        !term || g.en.toLowerCase().includes(term) || g.zh.toLowerCase().includes(term) || g.hu.toLowerCase().includes(term) || g.def[LANG].toLowerCase().includes(term)
      );
      listEl.innerHTML = filtered.map(g => `
        <div class="gloss-card">
          <div class="gloss-terms">
            <strong>${esc(LANG === "zh" ? g.zh : LANG === "en" ? g.en : g.hu)}</strong>
            <span class="gloss-alt">${esc(LANG === "zh" ? `${g.en} · ${g.hu}` : LANG === "en" ? `${g.zh} · ${g.hu}` : `${g.en} · ${g.zh}`)}</span>
          </div>
          <p class="gloss-def">${esc(g.def[LANG])}</p>
          <button type="button" class="ghost-btn gloss-jump" data-gch="${g.ch}" data-gsec="${g.sec}">${T.jumpToSection} (Ch. ${g.ch})</button>
        </div>
      `).join("");
      listEl.querySelectorAll(".gloss-jump").forEach(btn => {
        btn.onclick = () => { modal.remove(); jumpToChapterSection(Number(btn.dataset.gch), btn.dataset.gsec, null); };
      });
    };

    renderList("");
    searchEl.oninput = () => renderList(searchEl.value);
    modal.querySelector("#closeGlossModal").onclick = () => modal.remove();
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
  }

  // ==================== MEDIA VIEW (VIDEOS + DIAGRAMS + GLOSSARY) ====================
  function renderMediaView(main) {
    let activeTab = "videos";
    const renderInner = () => {
      stopAnyVideo();
      main.innerHTML = `
        <div class="hero">
          <div class="hero-badge">${esc(T.mediaBadge)}</div>
          <h1>${esc(T.mediaTitle)}</h1>
          <p>${esc(T.mediaSub)}</p>
          ${T.langNote ? `<div class="lang-polish-note">✓ ${esc(T.langNote)}</div>` : ""}
          <div class="pill-tabs" style="margin-bottom:0;margin-top:12px;">
            <button class="pill-tab ${activeTab === "videos" ? "active" : ""}" data-mt="videos">${T.tabVideos}</button>
            <button class="pill-tab ${activeTab === "diagrams" ? "active" : ""}" data-mt="diagrams">${T.tabDiagrams}</button>
            <button class="pill-tab ${activeTab === "glossary" ? "active" : ""}" data-mt="glossary">${T.tabGlossary}</button>
          </div>
        </div>
        <div id="mediaBody"></div>
      `;

      main.querySelectorAll("[data-mt]").forEach(btn => {
        btn.onclick = () => { activeTab = btn.dataset.mt; renderInner(); };
      });

      const body = main.querySelector("#mediaBody");
      if (activeTab === "videos") {
        body.innerHTML = `<div class="mv-grid">${DATA.videos.map(v => buildVideoCardHtml(v, false)).join("")}</div>`;
        DATA.videos.forEach(v => {
          const card = body.querySelector(`[data-video-id="${v.id}"]`);
          if (card) bindVideoPlayer(card, v);
        });
      } else if (activeTab === "diagrams") {
        body.innerHTML = `<div class="diagram-stack">${DATA.diagrams.map(d => `
          <section class="card diagram-card">
            <div class="diagram-head">
              <div>
                <span class="mv-badge">Ch. ${d.ch}</span>
                <h3>${esc(d.title[LANG])}</h3>
              </div>
              <button type="button" class="ghost-btn" data-dch="${d.ch}">${T.jumpToLesson} (${d.ch})</button>
            </div>
            <div class="svg-stage">${d.renderSvg(LANG)}</div>
            <p class="diagram-caption">${esc(d.caption[LANG])}</p>
          </section>
        `).join("")}</div>`;
        body.querySelectorAll("[data-dch]").forEach(btn => {
          btn.onclick = () => window.SUST_BRIDGE && window.SUST_BRIDGE.navigate({ type: "chapter", id: Number(btn.dataset.dch) });
        });
      } else {
        body.innerHTML = `
          <div class="card">
            <input type="search" id="glossPageSearch" class="gloss-search-input" placeholder="${esc(T.glossaryPlaceholder)}" />
            <div id="glossPageList" class="gloss-grid"></div>
          </div>
        `;
        const gList = body.querySelector("#glossPageList");
        const gInput = body.querySelector("#glossPageSearch");
        const paint = (q) => {
          const term = (q || "").trim().toLowerCase();
          const items = DATA.glossary.filter(g =>
            !term || g.en.toLowerCase().includes(term) || g.zh.toLowerCase().includes(term) || g.hu.toLowerCase().includes(term) || g.def[LANG].toLowerCase().includes(term)
          );
          gList.innerHTML = items.map(g => `
            <div class="gloss-card">
              <div class="gloss-terms">
                <strong>${esc(LANG === "zh" ? g.zh : LANG === "en" ? g.en : g.hu)}</strong>
                <span class="gloss-alt">${esc(LANG === "zh" ? `${g.en} · ${g.hu}` : LANG === "en" ? `${g.zh} · ${g.hu}` : `${g.en} · ${g.zh}`)}</span>
              </div>
              <p class="gloss-def">${esc(g.def[LANG])}</p>
              <button type="button" class="ghost-btn gloss-jump" data-gch="${g.ch}" data-gsec="${g.sec}">${T.jumpToSection} (Ch. ${g.ch})</button>
            </div>
          `).join("");
          gList.querySelectorAll(".gloss-jump").forEach(btn => {
            btn.onclick = () => jumpToChapterSection(Number(btn.dataset.gch), btn.dataset.gsec, null);
          });
        };
        paint("");
        gInput.oninput = () => paint(gInput.value);
      }
    };
    renderInner();
  }

  // ==================== ENHANCE EXISTING VIEWS ====================
  function enhanceHomeView(main) {
    const btnRow = main.querySelector(".hero > div:last-child");
    if (btnRow && !btnRow.querySelector("#goMediaBtn")) {
      const btn = document.createElement("button");
      btn.id = "goMediaBtn";
      btn.className = "btn emerald";
      btn.textContent = T.homeMediaBtn;
      btn.onclick = () => window.SUST_BRIDGE && window.SUST_BRIDGE.navigate({ type: "media" });
      btnRow.appendChild(btn);
    }
    if (T.langNote && !main.querySelector(".lang-polish-note")) {
      const hero = main.querySelector(".hero");
      if (hero) {
        const note = document.createElement("div");
        note.className = "lang-polish-note";
        note.textContent = `✓ ${T.langNote}`;
        hero.appendChild(note);
      }
    }
  }

  function enhanceChapterView(main, chNum) {
    const topBar = main.firstElementChild;
    if (topBar && !topBar.querySelector("#openGlossBtn")) {
      const gBtn = document.createElement("button");
      gBtn.id = "openGlossBtn";
      gBtn.className = "ghost-btn";
      gBtn.textContent = T.chGlossaryBtn;
      gBtn.onclick = openGlossaryModal;
      topBar.appendChild(gBtn);
    }

    if (returnQuizPart !== null) {
      const retPart = returnQuizPart;
      const bar = document.createElement("div");
      bar.className = "quiz-return-bar";
      bar.innerHTML = `<span>${T.jumpToSection}</span><button type="button" class="btn emerald" id="returnQuizBtn">${T.backToQuiz}</button>`;
      main.insertBefore(bar, main.firstChild);
      bar.querySelector("#returnQuizBtn").onclick = () => {
        returnQuizPart = null;
        window.SUST_BRIDGE && window.SUST_BRIDGE.navigate({ type: "quiz", id: retPart });
      };
    }

    const article = main.querySelector("article.md-body");
    if (!article) return;
    const firstH2 = article.querySelector("h2");
    if (firstH2 && !firstH2.id) firstH2.id = `sec-ch-${chNum}`;

    const chVideos = DATA.videos.filter(v => v.ch === chNum);
    if (chVideos.length) {
      const vWrap = document.createElement("section");
      vWrap.className = "ch-enhance-block";
      vWrap.innerHTML = `<div class="ch-enhance-label">${esc(T.chVideoHeading)}</div>${chVideos.map(v => buildVideoCardHtml(v, true)).join("")}`;
      article.parentNode.insertBefore(vWrap, article);
      chVideos.forEach(v => {
        const card = vWrap.querySelector(`[data-video-id="${v.id}"]`);
        if (card) bindVideoPlayer(card, v);
      });
    }

    const chDiagrams = DATA.diagrams.filter(d => d.ch === chNum);
    if (chDiagrams.length) {
      const dWrap = document.createElement("section");
      dWrap.className = "ch-enhance-block";
      dWrap.innerHTML = `<div class="ch-enhance-label">${esc(T.chDiagramHeading)}</div>` + chDiagrams.map(d => `
        <div class="card diagram-card">
          <h3>${esc(d.title[LANG])}</h3>
          <div class="svg-stage">${d.renderSvg(LANG)}</div>
          <p class="diagram-caption">${esc(d.caption[LANG])}</p>
        </div>
      `).join("");
      article.parentNode.insertBefore(dWrap, article);
    }

    const exList = DATA.examples[chNum];
    if (exList && exList.length) {
      const exWrap = document.createElement("section");
      exWrap.className = "ch-examples-box card";
      exWrap.innerHTML = `
        <div class="ch-enhance-label" style="margin-bottom:10px;">${esc(T.chExamplesHeading)} (${exList.length})</div>
        <div class="examples-grid">
          ${exList.map((ex, i) => `
            <div class="example-card">
              <h4>${i + 1}. ${esc(ex.title[LANG])}</h4>
              <p class="example-scenario"><strong>${esc(T.exampleScenario)}:</strong> ${esc(ex.scenario[LANG])}</p>
              <p class="example-takeaway"><strong>✓ ${esc(T.exampleLesson)}:</strong> ${esc(ex.takeaway[LANG])}</p>
            </div>
          `).join("")}
        </div>
      `;
      const footer = main.querySelector(".ch-footer");
      if (footer) main.insertBefore(exWrap, footer);
      else main.appendChild(exWrap);
    }

    scrollToPendingSection();
  }

  function enhanceQuizView(main, filterPart) {
    const upgradeQuizButtons = () => {
      main.querySelectorAll(".quiz-card").forEach(card => {
        const firstOpt = card.querySelector("[data-qid]");
        const jumpBtn = card.querySelector("[data-jump-ch]");
        if (!firstOpt || !jumpBtn || jumpBtn.dataset.secUpgraded) return;
        const map = DATA.quizSectionMap[firstOpt.dataset.qid];
        if (!map) return;
        jumpBtn.dataset.secUpgraded = "1";
        jumpBtn.textContent = `${T.jumpToSection}: ${map.label[LANG]}`;
        jumpBtn.classList.add("quiz-jump-pill");
        jumpBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const activeTabBtn = main.querySelector(".pill-tab.active[data-qp]");
          const curPart = activeTabBtn ? Number(activeTabBtn.dataset.qp) : (filterPart || 0);
          jumpToChapterSection(map.ch, map.sec, curPart);
        };
      });

      main.querySelectorAll("[id^='caseSol']").forEach((solBox) => {
        if (solBox.querySelector(".case-jump-btn")) return;
        const activeTabBtn = main.querySelector(".pill-tab.active[data-qp]");
        const curPart = activeTabBtn ? Number(activeTabBtn.dataset.qp) : (filterPart || 0);
        const idx = Number(solBox.id.replace("caseSol", ""));
        const caseKey = curPart > 0 ? curPart - 1 : idx;
        const map = DATA.caseSectionMap[caseKey];
        if (!map) return;
        const wrap = document.createElement("div");
        wrap.style.marginTop = "10px";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ghost-btn quiz-jump-pill case-jump-btn";
        btn.textContent = `${T.jumpToSection}: ${map.label[LANG]}`;
        btn.onclick = () => jumpToChapterSection(map.ch, map.sec, curPart);
        wrap.appendChild(btn);
        solBox.appendChild(wrap);
      });
    };

    upgradeQuizButtons();
    if (main._quizObs) main._quizObs.disconnect();
    const obs = new MutationObserver(() => upgradeQuizButtons());
    obs.observe(main, { childList: true, subtree: true });
    main._quizObs = obs;
  }

  // ==================== SMARTPHONE / MOBILE UX ====================
  function initMobileUX() {
    const sidebar = document.getElementById("sidebar");
    const toggleBtn = document.getElementById("sidebarToggle");
    let backdrop = document.getElementById("sidebarBackdrop");
    if (!backdrop && sidebar) {
      backdrop = document.createElement("div");
      backdrop.id = "sidebarBackdrop";
      backdrop.className = "sidebar-backdrop";
      document.body.appendChild(backdrop);

      const syncBackdrop = () => {
        const isOpen = sidebar.classList.contains("open");
        backdrop.classList.toggle("visible", isOpen);
        document.body.classList.toggle("drawer-open", isOpen);
      };
      backdrop.onclick = () => { sidebar.classList.remove("open"); syncBackdrop(); };
      if (toggleBtn) toggleBtn.addEventListener("click", () => setTimeout(syncBackdrop, 0));
      new MutationObserver(syncBackdrop).observe(sidebar, { attributes: true, attributeFilter: ["class"] });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && sidebar.classList.contains("open")) {
          sidebar.classList.remove("open");
          syncBackdrop();
        }
      });
    }

    const mobileSearchBtn = document.getElementById("mobileSearchBtn");
    const topbarCenter = document.querySelector(".topbar-center");
    const globalSearch = document.getElementById("globalSearch");
    if (mobileSearchBtn && topbarCenter) {
      mobileSearchBtn.onclick = () => {
        const opened = topbarCenter.classList.toggle("mobile-search-open");
        if (opened && globalSearch) setTimeout(() => globalSearch.focus(), 50);
      };
    }

    if (!document.getElementById("sustTopBtn")) {
      const topBtn = document.createElement("button");
      topBtn.id = "sustTopBtn";
      topBtn.type = "button";
      topBtn.className = "floating-top-btn";
      topBtn.textContent = T.topBtn;
      topBtn.onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
      document.body.appendChild(topBtn);
      window.addEventListener("scroll", () => {
        topBtn.classList.toggle("visible", window.scrollY > 420);
      }, { passive: true });
    }
  }

  window.SUST_ENHANCEMENTS = {
    renderMediaView,
    onViewRendered(view, main) {
      stopAnyVideo();
      if (main._quizObs && view.type !== "quiz") {
        main._quizObs.disconnect();
        main._quizObs = null;
      }
      if (view.type !== "chapter") returnQuizPart = null;

      if (view.type === "home") enhanceHomeView(main);
      else if (view.type === "chapter") enhanceChapterView(main, view.id);
      else if (view.type === "quiz") enhanceQuizView(main, view.id);
    }
  };

  document.addEventListener("DOMContentLoaded", initMobileUX);
})();
