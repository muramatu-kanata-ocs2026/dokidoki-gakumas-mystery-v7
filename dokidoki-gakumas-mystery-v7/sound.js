// ===== サウンドエンジン（Web Audio API 内蔵BGM＆効果音 ＋ 外部mp3自動優先対応） =====
window.SoundEngine = (() => {
  let ctx = null;
  let muted = false;
  let currentTrack = null;
  let stepTimer = null;
  let stepCount = 0;
  let externalAudio = null;

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = "sine", volume = 0.08, delay = 0) {
    if (muted || !freq) return;
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise(duration = 0.25, volume = 0.12) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;
    const bufferSize = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ac.createBufferSource();
    noise.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;

    const gain = ac.createGain();
    gain.gain.value = volume;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    noise.start();
  }

  const BGM_PATTERNS = {
    title: {
      bpm: 132,
      leadType: "triangle",
      bassType: "sine",
      leadVol: 0.055,
      bassVol: 0.045,
      lead: [72, 76, 79, 84, 79, 76, 74, 79, 72, 74, 76, 79, 81, 79, 76, null],
      bass: [48, null, 55, null, 53, null, 55, null, 45, null, 52, null, 53, null, 55, null]
    },
    daily: {
      bpm: 112,
      leadType: "sine",
      bassType: "triangle",
      leadVol: 0.05,
      bassVol: 0.032,
      lead: [69, 72, 74, 72, 77, null, 76, 72, 74, 72, 69, 65, 67, null, 72, null],
      bass: [53, null, 48, null, 50, null, 45, null, 46, null, 48, null, 53, null, 48, null]
    },
    shopping: {
      bpm: 96,
      leadType: "sine",
      bassType: "sine",
      leadVol: 0.05,
      bassVol: 0.03,
      lead: [79, 78, 74, 71, 76, 74, 71, null, 72, 74, 76, 79, 78, null, 74, null],
      bass: [55, null, null, 50, 52, null, null, 47, 48, null, null, 50, 55, null, null, null]
    },
    suspense: {
      bpm: 104,
      leadType: "triangle",
      bassType: "sawtooth",
      leadVol: 0.042,
      bassVol: 0.022,
      lead: [62, null, 65, 64, 62, null, 58, null, 60, null, 62, 65, 69, null, 64, null],
      bass: [38, 38, null, 45, 34, null, 41, null, 36, null, 43, null, 38, null, 45, null]
    },
    deduction: {
      bpm: 142,
      leadType: "square",
      bassType: "triangle",
      leadVol: 0.028,
      bassVol: 0.04,
      lead: [64, 67, 71, 72, 71, 67, 66, 71, 64, 67, 71, 76, 75, 71, 66, null],
      bass: [40, 40, 47, 40, 43, 43, 47, 43, 45, 45, 48, 45, 47, 47, 50, 47]
    },
    sad: {
      bpm: 74,
      leadType: "sine",
      bassType: "sine",
      leadVol: 0.052,
      bassVol: 0.03,
      lead: [69, null, 72, 71, 69, null, 64, null, 65, null, 69, 67, 64, null, null, null],
      bass: [45, null, null, 52, 41, null, null, 48, 43, null, null, 50, 40, null, null, null]
    }
  };

  function stopBgm() {
    if (stepTimer) {
      clearInterval(stepTimer);
      stepTimer = null;
    }
    if (externalAudio) {
      externalAudio.pause();
      externalAudio.currentTime = 0;
      externalAudio = null;
    }
  }

  function startSynthBgm(trackName) {
    const pat = BGM_PATTERNS[trackName];
    if (!pat) return;
    stopBgm();
    stepCount = 0;
    const stepMs = (60 / pat.bpm / 2) * 1000;

    const tick = () => {
      if (muted) return;
      const idx = stepCount % pat.lead.length;
      const leadNote = pat.lead[idx];
      const bassNote = pat.bass[idx];
      const dur = stepMs / 1000 * 1.45;
      if (leadNote) playTone(midiToFreq(leadNote), dur, pat.leadType, pat.leadVol);
      if (bassNote) playTone(midiToFreq(bassNote), dur * 1.15, pat.bassType, pat.bassVol);
      stepCount++;
    };

    tick();
    stepTimer = setInterval(tick, stepMs);
  }

  function playBgm(trackName) {
    if (!trackName) {
      currentTrack = null;
      stopBgm();
      return;
    }
    if (currentTrack === trackName && (stepTimer || externalAudio)) return;
    currentTrack = trackName;
    if (muted) return;

    ensureContext();
    const audio = new Audio(`audio/bgm_${trackName}.mp3`);
    audio.loop = true;
    audio.volume = 0.35;
    let handled = false;

    audio.addEventListener("canplaythrough", () => {
      if (handled || currentTrack !== trackName || muted) return;
      handled = true;
      stopBgm();
      externalAudio = audio;
      audio.play().catch(() => {
        externalAudio = null;
        startSynthBgm(trackName);
      });
    }, { once: true });

    audio.addEventListener("error", () => {
      if (handled || currentTrack !== trackName) return;
      handled = true;
      startSynthBgm(trackName);
    }, { once: true });

    audio.load();
  }

  function playSe(type) {
    if (muted) return;
    ensureContext();
    switch (type) {
      case "click":
        playTone(680, 0.055, "sine", 0.055);
        break;
      case "select":
        playTone(587, 0.07, "triangle", 0.07, 0);
        playTone(880, 0.09, "triangle", 0.07, 0.05);
        break;
      case "evidence":
        playTone(784, 0.09, "triangle", 0.07, 0);
        playTone(988, 0.09, "triangle", 0.07, 0.07);
        playTone(1318, 0.22, "sine", 0.08, 0.14);
        break;
      case "correct":
        playTone(659, 0.09, "triangle", 0.08, 0);
        playTone(880, 0.1, "triangle", 0.08, 0.07);
        playTone(1174, 0.24, "sine", 0.09, 0.14);
        break;
      case "wrong":
        playTone(220, 0.16, "sawtooth", 0.06, 0);
        playTone(165, 0.26, "sawtooth", 0.06, 0.13);
        break;
      case "shock":
        playTone(130, 0.45, "sawtooth", 0.09, 0);
        playTone(92, 0.55, "square", 0.07, 0.04);
        playNoise(0.32, 0.14);
        break;
      case "unlock":
        playTone(523, 0.07, "square", 0.05, 0);
        playTone(784, 0.08, "square", 0.05, 0.07);
        playTone(1046, 0.2, "triangle", 0.08, 0.15);
        break;
      case "paper":
        playNoise(0.11, 0.06);
        break;
      case "modal":
        playTone(520, 0.06, "sine", 0.05, 0);
        playTone(660, 0.07, "sine", 0.05, 0.04);
        break;
      case "type":
        playTone(540 + Math.random() * 90, 0.022, "sine", 0.014);
        break;
      default:
        break;
    }
  }

  function setMuted(flag) {
    muted = Boolean(flag);
    if (muted) {
      stopBgm();
    } else if (currentTrack) {
      const t = currentTrack;
      currentTrack = null;
      playBgm(t);
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  function unlock() {
    ensureContext();
    if (!muted && currentTrack && !stepTimer && !externalAudio) {
      const t = currentTrack;
      currentTrack = null;
      playBgm(t);
    }
  }

  return { playBgm, stopBgm, playSe, toggleMute, setMuted, isMuted, unlock };
})();
