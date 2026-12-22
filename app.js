/* ============================================================
   王者荣耀本命英雄测试 — Core Engine & UI Controller
   ============================================================ */
(() => {
  'use strict';

  const HEROES = window.HERO_DATA || [];
  const CONFIG = window.QUIZ_CONFIG;
  const QUESTIONS = window.QUIZ_QUESTIONS;
  const TITLES = window.CANYON_TITLES;

  const LANE_LABELS = {
    jungle: '打野',
    clash:  '对抗路',
    mid:    '中路',
    farm:   '发育路',
    roam:   '游走'
  };

  const state = {
    scope: 'core',          // 'core' (134) | 'all' (140)
    currentIndex: 0,
    answers: new Array(QUESTIONS.length).fill(null),
    lastResult: null,
    advancing: false
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const screens = {
    home:    $('screen-home'),
    quiz:    $('screen-quiz'),
    loading: $('screen-loading'),
    result:  $('screen-result')
  };

  function showScreen(name) {
    Object.values(screens).forEach((el) => el.classList.remove('active'));
    screens[name].classList.add('active');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function setAmbientAccent(hex) {
    const rgb = hexToRgb(hex || '#a682ff');
    document.documentElement.style.setProperty('--accent', hex || '#a682ff');
    document.documentElement.style.setProperty('--accent-soft', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.24)`);
  }

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return { r: 166, g: 130, b: 255 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function cleanVoice(text) {
    if (!text) return '';
    return text.replace(/（(?:改编自|选自)[^）]*）/g, '').trim();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // ==================== HOME EVENTS ====================
  document.querySelectorAll('.scope-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.scope-opt').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.scope = btn.dataset.scope;
    });
  });

  $('btnStart').addEventListener('click', startQuiz);
  $('btnQuizHome').addEventListener('click', () => showScreen('home'));
  $('btnResultHome').addEventListener('click', () => {
    setAmbientAccent('#a682ff');
    showScreen('home');
  });
  $('btnRetake').addEventListener('click', startQuiz);
  $('btnRetakeBottom').addEventListener('click', startQuiz);
  $('btnPrevTop').addEventListener('click', prevQuestion);
  $('btnPrevBottom').addEventListener('click', prevQuestion);

  $('modalClose').addEventListener('click', closeModal);
  $('modalBackdrop').addEventListener('click', (e) => {
    if (e.target === $('modalBackdrop')) closeModal();
  });

  $('btnSavePoster').addEventListener('click', () => {
    if (state.lastResult) generatePoster(state.lastResult);
  });
  $('btnCopyText').addEventListener('click', () => {
    if (state.lastResult) copyXiaohongshuText(state.lastResult);
  });

  function startQuiz() {
    state.currentIndex = 0;
    state.answers.fill(null);
    state.advancing = false;
    setAmbientAccent('#a682ff');
    renderQuestion();
    showScreen('quiz');
  }

  function prevQuestion() {
    if (state.advancing) return;
    if (state.currentIndex > 0) {
      state.currentIndex -= 1;
      renderQuestion();
    } else {
      showScreen('home');
    }
  }

  // ==================== QUIZ RENDER ====================
  function renderQuestion() {
    const q = QUESTIONS[state.currentIndex];
    const total = QUESTIONS.length;
    const pct = Math.round(((state.currentIndex + 1) / total) * 100);

    $('qNum').textContent = String(state.currentIndex + 1);
    $('qPct').textContent = `${pct}%`;
    $('progressFill').style.width = `${pct}%`;

    const isFirst = state.currentIndex === 0;
    $('btnPrevTop').disabled = isFirst;
    $('btnPrevBottom').style.visibility = isFirst ? 'hidden' : 'visible';

    // Step dots
    $('stepDots').innerHTML = QUESTIONS.map((_, i) => {
      const cls = i === state.currentIndex ? 'step-dot current' : (state.answers[i] !== null ? 'step-dot done' : 'step-dot');
      return `<span class="${cls}"></span>`;
    }).join('');

    const chosen = state.answers[state.currentIndex];
    const card = $('questionCard');
    // Re-trigger slide animation
    card.style.animation = 'none';
    // eslint-disable-next-line no-unused-expressions
    card.offsetHeight;
    card.style.animation = '';

    card.innerHTML = `
      <div class="q-badge">✦ ${escapeHtml(q.tag)} · Q${q.id}</div>
      <h2 class="q-title">${escapeHtml(q.title)}</h2>
      <p class="q-hint">${escapeHtml(q.hint)}</p>
      <div class="options-list">
        ${q.options.map((opt, idx) => `
          <button type="button" class="option-card ${chosen === idx ? 'selected' : ''}" data-idx="${idx}">
            <span class="opt-letter">${opt.letter}</span>
            <span>
              <span class="opt-text">${escapeHtml(opt.text)}</span>
              ${opt.sub ? `<span class="opt-sub">${escapeHtml(opt.sub)}</span>` : ''}
            </span>
          </button>
        `).join('')}
      </div>
    `;

    card.querySelectorAll('.option-card').forEach((btn) => {
      btn.addEventListener('click', () => handleSelectOption(Number(btn.dataset.idx), btn));
    });
  }

  function handleSelectOption(idx, btnEl) {
    if (state.advancing) return;
    state.advancing = true;
    state.answers[state.currentIndex] = idx;

    const card = $('questionCard');
    card.querySelectorAll('.option-card').forEach((b) => b.classList.remove('selected'));
    btnEl.classList.add('selected');

    setTimeout(() => {
      state.advancing = false;
      if (state.currentIndex < QUESTIONS.length - 1) {
        state.currentIndex += 1;
        renderQuestion();
      } else {
        runDivination();
      }
    }, 230);
  }

  // ==================== LOADING SEQUENCE ====================
  function runDivination() {
    showScreen('loading');
    const msgs = [
      '正在解析你的战斗直觉…',
      '推演八维性格矩阵与五路倾角…',
      '检索王者大陆 140 位英魂命格…',
      '命格已定，正在召唤你的本命英雄…'
    ];
    let step = 0;
    $('loadingText').textContent = msgs[0];
    const timer = setInterval(() => {
      step += 1;
      if (step < msgs.length) {
        $('loadingText').textContent = msgs[step];
      }
    }, 390);

    setTimeout(() => {
      clearInterval(timer);
      const res = computeResult(state.answers, state.scope);
      state.lastResult = res;
      renderResult(res);
      showScreen('result');
    }, 1580);
  }

  // ==================== MATCHING ENGINE ====================
  function computeResult(answers, scope) {
    const dimKeys = CONFIG.dimensions.map((d) => d.key);
    const rawVec = new Array(8).fill(0);
    const laneRaw = { jungle: 0, clash: 0, mid: 0, farm: 0, roam: 0 };
    const laneQuotes = { jungle: [], clash: [], mid: [], farm: [], roam: [] };

    // Calculate min/max possible per dimension to normalize cleanly to 0..10
    const minPos = new Array(8).fill(0);
    const maxPos = new Array(8).fill(0);

    QUESTIONS.forEach((q, qi) => {
      for (let d = 0; d < 8; d++) {
        let lo = Infinity, hi = -Infinity;
        q.options.forEach((o) => {
          if (o.vec[d] < lo) lo = o.vec[d];
          if (o.vec[d] > hi) hi = o.vec[d];
        });
        minPos[d] += lo;
        maxPos[d] += hi;
      }

      const chosenOpt = q.options[answers[qi] ?? 0];
      for (let d = 0; d < 8; d++) {
        rawVec[d] += chosenOpt.vec[d];
      }
      Object.entries(chosenOpt.lanes).forEach(([laneKey, weight]) => {
        laneRaw[laneKey] += weight;
        if (weight >= 1.2 && chosenOpt.quote) {
          laneQuotes[laneKey].push({ q: chosenOpt.quote, w: weight });
        }
      });
    });

    // Normalize user vector to [0.5 .. 9.5] for realistic distribution
    const userVec = rawVec.map((val, d) => {
      const span = maxPos[d] - minPos[d] || 1;
      const t = (val - minPos[d]) / span;
      return Math.round((0.5 + t * 9.0) * 100) / 100;
    });

    const userDims = {};
    dimKeys.forEach((k, i) => { userDims[k] = userVec[i]; });

    // Normalize lane percentages summing to exactly 100%
    // Calibrated smoothing keeps distributions realistic & human (balanced ~24/22/22/19/13, focused ~35/23/18/14/10)
    const laneKeys = CONFIG.lanes.map((l) => l.key);
    const rawTotal = laneKeys.reduce((acc, k) => acc + laneRaw[k], 0) || 1;
    const powered = laneKeys.map((k) => {
      const ratio = laneRaw[k] / rawTotal;
      return { key: k, label: LANE_LABELS[k], raw: laneRaw[k], val: ratio + 0.16 };
    });
    const pSum = powered.reduce((acc, x) => acc + x.val, 0);
    let laneList = powered.map((x) => ({
      ...x,
      pctFloat: (x.val / pSum) * 100,
      pct: Math.floor((x.val / pSum) * 100)
    }));
    // Largest remainder rounding to ensure exact sum = 100%
    let rem = 100 - laneList.reduce((acc, x) => acc + x.pct, 0);
    laneList
      .slice()
      .sort((a, b) => (b.pctFloat - b.pct) - (a.pctFloat - a.pct))
      .slice(0, rem)
      .forEach((x) => { x.pct += 1; });

    laneList.sort((a, b) => b.pct - a.pct || b.raw - a.raw);

    // Assign tier & personalized reasoning referencing user's real quotes
    const topPct = laneList[0].pct;
    const secondPct = laneList[1].pct;
    const spread = topPct - laneList[4].pct;

    let laneStyleTag = '多路线均衡型';
    let laneOverview = '';
    let laneWhyTitle = '';
    let laneWhyText = '';

    const topDimSorted = CONFIG.dimensions
      .map((d, i) => ({ label: d.label, val: userVec[i] }))
      .sort((a, b) => b.val - a.val);

    if (spread <= 12 || (topPct <= 25 && topPct - secondPct <= 4)) {
      laneStyleTag = '多路线均衡型';
      laneOverview = `你的分路偏好非常平均，并没有明显锁死在某一个位置。你更习惯根据阵容、资源和局势决定自己应该出现在哪里。${laneList[0].label}(${laneList[0].pct}%) 和 ${laneList[1].label}(${laneList[1].pct}%) 略高，但差距很小，因此它们更应该理解为“轻微倾向”，而不是绝对主分路。`;
      laneWhyTitle = '为什么你的分路这么接近？';
      laneWhyText = `你的${topDimSorted[0].label}、${topDimSorted[1].label}、${topDimSorted[2].label}比较均衡，没有某一种玩法特征明显压过其他维度，因此你更容易根据阵容和局势灵活切换位置。`;
    } else if (topPct - secondPct <= 6 && topPct <= 30) {
      laneStyleTag = '双路摇摆型';
      laneOverview = `你呈现出鲜明的双核摇摆特质，${laneList[0].label}(${laneList[0].pct}%) 与 ${laneList[1].label}(${laneList[1].pct}%) 形成明显的第一梯队。只要换一套阵容或心态，你就能在这两条分路之间切换得游刃有余。`;
      laneWhyTitle = `为什么你同时契合${laneList[0].label}与${laneList[1].label}？`;
      laneWhyText = `你的作答同时强化了「${topDimSorted[0].label}」与「${topDimSorted[1].label}」两种核心能力，既能打出熟悉位置的上限，也不排斥补位承担更关键的节奏职责。`;
    } else {
      laneStyleTag = '单路专精型';
      laneOverview = `你的玩法直觉非常清晰，${laneList[0].label}(${laneList[0].pct}%) 明显领先其他分路，其次是 ${laneList[1].label}(${laneList[1].pct}%)。你天生知道自己在峡谷哪个角落最能放大优势、打出最舒服的节奏。`;
      laneWhyTitle = `为什么「${laneList[0].label}」最契合你？`;
      laneWhyText = `你在多道关键抉择里反复展现出突出的「${topDimSorted[0].label}」与「${topDimSorted[1].label}」特质，这与${laneList[0].label}位置的核心职责高度重合。`;
    }

    laneList = laneList.map((lane, idx) => {
      let status = '相对较低';
      let tier = 'tier-low';
      if (laneStyleTag === '单路专精型' && idx === 0) {
        status = '核心主倾向';
        tier = 'tier-high';
      } else if (lane.pct >= 21 || idx <= 1) {
        status = idx === 0 && lane.pct >= 26 ? '核心倾向' : '轻微倾向';
        tier = lane.pct >= 25 ? 'tier-high' : 'tier-mid';
      } else if (lane.pct >= 18) {
        status = '中等适配';
        tier = 'tier-mid';
      }

      const qs = (laneQuotes[lane.key] || [])
        .sort((a, b) => b.w - a.w)
        .map((x) => x.q);
      const uniqueQs = [...new Set(qs)].slice(0, 2);

      let reason = '';
      if (idx === 0 && uniqueQs.length >= 2) {
        reason = `你的作答中反复出现「${uniqueQs[0]}」、「${uniqueQs[1]}」这样的选择，${lane.label}略有领先(${lane.pct}%)${lane.pct < 26 ? '，但这只是轻微倾向。' : '，是最契合你的发力点。'}`;
      } else if (idx === 0 && uniqueQs.length === 1) {
        reason = `你选择了「${uniqueQs[0]}」，让${lane.label}成为当前最靠前的适配方向(${lane.pct}%)。`;
      } else if (tier === 'tier-mid' && idx <= 2) {
        reason = uniqueQs.length
          ? `你倾向「${uniqueQs[0]}」，使这一位置与你的整体画像保持着中等偏上的契合。`
          : '这一位置与你的整体画像处于中等适配区间。';
      } else if (tier === 'tier-low') {
        reason = lane.pct <= 14
          ? '相比前几条分路，你在这一位置的作答信号较弱，更适合作为特定阵容下的补位选择。'
          : '这一位置不是你的首选发力区，但依然可以按阵容需要灵活尝试。';
      } else {
        reason = '它同样与你的整体画像保持着中等程度的适配。';
      }

      return { ...lane, status, tier, reason };
    });

    // Score heroes
    const pool = scope === 'all' ? HEROES : HEROES.filter((h) => !h.isGlobal);
    const laneRankScore = {};
    laneList.forEach((l) => { laneRankScore[l.key] = l.pct / 100; });

    // Compute centered cosine similarity + soft euclidean + lane bonus
    const uMean = userVec.reduce((a, b) => a + b, 0) / 8;
    const uCent = userVec.map((v) => v - uMean);
    const uNorm = Math.sqrt(uCent.reduce((a, b) => a + b * b, 0)) || 1;

    const scored = pool.map((h) => {
      const hv = h.vec;
      const hMean = hv.reduce((a, b) => a + b, 0) / 8;
      const hCent = hv.map((v) => v - hMean);
      const hNorm = Math.sqrt(hCent.reduce((a, b) => a + b * b, 0)) || 1;

      const dot = uCent.reduce((acc, v, i) => acc + v * hCent[i], 0);
      const cos = dot / (uNorm * hNorm); // [-1, 1]

      const sqDist = userVec.reduce((acc, v, i) => acc + (v - hv[i]) ** 2, 0);
      const distSim = 1 - Math.sqrt(sqDist) / Math.sqrt(8 * 100); // [0, 1]

      // Best lane overlap
      let bestLane = 0;
      let laneAvg = 0;
      h.lanes.forEach((lk) => {
        const s = laneRankScore[lk] ?? 0.16;
        if (s > bestLane) bestLane = s;
        laneAvg += s;
      });
      laneAvg /= h.lanes.length || 1;
      const laneBonus = (bestLane * 0.65 + laneAvg * 0.35) * 0.62; // balanced nudge

      const rawScore = cos * 0.36 + distSim * 0.56 + laneBonus;
      return { hero: h, rawScore, cos, distSim };
    });

    scored.sort((a, b) => b.rawScore - a.rawScore);

    // Map top scores cleanly into 78%..96%
    const bestRaw = scored[0].rawScore;
    const topMatches = scored.slice(0, 4).map((item, idx) => {
      const gap = bestRaw - item.rawScore;
      let pct;
      if (idx === 0) {
        // Slightly responsive to actual fit quality (cos + distSim)
        const base = Math.round(84 + Math.max(0, Math.min(1, (item.cos + 0.25) / 1.15)) * 11);
        pct = Math.max(82, Math.min(96, base));
      } else {
        pct = Math.max(70, Math.round(topPctSafe(scored[0].cos) - gap * 105 - idx * 1.5));
      }
      return { ...item.hero, matchPct: pct };
    });
    // Ensure runners-up never exceed #1
    for (let i = 1; i < topMatches.length; i++) {
      topMatches[i].matchPct = Math.min(topMatches[i].matchPct, topMatches[i - 1].matchPct - 2);
    }

    // Canyon title
    const canyonTitle = TITLES.find((t) => t.cond(userDims)) || TITLES[TITLES.length - 1];

    // 6-axis radar summary (user-friendly metrics)
    const radar = [
      { label: '爆发输出', val: Math.round(clamp(userDims.burst * 0.65 + userDims.aggression * 0.35)) },
      { label: '节奏掌控', val: Math.round(clamp(userDims.control * 0.55 + userDims.mobility * 0.45)) },
      { label: '机动拉扯', val: Math.round(clamp(userDims.mobility * 0.8 + (10 - userDims.order) * 0.2)) },
      { label: '团队协作', val: Math.round(clamp(userDims.teamwork * 0.78 + userDims.order * 0.22)) },
      { label: '抗压韧性', val: Math.round(clamp(userDims.resilience * 0.85 + userDims.order * 0.15)) },
      { label: '策略谋局', val: Math.round(clamp(userDims.control * 0.72 + userDims.mystery * 0.28)) }
    ];

    return {
      hero: topMatches[0],
      runners: topMatches.slice(1),
      canyonTitle,
      laneStyleTag,
      laneOverview,
      laneWhyTitle,
      laneWhyText,
      laneList,
      radar,
      userDims
    };
  }

  function topPctSafe(cos) {
    return Math.max(82, Math.min(96, Math.round(84 + Math.max(0, Math.min(1, (cos + 0.25) / 1.15)) * 11)));
  }

  function clamp(v, lo = 1.5, hi = 9.8) {
    return Math.max(lo, Math.min(hi, v));
  }

  // ==================== RESULT RENDERING ====================
  function renderResult(res) {
    const h = res.hero;
    setAmbientAccent(h.accent);
    const laneText = h.lanes.map((k) => LANE_LABELS[k] || k).join(' / ');
    const voiceClean = cleanVoice(h.voice);

    const html = `
      <!-- Card 1: 本命英雄主卡 (mirrors Screenshot 1) -->
      <article class="r-card hero-main-card">
        <div class="hero-card-badge-row">
          <span class="hero-crown-label">👑 本命英雄</span>
          <span class="hero-faction-pill">${escapeHtml(h.faction)} · ${escapeHtml(h.job)}</span>
        </div>

        <div class="hero-name-row">
          <h1 class="hero-name">${escapeHtml(h.name)}</h1>
          <div class="hero-title-meta">
            <span class="ht-sub">${escapeHtml(h.title)}</span>
            <span>${escapeHtml(laneText)}</span>
          </div>
        </div>

        <div class="hero-art-stage">
          ${renderHeroArtHtml(h)}
          <div class="hero-art-overlay">
            <div class="hero-match-line">
              <span class="hero-archetype">${escapeHtml(h.archetype)}</span>
              <span class="hero-dot">·</span>
              <span class="hero-pct">${h.matchPct}%</span>
              <span class="hero-pct-label">匹配度</span>
            </div>
          </div>
        </div>

        <p class="hero-oneliner">${escapeHtml(h.oneLiner)}</p>
        ${voiceClean ? `<div class="hero-voice-box">“${escapeHtml(voiceClean)}”</div>` : ''}
      </article>

      <!-- Card 2: 你的峡谷称号 (mirrors bottom of Screenshot 1) -->
      <article class="r-card title-card">
        <div class="title-emblem">${res.canyonTitle.emblem}</div>
        <div class="title-text-wrap">
          <div class="title-kicker">你的峡谷称号</div>
          <div class="title-main">${escapeHtml(res.canyonTitle.title)}</div>
          <div class="title-desc">${escapeHtml(res.canyonTitle.desc)}</div>
        </div>
      </article>

      <!-- Card 3: 英雄底色 & 六维雷达 -->
      <article class="r-card" id="cardLore">
        <button type="button" class="card-header" data-toggle="cardLore">
          <span class="card-header-left">
            <span class="card-icon">✦</span>
            <span class="card-title-text">命格解读 · 为何是你</span>
          </span>
          <span class="card-chevron">▲</span>
        </button>
        <div class="card-content">
          <div class="lore-tags">
            ${h.tags.map((t) => `<span class="lore-tag">${escapeHtml(t)}</span>`).join('')}
          </div>
          <p class="lore-summary">${escapeHtml(h.lore)}</p>
          <div class="radar-wrap">${buildRadarSvg(res.radar, h.accent)}</div>
          ${h.partners && h.partners.length ? `
            <div class="partner-row">
              <span>宿命羁绊：</span>
              ${h.partners.map((p) => `<span class="partner-chip">${escapeHtml(p)}</span>`).join('')}
            </div>
          ` : ''}
        </div>
      </article>

      <!-- Card 4: 分路倾向 (EXACT style of Screenshot 2) -->
      <article class="r-card" id="cardLanes">
        <button type="button" class="card-header" data-toggle="cardLanes">
          <span class="card-header-left">
            <span class="card-icon">🧭</span>
            <span class="card-title-text">分路倾向</span>
          </span>
          <span class="card-chevron">▲</span>
        </button>
        <div class="card-content">
          <div class="lane-type-row">
            <span class="lane-type-pill">${escapeHtml(res.laneStyleTag)}</span>
            <span class="lane-type-note">相对适配分布 · 非固定分路推荐</span>
          </div>

          <p class="lane-overview">${escapeHtml(res.laneOverview)}</p>

          <div class="lane-why-box">
            <div class="lane-why-title">${escapeHtml(res.laneWhyTitle)}</div>
            <p class="lane-why-text">${escapeHtml(res.laneWhyText)}</p>
          </div>

          <div class="lane-list">
            ${res.laneList.map((lane) => `
              <div class="lane-item">
                <div class="lane-item-top">
                  <span class="lane-name">${escapeHtml(lane.label)}</span>
                  <div class="lane-bar-track">
                    <div class="lane-bar-fill ${lane.tier}" style="width: ${Math.min(100, lane.pct * 2.5)}%"></div>
                  </div>
                  <span class="lane-pct ${lane.tier}">${lane.pct}%</span>
                  <span class="lane-status ${lane.tier}">${escapeHtml(lane.status)}</span>
                </div>
                <p class="lane-reason">${escapeHtml(lane.reason)}</p>
              </div>
            `).join('')}
          </div>
        </div>
      </article>

      <!-- Card 5: 相似命格备选英雄 -->
      <article class="r-card" id="cardRunners">
        <button type="button" class="card-header" data-toggle="cardRunners">
          <span class="card-header-left">
            <span class="card-icon">◇</span>
            <span class="card-title-text">平行宿命 · 相近英雄</span>
          </span>
          <span class="card-chevron">▲</span>
        </button>
        <div class="card-content">
          <div class="runner-grid">
            ${res.runners.map((rh, i) => `
              <button type="button" class="runner-card" data-runner="${i}">
                <img class="runner-avatar" src="${escapeHtml(rh.icon)}" alt="${escapeHtml(rh.name)}" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'" />
                <div class="runner-info">
                  <div class="runner-top">
                    <span class="runner-name">${escapeHtml(rh.name)}</span>
                    <span class="runner-match">${rh.matchPct}% 契合</span>
                  </div>
                  <div class="runner-meta">${escapeHtml(rh.faction)} · ${escapeHtml(rh.archetype)} · ${escapeHtml(rh.title)}</div>
                </div>
              </button>
            `).join('')}
          </div>
        </div>
      </article>
    `;

    $('resultBody').innerHTML = html;

    // Accordion toggles
    $('resultBody').querySelectorAll('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const card = $(btn.dataset.toggle);
        if (card) card.classList.toggle('collapsed');
      });
    });

    // Runner-up modal preview
    $('resultBody').querySelectorAll('[data-runner]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rh = res.runners[Number(btn.dataset.runner)];
        if (rh) openHeroModal(rh);
      });
    });
  }

  function renderHeroArtHtml(h) {
    const src = h.img || h.icon;
    const isIconOnly = !h.img;
    if (!src) {
      return `<div class="hero-art-fallback"><span>${escapeHtml(h.name.slice(0, 1))}</span></div>`;
    }
    const style = isIconOnly ? 'object-fit:contain;padding:22px;background:radial-gradient(circle,var(--accent-soft),#0c0f1e 72%);' : '';
    return `
      <div class="hero-art-fallback" style="display:none"><span>${escapeHtml(h.name.slice(0, 1))}</span></div>
      <img src="${escapeHtml(src)}" alt="${escapeHtml(h.name)}" style="${style}" referrerpolicy="no-referrer"
           onerror="this.style.display='none'; if(this.previousElementSibling) this.previousElementSibling.style.display='flex';" />
    `;
  }

  // ==================== SVG 6-AXIS RADAR ====================
  function buildRadarSvg(data, accentHex) {
    const cx = 140, cy = 122, maxR = 76;
    const n = data.length;
    const angle = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const pt = (i, r) => [
      (cx + r * Math.cos(angle(i))).toFixed(1),
      (cy + r * Math.sin(angle(i))).toFixed(1)
    ];

    const grids = [0.33, 0.66, 1].map((lv) => {
      const pts = data.map((_, i) => pt(i, maxR * lv).join(',')).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="rgba(230,188,88,${lv === 1 ? 0.28 : 0.14})" stroke-width="1"/>`;
    }).join('');

    const axes = data.map((_, i) => {
      const [x, y] = pt(i, maxR);
      return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>`;
    }).join('');

    const valPts = data.map((d, i) => pt(i, maxR * (d.val / 10)).join(',')).join(' ');
    const dots = data.map((d, i) => {
      const [x, y] = pt(i, maxR * (d.val / 10));
      return `<circle cx="${x}" cy="${y}" r="3.4" fill="#f8d87f" stroke="#101428" stroke-width="1"/>`;
    }).join('');

    const labels = data.map((d, i) => {
      const [x, y] = pt(i, maxR + 22);
      return `
        <text x="${x}" y="${Number(y) - 3}" text-anchor="middle" fill="#cbd3e8" font-size="11.5" font-weight="500">${escapeHtml(d.label)}</text>
        <text x="${x}" y="${Number(y) + 11}" text-anchor="middle" fill="#f8d87f" font-size="10.5" font-weight="700">${d.val}</text>
      `;
    }).join('');

    return `
      <svg class="radar-svg" viewBox="0 0 280 246" aria-label="六维命格雷达图">
        ${grids}
        ${axes}
        <polygon points="${valPts}" fill="${accentHex || '#a682ff'}" fill-opacity="0.28" stroke="#f8d87f" stroke-width="1.8"/>
        ${dots}
        ${labels}
      </svg>
    `;
  }

  // ==================== MODAL HELPERS ====================
  function openModal(title, html) {
    $('modalTitle').textContent = title;
    $('modalContent').innerHTML = html;
    $('modalBackdrop').classList.add('open');
  }
  function closeModal() {
    $('modalBackdrop').classList.remove('open');
  }

  function openHeroModal(rh) {
    const voiceClean = cleanVoice(rh.voice);
    const laneText = rh.lanes.map((k) => LANE_LABELS[k] || k).join(' / ');
    openModal(`平行宿命 · ${rh.name}`, `
      <div class="hero-art-stage" style="margin-bottom:12px;">
        ${renderHeroArtHtml(rh)}
        <div class="hero-art-overlay">
          <div class="hero-match-line">
            <span class="hero-archetype" style="color:${escapeHtml(rh.accent)}">${escapeHtml(rh.archetype)}</span>
            <span class="hero-dot">·</span>
            <span class="hero-pct">${rh.matchPct}%</span>
            <span class="hero-pct-label">契合度</span>
          </div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12.5px;color:var(--text-secondary);">
        <span>${escapeHtml(rh.faction)} · ${escapeHtml(rh.job)}</span>
        <span>${escapeHtml(laneText)}</span>
      </div>
      <p style="font-size:14.5px;color:var(--text-primary);font-weight:500;margin-bottom:8px;">${escapeHtml(rh.oneLiner)}</p>
      <p style="font-size:13px;color:var(--text-secondary);line-height:1.68;margin-bottom:10px;">${escapeHtml(rh.lore)}</p>
      ${voiceClean ? `<div class="hero-voice-box">“${escapeHtml(voiceClean)}”</div>` : ''}
    `);
  }

  // ==================== XIAOHONGSHU SHARE COPY ====================
  function copyXiaohongshuText(res) {
    const h = res.hero;
    const l0 = res.laneList[0], l1 = res.laneList[1];
    const caption = [
      `测完王者荣耀本命英雄测试，我居然是【${h.name}】👑`,
      `匹配度 ${h.matchPct}%｜${h.archetype}`,
      `专属峡谷称号：${res.canyonTitle.title}`,
      `“${h.oneLiner}”`,
      `分路倾向是${res.laneStyleTag}：${l0.label}(${l0.pct}%) / ${l1.label}(${l1.pct}%)`,
      `你们测出来都是哪位英雄？评论区对号入座👇`,
      `#王者荣耀 #本命英雄测试 #王者荣耀测试 #峡谷称号 #MBTI王者版`
    ].join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(caption)
        .then(() => showToast('小红书文案已复制，快去发笔记吧！'))
        .catch(() => fallbackCopy(caption));
    } else {
      fallbackCopy(caption);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('小红书文案已复制！');
    } catch {
      openModal('复制小红书文案', `<textarea style="width:100%;height:180px;background:#0c0f1e;color:#f5f2e8;border:1px solid var(--gold-border);border-radius:10px;padding:10px;font-size:13px;line-height:1.6;">${escapeHtml(text)}</textarea>`);
    }
    document.body.removeChild(ta);
  }

  // ==================== CANVAS POSTER GENERATOR ====================
  async function generatePoster(res) {
    showToast('正在生成小红书分享长图…');
    const h = res.hero;
    const W = 750;
    const H = 1220;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0c0f20');
    bg.addColorStop(0.5, '#12162f');
    bg.addColorStop(1, '#090b17');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle top accent glow
    const rgb = hexToRgb(h.accent || '#a682ff');
    const glow = ctx.createRadialGradient(W * 0.65, 340, 20, W * 0.65, 340, 420);
    glow.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0.34)`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 760);

    // Outer gold frame — solid opaque dark backing inside canvas
    roundRect(ctx, 26, 26, W - 52, H - 52, 26);
    ctx.strokeStyle = 'rgba(230,188,88,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Header badge
    ctx.fillStyle = '#f8d87f';
    ctx.font = 'bold 26px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦ 王者荣耀 · 本命英雄命格卡 ✦', W / 2, 84);

    // Main card box
    roundRect(ctx, 52, 114, W - 104, 598, 22);
    ctx.fillStyle = 'rgba(18,22,42,0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,188,88,0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Crown pill
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8d87f';
    ctx.font = 'bold 24px "Microsoft YaHei", sans-serif';
    ctx.fillText(`👑 本命英雄`, 84, 166);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#b4bdd6';
    ctx.font = '22px "Microsoft YaHei", sans-serif';
    ctx.fillText(`${h.faction} · ${h.job}`, W - 84, 166);

    // Hero name & title
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8d87f';
    ctx.font = 'bold 66px "Microsoft YaHei", serif';
    ctx.fillText(h.name, 82, 246);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e6bc58';
    ctx.font = 'bold 24px "Microsoft YaHei", sans-serif';
    ctx.fillText(h.title, W - 84, 228);
    ctx.fillStyle = '#9aa4c2';
    ctx.font = '20px "Microsoft YaHei", sans-serif';
    ctx.fillText(h.lanes.map((k) => LANE_LABELS[k]).join(' / '), W - 84, 256);

    // Hero artwork area
    const ax = 82, ay = 278, aw = W - 164, ah = 330;
    ctx.save();
    roundRect(ctx, ax, ay, aw, ah, 18);
    ctx.clip();

    // Try loading image with CORS; if tainted/unavailable, render sleek monogram card
    let drewImg = false;
    if (h.img || h.icon) {
      try {
        const img = await loadImageCors(h.img || h.icon);
        const scale = Math.max(aw / img.width, ah / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, ax + (aw - dw) / 2, ay + (ah - dh) * 0.16, dw, dh);
        drewImg = true;
      } catch {
        drewImg = false;
      }
    }
    if (!drewImg) {
      const fbg = ctx.createRadialGradient(ax + aw / 2, ay + ah / 2, 10, ax + aw / 2, ay + ah / 2, 260);
      fbg.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0.48)`);
      fbg.addColorStop(1, '#0e1226');
      ctx.fillStyle = fbg;
      ctx.fillRect(ax, ay, aw, ah);
      ctx.fillStyle = 'rgba(248,216,127,0.85)';
      ctx.font = 'bold 132px "Microsoft YaHei", serif';
      ctx.textAlign = 'center';
      ctx.fillText(h.name.slice(0, 1), ax + aw / 2, ay + ah / 2 + 44);
    }

    // Bottom vignette inside artwork
    const vig = ctx.createLinearGradient(0, ay + ah * 0.45, 0, ay + ah);
    vig.addColorStop(0, 'rgba(10,12,24,0)');
    vig.addColorStop(1, 'rgba(10,12,24,0.92)');
    ctx.fillStyle = vig;
    ctx.fillRect(ax, ay, aw, ah);

    ctx.textAlign = 'left';
    ctx.fillStyle = h.accent || '#b388ff';
    ctx.font = 'bold 28px "Microsoft YaHei", sans-serif';
    ctx.fillText(`${h.archetype}  ·  `, ax + 22, ay + ah - 26);
    const wArch = ctx.measureText(`${h.archetype}  ·  `).width;
    ctx.fillStyle = '#f8d87f';
    ctx.font = 'bold 34px "Microsoft YaHei", sans-serif';
    ctx.fillText(`${h.matchPct}% 匹配度`, ax + 22 + wArch, ay + ah - 26);
    ctx.restore();

    // One-liner
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f5f2e8';
    ctx.font = '25px "Microsoft YaHei", sans-serif';
    drawWrappedText(ctx, h.oneLiner, 84, 654, W - 168, 36);

    // Canyon title strip
    roundRect(ctx, 52, 736, W - 104, 118, 18);
    ctx.fillStyle = 'rgba(20,25,46,0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,188,88,0.32)';
    ctx.stroke();

    ctx.fillStyle = '#8b96b8';
    ctx.font = '20px "Microsoft YaHei", sans-serif';
    ctx.fillText('你的峡谷称号', 84, 778);
    ctx.fillStyle = '#f8d87f';
    ctx.font = 'bold 40px "Microsoft YaHei", serif';
    ctx.fillText(`${res.canyonTitle.emblem} ${res.canyonTitle.title}`, 84, 826);

    // Lane tendency box
    roundRect(ctx, 52, 876, W - 104, 248, 18);
    ctx.fillStyle = 'rgba(20,25,46,0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,188,88,0.28)';
    ctx.stroke();

    ctx.fillStyle = '#f5f2e8';
    ctx.font = 'bold 24px "Microsoft YaHei", sans-serif';
    ctx.fillText(`🧭 分路倾向 · ${res.laneStyleTag}`, 84, 922);

    res.laneList.forEach((lane, i) => {
      const y = 964 + i * 31;
      ctx.fillStyle = '#d3daf0';
      ctx.font = '21px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(lane.label, 84, y);

      roundRect(ctx, 168, y - 14, 300, 12, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fill();

      roundRect(ctx, 168, y - 14, Math.max(12, Math.min(300, (lane.pct / 42) * 300)), 12, 6);
      ctx.fillStyle = lane.tier === 'tier-high' ? '#f0c457' : (lane.tier === 'tier-mid' ? '#b39249' : '#5c6178');
      ctx.fill();

      ctx.textAlign = 'right';
      ctx.fillStyle = lane.tier === 'tier-low' ? '#8c94ae' : '#f8d87f';
      ctx.font = 'bold 21px "Microsoft YaHei", sans-serif';
      ctx.fillText(`${lane.pct}%`, 540, y);

      ctx.fillStyle = '#9aa4c2';
      ctx.font = '18px "Microsoft YaHei", sans-serif';
      ctx.fillText(lane.status, W - 84, y);
    });

    // Footer
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7f89a8';
    ctx.font = '19px "Microsoft YaHei", sans-serif';
    ctx.fillText('10 道灵魂抉择 · 测测你的王者荣耀本命英雄', W / 2, 1168);

    try {
      const dataUrl = canvas.toDataURL('image/png');
      openModal('保存小红书分享长图', `
        <img class="poster-preview-img" src="${dataUrl}" alt="分享长图" />
        <p class="poster-tip">${drewImg ? '手机端长按图片即可保存 · 电脑端点击下方按钮下载' : '因跨域图片限制已自动生成纯享暗金版海报，长按或点击下载即可保存'}</p>
        <a class="btn-primary" style="display:block;text-align:center;text-decoration:none;padding:13px;" download="本命英雄_${h.name}.png" href="${dataUrl}">下载海报 PNG</a>
      `);
    } catch {
      showToast('当前环境限制导出图片，请直接截图分享～');
    }
  }

  function loadImageCors(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      const timer = setTimeout(() => reject(new Error('timeout')), 3500);
      img.onload = () => { clearTimeout(timer); resolve(img); };
      img.onerror = () => { clearTimeout(timer); reject(new Error('err')); };
      img.src = url + (url.includes('?') ? '&' : '?') + 'v=1';
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
    let line = '';
    let curY = y;
    for (const ch of text) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = ch;
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, curY);
  }

  // Expose light hook for automated testing if needed
  window.__HOK_TEST__ = { computeResult, HEROES, QUESTIONS };
})();
