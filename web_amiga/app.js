(function () {
  const data = window.NAVIDAD_DATA;
  if (!data) return;

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const giftIntro = document.getElementById("gift-intro");
  const mainContent = document.getElementById("main-content");
  const giftStage = document.getElementById("gift-3d-stage");
  const giftTapRing = document.getElementById("gift-tap-ring");
  const box3dRig = document.getElementById("box-3d-rig");
  const lid3d = document.getElementById("lid-3d");
  const tapInstruction = document.getElementById("tap-instruction");
  const tapDots = document.querySelectorAll("#tap-dots .tap-dot");
  const replayGiftBtn = document.getElementById("replay-gift-btn");
  const box3d = document.getElementById("box-3d");
  const giftSparkles = document.getElementById("gift-sparkles");
  const bgMusic = document.getElementById("bg-music");
  const letterMusic = document.getElementById("letter-music");
  const musicToggleBtn = document.getElementById("music-toggle-btn");
  const musicLabel = document.getElementById("music-label");
  const lightsBar = document.querySelector(".lights-bar");
  const envelopeStage = document.getElementById("envelope-stage");
  const envelopeTrigger = document.getElementById("envelope-trigger");
  const envelope3d = document.getElementById("envelope-3d");
  const letterPaper = document.getElementById("letter-paper");
  const closeLetterBtn = document.getElementById("close-letter-btn");
  const letterToast = document.getElementById("letter-toast");
  const toastCloseBtn = document.getElementById("toast-close-btn");
  const choiceBubbles = document.getElementById("choice-bubbles");
  const choiceQuestion = document.getElementById("choice-question");
  const choiceActions = document.getElementById("choice-actions");
  const choiceCelebration = document.getElementById("choice-celebration");
  const choiceSparkles = document.getElementById("choice-sparkles");
  const bubbleYes = document.getElementById("bubble-yes");
  const bubbleNo = document.getElementById("bubble-no");
  const choiceCloseBtn = document.getElementById("choice-close-btn");
  const replyForm = document.getElementById("reply-form");
  const replyTextarea = document.getElementById("reply-textarea");
  const replySubmitBtn = document.getElementById("reply-submit-btn");

  const REQUIRED_TAPS = 5;
  const TAP_MESSAGES = [
    "Toca la caja varias veces para abrirla",
    "¡Eso! Toca otra vez...",
    "¡Sigue tocando! Algo se mueve adentro...",
    "¡Un poco más! Ya casi se abre...",
    "¡Un último toque!",
    "¡Sorpresa de Navidad!"
  ];

  let tapCount = 0;
  let isOpeningGift = false;
  let isOpeningEnvelope = false;
  let isLetterOpen = false;
  let letterInteractionArmed = false;
  let bubblesShown = false;
  let choiceAnswered = false;
  let noOffsetX = 0;
  let noOffsetY = 0;
  let noDodges = 0;
  let lastDodgeTime = 0;
  let choiceArmTimer = null;
  let choiceHideTimer = null;
  let activeTrack = "bg";
  let userPausedMusic = false;
  let currentMusicEnergy = 0;
  let toastTimer = null;
  let audioCtx = null;
  let analyser = null;
  let freqData = null;
  const connectedAudios = new WeakSet();

  function populateText() {
    document.title = `Para ${data.destinataria} · Navidad 2026`;

    document.querySelectorAll("[data-recipient]").forEach((el) => {
      el.textContent = data.destinataria;
    });
    document.querySelectorAll("[data-sender]").forEach((el) => {
      el.textContent = data.remitente;
    });

    document.getElementById("hero-subtitle").textContent = data.subtituloHero;
    document.getElementById("letter-title").textContent = data.tituloCarta;
    document.getElementById("letter-signoff").textContent = data.despedida;
    document.getElementById("letter-date").textContent = data.fecha;
    document.getElementById("footer-note").textContent = data.notaPie;
    if (choiceQuestion && data.preguntaBurbujas) {
      choiceQuestion.textContent = data.preguntaBurbujas;
    }

    const letterBody = document.getElementById("letter-body");
    letterBody.innerHTML = "";
    data.mensajeOriginal.forEach((paragraph) => {
      const p = document.createElement("p");
      p.textContent = paragraph;
      letterBody.appendChild(p);
    });
  }

  function createLights() {
    const container = document.getElementById("lights-bulbs");
    const colors = ["red", "gold", "green", "blue"];
    const count = Math.min(26, Math.max(12, Math.floor(window.innerWidth / 52)));

    container.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const bulb = document.createElement("span");
      bulb.className = `bulb bulb--${colors[i % colors.length]}`;
      container.appendChild(bulb);
    }
  }

  function getActiveAudio() {
    return activeTrack === "letter" ? letterMusic : bgMusic;
  }

  function updateMusicUI(isPlaying) {
    if (!musicToggleBtn || !musicLabel || !lightsBar) return;
    musicToggleBtn.classList.toggle("is-playing", isPlaying);
    musicToggleBtn.setAttribute("aria-pressed", String(isPlaying));
    if (isPlaying) {
      musicLabel.textContent = activeTrack === "letter" ? "Música de carta" : "Música activa";
    } else {
      musicLabel.textContent = "Activar música";
    }
    lightsBar.classList.toggle("is-synced", isPlaying);

    if (!isPlaying) {
      currentMusicEnergy = 0;
      lightsBar.style.setProperty("--beat-level", "0.65");
      lightsBar.style.setProperty("--beat-scale", "1");
      lightsBar.style.setProperty("--beat-tilt", "0deg");
    }
  }

  function setupWebAudioAnalyser(audioEl) {
    if (!audioEl || window.location.protocol === "file:") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!audioCtx) {
        audioCtx = new AudioCtx();
      }
      if (!analyser) {
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.72;
        analyser.connect(audioCtx.destination);
        freqData = new Uint8Array(analyser.frequencyBinCount);
      }
      if (!connectedAudios.has(audioEl)) {
        const source = audioCtx.createMediaElementSource(audioEl);
        source.connect(analyser);
        connectedAudios.add(audioEl);
      }
    } catch (_) {
      analyser = null;
    }
  }

  function computeFallbackMusicEnergy(timeSec, track) {
    if (track === "letter") {
      // Pulso cálido y suave acorde al piano de la carta
      const wave1 = (Math.sin(timeSec * 2.1) + 1) * 0.5;
      const wave2 = (Math.sin(timeSec * 4.2 + 0.8) + 1) * 0.5;
      return 0.25 + wave1 * 0.45 + wave2 * 0.22;
    }

    const dur = bgMusic && bgMusic.duration ? bgMusic.duration : 29.5;
    const t = timeSec % dur;
    const bps = 124 / 60;
    const beatPhase = (t * bps) % 1;
    const eighthPhase = (t * bps * 2) % 1;

    const kickPulse = Math.pow(Math.max(0, 1 - beatPhase * 2.1), 2.2);
    const chimePulse = Math.pow(Math.max(0, 1 - eighthPhase * 2.4), 2.5);

    if (t < 7.4) {
      return 0.25 + chimePulse * 0.55;
    }
    if (t < 15.4) {
      return 0.3 + kickPulse * 0.65 + chimePulse * 0.15;
    }
    if (t < 23.5) {
      return 0.36 + kickPulse * 0.72 + chimePulse * 0.22;
    }
    return 0.28 + chimePulse * 0.6;
  }

  function startLightSyncLoop() {
    function loop() {
      const currentAudio = getActiveAudio();
      if (currentAudio && !currentAudio.paused) {
        let energy = 0;

        if (analyser && freqData) {
          analyser.getByteFrequencyData(freqData);
          let sum = 0;
          const bins = Math.min(24, freqData.length);
          for (let i = 0; i < bins; i++) {
            sum += freqData[i];
          }
          const avg = sum / (bins * 255);
          if (avg > 0.01) {
            energy = Math.min(1, avg * 2.15);
          }
        }

        if (energy === 0) {
          energy = computeFallbackMusicEnergy(currentAudio.currentTime || 0, activeTrack);
        }

        const smoothing = activeTrack === "letter" ? 0.18 : 0.42;
        currentMusicEnergy += (energy - currentMusicEnergy) * smoothing;

        if (lightsBar) {
          const level = Math.min(1, 0.16 + currentMusicEnergy * 0.88);
          const scale =
            activeTrack === "letter"
              ? 0.94 + currentMusicEnergy * 0.18
              : 0.88 + currentMusicEnergy * 0.38;
          const tiltSpeed = activeTrack === "letter" ? 2.6 : 8;
          const tiltAmp = activeTrack === "letter" ? 2.2 : 5.5;
          const tilt = Math.sin((currentAudio.currentTime || 0) * tiltSpeed) * (currentMusicEnergy * tiltAmp);

          lightsBar.style.setProperty("--beat-level", level.toFixed(3));
          lightsBar.style.setProperty("--beat-scale", scale.toFixed(3));
          lightsBar.style.setProperty("--beat-tilt", `${tilt.toFixed(2)}deg`);
        }
      }

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  function startMusic(force = false) {
    const audioEl = getActiveAudio();
    if (!audioEl || (userPausedMusic && !force)) return;
    setupWebAudioAnalyser(audioEl);
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }

    const playPromise = audioEl.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => updateMusicUI(true))
        .catch(() => updateMusicUI(false));
    } else {
      updateMusicUI(!audioEl.paused);
    }
  }

  function switchToLetterMusic() {
    if (bgMusic) {
      bgMusic.pause();
      bgMusic.currentTime = 0;
    }
    activeTrack = "letter";
    userPausedMusic = false;
    if (letterMusic) {
      letterMusic.currentTime = 0;
    }
    startMusic(true);
  }

  function switchToBgMusic() {
    if (letterMusic) {
      letterMusic.pause();
      letterMusic.currentTime = 0;
    }
    activeTrack = "bg";
    if (!userPausedMusic) {
      startMusic(true);
    } else {
      updateMusicUI(false);
    }
  }

  function toggleMusic() {
    const audioEl = getActiveAudio();
    if (!audioEl) return;
    if (audioEl.paused) {
      userPausedMusic = false;
      startMusic(true);
    } else {
      userPausedMusic = true;
      audioEl.pause();
      updateMusicUI(false);
    }
  }

  function attach3DTilt(element, maxDeg = 8) {
    if (!element || prefersReducedMotion) return;

    element.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const rect = element.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const ry = (px - 0.5) * (maxDeg * 2);
      const rx = (0.5 - py) * (maxDeg * 2);

      element.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      element.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
      element.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
      element.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
    });

    element.addEventListener("pointerleave", () => {
      element.style.setProperty("--rx", "0deg");
      element.style.setProperty("--ry", "0deg");
      element.style.setProperty("--gx", "50%");
      element.style.setProperty("--gy", "50%");
    });
  }

  function initFloatingParallax() {
    if (prefersReducedMotion) return;
    const layer = document.getElementById("floating-3d-layer");
    if (!layer) return;
    const items = Array.from(layer.querySelectorAll("[data-depth]")).map((el) => ({
      el,
      depth: Number(el.dataset.depth) || 24,
      isOrb: el.classList.contains("snow-orb-3d")
    }));

    let targetX = 0;
    let targetY = 0;
    let rafPending = false;

    function updatePositions() {
      rafPending = false;
      const scrollOffset = Math.min(window.scrollY || 0, 1800);
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const tx = targetX * item.depth;
        const ty = targetY * item.depth - scrollOffset * (item.depth * 0.0025);
        if (item.isOrb) {
          item.el.style.setProperty("--px", `${tx.toFixed(1)}px`);
          item.el.style.setProperty("--py", `${ty.toFixed(1)}px`);
        } else {
          item.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
        }
      }
    }

    function scheduleUpdate() {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(updatePositions);
    }

    window.addEventListener("pointermove", (e) => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 1.3;
      targetY = (e.clientY / window.innerHeight - 0.5) * 1.3;
      scheduleUpdate();
    }, { passive: true });

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
  }

  function initScrollReveal() {
    const targets = document.querySelectorAll(".reveal-3d");
    if (!targets.length) return;

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );

    targets.forEach((el) => observer.observe(el));
  }

  function spawnGiftSparkles(count = 18) {
    if (!giftSparkles || prefersReducedMotion) return;
    giftSparkles.innerHTML = "";

    for (let i = 0; i < count; i++) {
      const particle = document.createElement("span");
      particle.className = "sparkle-particle";
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const distance = 56 + Math.random() * 78;
      const tx = Math.cos(angle) * distance;
      const ty = Math.sin(angle) * distance - 22;
      particle.style.setProperty("--tx", `${tx.toFixed(1)}px`);
      particle.style.setProperty("--ty", `${ty.toFixed(1)}px`);
      giftSparkles.appendChild(particle);
    }
  }

  function resetGiftState() {
    tapCount = 0;
    isOpeningGift = false;
    box3d.classList.remove("is-opening");
    box3d.style.setProperty("--glow-peek", "0");
    if (lid3d) {
      lid3d.style.setProperty("--lid-peek", "0");
      lid3d.style.setProperty("--lid-lift", "0");
    }
    if (tapInstruction) {
      tapInstruction.textContent = TAP_MESSAGES[0];
    }
    tapDots.forEach((dot) => dot.classList.remove("is-filled"));
    if (giftSparkles) giftSparkles.innerHTML = "";
  }

  function triggerTapMotion(step) {
    if (box3dRig && !prefersReducedMotion) {
      const useA = step % 2 === 1;
      box3dRig.classList.remove("is-tapped-a", "is-tapped-b");
      void box3dRig.offsetWidth;
      box3dRig.classList.add(useA ? "is-tapped-a" : "is-tapped-b");
    }

    if (giftTapRing && !prefersReducedMotion) {
      giftTapRing.classList.remove("is-pulsing");
      void giftTapRing.offsetWidth;
      giftTapRing.classList.add("is-pulsing");
    }
  }

  function showLetterToast() {
    if (!letterToast) return;
    letterToast.classList.add("is-visible");
    letterToast.setAttribute("aria-hidden", "false");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      hideLetterToast();
    }, 6500);
  }

  function hideLetterToast() {
    if (!letterToast) return;
    letterToast.classList.remove("is-visible");
    letterToast.setAttribute("aria-hidden", "true");
    clearTimeout(toastTimer);
  }

  function dispatchEmail(asunto, mensajeTexto, camposExtra = {}) {
    const cfg = data.notificacion;
    if (!cfg) return Promise.resolve({ ok: false, mode: "none" });

    const web3Key = (cfg.web3formsKey || "").trim();
    const email = (cfg.correoDestino || "").trim();
    if (!web3Key && !email) return Promise.resolve({ ok: false, mode: "none" });

    // Opción A: Web3Forms (funciona en Vercel y también en pruebas locales)
    if (web3Key) {
      const formData = new FormData();
      formData.append("access_key", web3Key);
      formData.append("subject", asunto);
      formData.append("from_name", `Carta de ${data.remitente}`);
      formData.append("message", mensajeTexto);
      Object.entries(camposExtra).forEach(([k, v]) => formData.append(k, String(v)));

      return fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: formData
      })
        .then((res) => ({ ok: res.ok, mode: "web3forms" }))
        .catch(() => ({ ok: false, mode: "web3forms" }));
    }

    // FormSubmit bloquea peticiones desde file:// (solo funciona en web publicada como Vercel)
    if (window.location.protocol === "file:") {
      return new Promise((resolve) => {
        setTimeout(() => resolve({ ok: true, mode: "local-preview" }), 500);
      });
    }

    // Opción B: FormSubmit con FormData (sin preflight CORS)
    const formData = new FormData();
    formData.append("_subject", asunto);
    formData.append("_template", "table");
    formData.append("_captcha", "false");
    formData.append("Destinataria", data.destinataria);
    formData.append("Remitente", data.remitente);
    formData.append("Mensaje", mensajeTexto);
    Object.entries(camposExtra).forEach(([k, v]) => formData.append(k, String(v)));

    return fetch(`https://formsubmit.co/ajax/${encodeURIComponent(email)}`, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: formData
    })
      .then((res) => ({ ok: res.ok, mode: "formsubmit" }))
      .catch(() => ({ ok: false, mode: "formsubmit" }));
  }

  function sendEmailNotification() {
    const cfg = data.notificacion;
    if (!cfg) return;

    const web3Key = (cfg.web3formsKey || "").trim();
    const email = (cfg.correoDestino || "").trim();
    if (!web3Key && !email) return;

    try {
      if (sessionStorage.getItem("cartaNotificadaEmail") === "1") return;
      sessionStorage.setItem("cartaNotificadaEmail", "1");
    } catch (_) {
      // Ignora si el navegador restringe sessionStorage
    }

    const hora = new Date().toLocaleString("es-ES", {
      dateStyle: "short",
      timeStyle: "short"
    });
    const asunto = `¡${data.destinataria} abrió tu carta de Navidad!`;
    const mensaje = `${data.destinataria} acaba de abrir el sobre y está leyendo tu carta (${hora}).`;

    dispatchEmail(asunto, mensaje, { Fecha: hora });
  }

  function showChoiceBubbles() {
    if (!choiceBubbles || bubblesShown || choiceAnswered || !isLetterOpen) return;
    bubblesShown = true;
    choiceBubbles.classList.add("is-visible");
    choiceBubbles.setAttribute("aria-hidden", "false");
  }

  function resetChoiceBubbles(resetAnswer = false) {
    clearTimeout(choiceArmTimer);
    clearTimeout(choiceHideTimer);
    isLetterOpen = false;
    letterInteractionArmed = false;
    bubblesShown = false;
    noOffsetX = 0;
    noOffsetY = 0;
    noDodges = 0;

    if (resetAnswer) {
      choiceAnswered = false;
    }

    if (choiceBubbles) {
      choiceBubbles.classList.remove("is-visible");
      choiceBubbles.setAttribute("aria-hidden", "true");
    }
    if (bubbleNo) {
      bubbleNo.style.transform = "translate3d(0, 0, 0)";
      bubbleNo.classList.remove("is-gone");
    }
    if (bubbleYes) {
      bubbleYes.style.setProperty("--yes-scale", "1");
    }
    if (!choiceAnswered && choiceActions && choiceCelebration && choiceQuestion) {
      choiceActions.classList.remove("is-hidden");
      choiceQuestion.classList.remove("is-hidden");
      choiceCelebration.classList.add("is-hidden");
      if (replyForm) replyForm.classList.add("is-hidden");
      if (replyTextarea) replyTextarea.value = "";
      if (replySubmitBtn) {
        replySubmitBtn.disabled = false;
        replySubmitBtn.textContent = "Enviar mensaje ✉";
      }
    }
  }

  function dodgeNoBubble(pointerX, pointerY) {
    if (!bubbleNo || !bubblesShown || choiceAnswered) return;

    const now = performance.now();
    if (now - lastDodgeTime < 110) return;
    lastDodgeTime = now;

    const rect = bubbleNo.getBoundingClientRect();
    const restLeft = rect.left - noOffsetX;
    const restTop = rect.top - noOffsetY;

    const minX = 18;
    const maxX = Math.max(minX, window.innerWidth - rect.width - 18);
    const minY = 82;
    const maxY = Math.max(minY, window.innerHeight - rect.height - 20);

    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const px = typeof pointerX === "number" ? pointerX : cx;
    const py = typeof pointerY === "number" ? pointerY : cy;

    let dirX = cx - px;
    let dirY = cy - py;
    const dist = Math.hypot(dirX, dirY);
    if (dist < 1) {
      const randAngle = Math.random() * Math.PI * 2;
      dirX = Math.cos(randAngle);
      dirY = Math.sin(randAngle);
    } else {
      dirX /= dist;
      dirY /= dist;
    }

    // Agrega un ligero ángulo lateral para que esquive con un arco fluido
    const swirl = (Math.random() - 0.5) * 1.1;
    const cos = Math.cos(swirl);
    const sin = Math.sin(swirl);
    const moveX = dirX * cos - dirY * sin;
    const moveY = dirX * sin + dirY * cos;

    const jump = 125 + Math.random() * 85;
    let targetLeft = rect.left + moveX * jump;
    let targetTop = rect.top + moveY * jump;

    // Si choca contra un borde o esquina, rebota hacia el lado opuesto libre
    if (targetLeft < minX || targetLeft > maxX) {
      targetLeft = px < window.innerWidth * 0.5
        ? Math.min(maxX, Math.max(minX, window.innerWidth * 0.65 + Math.random() * 80))
        : Math.max(minX, Math.min(maxX, window.innerWidth * 0.15 + Math.random() * 80));
    }
    if (targetTop < minY || targetTop > maxY) {
      targetTop = py < window.innerHeight * 0.5
        ? Math.min(maxY, Math.max(minY, window.innerHeight * 0.62 + Math.random() * 60))
        : Math.max(minY, Math.min(maxY, window.innerHeight * 0.22 + Math.random() * 60));
    }

    targetLeft = Math.max(minX, Math.min(maxX, targetLeft));
    targetTop = Math.max(minY, Math.min(maxY, targetTop));

    if (bubbleYes) {
      const yesRect = bubbleYes.getBoundingClientRect();
      const overlapsYes =
        targetLeft < yesRect.right + 16 &&
        targetLeft + rect.width > yesRect.left - 16 &&
        targetTop < yesRect.bottom + 16 &&
        targetTop + rect.height > yesRect.top - 16;

      if (overlapsYes) {
        targetTop = Math.max(minY, yesRect.top - rect.height - 28);
      }
    }

    noOffsetX = targetLeft - restLeft;
    noOffsetY = targetTop - restTop;
    bubbleNo.style.transform = `translate3d(${noOffsetX.toFixed(1)}px, ${noOffsetY.toFixed(1)}px, 0)`;

    noDodges += 1;
    if (bubbleYes) {
      const yesScale = Math.min(1.24, 1 + noDodges * 0.045);
      bubbleYes.style.setProperty("--yes-scale", yesScale.toFixed(2));
    }
  }

  function handleYesChoice() {
    if (choiceAnswered) return;
    choiceAnswered = true;

    if (bubbleNo) {
      bubbleNo.classList.add("is-gone");
    }
    if (choiceActions) {
      choiceActions.classList.add("is-hidden");
    }
    if (choiceQuestion) {
      choiceQuestion.classList.add("is-hidden");
    }

    if (choiceSparkles && !prefersReducedMotion) {
      choiceSparkles.innerHTML = "";
      for (let i = 0; i < 20; i++) {
        const spark = document.createElement("span");
        spark.className = "sparkle-particle";
        const angle = (Math.PI * 2 * i) / 20 + (Math.random() - 0.5) * 0.25;
        const dist = 54 + Math.random() * 76;
        spark.style.setProperty("--tx", `${(Math.cos(angle) * dist).toFixed(1)}px`);
        spark.style.setProperty("--ty", `${(Math.sin(angle) * dist - 16).toFixed(1)}px`);
        choiceSparkles.appendChild(spark);
      }
    }

    if (replyForm) {
      replyForm.classList.remove("is-hidden");
      if (replyTextarea) {
        setTimeout(() => replyTextarea.focus(), 120);
      }
    } else if (choiceCelebration) {
      choiceCelebration.textContent = data.respuestaSi || "¡Sabía que dirías que sí! ✨";
      choiceCelebration.classList.remove("is-hidden");
    }
  }

  function handleReplySubmit(e) {
    e.preventDefault();
    if (!replyTextarea || !replySubmitBtn) return;

    const texto = replyTextarea.value.trim();
    if (!texto) {
      replyTextarea.focus();
      return;
    }

    replySubmitBtn.disabled = true;
    replySubmitBtn.textContent = "Enviando...";

    const hora = new Date().toLocaleString("es-ES", {
      dateStyle: "short",
      timeStyle: "short"
    });
    const asunto = `✉️ Mensaje de ${data.destinataria} desde tu carta de Navidad`;

    const sendPromise = dispatchEmail(asunto, texto, {
      Fecha: hora,
      Tipo: "Respuesta desde el botón Sí"
    });
    const uiTimeout = new Promise((resolve) => {
      setTimeout(() => resolve({ ok: true, mode: "timeout" }), 3500);
    });

    Promise.race([sendPromise, uiTimeout]).then(() => {
      if (replyForm) replyForm.classList.add("is-hidden");
      if (choiceCelebration) {
        choiceCelebration.textContent = "¡Mensaje enviado! ✉✨";
        choiceCelebration.classList.remove("is-hidden");
      }

      replySubmitBtn.disabled = false;
      replySubmitBtn.textContent = "Enviar mensaje ✉";

      clearTimeout(choiceHideTimer);
      choiceHideTimer = setTimeout(() => {
        if (choiceBubbles) {
          choiceBubbles.classList.remove("is-visible");
          choiceBubbles.setAttribute("aria-hidden", "true");
        }
      }, 4500);
    });
  }

  function hideChoiceCard() {
    if (!choiceBubbles) return;
    choiceBubbles.classList.remove("is-visible");
    choiceBubbles.setAttribute("aria-hidden", "true");
    clearTimeout(choiceHideTimer);
  }

  function openEnvelope() {
    if (isOpeningEnvelope || !envelope3d || !envelopeStage || !letterPaper) return;
    isOpeningEnvelope = true;

    // Detener la música navideña de fondo y reproducir automáticamente la música de la carta
    switchToLetterMusic();
    envelope3d.classList.add("is-opening");

    const delay = prefersReducedMotion ? 50 : 700;
    setTimeout(() => {
      envelopeStage.classList.add("is-hidden");
      envelope3d.classList.remove("is-opening");
      letterPaper.classList.remove("is-hidden");
      letterPaper.classList.remove("is-unfolding");
      void letterPaper.offsetWidth;
      letterPaper.classList.add("is-unfolding");
      isOpeningEnvelope = false;
      isLetterOpen = true;
      showLetterToast();
      sendEmailNotification();

      clearTimeout(choiceArmTimer);
      choiceArmTimer = setTimeout(() => {
        letterInteractionArmed = true;
      }, 450);
    }, delay);
  }

  function closeEnvelope() {
    if (!envelopeStage || !letterPaper) return;
    letterPaper.classList.add("is-hidden");
    letterPaper.classList.remove("is-unfolding");
    envelopeStage.classList.remove("is-hidden");
    hideLetterToast();
    resetChoiceBubbles(false);
    switchToBgMusic();
  }

  function handleGiftTap() {
    if (isOpeningGift) return;
    const currentAudio = getActiveAudio();
    if (currentAudio && currentAudio.paused && !userPausedMusic) {
      startMusic();
    }

    tapCount = Math.min(REQUIRED_TAPS, tapCount + 1);
    triggerTapMotion(tapCount);

    tapDots.forEach((dot, idx) => {
      dot.classList.toggle("is-filled", idx < tapCount);
    });

    if (tapInstruction) {
      tapInstruction.textContent = TAP_MESSAGES[tapCount] || TAP_MESSAGES[TAP_MESSAGES.length - 1];
    }

    if (tapCount < REQUIRED_TAPS) {
      const peekDeg = [0, 7, 14, 22, 32][tapCount] || 18;
      const peekLift = [0, 2, 4, 7, 10][tapCount] || 5;
      const glowLevel = [0, 0.18, 0.36, 0.58, 0.82][tapCount] || 0.4;

      if (lid3d) {
        lid3d.style.setProperty("--lid-peek", String(peekDeg));
        lid3d.style.setProperty("--lid-lift", String(peekLift));
      }
      box3d.style.setProperty("--glow-peek", String(glowLevel));
      spawnGiftSparkles(7);
      return;
    }

    openGift();
  }

  function openGift() {
    isOpeningGift = true;
    box3d.classList.add("is-opening");
    spawnGiftSparkles(22);

    const revealDelay = prefersReducedMotion ? 50 : 720;
    setTimeout(() => {
      giftIntro.classList.add("is-closing");
      setTimeout(() => {
        giftIntro.classList.add("is-hidden");
        giftIntro.classList.remove("is-closing");
        resetGiftState();

        mainContent.classList.remove("is-hidden");
        window.scrollTo({ top: 0, behavior: "smooth" });
        initScrollReveal();
      }, 420);
    }, revealDelay);
  }

  function replayGift() {
    mainContent.classList.add("is-hidden");
    closeEnvelope();
    resetChoiceBubbles(true);
    resetGiftState();
    giftIntro.classList.remove("is-hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function createCrystalSprite() {
    const sprite = document.createElement("canvas");
    sprite.width = 48;
    sprite.height = 48;
    const sctx = sprite.getContext("2d");
    const cx = 24;
    const cy = 24;
    const r = 18;

    sctx.translate(cx, cy);
    sctx.strokeStyle = "rgba(104, 148, 178, 0.92)";
    sctx.fillStyle = "rgba(255, 255, 255, 0.98)";
    sctx.lineWidth = 2.4;
    sctx.lineCap = "round";

    for (let i = 0; i < 6; i++) {
      sctx.rotate(Math.PI / 3);
      sctx.beginPath();
      sctx.moveTo(0, 0);
      sctx.lineTo(0, -r);
      sctx.moveTo(0, -r * 0.56);
      sctx.lineTo(-r * 0.25, -r * 0.78);
      sctx.moveTo(0, -r * 0.56);
      sctx.lineTo(r * 0.25, -r * 0.78);
      sctx.stroke();
    }

    sctx.beginPath();
    sctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    sctx.fill();
    return sprite;
  }

  function createSnowDotSprite() {
    const sprite = document.createElement("canvas");
    sprite.width = 20;
    sprite.height = 20;
    const sctx = sprite.getContext("2d");
    const grad = sctx.createRadialGradient(10, 10, 1, 10, 10, 9);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.65, "rgba(232, 243, 250, 0.9)");
    grad.addColorStop(1, "rgba(180, 210, 230, 0)");
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(10, 10, 9, 0, Math.PI * 2);
    sctx.fill();
    return sprite;
  }

  function initSnow() {
    if (prefersReducedMotion) return;

    const canvas = document.getElementById("snow-canvas");
    const ctx = canvas.getContext("2d", { alpha: true });
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let lastWindowWidth = width;

    const crystalSprite = createCrystalSprite();
    const dotSprite = createSnowDotSprite();

    const flakes = Array.from({ length: 58 }, (_, idx) => {
      const isCrystal = idx % 4 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size: isCrystal ? 14 + Math.random() * 10 : 5 + Math.random() * 6,
        vy: isCrystal ? 26 + Math.random() * 24 : 32 + Math.random() * 44,
        vx: -14 + Math.random() * 28,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.85,
        alpha: isCrystal ? 0.62 + Math.random() * 0.3 : 0.55 + Math.random() * 0.4,
        isCrystal
      };
    });

    window.addEventListener("resize", () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      if (width !== lastWindowWidth) {
        lastWindowWidth = width;
        createLights();
      }
    }, { passive: true });

    let lastTime = performance.now();

    function tick(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.y += f.vy * dt;
          f.x += f.vx * dt;
          if (f.isCrystal) f.rot += f.vRot * dt;

          if (f.y > height + 20) {
            f.y = -20;
            f.x = Math.random() * width;
          }
          if (f.x > width + 20) f.x = -20;
          else if (f.x < -20) f.x = width + 20;

          ctx.globalAlpha = f.alpha;
          if (f.isCrystal) {
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.rot);
            ctx.drawImage(crystalSprite, -f.size * 0.5, -f.size * 0.5, f.size, f.size);
            ctx.restore();
          } else {
            ctx.drawImage(dotSprite, f.x - f.size * 0.5, f.y - f.size * 0.5, f.size, f.size);
          }
        }
        ctx.globalAlpha = 1;
      }

      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  // Eventos
  if (giftStage) {
    giftStage.addEventListener("click", handleGiftTap);
    giftStage.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleGiftTap();
      }
    });
  }
  if (envelopeTrigger) {
    envelopeTrigger.addEventListener("click", openEnvelope);
    envelopeTrigger.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openEnvelope();
      }
    });
  }
  if (closeLetterBtn) {
    closeLetterBtn.addEventListener("click", closeEnvelope);
  }
  if (toastCloseBtn) {
    toastCloseBtn.addEventListener("click", hideLetterToast);
  }
  if (bubbleYes) {
    bubbleYes.addEventListener("click", handleYesChoice);
  }
  if (replyForm) {
    replyForm.addEventListener("submit", handleReplySubmit);
  }
  if (choiceCloseBtn) {
    choiceCloseBtn.addEventListener("click", hideChoiceCard);
  }
  if (bubbleNo) {
    bubbleNo.addEventListener("pointerenter", (e) => {
      dodgeNoBubble(e.clientX, e.clientY);
    });
    bubbleNo.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      dodgeNoBubble(e.clientX, e.clientY);
    });
    bubbleNo.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      dodgeNoBubble(e.clientX, e.clientY);
    });
  }

  function handleLetterScreenActivity(e) {
    if (isLetterOpen && letterInteractionArmed && !bubblesShown && !choiceAnswered) {
      if (e && e.target && closeLetterBtn && closeLetterBtn.contains(e.target)) return;
      showChoiceBubbles();
      return;
    }

    if (bubblesShown && !choiceAnswered && bubbleNo && e && typeof e.clientX === "number") {
      const rect = bubbleNo.getBoundingClientRect();
      const pad = 68;
      if (
        e.clientX >= rect.left - pad &&
        e.clientX <= rect.right + pad &&
        e.clientY >= rect.top - pad &&
        e.clientY <= rect.bottom + pad
      ) {
        dodgeNoBubble(e.clientX, e.clientY);
      }
    }
  }

  window.addEventListener("pointermove", handleLetterScreenActivity, { passive: true });
  window.addEventListener("touchstart", handleLetterScreenActivity, { passive: true });
  window.addEventListener("scroll", handleLetterScreenActivity, { passive: true });

  if (musicToggleBtn) {
    musicToggleBtn.addEventListener("click", toggleMusic);
  }
  replayGiftBtn.addEventListener("click", replayGift);

  populateText();
  createLights();
  initSnow();
  initFloatingParallax();
  startLightSyncLoop();
  startMusic();

  attach3DTilt(document.querySelector(".gift-card"), 7);
  attach3DTilt(document.querySelector(".letter-paper"), 4);
})();
