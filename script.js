/* ══════════════════════════════════════════
   can you type — script
   Modules: State · Texts · UI · Stats · Timer · Racer · Engine · Modal · History · Controls
   ══════════════════════════════════════════ */

/* ─────────────────────────────────────────
   MODULE: State
───────────────────────────────────────── */
const State = (() => {
  const s = {
    textToType:             "",
    startTime:              null,
    endTime:                null,
    timerInterval:          null,
    sampleInterval:         null,   // for wpm consistency sampling
    currentMode:            "time",
    timeLimit:              60,
    wordLimit:              50,
    difficulty:             "medium",
    totalErrors:            0,
    totalTyped:             0,
    prevInputLen:           0,
    streak:                 0,
    cumulativeCorrectChars: 0,
    wpmSamples:             [],     // per-second wpm snapshots for consistency
    errorMap:               {},     // word index → error count
    blocked:                false,  // true when user must backspace to continue
    history: JSON.parse(localStorage.getItem("cytHistory")) || [],
  };

  function reset() {
    s.startTime              = null;
    s.endTime                = null;
    s.totalErrors            = 0;
    s.totalTyped             = 0;
    s.prevInputLen           = 0;
    s.streak                 = 0;
    s.cumulativeCorrectChars = 0;
    s.wpmSamples             = [];
    s.errorMap               = {};
    s.blocked                = false;
    if (s.timerInterval)  { clearInterval(s.timerInterval);  s.timerInterval  = null; }
    if (s.sampleInterval) { clearInterval(s.sampleInterval); s.sampleInterval = null; }
  }

  function saveHistory() {
    localStorage.setItem("cytHistory", JSON.stringify(s.history.slice(0, 50)));
  }

  return { s, reset, saveHistory };
})();


