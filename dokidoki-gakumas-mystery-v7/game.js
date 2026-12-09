(() => {
  const SAVE_KEY = "dokidoki_gakumas_mystery_save_v17";

  const state = {
    currentSceneId: null,
    stepIndex: 0,
    isTyping: false,
    typingTimer: null,
    fullText: "",
    currentChars: {},
    evidences: new Set(),
    checkedSpots: {},
    selectedSpotId: null,
    logs: [],
    deductionActive: false,
    mistakes: 0,
    maxMistakes: 3,
    inSubSteps: false,
    subSteps: [],
    subStepIndex: 0,
    onSubStepsDone: null,
    activePuzzle: null
  };

  const el = {
    titleScreen: document.getElementById("title-screen"),
    playScreen: document.getElementById("play-screen"),
    endingScreen: document.getElementById("ending-screen"),
    btnContinue: document.getElementById("btn-continue"),
    btnTitleSound: document.getElementById("btn-title-sound"),
    btnSound: document.getElementById("btn-sound"),
    btnMap: document.getElementById("btn-map"),
    bgLayer: document.getElementById("bg-layer"),
    effectLayer: document.getElementById("effect-layer"),
    chapterBadge: document.getElementById("chapter-badge"),
    locationBadge: document.getElementById("location-badge"),
    deductionLife: document.getElementById("deduction-life"),
    lifeIcons: document.getElementById("life-icons"),
    evidenceCount: document.getElementById("evidence-count"),
    charSlots: {
      left: document.getElementById("char-left"),
      center: document.getElementById("char-center"),
      right: document.getElementById("char-right")
    },
    explorePanel: document.getElementById("explore-panel"),
    exploreTitle: document.getElementById("explore-title"),
    exploreProgress: document.getElementById("explore-progress"),
    exploreObjective: document.getElementById("explore-objective"),
    mapStage: document.getElementById("map-stage"),
    mapImage: document.getElementById("map-image"),
    mapPinsLayer: document.getElementById("map-pins-layer"),
    inspectorBadge: document.getElementById("inspector-badge"),
    inspectorTitle: document.getElementById("inspector-title"),
    inspectorDesc: document.getElementById("inspector-desc"),
    btnInspectorGo: document.getElementById("btn-inspector-go"),
    exploreSpots: document.getElementById("explore-spots"),
    btnExploreProceed: document.getElementById("btn-explore-proceed"),
    puzzlePanel: document.getElementById("puzzle-panel"),
    puzzleTitle: document.getElementById("puzzle-title"),
    puzzleDesc: document.getElementById("puzzle-desc"),
    puzzleInput: document.getElementById("puzzle-input"),
    puzzleFeedback: document.getElementById("puzzle-feedback"),
    choicePanel: document.getElementById("choice-panel"),
    choicePrompt: document.getElementById("choice-prompt"),
    choiceList: document.getElementById("choice-list"),
    presentPanel: document.getElementById("present-panel"),
    presentPrompt: document.getElementById("present-prompt"),
    presentList: document.getElementById("present-list"),
    dialogueBox: document.getElementById("dialogue-box"),
    speakerPlate: document.getElementById("speaker-plate"),
    dialogueText: document.getElementById("dialogue-text"),
    nextIndicator: document.getElementById("next-indicator"),
    mapModal: document.getElementById("map-modal"),
    evidenceModal: document.getElementById("evidence-modal"),
    evidenceList: document.getElementById("evidence-list"),
    logModal: document.getElementById("log-modal"),
    logList: document.getElementById("log-list"),
    letterModal: document.getElementById("letter-modal"),
    retryScreen: document.getElementById("retry-screen")
  };

  function normalizeInput(str) {
    return str
      .replace(/[Ａ-Ｚａ-ｚ０-９]/g, s => String.fromCharCode(s.charCodeAt(0) - 0xFEE0))
      .trim()
      .toLowerCase()
      .replace(/[:：\-\s　]/g, "");
  }

  function updateSoundUI() {
    const isMuted = window.SoundEngine.isMuted();
    el.btnSound.textContent = isMuted ? "♪ OFF" : "♪ ON";
    el.btnTitleSound.textContent = isMuted ? "♪ サウンド：OFF" : "♪ サウンド：ON";
  }

  function saveProgress() {
    if (!state.currentSceneId) return;
    try {
      const checkedObj = {};
      Object.keys(state.checkedSpots).forEach(k => {
        checkedObj[k] = Array.from(state.checkedSpots[k]);
      });
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        sceneId: state.currentSceneId,
        evidences: Array.from(state.evidences),
        checkedSpots: checkedObj,
        mistakes: state.mistakes
      }));
      el.btnContinue.classList.remove("hidden");
    } catch (_) {}
  }

  function hasSaveData() {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch (_) {
      return false;
    }
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      resetGame();
      (data.evidences || []).forEach(e => state.evidences.add(e));
      if (data.checkedSpots) {
        Object.keys(data.checkedSpots).forEach(k => {
          state.checkedSpots[k] = new Set(data.checkedSpots[k]);
        });
      }
      state.mistakes = data.mistakes || 0;
      updateEvidenceCount();
      showScreen("play");
      loadScene(data.sceneId || "ch1_daily_school");
      return true;
    } catch (_) {
      return false;
    }
  }

  function init() {
    updateSoundUI();
    if (hasSaveData()) {
      el.btnContinue.classList.remove("hidden");
    }

    document.addEventListener("pointerdown", () => {
      window.SoundEngine.unlock();
      if (el.titleScreen.classList.contains("active")) {
        window.SoundEngine.playBgm("title");
      }
    }, { once: true });

    const onToggleSound = () => {
      window.SoundEngine.toggleMute();
      updateSoundUI();
      if (!window.SoundEngine.isMuted()) {
        window.SoundEngine.playSe("select");
        if (el.titleScreen.classList.contains("active")) {
          window.SoundEngine.playBgm("title");
        }
      }
    };
    el.btnSound.addEventListener("click", onToggleSound);
    el.btnTitleSound.addEventListener("click", onToggleSound);

    document.getElementById("btn-start").addEventListener("click", () => {
      window.SoundEngine.unlock();
      window.SoundEngine.playSe("select");
      resetGame();
      showScreen("play");
      loadScene("ch1_daily_school");
    });

    el.btnContinue.addEventListener("click", () => {
      window.SoundEngine.unlock();
      window.SoundEngine.playSe("select");
      if (!loadProgress()) {
        resetGame();
        showScreen("play");
        loadScene("ch1_daily_school");
      }
    });

    el.btnMap.addEventListener("click", () => {
      window.SoundEngine.playSe("modal");
      el.mapModal.classList.remove("hidden");
    });

    document.getElementById("btn-evidence").addEventListener("click", () => {
      window.SoundEngine.playSe("modal");
      openEvidenceModal();
    });
    document.getElementById("btn-log").addEventListener("click", () => {
      window.SoundEngine.playSe("modal");
      openLogModal();
    });
    document.getElementById("btn-to-title").addEventListener("click", () => {
      window.SoundEngine.playSe("click");
      stopTyping();
      showScreen("title");
      window.SoundEngine.playBgm("title");
    });
    document.getElementById("btn-ending-title").addEventListener("click", () => {
      window.SoundEngine.playSe("select");
      stopTyping();
      showScreen("title");
      window.SoundEngine.playBgm("title");
    });

    document.getElementById("btn-close-letter").addEventListener("click", () => {
      window.SoundEngine.playSe("paper");
      el.letterModal.classList.add("hidden");
      advance();
    });

    document.getElementById("btn-retry-deduction").addEventListener("click", () => {
      window.SoundEngine.playSe("select");
      el.retryScreen.classList.add("hidden");
      el.playScreen.classList.remove("sepia", "shake", "pop-mode");
      state.mistakes = 0;
      updateLifeUI();
      loadScene("ch5_deduction_intro");
    });

    document.getElementById("btn-puzzle-submit").addEventListener("click", submitPuzzle);
    el.puzzleInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        submitPuzzle();
      }
    });
    document.getElementById("btn-puzzle-evidence").addEventListener("click", () => {
      window.SoundEngine.playSe("modal");
      openEvidenceModal();
    });
    document.getElementById("btn-puzzle-cancel").addEventListener("click", () => {
      window.SoundEngine.playSe("click");
      el.puzzlePanel.classList.add("hidden");
      el.explorePanel.classList.remove("hidden");
      state.activePuzzle = null;
    });

    document.querySelectorAll(".modal-close").forEach(btn => {
      btn.addEventListener("click", () => {
        window.SoundEngine.playSe("click");
        document.getElementById(btn.dataset.close).classList.add("hidden");
      });
    });

    el.dialogueBox.addEventListener("click", onDialogueClick);
    document.addEventListener("keydown", (e) => {
      if (!el.playScreen.classList.contains("active")) return;
      if (isAnyModalOpen() || isInteractiveOverlayOpen()) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onDialogueClick();
      }
    });
  }

  function isInteractiveOverlayOpen() {
    return !el.explorePanel.classList.contains("hidden")
      || !el.choicePanel.classList.contains("hidden")
      || !el.puzzlePanel.classList.contains("hidden")
      || !el.presentPanel.classList.contains("hidden");
  }

  function stopTyping() {
    clearInterval(state.typingTimer);
    state.typingTimer = null;
    state.isTyping = false;
  }

  function resetGame() {
    stopTyping();
    state.currentSceneId = null;
    state.stepIndex = 0;
    state.currentChars = {};
    state.evidences.clear();
    state.checkedSpots = {};
    state.selectedSpotId = null;
    state.logs = [];
    state.deductionActive = false;
    state.mistakes = 0;
    state.inSubSteps = false;
    state.subSteps = [];
    state.subStepIndex = 0;
    state.onSubStepsDone = null;
    state.activePuzzle = null;
    el.playScreen.classList.remove("sepia", "shake", "pop-mode");
    el.deductionLife.classList.add("hidden");
    el.explorePanel.classList.add("hidden");
    el.choicePanel.classList.add("hidden");
    el.puzzlePanel.classList.add("hidden");
    el.presentPanel.classList.add("hidden");
    [el.mapModal, el.evidenceModal, el.logModal, el.letterModal, el.retryScreen].forEach(m => m.classList.add("hidden"));
    renderCharacters({}, null);
    updateEvidenceCount();
  }

  function isAnyModalOpen() {
    return [el.mapModal, el.evidenceModal, el.logModal, el.letterModal, el.retryScreen]
      .some(m => !m.classList.contains("hidden"));
  }

  function showScreen(name) {
    el.titleScreen.classList.remove("active");
    el.playScreen.classList.remove("active");
    el.endingScreen.classList.remove("active");
    if (name === "title") el.titleScreen.classList.add("active");
    if (name === "play") el.playScreen.classList.add("active");
    if (name === "ending") el.endingScreen.classList.add("active");
  }

  function loadScene(sceneId) {
    const scene = SCENES[sceneId];
    if (!scene) return;

    stopTyping();
    state.currentSceneId = sceneId;
    state.stepIndex = 0;
    state.inSubSteps = false;
    state.activePuzzle = null;
    state.selectedSpotId = null;

    el.chapterBadge.textContent = scene.chapter || "";
    el.locationBadge.textContent = scene.location || "";
    if (scene.bg) el.bgLayer.className = scene.bg;
    el.playScreen.classList.toggle("pop-mode", Boolean(scene.popMode));
    if (scene.bgm) window.SoundEngine.playBgm(scene.bgm);

    if (scene.chars !== undefined) {
      renderCharacters(scene.chars, null);
    } else if (!scene.deduction && !scene.present) {
      renderCharacters({}, null);
    }

    el.explorePanel.classList.add("hidden");
    el.choicePanel.classList.add("hidden");
    el.puzzlePanel.classList.add("hidden");
    el.presentPanel.classList.add("hidden");

    if (scene.isDeductionStart) {
      state.deductionActive = true;
      state.mistakes = 0;
      el.deductionLife.classList.remove("hidden");
      updateLifeUI();
    }
    if (scene.endDeduction) {
      state.deductionActive = false;
      el.deductionLife.classList.add("hidden");
    }

    saveProgress();

    if (scene.explore) {
      renderExplore(scene);
    } else if (scene.deduction) {
      ensureDeductionLifeVisible();
      renderDeduction(scene);
    } else if (scene.present) {
      ensureDeductionLifeVisible();
      renderPresent(scene);
    } else if (scene.steps) {
      runStep(scene.steps[0]);
    }
  }

  function ensureDeductionLifeVisible() {
    if (!state.deductionActive) {
      state.deductionActive = true;
      el.deductionLife.classList.remove("hidden");
      updateLifeUI();
      window.SoundEngine.playBgm("deduction");
    }
  }

  function triggerEffect(effectClass, shake) {
    if (effectClass) {
      el.effectLayer.className = "";
      void el.effectLayer.offsetWidth;
      el.effectLayer.classList.add(effectClass);
    }
    if (shake) {
      el.playScreen.classList.remove("shake");
      void el.playScreen.offsetWidth;
      el.playScreen.classList.add("shake");
    }
  }

  function updateSpeakerHighlight(activeSpeakerId) {
    ["left", "center", "right"].forEach(pos => {
      const slot = el.charSlots[pos];
      const data = state.currentChars[pos];
      if (!data) return;
      const isActive = !activeSpeakerId || activeSpeakerId === data.id || activeSpeakerId === "p";
      slot.classList.toggle("dimmed", !isActive);
    });
  }

  function renderCharacters(chars, activeSpeakerId) {
    if (chars === undefined) {
      updateSpeakerHighlight(activeSpeakerId);
      return;
    }
    state.currentChars = chars || {};
    ["left", "center", "right"].forEach(pos => {
      const slot = el.charSlots[pos];
      const data = state.currentChars[pos];
      if (!data) {
        slot.classList.add("hidden");
        slot.classList.remove("dimmed", "gloom");
        slot.innerHTML = "";
        return;
      }
      const ch = CHARACTERS[data.id] || { name: data.id, img: null };
      if (!ch.img) {
        slot.classList.add("hidden");
        slot.classList.remove("dimmed", "gloom");
        slot.innerHTML = "";
        return;
      }

      slot.classList.remove("hidden");
      slot.classList.toggle("gloom", Boolean(data.gloom));
      slot.innerHTML = `<img class="char-img" src="${ch.img}" alt="${ch.name}">`;
      const imgEl = slot.querySelector("img");
      imgEl.onerror = () => {
        slot.classList.add("hidden");
        slot.innerHTML = "";
      };
    });
    updateSpeakerHighlight(activeSpeakerId);
  }

  function runStep(step) {
    if (!step) return;
    if (step.goto) { loadScene(step.goto); return; }
    if (step.ending) {
      window.SoundEngine.playBgm("sad");
      showScreen("ending");
      return;
    }
    if (step.showLetter) {
      window.SoundEngine.playSe("paper");
      el.letterModal.classList.remove("hidden");
      return;
    }

    if (step.bgm) window.SoundEngine.playBgm(step.bgm);
    if (step.se) window.SoundEngine.playSe(step.se);
    if (step.sepia !== undefined) el.playScreen.classList.toggle("sepia", step.sepia);
    if (step.bg) el.bgLayer.className = step.bg;
    if (step.effect || step.shake) triggerEffect(step.effect, step.shake);
    if (step.addEvidence) {
      state.evidences.add(step.addEvidence);
      updateEvidenceCount();
      saveProgress();
    }

    renderCharacters(step.chars, step.speaker);

    if (step.speaker && CHARACTERS[step.speaker]) {
      const ch = CHARACTERS[step.speaker];
      el.speakerPlate.textContent = ch.name;
      el.speakerPlate.style.borderColor = ch.color;
      el.speakerPlate.classList.remove("hidden");
    } else if (step.speaker) {
      el.speakerPlate.textContent = step.speaker;
      el.speakerPlate.style.borderColor = "#7695e3";
      el.speakerPlate.classList.remove("hidden");
    } else {
      el.speakerPlate.classList.add("hidden");
    }

    const logSpeaker = step.speaker && CHARACTERS[step.speaker] ? CHARACTERS[step.speaker].name : (step.speaker || "地の文");
    state.logs.push({ speaker: logSpeaker, text: step.text });
    if (state.logs.length > 250) state.logs.shift();

    typeText(step.text);
  }

  function typeText(text) {
    stopTyping();
    state.fullText = text;
    state.isTyping = true;
    el.dialogueText.textContent = "";
    el.nextIndicator.style.visibility = "hidden";

    let idx = 0;
    state.typingTimer = setInterval(() => {
      idx++;
      el.dialogueText.textContent = text.slice(0, idx);
      if (idx % 3 === 1) window.SoundEngine.playSe("type");
      if (idx >= text.length) finishTyping();
    }, 18);
  }

  function finishTyping() {
    stopTyping();
    el.dialogueText.textContent = state.fullText;
    el.nextIndicator.style.visibility = "visible";
  }

  function onDialogueClick() {
    if (isInteractiveOverlayOpen()) return;
    if (state.isTyping) { finishTyping(); return; }
    window.SoundEngine.playSe("click");
    advance();
  }

  function advance() {
    if (state.inSubSteps) {
      state.subStepIndex++;
      if (state.subStepIndex < state.subSteps.length) {
        runStep(state.subSteps[state.subStepIndex]);
      } else {
        state.inSubSteps = false;
        const cb = state.onSubStepsDone;
        state.onSubStepsDone = null;
        if (cb) cb();
      }
      return;
    }

    const scene = SCENES[state.currentSceneId];
    if (!scene || !scene.steps) return;
    state.stepIndex++;
    if (state.stepIndex < scene.steps.length) {
      runStep(scene.steps[state.stepIndex]);
    }
  }

  function playSubSteps(steps, onDone) {
    state.inSubSteps = true;
    state.subSteps = steps;
    state.subStepIndex = 0;
    state.onSubStepsDone = onDone;
    runStep(steps[0]);
  }

  // ===== わかりやすいマップ探索パート＆インスペクター =====
  function executeSpotInvestigation(spot, scene, checked) {
    window.SoundEngine.playSe("select");
    el.explorePanel.classList.add("hidden");
    const done = checked.has(spot.id);
    if (spot.puzzle && !done) {
      openPuzzle(spot, scene);
    } else {
      const isNewEvidence = spot.evidence && !state.evidences.has(spot.evidence);
      checked.add(spot.id);
      if (spot.evidence) {
        state.evidences.add(spot.evidence);
        updateEvidenceCount();
      }
      if (isNewEvidence) window.SoundEngine.playSe("evidence");
      saveProgress();
      const stepsToPlay = spot.puzzle ? spot.puzzle.successSteps : spot.steps;
      playSubSteps(stepsToPlay, () => renderExplore(scene));
    }
  }

  function updateInspector(spot, index, checked, scene) {
    if (!spot) return;
    state.selectedSpotId = spot.id;
    const done = checked.has(spot.id);

    // ハイライト同期
    el.mapPinsLayer.querySelectorAll(".map-pin").forEach(p => {
      p.classList.toggle("selected", p.dataset.spotId === spot.id);
    });
    el.exploreSpots.querySelectorAll(".spot-btn").forEach(b => {
      b.classList.toggle("selected", b.dataset.spotId === spot.id);
    });

    el.inspectorBadge.className = "inspector-badge"
      + (done ? " checked" : (spot.puzzle ? " locked" : (spot.optional ? " optional" : "")));
    el.inspectorBadge.textContent = done
      ? "✓ 調査済"
      : (spot.puzzle ? "🔑 要解析" : (spot.optional ? "＋ 任意調査" : "！ 未調査"));

    el.inspectorTitle.textContent = `【${index + 1}】${spot.label}`;
    if (done) {
      el.inspectorDesc.textContent = "調査完了（確認した記録・証言は上部の「証拠」ボタンから参照できます）。";
      el.btnInspectorGo.textContent = "調査内容をもう一度見る";
    } else {
      el.inspectorDesc.textContent = spot.preview || "この場所を調べて、事件の手がかりや関係者の証言を確認しよう。";
      el.btnInspectorGo.textContent = spot.puzzle ? "解析画面を開く ▶" : "ここを調査する ▶";
    }
    el.btnInspectorGo.onclick = () => executeSpotInvestigation(spot, scene, checked);
  }

  function renderExplore(scene) {
    const exp = scene.explore;
    if (!state.checkedSpots[state.currentSceneId]) {
      state.checkedSpots[state.currentSceneId] = new Set();
    }
    const checked = state.checkedSpots[state.currentSceneId];

    if (scene.bg) el.bgLayer.className = scene.bg;
    renderCharacters({}, null);
    el.speakerPlate.classList.add("hidden");
    el.dialogueText.textContent = "マップ上の番号ピンをタップして、調査する施設を選ぼう。";
    el.nextIndicator.style.visibility = "hidden";

    const requiredSpots = exp.spots.filter(s => !s.optional);
    const doneRequiredCount = requiredSpots.filter(s => checked.has(s.id)).length;

    el.exploreTitle.textContent = exp.title;
    el.exploreProgress.textContent = `重要調査 ${doneRequiredCount} / ${requiredSpots.length}`;
    el.exploreObjective.textContent = exp.objective;

    el.mapPinsLayer.innerHTML = "";
    if (exp.mapImg) {
      el.mapImage.src = exp.mapImg;
      el.mapStage.classList.remove("hidden");
    } else {
      el.mapStage.classList.add("hidden");
    }

    el.exploreSpots.innerHTML = "";

    // 初期選択スポット（未調査の重要スポット優先）
    let defaultSpotIndex = exp.spots.findIndex(s => !s.optional && !checked.has(s.id));
    if (defaultSpotIndex < 0) {
      defaultSpotIndex = exp.spots.findIndex(s => s.id === state.selectedSpotId);
    }
    if (defaultSpotIndex < 0) defaultSpotIndex = 0;

    exp.spots.forEach((spot, idx) => {
      const done = checked.has(spot.id);
      const num = idx + 1;

      const btn = document.createElement("button");
      btn.className = "spot-btn" + (done ? " checked" : (spot.puzzle ? " locked" : ""));
      btn.dataset.spotId = spot.id;
      const badgeText = done ? "✓ 済" : (spot.puzzle ? "🔑 解析" : (spot.optional ? "任意" : "未調査"));
      btn.innerHTML = `<span><b>${num}.</b> ${spot.label}</span><span class="spot-badge">${badgeText}</span>`;
      btn.addEventListener("click", () => {
        if (state.selectedSpotId === spot.id) {
          executeSpotInvestigation(spot, scene, checked);
        } else {
          window.SoundEngine.playSe("click");
          updateInspector(spot, idx, checked, scene);
        }
      });
      el.exploreSpots.appendChild(btn);

      if (exp.mapImg && typeof spot.x === "number" && typeof spot.y === "number") {
        const pin = document.createElement("button");
        pin.className = "map-pin"
          + (done ? " checked" : (spot.puzzle ? " locked" : (spot.optional ? " optional" : "")));
        pin.dataset.spotId = spot.id;
        pin.style.left = `${spot.x}%`;
        pin.style.top = `${spot.y}%`;
        pin.innerHTML = `<span class="pin-num">${done ? "✓" : num}</span><span>${spot.mapLabel || spot.label}</span>`;
        pin.addEventListener("click", () => {
          if (state.selectedSpotId === spot.id) {
            executeSpotInvestigation(spot, scene, checked);
          } else {
            window.SoundEngine.playSe("click");
            updateInspector(spot, idx, checked, scene);
          }
        });
        el.mapPinsLayer.appendChild(pin);
      }
    });

    updateInspector(exp.spots[defaultSpotIndex], defaultSpotIndex, checked, scene);

    const allRequiredChecked = requiredSpots.every(s => checked.has(s.id));
    el.btnExploreProceed.classList.toggle("hidden", !allRequiredChecked);
    el.btnExploreProceed.onclick = () => {
      window.SoundEngine.playSe("select");
      loadScene(exp.nextScene);
    };
    el.explorePanel.classList.remove("hidden");
  }

  function openPuzzle(spot, scene) {
    state.activePuzzle = { spot, scene };
    el.puzzleTitle.textContent = spot.puzzle.title;
    el.puzzleDesc.textContent = spot.puzzle.desc;
    el.puzzleInput.placeholder = spot.puzzle.placeholder || "答えを入力";
    el.puzzleInput.value = "";
    el.puzzleFeedback.textContent = "";

    el.puzzlePanel.classList.remove("hidden");
    el.puzzleInput.focus();
  }

  function submitPuzzle() {
    if (!state.activePuzzle) return;
    const { spot, scene } = state.activePuzzle;
    const normalized = normalizeInput(el.puzzleInput.value);
    if (spot.puzzle.answers.includes(normalized)) {
      el.puzzlePanel.classList.add("hidden");
      window.SoundEngine.playSe("unlock");
      triggerEffect("flash-white", false);
      state.checkedSpots[state.currentSceneId].add(spot.id);
      if (spot.evidence) {
        state.evidences.add(spot.evidence);
        updateEvidenceCount();
      }
      saveProgress();
      state.activePuzzle = null;
      playSubSteps(spot.puzzle.successSteps, () => renderExplore(scene));
    } else {
      window.SoundEngine.playSe("wrong");
      triggerEffect("flash-red", true);
      el.puzzleFeedback.textContent = "一致しない……前提条件と集めた記録を照らし合わせよう。";
    }
  }

  // ===== 推理パート（選択式） =====
  function renderDeduction(scene) {
    const d = scene.deduction;
    el.speakerPlate.textContent = CHARACTERS.p.name;
    el.speakerPlate.style.borderColor = CHARACTERS.p.color;
    el.speakerPlate.classList.remove("hidden");
    el.dialogueText.textContent = "集めた証拠と時系列をもとに、矛盾のない結論を選ぼう。";
    el.nextIndicator.style.visibility = "hidden";

    el.choicePrompt.textContent = d.prompt;
    el.choiceList.innerHTML = "";
    el.choicePanel.classList.remove("hidden");

    d.choices.forEach(choice => {
      const btn = document.createElement("button");
      btn.className = "choice-btn";
      btn.textContent = choice.text;
      btn.addEventListener("click", () => {
        el.choicePanel.classList.add("hidden");
        if (choice.correct) {
          window.SoundEngine.playSe("correct");
          triggerEffect("flash-white", false);
          playSubSteps([{ speaker: "p", text: choice.passText }], () => loadScene(d.nextScene));
        } else {
          handleMistake(choice.failText, () => renderDeduction(scene));
        }
      });
      el.choiceList.appendChild(btn);
    });
  }

  // ===== 推理パート（証拠品突きつけ式） =====
  function renderPresent(scene) {
    const p = scene.present;
    el.speakerPlate.textContent = CHARACTERS.p.name;
    el.speakerPlate.style.borderColor = CHARACTERS.p.color;
    el.speakerPlate.classList.remove("hidden");
    el.dialogueText.textContent = "集めた証拠品の中から、最も決定的なものを突きつけよう。";
    el.nextIndicator.style.visibility = "hidden";

    el.presentPrompt.textContent = p.prompt;
    el.presentList.innerHTML = "";

    const availableIds = state.evidences.size > 0 ? Array.from(state.evidences) : Object.keys(EVIDENCES);
    availableIds.forEach(id => {
      const ev = EVIDENCES[id];
      if (!ev) return;
      const btn = document.createElement("button");
      btn.className = "present-item-btn";
      btn.innerHTML = `
        <div class="present-item-title">${ev.title}</div>
        <div class="present-item-short">${ev.short}</div>
      `;
      btn.addEventListener("click", () => {
        el.presentPanel.classList.add("hidden");
        if (p.correctIds.includes(id)) {
          window.SoundEngine.playSe("correct");
          triggerEffect("flash-white", false);
          playSubSteps([{ speaker: "p", text: p.passText }], () => loadScene(scene.nextScene));
        } else {
          handleMistake(p.failText, () => renderPresent(scene));
        }
      });
      el.presentList.appendChild(btn);
    });

    el.presentPanel.classList.remove("hidden");
  }

  function handleMistake(failText, retryCallback) {
    state.mistakes++;
    updateLifeUI();
    saveProgress();
    window.SoundEngine.playSe("wrong");
    triggerEffect("flash-red", true);
    if (state.mistakes >= state.maxMistakes) {
      playSubSteps([{ speaker: "p", text: `${failText}\n……まずい、自分の論理に綻びが生じてしまった……！` }], () => {
        window.SoundEngine.playSe("shock");
        el.retryScreen.classList.remove("hidden");
      });
    } else {
      playSubSteps([{ speaker: "p", text: failText }], retryCallback);
    }
  }

  function updateLifeUI() {
    const remain = Math.max(0, state.maxMistakes - state.mistakes);
    el.lifeIcons.textContent = "★".repeat(remain) + "☆".repeat(state.maxMistakes - remain);
  }

  function updateEvidenceCount() {
    el.evidenceCount.textContent = state.evidences.size;
  }

  function openEvidenceModal() {
    el.evidenceList.innerHTML = "";
    if (state.evidences.size === 0) {
      el.evidenceList.innerHTML = `<p style="color:#9aa7c7;">まだ手がかりは集まっていません。</p>`;
    } else {
      state.evidences.forEach(id => {
        const ev = EVIDENCES[id];
        if (!ev) return;
        const div = document.createElement("div");
        div.className = "evidence-item";
        div.innerHTML = `<h4>${ev.title}</h4><p>${ev.desc}</p>`;
        el.evidenceList.appendChild(div);
      });
    }
    el.evidenceModal.classList.remove("hidden");
  }

  function openLogModal() {
    el.logList.innerHTML = "";
    state.logs.forEach(item => {
      const div = document.createElement("div");
      div.className = "log-item";
      div.innerHTML = `<div class="log-speaker">${item.speaker}</div><div class="log-text">${item.text}</div>`;
      el.logList.appendChild(div);
    });
    el.logModal.classList.remove("hidden");
    el.logList.scrollTop = el.logList.scrollHeight;
  }

  init();
})();
