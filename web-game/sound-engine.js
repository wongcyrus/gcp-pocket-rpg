// Rich retro-modern Web Audio synthesizer for HKIIT Cloud Guardians
// Zero external audio files, CSP-safe, compressor-protected, with BGM ducking and elemental move SFX.

export function createSoundEngine({
  getMode = () => "all", // "all" | "sfx" | "mute"
  getBgmContext = () => "overworld",
} = {}) {
  let ctx = null;
  let masterCompressor = null;
  let masterGain = null;
  let sfxGain = null;
  let bgmGain = null;
  let bgmFilter = null;
  let noiseBuffer = null;

  let bgmTimer = null;
  let bgmTrack = null;
  let bgmStep = 0;
  let stepToggle = false;
  let unlocked = false;

  function isMuted() {
    return getMode() === "mute";
  }

  function isWindowFocused() {
    if (typeof document === "undefined") return true;
    if (document.hidden) return false;
    return typeof document.hasFocus === "function" ? document.hasFocus() : true;
  }

  function isBgmAllowed() {
    return getMode() === "all" && isWindowFocused();
  }

  function ensureGraph() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();

      masterCompressor = ctx.createDynamicsCompressor();
      masterCompressor.threshold.setValueAtTime(-14, ctx.currentTime);
      masterCompressor.knee.setValueAtTime(18, ctx.currentTime);
      masterCompressor.ratio.setValueAtTime(6, ctx.currentTime);
      masterCompressor.attack.setValueAtTime(0.004, ctx.currentTime);
      masterCompressor.release.setValueAtTime(0.18, ctx.currentTime);

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.88, ctx.currentTime);

      sfxGain = ctx.createGain();
      sfxGain.gain.setValueAtTime(0.95, ctx.currentTime);

      bgmFilter = ctx.createBiquadFilter();
      bgmFilter.type = "lowpass";
      bgmFilter.frequency.setValueAtTime(3400, ctx.currentTime);
      bgmFilter.Q.setValueAtTime(0.7, ctx.currentTime);

      bgmGain = ctx.createGain();
      bgmGain.gain.setValueAtTime(0.38, ctx.currentTime);

      sfxGain.connect(masterCompressor);
      bgmGain.connect(bgmFilter);
      bgmFilter.connect(masterCompressor);
      masterCompressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Reusable 1.2s white noise buffer for percussion, fire, water, electric, and footsteps
      const sampleCount = Math.floor(ctx.sampleRate * 1.2);
      noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return ctx;
  }

  async function ensureReady() {
    if (!isWindowFocused()) return null;
    try {
      const c = ensureGraph();
      if (!c) return null;
      if (masterGain) {
        masterGain.gain.setValueAtTime(0.88, c.currentTime);
      }
      if (c.state === "suspended") {
        await c.resume();
      }
      if (c.state === "running") {
        unlocked = true;
      }
      return c;
    } catch {
      return null;
    }
  }

  function suspendForFocusLoss() {
    stopBgm();
    if (!ctx) return;
    if (masterGain) {
      try {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      } catch {
        // Ignore scheduling errors while suspending
      }
    }
    if (ctx.state === "running" && typeof ctx.suspend === "function") {
      try {
        ctx.suspend().catch(() => {});
      } catch {
        // Ignore suspend errors in older browsers
      }
    }
  }

  function resumeOnFocus() {
    if (!isWindowFocused()) return;
    if (!ctx) return;
    if (masterGain) {
      try {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setValueAtTime(0.88, ctx.currentTime);
      } catch {
        // Ignore scheduling errors while resuming
      }
    }
    if (ctx.state === "suspended" && unlocked && !isMuted() && typeof ctx.resume === "function") {
      try {
        ctx.resume().catch(() => {});
      } catch {
        // Ignore autoplay rejection; next user gesture will unlock
      }
    }
  }

  function duckBgm(durationSec = 0.7, floorGain = 0.1) {
    if (!ctx || !bgmGain) return;
    const now = ctx.currentTime;
    try {
      bgmGain.gain.cancelScheduledValues(now);
      bgmGain.gain.setValueAtTime(bgmGain.gain.value, now);
      bgmGain.gain.linearRampToValueAtTime(floorGain, now + 0.04);
      bgmGain.gain.setValueAtTime(floorGain, now + Math.max(0.08, durationSec - 0.18));
      bgmGain.gain.linearRampToValueAtTime(0.38, now + durationSec + 0.25);
    } catch {
      // Ignore scheduling errors on rapid re-triggers
    }
  }

  function voice(
    freq,
    dur,
    {
      delay = 0,
      wave = "triangle",
      vol = 0.2,
      endFreq = null,
      attack = 0.008,
      cutoff = 0,
      detune = 0,
      bus = "sfx",
    } = {}
  ) {
    if (!ctx || ctx.state !== "running" || !freq || !isWindowFocused()) return;
    const target = bus === "bgm" ? bgmGain : sfxGain;
    if (!target) return;
    const t0 = ctx.currentTime + delay;
    const safeDur = Math.max(0.025, dur);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (detune) osc.detune.setValueAtTime(detune, t0);
    if (endFreq && endFreq > 20) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + safeDur);
    }

    gain.gain.setValueAtTime(0.0008, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(attack, safeDur * 0.45));
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + safeDur);

    if (cutoff > 0) {
      const filt = ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(cutoff, t0);
      osc.connect(filt);
      filt.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(target);
    osc.start(t0);
    osc.stop(t0 + safeDur + 0.02);
  }

  function noise(
    dur,
    {
      delay = 0,
      vol = 0.16,
      filterType = "bandpass",
      freq = 1200,
      endFreq = null,
      q = 1.2,
      attack = 0.005,
      bus = "sfx",
    } = {}
  ) {
    if (!ctx || ctx.state !== "running" || !noiseBuffer || !isWindowFocused()) return;
    const target = bus === "bgm" ? bgmGain : sfxGain;
    if (!target) return;
    const t0 = ctx.currentTime + delay;
    const safeDur = Math.max(0.02, dur);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = safeDur > 1.0;

    const filt = ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(Math.max(40, freq), t0);
    filt.Q.setValueAtTime(q, t0);
    if (endFreq && endFreq > 40) {
      filt.frequency.exponentialRampToValueAtTime(endFreq, t0 + safeDur);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(attack, safeDur * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + safeDur);

    src.connect(filt);
    filt.connect(gain);
    gain.connect(target);
    src.start(t0);
    src.stop(t0 + safeDur + 0.02);
  }

  // --- Rich 32-Step GBA-Inspired BGM Patterns ---
  const BGM_TRACKS = {
    overworld: {
      stepMs: 245, // ~122 BPM warm upbeat adventure groove
      lead: [
        523.25, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
        587.33, 659.25, 698.46, 0, 659.25, 587.33, 523.25, 0,
        523.25, 659.25, 783.99, 1046.5, 987.77, 880.0, 783.99, 0,
        698.46, 659.25, 587.33, 523.25, 587.33, 0, 493.88, 0,
      ],
      harm: [
        329.63, 0, 392.0, 523.25, 523.25, 0, 523.25, 392.0,
        349.23, 0, 440.0, 0, 392.0, 349.23, 329.63, 0,
        329.63, 0, 523.25, 659.25, 587.33, 523.25, 493.88, 0,
        440.0, 392.0, 349.23, 329.63, 293.66, 0, 293.66, 0,
      ],
      bass: [
        130.81, 0, 196.0, 0, 220.0, 0, 196.0, 0,
        174.61, 0, 220.0, 0, 196.0, 0, 130.81, 196.0,
        130.81, 0, 196.0, 0, 246.94, 0, 196.0, 0,
        174.61, 0, 146.83, 0, 196.0, 0, 146.83, 196.0,
      ],
      hat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0],
    },
    battle: {
      stepMs: 185, // ~162 BPM driving wild encounter battle theme
      lead: [
        659.25, 783.99, 987.77, 783.99, 880.0, 783.99, 659.25, 587.33,
        659.25, 783.99, 987.77, 1174.66, 987.77, 880.0, 783.99, 0,
        698.46, 880.0, 1046.5, 880.0, 987.77, 880.0, 783.99, 659.25,
        783.99, 880.0, 987.77, 1318.51, 1174.66, 987.77, 880.0, 783.99,
      ],
      harm: [
        329.63, 0, 493.88, 0, 440.0, 0, 392.0, 0,
        329.63, 0, 493.88, 587.33, 493.88, 0, 392.0, 0,
        349.23, 0, 523.25, 0, 493.88, 0, 392.0, 0,
        392.0, 0, 493.88, 659.25, 587.33, 0, 440.0, 0,
      ],
      bass: [
        164.81, 164.81, 196.0, 164.81, 146.83, 146.83, 174.61, 146.83,
        130.81, 130.81, 164.81, 130.81, 123.47, 146.83, 164.81, 196.0,
        174.61, 174.61, 220.0, 174.61, 164.81, 164.81, 196.0, 164.81,
        146.83, 164.81, 196.0, 220.0, 196.0, 164.81, 146.83, 123.47,
      ],
      kick: [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1],
    },
  };

  function stopBgm() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    bgmTrack = null;
  }

  function startBgm(trackName = null) {
    const desired = trackName || getBgmContext();
    if (!isBgmAllowed()) {
      stopBgm();
      return;
    }
    if (bgmTrack === desired && bgmTimer) return;
    stopBgm();
    bgmTrack = desired;
    bgmStep = 0;
    const pat = BGM_TRACKS[desired] || BGM_TRACKS.overworld;
    const stepSec = pat.stepMs / 1000;

    const tick = () => {
      if (!isBgmAllowed()) {
        stopBgm();
        return;
      }
      if (!ctx || ctx.state !== "running") return;
      const i = bgmStep % pat.lead.length;
      const pIdx = bgmStep % 16;

      const lead = pat.lead[i];
      const harm = pat.harm ? pat.harm[i] : 0;
      const bass = pat.bass[i];

      if (lead) {
        voice(lead, stepSec * 0.78, {
          wave: desired === "battle" ? "square" : "triangle",
          vol: desired === "battle" ? 0.11 : 0.14,
          cutoff: desired === "battle" ? 2600 : 2800,
          bus: "bgm",
        });
        // Subtle detuned shimmer octave for rich GBA chorus feel
        if (desired === "overworld") {
          voice(lead, stepSec * 0.65, {
            wave: "sine",
            vol: 0.055,
            detune: 6,
            bus: "bgm",
          });
        }
      }
      if (harm) {
        voice(harm, stepSec * 0.85, {
          wave: "triangle",
          vol: 0.075,
          cutoff: 2000,
          bus: "bgm",
        });
      }
      if (bass) {
        voice(bass, stepSec * 0.88, {
          wave: "triangle",
          vol: desired === "battle" ? 0.16 : 0.14,
          cutoff: 900,
          bus: "bgm",
        });
      }
      if (pat.hat && pat.hat[pIdx]) {
        noise(0.035, {
          vol: 0.028,
          filterType: "highpass",
          freq: 6500,
          q: 0.8,
          bus: "bgm",
        });
      }
      if (pat.kick && pat.kick[pIdx]) {
        voice(135, 0.09, {
          wave: "sine",
          endFreq: 42,
          vol: 0.18,
          attack: 0.002,
          bus: "bgm",
        });
      }
      if (pat.snare && pat.snare[pIdx]) {
        noise(0.065, {
          vol: 0.065,
          filterType: "bandpass",
          freq: 2100,
          q: 1.0,
          bus: "bgm",
        });
      }
      bgmStep += 1;
    };

    tick();
    bgmTimer = setInterval(tick, pat.stepMs);
  }

  function playAttackSfx(vfxKind = "bolt") {
    duckBgm(0.65, 0.12);
    const kind = String(vfxKind || "bolt").toLowerCase();

    if (kind === "bolt" || kind === "electric") {
      // High-voltage crackle + rapid electric arc zaps + thunder boom
      noise(0.18, { delay: 0, vol: 0.18, filterType: "highpass", freq: 3200, endFreq: 1400, q: 1.5 });
      voice(1680, 0.07, { delay: 0.0, wave: "sawtooth", endFreq: 620, vol: 0.19, cutoff: 4200 });
      voice(2100, 0.08, { delay: 0.06, wave: "square", endFreq: 440, vol: 0.2, cutoff: 4200 });
      voice(1850, 0.11, { delay: 0.13, wave: "sawtooth", endFreq: 320, vol: 0.21, cutoff: 3800 });
      noise(0.28, { delay: 0.16, vol: 0.22, filterType: "lowpass", freq: 950, endFreq: 180, q: 0.9 });
      voice(140, 0.26, { delay: 0.16, wave: "sine", endFreq: 42, vol: 0.28 });
    } else if (kind === "beam" || kind === "fire") {
      // Roaring flamethrower bandpass sweep + warm fire crackle
      noise(0.48, { delay: 0, vol: 0.26, filterType: "bandpass", freq: 420, endFreq: 1750, q: 1.3, attack: 0.04 });
      noise(0.32, { delay: 0.2, vol: 0.18, filterType: "lowpass", freq: 1400, endFreq: 320, q: 0.8 });
      voice(180, 0.42, { delay: 0, wave: "sawtooth", endFreq: 420, vol: 0.12, cutoff: 1100 });
      voice(95, 0.35, { delay: 0.08, wave: "triangle", endFreq: 55, vol: 0.18 });
    } else if (kind === "wave" || kind === "water") {
      // Pressurized hydro splash + resonant liquid bubbles
      noise(0.45, { delay: 0, vol: 0.22, filterType: "bandpass", freq: 900, endFreq: 2600, q: 2.2, attack: 0.03 });
      [340, 480, 620, 780, 540].forEach((f, idx) => {
        voice(f, 0.08, { delay: 0.04 + idx * 0.065, wave: "sine", endFreq: f * 1.45, vol: 0.14 });
      });
      noise(0.26, { delay: 0.22, vol: 0.18, filterType: "lowpass", freq: 1800, endFreq: 400 });
    } else if (kind === "slash" || kind === "grass") {
      // Twin crisp leaf-blade / vine whip slashes
      noise(0.11, { delay: 0, vol: 0.24, filterType: "highpass", freq: 2400, endFreq: 5500, q: 1.4 });
      voice(920, 0.09, { delay: 0, wave: "triangle", endFreq: 220, vol: 0.18 });
      noise(0.13, { delay: 0.15, vol: 0.26, filterType: "highpass", freq: 2800, endFreq: 6200, q: 1.4 });
      voice(1140, 0.11, { delay: 0.15, wave: "triangle", endFreq: 260, vol: 0.2 });
    } else if (kind === "orb" || kind === "psychic" || kind === "ghost") {
      // Sci-fi psychic harmonic warble + deep warp impact
      voice(440, 0.38, { delay: 0, wave: "sine", endFreq: 880, vol: 0.18 });
      voice(447, 0.38, { delay: 0, wave: "triangle", endFreq: 894, vol: 0.15, cutoff: 2400 });
      voice(660, 0.28, { delay: 0.12, wave: "sine", endFreq: 330, vol: 0.16 });
      voice(130, 0.24, { delay: 0.2, wave: "sine", endFreq: 48, vol: 0.24 });
    } else {
      // Swift / Star cascade sparkle + crisp hit
      [784, 988, 1175, 1568, 1976].forEach((f, idx) => {
        voice(f, 0.11, { delay: idx * 0.05, wave: "triangle", vol: 0.16 });
        voice(f * 1.5, 0.08, { delay: idx * 0.05 + 0.02, wave: "sine", vol: 0.08 });
      });
      noise(0.12, { delay: 0.22, vol: 0.15, filterType: "bandpass", freq: 2200 });
    }
  }

  function playSfx(type, opts = {}) {
    if (isMuted() || !isWindowFocused()) return;
    ensureReady().then((c) => {
      if (!c || c.state !== "running" || isMuted() || !isWindowFocused()) return;

      switch (type) {
        case "encounter": {
          duckBgm(0.85, 0.08);
          // Classic dramatic GBA wild encounter flash + entrance brass chord
          [0, 0.07, 0.14, 0.21].forEach((d, idx) => {
            const base = 620 + idx * 110;
            voice(base, 0.065, { delay: d, wave: "square", endFreq: base * 1.18, vol: 0.16, cutoff: 3200 });
          });
          noise(0.22, { delay: 0.26, vol: 0.15, filterType: "bandpass", freq: 2200, endFreq: 800 });
          // Bold C-major power sting
          voice(523.25, 0.34, { delay: 0.28, wave: "sawtooth", vol: 0.15, cutoff: 2600 });
          voice(659.25, 0.34, { delay: 0.28, wave: "square", vol: 0.14, cutoff: 2600 });
          voice(783.99, 0.36, { delay: 0.28, wave: "square", vol: 0.14, cutoff: 2800 });
          voice(1046.5, 0.4, { delay: 0.34, wave: "triangle", vol: 0.22 });
          voice(130.81, 0.38, { delay: 0.28, wave: "triangle", vol: 0.22 });
          break;
        }

        case "attack": {
          playAttackSfx(opts.vfx || opts.type || "bolt");
          break;
        }

        case "shake":
        case "throw": {
          // Rising Deploy Token pulse whoosh -> sync latch click -> suspense lock ticks
          noise(0.16, { delay: 0, vol: 0.14, filterType: "bandpass", freq: 500, endFreq: 2600, q: 1.8 });
          voice(320, 0.15, { delay: 0, wave: "sine", endFreq: 780, vol: 0.14 });
          voice(1180, 0.055, { delay: 0.17, wave: "triangle", endFreq: 680, vol: 0.2 });
          voice(360, 0.08, { delay: 0.28, wave: "sine", endFreq: 280, vol: 0.14 });
          voice(390, 0.08, { delay: 0.44, wave: "sine", endFreq: 300, vol: 0.14 });
          break;
        }

        case "hit": {
          duckBgm(0.45, 0.15);
          // Punchy sub-thud + crunchy impact noise + minor warning sting
          voice(165, 0.18, { delay: 0, wave: "sine", endFreq: 42, vol: 0.3, attack: 0.002 });
          noise(0.16, { delay: 0, vol: 0.25, filterType: "lowpass", freq: 1400, endFreq: 260, q: 1.0 });
          voice(260, 0.12, { delay: 0.04, wave: "sawtooth", endFreq: 145, vol: 0.16, cutoff: 1400 });
          voice(196, 0.18, { delay: 0.13, wave: "square", endFreq: 130, vol: 0.14, cutoff: 1100 });
          break;
        }

        case "gotcha": {
          duckBgm(1.4, 0.05);
          // Sparkle certification latch -> jubilant harmonized catch fanfare
          voice(1568, 0.07, { delay: 0, wave: "sine", vol: 0.18 });
          voice(2093, 0.12, { delay: 0.05, wave: "triangle", vol: 0.2 });
          const notes = [
            { f: 523.25, h: 329.63, b: 130.81, d: 0.11, t: 0.16 },
            { f: 659.25, h: 392.0, b: 164.81, d: 0.11, t: 0.27 },
            { f: 783.99, h: 523.25, b: 196.0, d: 0.11, t: 0.38 },
            { f: 1046.5, h: 659.25, b: 261.63, d: 0.16, t: 0.49 },
            { f: 987.77, h: 587.33, b: 246.94, d: 0.1, t: 0.66 },
            { f: 1046.5, h: 659.25, b: 261.63, d: 0.48, t: 0.77 },
          ];
          notes.forEach((n) => {
            voice(n.f, n.d, { delay: n.t, wave: "square", vol: 0.16, cutoff: 3400 });
            voice(n.h, n.d, { delay: n.t, wave: "triangle", vol: 0.14 });
            voice(n.b, n.d + 0.05, { delay: n.t, wave: "triangle", vol: 0.18 });
          });
          // Sparkling finish chord
          voice(1318.51, 0.42, { delay: 0.82, wave: "sine", vol: 0.14 });
          voice(1567.98, 0.45, { delay: 0.88, wave: "sine", vol: 0.12 });
          noise(0.18, { delay: 0.77, vol: 0.08, filterType: "highpass", freq: 5200 });
          break;
        }

        case "ready": {
          // Bright uplifting chime when GCP Terraform lab finishes setup!
          duckBgm(0.6, 0.16);
          voice(587.33, 0.12, { delay: 0, wave: "triangle", vol: 0.2 });
          voice(880.0, 0.14, { delay: 0.1, wave: "triangle", vol: 0.21 });
          voice(1174.66, 0.34, { delay: 0.2, wave: "triangle", vol: 0.24 });
          voice(1760.0, 0.3, { delay: 0.22, wave: "sine", vol: 0.1 });
          break;
        }

        case "champion": {
          duckBgm(2.0, 0.04);
          // Full grand RPG Champion fanfare
          const seq = [
            { f: 523.25, h: 392.0, b: 130.81, d: 0.14, t: 0.0 },
            { f: 523.25, h: 392.0, b: 130.81, d: 0.14, t: 0.15 },
            { f: 523.25, h: 392.0, b: 130.81, d: 0.14, t: 0.3 },
            { f: 659.25, h: 523.25, b: 164.81, d: 0.24, t: 0.45 },
            { f: 783.99, h: 587.33, b: 196.0, d: 0.24, t: 0.7 },
            { f: 1046.5, h: 659.25, b: 261.63, d: 0.72, t: 0.96 },
          ];
          seq.forEach((n) => {
            voice(n.f, n.d, { delay: n.t, wave: "sawtooth", vol: 0.14, cutoff: 3200 });
            voice(n.f, n.d, { delay: n.t, wave: "square", vol: 0.11, detune: 5, cutoff: 2800 });
            voice(n.h, n.d, { delay: n.t, wave: "triangle", vol: 0.14 });
            voice(n.b, n.d + 0.05, { delay: n.t, wave: "triangle", vol: 0.2 });
          });
          voice(1318.51, 0.65, { delay: 1.0, wave: "sine", vol: 0.14 });
          voice(1567.98, 0.68, { delay: 1.05, wave: "sine", vol: 0.12 });
          noise(0.35, { delay: 0.96, vol: 0.1, filterType: "highpass", freq: 4500 });
          break;
        }

        case "spin": {
          // Whirring CloudStop spin ticks -> bright reward sparkle
          [0, 0.045, 0.09, 0.14, 0.2].forEach((d, idx) => {
            voice(480 + idx * 95, 0.04, { delay: d, wave: "triangle", vol: 0.13 });
          });
          voice(880, 0.1, { delay: 0.26, wave: "triangle", vol: 0.2 });
          voice(1174.66, 0.12, { delay: 0.34, wave: "triangle", vol: 0.22 });
          voice(1567.98, 0.26, { delay: 0.42, wave: "sine", vol: 0.22 });
          break;
        }

        case "gate": {
          // Shimmering zone teleport warp sweep
          noise(0.28, { delay: 0, vol: 0.09, filterType: "bandpass", freq: 1200, endFreq: 4200, q: 2.0 });
          [440, 554.37, 659.25, 880, 1108.73].forEach((f, idx) => {
            voice(f, 0.14, { delay: idx * 0.045, wave: "triangle", vol: 0.15 });
          });
          break;
        }

        case "unlock": {
          voice(659.25, 0.08, { delay: 0, wave: "triangle", vol: 0.18 });
          voice(987.77, 0.09, { delay: 0.07, wave: "triangle", vol: 0.19 });
          voice(1318.51, 0.2, { delay: 0.14, wave: "sine", vol: 0.2 });
          break;
        }

        case "talk": {
          // Authentic soft GBA dialogue pip
          voice(740, 0.042, { delay: 0, wave: "triangle", endFreq: 980, vol: 0.16 });
          voice(1046, 0.048, { delay: 0.04, wave: "sine", vol: 0.13 });
          break;
        }

        case "click": {
          voice(680, 0.038, { delay: 0, wave: "triangle", endFreq: 920, vol: 0.14, attack: 0.003 });
          break;
        }

        case "bump": {
          // Classic GBA soft muffled wall bump
          voice(125, 0.065, { delay: 0, wave: "triangle", endFreq: 68, vol: 0.18, attack: 0.002 });
          noise(0.045, { delay: 0, vol: 0.07, filterType: "lowpass", freq: 420 });
          break;
        }

        case "error": {
          voice(330, 0.11, { delay: 0, wave: "triangle", endFreq: 277, vol: 0.18 });
          voice(246.94, 0.18, { delay: 0.11, wave: "sawtooth", endFreq: 196, vol: 0.14, cutoff: 1200 });
          break;
        }

        case "step": {
          // Subtle alternating grass-rustle / stone footstep micro-percussion
          stepToggle = !stepToggle;
          noise(0.032, {
            delay: 0,
            vol: 0.042,
            filterType: "bandpass",
            freq: stepToggle ? 1150 : 950,
            q: 1.6,
            attack: 0.003,
          });
          voice(stepToggle ? 132 : 114, 0.028, {
            delay: 0,
            wave: "sine",
            endFreq: 72,
            vol: 0.045,
            attack: 0.002,
          });
          break;
        }

        default: {
          voice(660, 0.045, { delay: 0, wave: "triangle", vol: 0.12 });
          break;
        }
      }
    });
  }

  return {
    ensureReady,
    isUnlocked: () => unlocked,
    isBgmRunning: () => Boolean(bgmTimer),
    isWindowFocused,
    suspendForFocusLoss,
    resumeOnFocus,
    startBgm,
    stopBgm,
    playSfx,
  };
}