/* ─────────────────────────────────────────
   MODULE: Texts
───────────────────────────────────────── */
const Texts = (() => {
  const bank = {
    easy: [
      "the quick brown fox jumps over the lazy dog",
      "practice makes perfect in everything you do",
      "typing fast helps you save a lot of time each day",
      "she sells sea shells by the sea shore",
      "a stitch in time saves nine they always say",
      "the sun sets slowly over the calm blue ocean",
      "dazzling colors spray from the canvas",
      "over the horizon comes the break of dawn",
      "the sound of ocean waves calms my soul",
      "they waltzed greatly through the air",
      "a cool summer breeze awakens the trees",
      "a campfire crackles as the children gather",
      "the aroma of baking bread fills the air",
      "splendid fireworks erupted over the sky",
      "the fanfare of birds announces the morning",
      "your presence might be invaluable",
      "melodic rain bounces off the rooftops",
      "a gentle moon lures the child to sleep",
      "meteors created a sky symphony of light",
      "sunlight glimmered on the snowfall",
      "the starry night brightens our dreams",
    ],
    medium: [
      "consistent daily practice is the secret to mastering any valuable skill including touch typing",
      "technology continues to change how we live work and connect with people across the world",
      "every great developer you know got there by solving problems they were not qualified to solve",
      "focus on being productive instead of being busy and you will find your work improves",
      "the best way to predict the future is to invent it one keystroke at a time",
      "creativity is not a talent but a way of operating that can be learned and practiced",
      "the difference between ordinary and extraordinary is that little extra effort each day",
      "good communication is the bridge between confusion and clarity in every relationship",
      "the more that you read the more things you will know and the further you will go",
      "discipline is choosing between what you want now and what you want most in life",
      "every morning brings a new page in the story of your life and you hold the pen",
      "the secret of getting ahead is getting started one small step at a time",
      "patience and persistence are the twin engines that carry you toward any meaningful goal",
      "curiosity is the engine of achievement and the spark that lights the path to discovery",
      "your habits shape your character and your character ultimately shapes your destiny",
    ],
    hard: [
      "in the midst of unprecedented challenges lies the greatest opportunity for innovation and growth",
      "extraordinary results come from ordinary people who consistently put in extraordinary effort every single day",
      "the complexity of modern software development requires exceptional focus precision and continuous learning habits",
      "programming is not about typing it is about thinking clearly and expressing solutions with precision",
      "acquiring a second language requires immersing yourself completely in an unfamiliar linguistic environment daily",
      "the intersection of technology and creativity produces the most compelling and enduring human achievements",
      "metacognition the ability to think about your own thinking is the hallmark of expert performance",
      "deliberate practice differs from mere repetition by requiring focused attention and immediate corrective feedback",
      "the compounding nature of knowledge means that each concept learned accelerates the acquisition of the next",
      "ambiguity tolerance is increasingly valuable in a world where information is abundant but clarity is rare",
      "systems thinking reveals that most chronic problems arise not from individual failures but from structural feedback loops",
      "the architecture of habit formation involves cue routine and reward cycles encoded in the basal ganglia",
      "linguistic relativity suggests that the language you speak subtly shapes the categories through which you perceive reality",
      "the hallmark of a robust argument is that it anticipates counterexamples and accounts for them explicitly",
      "sustained creative output requires protecting long uninterrupted blocks of time from the tyranny of the urgent",
    ],
    quote: [
      "whether you think you can or you think you cannot you are right",
      "the only way to do great work is to love what you do",
      "in the middle of every difficulty lies opportunity",
      "it does not matter how slowly you go as long as you do not stop",
      "simplicity is the ultimate sophistication in design and in life",
    ],
  };

  function getRandom(difficulty) {
    const pool = bank[difficulty] ?? bank.medium;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  return { getRandom };
})();


/* ─────────────────────────────────────────
   MODULE: UI
───────────────────────────────────────── */
const UI = (() => {
  const $ = id => document.getElementById(id);

  function setActiveButtons(mode, diff) {
    document.querySelectorAll("#mode-group button").forEach(b =>
      b.classList.toggle("active", b.dataset.mode === mode));
    document.querySelectorAll("#diff-group button").forEach(b =>
      b.classList.toggle("active", b.dataset.diff === diff));
    $("time-options").classList.toggle("hidden", mode !== "time");
    $("word-options").classList.toggle("hidden", mode !== "words");
  }

  function updateHeaderStats(history) {
    const best = history.length ? Math.max(...history.map(h => h.wpm)) : null;
    $("best-wpm").textContent   = best ?? "—";
    $("test-count").textContent = history.length;
  }

  function updateStreak(streak) {
    $("streak-count").textContent = streak;
    $("streak-badge").classList.toggle("visible", streak >= 3);
  }

  function renderText(textToType, inputVal = "") {
    const display = $("text-display");
    const canvasEl = display.querySelector("canvas");
    display.innerHTML = "";
    if (canvasEl) display.appendChild(canvasEl);

    // Wrap text word-by-word so words never break mid-word across lines
    const words = textToType.split(" ");
    let charIndex = 0;
    words.forEach((word, wi) => {
      const wordSpan = document.createElement("span");
      wordSpan.className = "word";
      // Each character inside the word
      for (let ci = 0; ci < word.length; ci++) {
        const globalIdx = charIndex + ci;
        const span = document.createElement("span");
        span.textContent = word[ci];
        if (globalIdx < inputVal.length) {
          span.className = inputVal[globalIdx] === word[ci] ? "correct" : "incorrect";
        } else if (globalIdx === inputVal.length) {
          span.className = "current";
        }
        wordSpan.appendChild(span);
      }
      display.appendChild(wordSpan);
      charIndex += word.length;

      // Space between words (not after last word)
      if (wi < words.length - 1) {
        const spaceIdx = charIndex;
        const sp = document.createElement("span");
        sp.className = "word-space";
        sp.textContent = "\u00A0";
        if (spaceIdx < inputVal.length) {
          sp.className += inputVal[spaceIdx] === " " ? " correct" : " incorrect";
        } else if (spaceIdx === inputVal.length) {
          sp.className += " current";
        }
        display.appendChild(sp);
        charIndex++;
      }
    });

    // Scroll so current char is always on line 2 (one line of context above it)
    const currentEl = display.querySelector(".current");
    if (currentEl) {
      const lineH    = parseFloat(getComputedStyle(display).lineHeight) || 32;
      const relTop   = currentEl.offsetTop;
      // Keep cursor on line 2: scroll so one full line shows above it
      const target   = Math.max(0, relTop - lineH);
      display.scrollTop = target;
    }
  }

  function setLiveStats({ wpm, acc, errors }) {
    $("wpm").textContent      = wpm;
    $("accuracy").textContent = acc;
    $("errors").textContent   = errors;
  }

  function resetLiveStats() {
    $("wpm").textContent      = "0";
    $("accuracy").textContent = "100";
    $("errors").textContent   = "0";
  }

  function setCapsWarn(visible)      { $("caps-warn").classList.toggle("show", visible); }
  function setTextDisplayActive(on)  { $("text-display").classList.toggle("active", on); }

  function setTimerDisplay(val, warn = false) {
    const el = $("timer");
    el.textContent = val;
    el.classList.toggle("warning", warn);
  }

  function showResultsModal({ wpm, acc, totalErrors, isNewBest, consistency }) {
    $("final-wpm").textContent    = wpm;
    $("final-acc").textContent    = acc;
    $("final-errors").textContent = totalErrors;
    $("acc-bar").style.width      = acc + "%";
    $("acc-bar-pct").textContent  = acc + "%";
    $("new-best-badge").classList.toggle("show", isNewBest);
    // Consistency
    const consEl = $("final-consistency");
    const consWrap = $("consistency-wrap");
    if (consEl && consWrap) {
      if (consistency !== null && consistency !== undefined) {
        consEl.textContent = consistency;
        consWrap.style.display = "";
      } else {
        consWrap.style.display = "none";
      }
    }
  }

  function getInputEl()    { return $("input"); }
  function getInputValue() { return $("input").value; }

  return {
    setActiveButtons, updateHeaderStats, updateStreak,
    renderText, setLiveStats, resetLiveStats, setCapsWarn,
    setTimerDisplay, setTextDisplayActive, showResultsModal,
    getInputEl, getInputValue,
  };
})();


/* ─────────────────────────────────────────
   MODULE: Stats
   WPM         = correct chars / 5 / elapsed minutes
   Accuracy    = (typed - errors) / typed × 100
   Consistency = 100 - (stddev of per-second WPM samples / mean) × 100
───────────────────────────────────────── */
const Stats = (() => {
  function calculate({ inputVal, textToType, elapsedMs, totalTyped, totalErrors, cumulativeCorrectChars = 0, wpmSamples = [] }) {
    let currentCorrect = 0;
    for (let i = 0; i < inputVal.length; i++) {
      if (i < textToType.length && inputVal[i] === textToType[i]) currentCorrect++;
    }

    const totalCorrect = cumulativeCorrectChars + currentCorrect;
    const mins         = (elapsedMs > 0 ? elapsedMs : 1000) / 60000;
    const wpm          = Math.max(0, Math.round((totalCorrect / 5) / mins));
    const acc          = totalTyped > 0
      ? Math.max(0, Math.min(100, Math.round(((totalTyped - totalErrors) / totalTyped) * 100)))
      : 100;

    let posErrors = 0;
    for (let i = 0; i < inputVal.length; i++) {
      if (i >= textToType.length || inputVal[i] !== textToType[i]) posErrors++;
    }

    // Consistency: coefficient of variation of wpm samples, inverted
    let consistency = null;
    if (wpmSamples.length >= 3) {
      const mean   = wpmSamples.reduce((a, b) => a + b, 0) / wpmSamples.length;
      const stddev = Math.sqrt(wpmSamples.map(v => (v - mean) ** 2).reduce((a, b) => a + b, 0) / wpmSamples.length);
      consistency  = mean > 0 ? Math.max(0, Math.min(100, Math.round(100 - (stddev / mean) * 100))) : null;
    }

    return { wpm, acc, errors: posErrors, consistency };
  }

  return { calculate };
})();


/* ─────────────────────────────────────────
   MODULE: Timer
───────────────────────────────────────── */
const Timer = (() => {
  function start(timeLimit, onEnd) {
    let timeLeft = timeLimit;
    UI.setTimerDisplay(timeLeft, false);

    const id = setInterval(() => {
      timeLeft--;
      UI.setTimerDisplay(timeLeft, timeLeft <= 10);
      if (timeLeft <= 0) { clearInterval(id); onEnd(); }
    }, 1000);

    return id;
  }

  return { start };
})();


/* ─────────────────────────────────────────
/* ─────────────────────────────────────────
   MODULE: Racer
   Three animation themes:
     • "car"    — dedicated strip ABOVE text-display, properly cinematic
     • "water"  — immersive ocean overlay ON the text-display
     • "rocket" — rocket climbs up the right side of text-display

   Canvas lives in .race-wrap for car mode.
   Canvas moves into #text-display for water/rocket overlay.
   setTheme() handles relocating the canvas between containers.
───────────────────────────────────────── */
const Racer = (() => {
  const canvas   = document.getElementById("race-canvas");
  const ctx      = canvas.getContext("2d");
  const raceWrap = document.getElementById("race-wrap");
  const textBox  = document.getElementById("text-display");

  let totalChars     = 1;
  let playerProgress = 0;
  let ghostProgress  = 0;
  let ghostWpm       = 0;
  let ghostInterval  = null;
  let rafId          = null;
  let active         = false;
  let animTheme      = "car";
  let dispPlayer     = 0;
  let dispGhost      = 0;

  // lerped car X positions
  let playerX = 0;
  let ghostX  = 0;

  function resize() {
    const dpr    = window.devicePixelRatio || 1;
    const parent = canvas.parentElement || raceWrap;
    const rect   = parent.getBoundingClientRect();
    canvas.width  = rect.width  * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function W() { return (canvas.parentElement || raceWrap).getBoundingClientRect().width;  }
  function H() { return (canvas.parentElement || raceWrap).getBoundingClientRect().height; }

  // ── Move canvas between containers based on theme ──
  function placeCanvas(theme) {
    if (theme === "car") {
      if (canvas.parentElement !== raceWrap) raceWrap.appendChild(canvas);
      raceWrap.classList.remove("hidden-strip");
      canvas.style.position = "";
      canvas.style.inset    = "";
    } else {
      if (canvas.parentElement !== textBox) textBox.appendChild(canvas);
      raceWrap.classList.add("hidden-strip");
      canvas.style.position = "absolute";
      canvas.style.inset    = "0";
      canvas.style.width    = "100%";
      canvas.style.height   = "100%";
      canvas.style.pointerEvents = "none";
      canvas.style.borderRadius  = "12px";
      canvas.style.zIndex        = "2";
    }
  }

  // ══════════════════════════════════════════
  // THEME: CAR — cinematic dedicated strip
  // ══════════════════════════════════════════
  function drawCarOnStrip() {
    const w = W(), h = H();
    ctx.clearRect(0, 0, w, h);

    const t = Date.now() / 1000;

    // ── Sky gradient background ──
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#03060a");
    sky.addColorStop(1, "#060d14");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // ── Distant stars (static) ──
    const stars = [.05,.12,.19,.27,.34,.41,.55,.63,.70,.78,.85,.92];
    stars.forEach((sx, i) => {
      const brightness = 0.3 + (i % 3) * 0.2;
      const twinkle = 0.6 + Math.sin(t * (1.1 + i * 0.3)) * 0.4;
      ctx.beginPath();
      ctx.arc(sx * w, (i % 2 === 0 ? 0.15 : 0.3) * h, 1, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(200,230,255,${brightness * twinkle})`;
      ctx.fill();
    });

    // ── Road surface ──
    const roadTop = h * 0.42;
    const road = ctx.createLinearGradient(0, roadTop, 0, h);
    road.addColorStop(0, "#0a1520");
    road.addColorStop(1, "#060d14");
    ctx.fillStyle = road;
    ctx.fillRect(0, roadTop, w, h - roadTop);

    // road top edge glow
    const edgeGrad = ctx.createLinearGradient(0, roadTop - 1, 0, roadTop + 3);
    edgeGrad.addColorStop(0, "rgba(79,255,176,0.0)");
    edgeGrad.addColorStop(0.5, "rgba(79,255,176,0.35)");
    edgeGrad.addColorStop(1, "rgba(79,255,176,0.0)");
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, roadTop - 1, w, 4);

    // ── Dashed centre line with perspective ──
    const dashW = 22, dashGap = 14;
    const totalDash = dashW + dashGap;
    const offset = (t * 120) % totalDash;
    ctx.fillStyle = "rgba(79,255,176,0.12)";
    for (let x = -totalDash + offset; x < w; x += totalDash) {
      ctx.fillRect(x, roadTop + (h - roadTop) * 0.45, dashW, 2);
    }

    // ── Road edge lines ──
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, roadTop + 6);  ctx.lineTo(w, roadTop + 6);  ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, h - 4); ctx.lineTo(w, h - 4); ctx.stroke();

    // ── Finish line ──
    const finX = w - 50;
    // checkered pattern
    const sqH = Math.floor((h - roadTop) / 4);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        if ((row + col) % 2 === 0) {
          ctx.fillStyle = "rgba(255,255,255,0.18)";
          ctx.fillRect(finX + col * 5, roadTop + row * sqH, 5, sqH);
        }
      }
    }
    ctx.save();
    ctx.font = "bold 8px 'Space Mono',monospace";
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.textAlign = "center";
    ctx.fillText("FINISH", finX + 7, roadTop - 5);
    ctx.restore();

    // ── Progress bar — glowing top strip ──
    ctx.fillStyle = "rgba(79,255,176,0.07)";
    ctx.fillRect(0, 0, w, 4);
    const barGrad = ctx.createLinearGradient(0, 0, w * playerProgress, 0);
    barGrad.addColorStop(0, "rgba(79,255,176,0.3)");
    barGrad.addColorStop(1, "rgba(79,255,176,0.7)");
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, w * playerProgress, 4);
    // glow tip
    if (playerProgress > 0.01) {
      const tipGrad = ctx.createRadialGradient(w * playerProgress, 2, 0, w * playerProgress, 2, 12);
      tipGrad.addColorStop(0, "rgba(79,255,176,0.8)");
      tipGrad.addColorStop(1, "rgba(79,255,176,0)");
      ctx.fillStyle = tipGrad;
      ctx.fillRect(w * playerProgress - 12, 0, 24, 8);
    }

    // ── Lerp car X positions ──
    const CAR_W  = 44;
    const trackW = finX - CAR_W - 12;
    const laneY  = roadTop + (h - roadTop) * 0.38;

    playerX = playerX + (12 + trackW * playerProgress - playerX) * 0.16;
    ghostX  = ghostX  + (12 + trackW * ghostProgress  - ghostX)  * 0.10;

    // ── Draw ghost car ──
    if (ghostWpm > 0) {
      drawCar(ghostX, laneY, "rgba(120,130,200,0.45)", "ghost", false);
    }

    // ── Draw player car ──
    drawCar(playerX, laneY, "#4fffb0", "you", true);
  }

  function drawCar(x, y, color, label, hasGlow) {
    const CW = 44, CH = 18, R = 5;
    ctx.save();

    if (hasGlow) {
      ctx.shadowColor = color;
      ctx.shadowBlur  = 18;
    }

    // car body
    ctx.beginPath();
    ctx.roundRect(x, y - CH / 2, CW, CH, R);
    ctx.fillStyle = color;
    ctx.fill();

    // roof cutout / cabin
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.roundRect(x + CW * 0.25, y - CH / 2 + 2, CW * 0.42, CH * 0.5, 2);
    ctx.fill();

    // headlights
    if (hasGlow) {
      ctx.shadowColor = "#fff";
      ctx.shadowBlur  = 8;
      ctx.fillStyle   = "rgba(255,255,220,0.9)";
      ctx.fillRect(x + CW - 5, y - 3, 4, 6);
    }

    ctx.shadowBlur = 0;

    // wheels
    [[x + 9, y + CH / 2], [x + CW - 9, y + CH / 2]].forEach(([wx, wy]) => {
      ctx.beginPath(); ctx.ellipse(wx, wy, 6, 4, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#0a0f14"; ctx.fill();
      ctx.beginPath(); ctx.ellipse(wx, wy, 3, 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(79,255,176,0.3)"; ctx.fill();
    });

    ctx.restore();

    // exhaust particles for player
    if (hasGlow) {
      const t = Date.now() / 1000;
      for (let p = 0; p < 3; p++) {
        const px = x - 6 - (t * 60 + p * 14) % 30;
        const py = y + CH / 2 - 4 + Math.sin(t * 4 + p) * 2;
        const alpha = 0.4 - ((t * 60 + p * 14) % 30) / 75;
        ctx.beginPath();
        ctx.arc(px, py, 2.5 - p * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(79,255,176,${Math.max(0, alpha)})`;
        ctx.fill();
      }
    }

    // label
    ctx.save();
    ctx.font = "bold 8px 'Space Mono',monospace";
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.75;
    ctx.textAlign = "left";
    ctx.fillText(label, x, y - CH / 2 - 4);
    ctx.restore();
  }

  // ══════════════════════════════════════════
  // THEME: WATER — immersive full-box ocean fill
  // ══════════════════════════════════════════
  function drawWater_theme() {
    const w = W(), h = H();
    ctx.clearRect(0, 0, w, h);

    dispPlayer += (playerProgress - dispPlayer) * 0.06;
    dispGhost  += (ghostProgress  - dispGhost)  * 0.05;

    const t = Date.now() / 1000;

    const waterH = h * dispPlayer;
    const waterY = h - waterH;

    if (waterH > 2) {
      const bodyGrad = ctx.createLinearGradient(0, waterY, 0, h);
      bodyGrad.addColorStop(0,   "rgba(20,200,140,0.38)");
      bodyGrad.addColorStop(0.4, "rgba(0,140,100,0.48)");
      bodyGrad.addColorStop(1,   "rgba(0,80,70,0.62)");
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(0, waterY + 8, w, waterH);

      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, waterY + 8);
      for (let x = 0; x <= w; x++) {
        const y = waterY
          + Math.sin((x / w) * Math.PI * 4 + t * 1.8) * 5
          + Math.sin((x / w) * Math.PI * 7 - t * 2.6) * 2.5
          + Math.sin((x / w) * Math.PI * 2 + t * 0.9) * 3;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      const waveGrad = ctx.createLinearGradient(0, waterY - 8, 0, waterY + 20);
      waveGrad.addColorStop(0, "rgba(79,255,176,0.0)");
      waveGrad.addColorStop(0.5, "rgba(79,255,176,0.55)");
      waveGrad.addColorStop(1, "rgba(20,200,140,0.4)");
      ctx.fillStyle = waveGrad;
      ctx.fill();

      ctx.beginPath();
      for (let x = 0; x <= w; x++) {
        const y = waterY
          + Math.sin((x / w) * Math.PI * 4 + t * 1.8) * 5
          + Math.sin((x / w) * Math.PI * 7 - t * 2.6) * 2.5
          + Math.sin((x / w) * Math.PI * 2 + t * 0.9) * 3;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(200,255,235,0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.beginPath(); ctx.rect(0, waterY + 10, w, waterH - 10); ctx.clip();
      const beamCount = 7;
      for (let b = 0; b < beamCount; b++) {
        const bx   = (b / beamCount) * w + Math.sin(t * 0.6 + b * 1.3) * 40;
        const bw   = 18 + Math.sin(t * 0.9 + b) * 8;
        const bLen = waterH * (0.3 + Math.sin(t * 0.4 + b * 0.7) * 0.15);
        const bGrad = ctx.createLinearGradient(0, waterY + 10, 0, waterY + 10 + bLen);
        bGrad.addColorStop(0, "rgba(79,255,176,0.1)");
        bGrad.addColorStop(1, "rgba(79,255,176,0)");
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.moveTo(bx - bw/2, waterY + 10); ctx.lineTo(bx + bw/2, waterY + 10);
        ctx.lineTo(bx + bw * 1.5, waterY + 10 + bLen); ctx.lineTo(bx - bw * 1.5, waterY + 10 + bLen);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.beginPath(); ctx.rect(0, waterY + 10, w, waterH); ctx.clip();
      const bubbleSeeds = [0.12,0.23,0.38,0.51,0.64,0.77,0.88,0.93,0.07,0.45];
      bubbleSeeds.forEach((seed, i) => {
        if (i >= Math.floor(dispPlayer * 10 + 1)) return;
        const bx  = seed * w;
        const spd = 25 + seed * 30;
        const by  = h - ((t * spd + seed * 200) % (waterH + 20));
        const br  = 2 + seed * 3;
        if (by < waterY + 8) return;
        ctx.beginPath(); ctx.arc(bx + Math.sin(t * 1.2 + i) * 6, by, br, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(200,255,235,0.45)"; ctx.lineWidth = 1; ctx.stroke();
        ctx.beginPath(); ctx.arc(bx + Math.sin(t * 1.2 + i) * 6 - br * 0.3, by - br * 0.3, br * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fill();
      });
      ctx.restore();
    }

    if (ghostWpm > 0 && dispGhost > 0.01) {
      const ghostY = h - h * dispGhost;
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = "rgba(140,160,255,0.5)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, ghostY); ctx.lineTo(w, ghostY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "bold 9px 'Space Mono',monospace";
      ctx.fillStyle = "rgba(160,180,255,0.7)"; ctx.textAlign = "right";
      ctx.fillText("ghost " + Math.round(dispGhost * 100) + "%", w - 10, ghostY - 5);
      ctx.restore();
    }

    if (dispPlayer > 0.03) {
      ctx.save();
      ctx.font = "bold 11px 'Space Mono',monospace";
      ctx.fillStyle = "rgba(79,255,176,0.85)"; ctx.textAlign = "left";
      ctx.fillText(Math.round(dispPlayer * 100) + "%", 12, h - 10);
      ctx.restore();
    }
  }

  // ══════════════════════════════════════════
  // THEME: ROCKET — climbs the right side of text-display
  // ══════════════════════════════════════════
  function drawRocket_theme() {
    const w = W(), h = H();
    ctx.clearRect(0, 0, w, h);

    dispPlayer += (playerProgress - dispPlayer) * 0.07;
    dispGhost  += (ghostProgress  - dispGhost)  * 0.055;

    const PAD     = 16;
    const trackX  = w - PAD - 6;
    const trackTop = PAD + 10;
    const trackBot = h - PAD;
    const trackH   = trackBot - trackTop;

    ctx.fillStyle = "rgba(79,255,176,0.2)";
    ctx.fillRect(trackX - 16, trackBot, 44, 4);

    ctx.strokeStyle = "rgba(79,255,176,0.12)"; ctx.lineWidth = 2;
    ctx.setLineDash([5,6]);
    ctx.beginPath(); ctx.moveTo(trackX, trackTop); ctx.lineTo(trackX, trackBot); ctx.stroke();
    ctx.setLineDash([]);

    const starSeeds = [0.12,0.23,0.35,0.51,0.62,0.74,0.83,0.9];
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    starSeeds.forEach((s, i) => {
      ctx.beginPath();
      ctx.arc(w * 0.05 + (i % 4) * (w * 0.2), trackTop + s * trackH, 1, 0, Math.PI*2);
      ctx.fill();
    });

    if (ghostWpm > 0 && dispGhost > 0.01) {
      const gY = trackBot - dispGhost * trackH;
      ctx.save(); ctx.globalAlpha = 0.35;
      ctx.font = "18px serif"; ctx.textAlign = "center";
      ctx.fillText("🚀", trackX, gY);
      ctx.restore();
      ctx.save();
      ctx.font = "7px 'Space Mono',monospace"; ctx.fillStyle = "rgba(140,140,220,0.6)"; ctx.textAlign = "center";
      ctx.fillText("ghost", trackX, gY + 14);
      ctx.restore();
    }

    const rocketY = trackBot - dispPlayer * trackH;
    const flameSize = 6 + Math.sin(Date.now() / 80) * 3;
    const grad = ctx.createRadialGradient(trackX, rocketY + 12, 0, trackX, rocketY + 12, flameSize + 8);
    grad.addColorStop(0,   "rgba(255,255,200,0.9)");
    grad.addColorStop(0.4, "rgba(255,140,30,0.7)");
    grad.addColorStop(1,   "rgba(255,50,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(trackX, rocketY + 12, flameSize * 0.55, flameSize, 0, 0, Math.PI*2); ctx.fill();

    if (dispPlayer > 0.04) {
      const trailLen = Math.min(dispPlayer * trackH * 0.4, 50);
      const trailGrad = ctx.createLinearGradient(0, rocketY + 14, 0, rocketY + 14 + trailLen);
      trailGrad.addColorStop(0, "rgba(255,140,30,0.35)");
      trailGrad.addColorStop(1, "rgba(255,140,30,0)");
      ctx.strokeStyle = trailGrad; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(trackX, rocketY + 14); ctx.lineTo(trackX, rocketY + 14 + trailLen); ctx.stroke();
    }

    ctx.save();
    ctx.font = "22px serif"; ctx.textAlign = "center";
    ctx.fillText("🚀", trackX, rocketY + 5);
    ctx.restore();

    ctx.save();
    ctx.font = "bold 8px 'Space Mono',monospace";
    ctx.fillStyle = "rgba(79,255,176,0.7)"; ctx.textAlign = "center";
    ctx.fillText(Math.round(dispPlayer * 100) + "%", trackX, trackTop - 2);
    ctx.restore();

    ctx.save();
    ctx.font = "13px serif"; ctx.textAlign = "center";
    ctx.globalAlpha = 0.5 + Math.sin(Date.now() / 400) * 0.3;
    ctx.fillText("⭐", trackX, trackTop + 5);
    ctx.restore();
  }

  // ── Master draw loop ────────────────────────────
  function draw() {
    if      (animTheme === "water")  drawWater_theme();
    else if (animTheme === "rocket") drawRocket_theme();
    else                             drawCarOnStrip();
    rafId = requestAnimationFrame(draw);
  }

  // ── Ghost tick ──────────────────────────────────
  function startGhost(wpm) {
    if (!wpm || wpm <= 0) return;
    ghostWpm = wpm;
    const charsPerMs = (wpm * 5) / 60000;
    let last = null;
    ghostInterval = setInterval(() => {
      const now = performance.now();
      if (!last) { last = now; return; }
      ghostProgress = Math.min(1, ghostProgress + charsPerMs * (now - last) / totalChars);
      last = now;
    }, 50);
  }

  // ── Public API ─────────────────────────────────
  function init(textLength, bestWpm) {
    totalChars     = textLength || 1;
    playerProgress = 0; ghostProgress = 0;
    playerX = 0;        ghostX = 0;
    ghostWpm = 0;       dispPlayer = 0; dispGhost = 0;
    active = true;
    if (ghostInterval) { clearInterval(ghostInterval); ghostInterval = null; }
    if (rafId) { cancelAnimationFrame(rafId); }
    placeCanvas(animTheme);
    resize();
    draw();
    if (bestWpm) ghostWpm = bestWpm;
  }

  function startGhostOnFirstKey() {
    if (ghostWpm > 0 && !ghostInterval) startGhost(ghostWpm);
  }

  function setPlayerProgress(correctChars) {
    if (!active) return;
    playerProgress = Math.min(1, correctChars / totalChars);
  }

  function setTheme(theme) {
    animTheme = theme;
    placeCanvas(theme);
    resize();
  }

  function stop() {
    active = false;
    if (ghostInterval) { clearInterval(ghostInterval); ghostInterval = null; }
  }

  function reset() {
    stop();
    playerProgress = 0; ghostProgress = 0;
    playerX = 0;        ghostX = 0;
    dispPlayer = 0;     dispGhost = 0;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    resize();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  window.addEventListener("resize", () => { if (active) resize(); });

  return { init, startGhostOnFirstKey, setPlayerProgress, setTheme, stop, reset };
})();


/* ─────────────────────────────────────────
   MODULE: Modal
───────────────────────────────────────── */
const Modal = (() => {
  function open(id)  { document.getElementById(id).classList.add("open"); }
  function close(id) { document.getElementById(id).classList.remove("open"); }
  function closeAll(){ close("results-modal"); close("history-modal"); }

  ["results-modal", "history-modal"].forEach(id => {
    document.getElementById(id).addEventListener("click", e => {
      if (e.target === e.currentTarget) close(id);
    });
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeAll();
  });

  return { open, close, closeAll };
})();


/* ─────────────────────────────────────────
   MODULE: History
───────────────────────────────────────── */
const History = (() => {
  function build(history) {
    const list = document.getElementById("history-list");

    if (!history.length) {
      list.innerHTML = `<p style="font-family:var(--mono);font-size:0.8rem;color:var(--text-dim);text-align:center;padding:24px;">
        no tests yet — go type something!
      </p>`;
    } else {
      list.innerHTML = "";
      history.slice(0, 15).forEach((h, i) => {
        list.innerHTML += `
          <div class="history-row">
            <span style="color:var(--text-muted)">#${history.length - i}</span>
            <span>${h.date}</span>
            <span>${h.mode} · ${h.difficulty}</span>
            <span>${h.accuracy}%</span>
            <span class="wpm-badge">${h.wpm} wpm</span>
          </div>`;
      });
    }

    const ctx2 = document.getElementById("wpmChart");
    if (window._cytChart) window._cytChart.destroy();
    const recent = history.slice(0, 15).reverse();

    window._cytChart = new Chart(ctx2, {
      type: "line",
      data: {
        labels: recent.map((_, i) => `#${i + 1}`),
        datasets: [{
          data: recent.map(h => h.wpm),
          borderColor: "#4fffb0",
          backgroundColor: "rgba(79,255,176,0.06)",
          borderWidth: 2,
          pointBackgroundColor: "#4fffb0",
          pointRadius: 4,
          tension: 0.4,
          fill: true,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: false, grid: { color: "#1e2830" }, ticks: { color: "#4a6075", font: { family: "Space Mono" } } },
          x: {                     grid: { color: "#1e2830" }, ticks: { color: "#4a6075", font: { family: "Space Mono" } } },
        },
      },
    });
  }

  function show(history)            { build(history); Modal.open("history-modal"); }
  function showFromResults(history) { Modal.close("results-modal"); build(history); Modal.open("history-modal"); }

  return { show, showFromResults };
})();


/* ─────────────────────────────────────────
   MODULE: Engine
───────────────────────────────────────── */
const Engine = (() => {
  const { s, reset, saveHistory } = State;

  function elapsedMs() {
    const end = s.endTime ?? Date.now();
    return s.startTime ? end - s.startTime : 0;
  }

  function getStats(inputVal, wpmSamples = s.wpmSamples) {
    return Stats.calculate({
      inputVal,
      textToType:             s.textToType,
      elapsedMs:              elapsedMs(),
      totalTyped:             s.totalTyped,
      totalErrors:            s.totalErrors,
      cumulativeCorrectChars: s.cumulativeCorrectChars,
      wpmSamples,
    });
  }

  // Count how many chars in inputVal are correct at their position
  function countCorrectChars(inputVal) {
    let n = 0;
    for (let i = 0; i < inputVal.length; i++) {
      if (i < s.textToType.length && inputVal[i] === s.textToType[i]) n++;
    }
    return n;
  }

  // ── loadNewText ───────────────────────────
  function loadNewText(keepTimer = false) {
    s.textToType   = Texts.getRandom(s.difficulty);
    s.prevInputLen = 0;

    const inp = UI.getInputEl();
    inp.value = "";
    UI.renderText(s.textToType, "");
    UI.setTextDisplayActive(false);

    if (!keepTimer) {
      if (s.timerInterval) { clearInterval(s.timerInterval); s.timerInterval = null; }
      UI.setTimerDisplay(s.currentMode === "time" ? s.timeLimit : "—", false);
    }

    // Ghost WPM scoped to current difficulty so scores don't bleed across modes
    const diffHistory = s.history.filter(h => h.difficulty === s.difficulty);
    const bestWpm = diffHistory.length ? Math.max(...diffHistory.map(h => h.wpm)) : 0;
    Racer.init(s.textToType.length, keepTimer ? 0 : bestWpm);
  }

  // ── endTest ───────────────────────────────
  function endTest() {
    s.endTime = Date.now();
    if (s.timerInterval)  { clearInterval(s.timerInterval);  s.timerInterval  = null; }
    if (s.sampleInterval) { clearInterval(s.sampleInterval); s.sampleInterval = null; }

    const inp    = UI.getInputEl();
    const curVal = inp.value;
    inp.disabled = true;

    Racer.stop();

    const stats = getStats(curVal, s.wpmSamples);

    // isNewBest: true even on very first test (history is empty = it's automatically the best)
    const prevBest  = s.history.length ? Math.max(...s.history.map(h => h.wpm)) : -1;
    const isNewBest = stats.wpm > prevBest;

    UI.showResultsModal({
      wpm: stats.wpm, acc: stats.acc,
      totalErrors: s.totalErrors, isNewBest,
      consistency: stats.consistency,
    });

    s.history.unshift({
      date:        new Date().toLocaleDateString(),
      wpm:         stats.wpm,
      accuracy:    stats.acc,
      consistency: stats.consistency,
      mode:        s.currentMode,
      difficulty:  s.difficulty,
    });
    saveHistory();
    UI.updateHeaderStats(s.history);
    Modal.open("results-modal");

    if (stats.wpm > 40 && stats.acc > 85) {
      setTimeout(() => confetti({
        particleCount: 200, spread: 80, origin: { y: 0.55 },
        colors: ["#4fffb0", "#00d4ff", "#fff"],
      }), 300);
    }
  }

  // ── restart ───────────────────────────────
  function restart() {
    reset();
    Racer.reset();
    Modal.closeAll();

    const inp    = UI.getInputEl();
    inp.disabled = false;
    inp.value    = "";
    inp.focus();

    UI.resetLiveStats();
    loadNewText(false);
  }

  // ── Sound effects ─────────────────────────
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let audioCtx = null;

  function getAudio() {
    if (!audioCtx) audioCtx = new AudioCtx();
    return audioCtx;
  }

  function playTick() {
    try {
      const ac  = getAudio();
      const osc = ac.createOscillator();
      const g   = ac.createGain();
      osc.connect(g); g.connect(ac.destination);
      osc.frequency.value = 820;
      osc.type = "sine";
      g.gain.setValueAtTime(0.06, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.055);
      osc.start(); osc.stop(ac.currentTime + 0.055);
    } catch(_) {}
  }

  function playError() {
    try {
      const ac  = getAudio();
      const osc = ac.createOscillator();
      const g   = ac.createGain();
      osc.connect(g); g.connect(ac.destination);
      osc.frequency.value = 180;
      osc.type = "sawtooth";
      g.gain.setValueAtTime(0.07, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.09);
      osc.start(); osc.stop(ac.currentTime + 0.09);
    } catch(_) {}
  }

  function playComplete() {
    try {
      const ac = getAudio();
      [660, 880, 1100].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const g   = ac.createGain();
        osc.connect(g); g.connect(ac.destination);
        osc.frequency.value = freq;
        osc.type = "sine";
        const t = ac.currentTime + i * 0.10;
        g.gain.setValueAtTime(0.10, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.start(t); osc.stop(t + 0.18);
      });
    } catch(_) {}
  }

  // ── Shake animation on error ───────────────
  function shakeDisplay() {
    const el = document.getElementById("text-display");
    el.classList.remove("shake");
    void el.offsetWidth; // force reflow
    el.classList.add("shake");
  }

  // ── Input listeners ───────────────────────
  const inputEl = UI.getInputEl();

  // Block paste
  inputEl.addEventListener("paste", e => e.preventDefault());

  inputEl.addEventListener("keydown", e => {
    if (e.getModifierState) UI.setCapsWarn(e.getModifierState("CapsLock"));
    if (e.key === "Tab")   { e.preventDefault(); inputEl.dataset.tabHeld = "1"; }
    if (e.key === "Enter") {
      e.preventDefault(); // always block newlines in the textarea
      if (inputEl.dataset.tabHeld) restart();
    }
  });

  inputEl.addEventListener("keyup", e => {
    if (e.key === "Tab") delete inputEl.dataset.tabHeld;
  });

  inputEl.addEventListener("input", e => {
    let inputVal = e.target.value;

    // ── Error blocking (Monkeytype-style) ──
    // If new char typed (not backspace) and it's wrong, block and revert
    if (inputVal.length > s.prevInputLen) {
      const newCharIdx = inputVal.length - 1;
      const expected   = s.textToType[newCharIdx];
      const typed      = inputVal[newCharIdx];

      if (typed !== expected) {
        // Block — revert to previous value
        e.target.value = inputVal.slice(0, newCharIdx);
        inputVal = e.target.value;
        s.totalErrors++;
        s.totalTyped++;
        playError();
        shakeDisplay();
        s.prevInputLen = inputVal.length;
        UI.renderText(s.textToType, inputVal);
        UI.setLiveStats(getStats(inputVal));
        return; // don't process further
      }

      // Correct keystroke
      s.totalTyped += inputVal.length - s.prevInputLen;
      playTick();
    }

    s.prevInputLen = inputVal.length;
    UI.setTextDisplayActive(true);

    // Start clock + ghost + wpm sampler on first keystroke
    if (!s.startTime && inputVal.length > 0) {
      s.startTime = Date.now();
      Racer.startGhostOnFirstKey();
      if (s.currentMode === "time") {
        s.timerInterval = Timer.start(s.timeLimit, endTest);
      }
      // Sample WPM every second for consistency score
      s.sampleInterval = setInterval(() => {
        if (!s.startTime) return;
        const elapsed = (Date.now() - s.startTime) / 60000;
        const correct = s.cumulativeCorrectChars + countCorrectChars(UI.getInputValue());
        const sample  = Math.max(0, Math.round((correct / 5) / elapsed));
        s.wpmSamples.push(sample);
      }, 1000);
    }

    UI.renderText(s.textToType, inputVal);
    UI.setLiveStats(getStats(inputVal));
    Racer.setPlayerProgress(countCorrectChars(inputVal));

    // Text complete
    if (inputVal === s.textToType) {
      s.streak++;
      UI.updateStreak(s.streak);
      playComplete();

      if (s.currentMode === "time") {
        s.cumulativeCorrectChars += s.textToType.length;
        setTimeout(() => loadNewText(true), 180);
      } else {
        endTest();
      }
    }
  });

  return { restart, loadNewText, endTest };
})();


/* ─────────────────────────────────────────
   MODULE: Controls
───────────────────────────────────────── */
const Controls = (() => {
  const { s } = State;

  document.querySelectorAll("#mode-group button").forEach(btn => {
    btn.addEventListener("click", () => {
      s.currentMode = btn.dataset.mode;
      UI.setActiveButtons(s.currentMode, s.difficulty);
      Engine.restart();
    });
  });

  document.querySelectorAll("#diff-group button").forEach(btn => {
    btn.addEventListener("click", () => {
      s.difficulty = btn.dataset.diff;
      UI.setActiveButtons(s.currentMode, s.difficulty);
      Engine.restart();
    });
  });

  document.querySelectorAll("#time-options button").forEach(btn => {
    btn.addEventListener("click", () => {
      s.timeLimit = parseInt(btn.dataset.time);
      document.querySelectorAll("#time-options button").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      Engine.restart();
    });
  });

  document.querySelectorAll("#word-options button").forEach(btn => {
    btn.addEventListener("click", () => {
      s.wordLimit = parseInt(btn.dataset.words);
      document.querySelectorAll("#word-options button").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      Engine.restart();
    });
  });

  document.querySelectorAll("#anim-group button").forEach(btn => {
    btn.addEventListener("click", () => {
      Racer.setTheme(btn.dataset.anim);
      document.querySelectorAll("#anim-group button").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      // No restart needed — theme switches live
    });
  });
})();


/* ─────────────────────────────────────────
   Global helpers
───────────────────────────────────────── */
function restartTest()            { Engine.restart(); }
function showHistory()            { History.show(State.s.history); }
function openHistoryFromResults() { History.showFromResults(State.s.history); }
function closeHistory()           { Modal.close("history-modal"); }


/* ─────────────────────────────────────────
   Init
───────────────────────────────────────── */
window.onload = () => {
  const { s } = State;
  UI.setActiveButtons(s.currentMode, s.difficulty);
  UI.updateHeaderStats(s.history);
  Engine.loadNewText(false);
  UI.getInputEl().focus();
};
