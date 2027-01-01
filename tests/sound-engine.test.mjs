import test from "node:test";
import assert from "node:assert/strict";
import { createSoundEngine } from "../web-game/sound-engine.js";

function installFakeAudioEnv({ hidden = false, focused = true } = {}) {
  const events = [];
  const doc = {
    hidden,
    hasFocus: () => focused,
  };
  class FakeParam {
    constructor(val = 0) {
      this.value = val;
    }
    setValueAtTime(v) {
      this.value = v;
      events.push({ param: v });
    }
    linearRampToValueAtTime(v) {
      this.value = v;
    }
    exponentialRampToValueAtTime(v) {
      this.value = v;
    }
    cancelScheduledValues() {}
  }
  class FakeNode {
    constructor() {
      this.gain = new FakeParam(1);
      this.frequency = new FakeParam(440);
      this.Q = new FakeParam(1);
      this.detune = new FakeParam(0);
      this.threshold = new FakeParam(-14);
      this.knee = new FakeParam(18);
      this.ratio = new FakeParam(6);
      this.attack = new FakeParam(0.004);
      this.release = new FakeParam(0.18);
    }
    connect(target) {
      if (target === FakeAudioContext.last.destination) FakeAudioContext.last.master = this;
    }
    start(when) {
      events.push({ start: true, when, source: this });
    }
    stop(when = 0) {
      this.stopTime = when;
    }
  }
  class FakeAudioContext {
    constructor() {
      this.state = "suspended";
      this.currentTime = 0;
      this.sampleRate = 44100;
      this.destination = {};
      this.suspendCalls = 0;
      this.resumeCalls = 0;
      FakeAudioContext.last = this;
    }
    createDynamicsCompressor() {
      return new FakeNode();
    }
    createGain() {
      return new FakeNode();
    }
    createBiquadFilter() {
      return new FakeNode();
    }
    createOscillator() {
      return new FakeNode();
    }
    createBuffer(_ch, len) {
      return { getChannelData: () => new Float32Array(len) };
    }
    createBufferSource() {
      return new FakeNode();
    }
    async resume() {
      this.resumeCalls += 1;
      this.state = "running";
    }
    async suspend() {
      this.suspendCalls += 1;
      this.state = "suspended";
    }
  }
  globalThis.document = doc;
  globalThis.window = { AudioContext: FakeAudioContext };
  return {
    events,
    starts: () => events.filter((event) => event.start),
    setState({ nextHidden, nextFocused }) {
      if (nextHidden !== undefined) doc.hidden = nextHidden;
      if (nextFocused !== undefined) doc.hasFocus = () => nextFocused;
    },
    getCtx: () => FakeAudioContext.last,
  };
}

test("soundEngine refuses to start audio or play SFX when tab is hidden or window unfocused", async () => {
  const env = installFakeAudioEnv({ hidden: false, focused: false });
  const engine = createSoundEngine({ getMode: () => "all" });

  assert.equal(engine.isWindowFocused(), false);
  assert.equal(await engine.ensureReady(), null);
  engine.playSfx("ready");
  engine.startBgm("overworld");
  assert.equal(engine.isBgmRunning(), false);
  assert.equal(env.getCtx(), undefined);

  env.setState({ nextHidden: true, nextFocused: true });
  assert.equal(engine.isWindowFocused(), false);
  assert.equal(await engine.ensureReady(), null);
  engine.startBgm("overworld");
  assert.equal(engine.isBgmRunning(), false);
});

test("soundEngine suspends immediately on blur and resumes cleanly on focus", async () => {
  const env = installFakeAudioEnv({ hidden: false, focused: true });
  const engine = createSoundEngine({ getMode: () => "all" });

  const ctx = await engine.ensureReady();
  assert.ok(ctx && ctx.state === "running");
  assert.equal(engine.isUnlocked(), true);

  engine.startBgm("overworld");
  assert.equal(engine.isBgmRunning(), true);

  // Window loses focus (even while tab stays visible!)
  env.setState({ nextFocused: false });
  engine.suspendForFocusLoss();
  assert.equal(engine.isBgmRunning(), false);
  assert.equal(ctx.suspendCalls, 1);

  // SFX fired while unfocused must not resume AudioContext
  const prevResumes = ctx.resumeCalls;
  engine.playSfx("ready");
  assert.equal(ctx.resumeCalls, prevResumes);

  // Window regains focus
  env.setState({ nextFocused: true });
  engine.resumeOnFocus();
  assert.equal(ctx.resumeCalls, prevResumes + 1);
  engine.stopBgm();
});

test("SFX-only stops music; mute cancels scheduled fanfare notes even across focus and input", async (t) => {
  const env = installFakeAudioEnv();
  let mode = "all";
  const engine = createSoundEngine({ getMode: () => mode });
  t.after(() => engine.stopAll());
  const ctx = await engine.ensureReady();
  engine.startBgm();
  const music = env.starts();
  assert.ok(music.length);
  engine.playSfx("gotcha");
  await Promise.resolve();
  const fanfare = env.starts().slice(music.length);
  assert.ok(fanfare.some(({ when }) => when > 0));

  mode = "sfx";
  engine.stopBgm();
  assert.ok(music.every(({ source }) => source.stopTime === 0));
  assert.ok(fanfare.every(({ source }) => source.stopTime > 0));

  mode = "mute";
  engine.stopAll();
  engine.resumeOnFocus();
  assert.equal(await engine.ensureReady(), null);
  assert.equal(ctx.master.gain.value, 0);
  assert.ok(fanfare.every(({ source }) => source.stopTime === 0));

  mode = "all";
  engine.playSfx("click");
  await Promise.resolve();
  assert.ok(ctx.master.gain.value > 0);
  assert.ok(env.starts().at(-1).source.stopTime > 0);
});

test("rapid arcade wins rise in pitch without scheduling a full result fanfare", async () => {
  const env = installFakeAudioEnv();
  const engine = createSoundEngine({ getMode: () => "sfx" });
  await engine.ensureReady();
  const play = async (type, streak) => {
    const before = env.starts().length;
    engine.playSfx(type, { streak });
    await Promise.resolve();
    const notes = env.starts().slice(before);
    return {
      pitch: notes[0].source.frequency.value,
      end: Math.max(...notes.map(({ source }) => source.stopTime)),
    };
  };
  const first = await play("score", 1);
  const second = await play("score", 2);
  const longRun = await play("score", 100);
  const finish = await play("gotcha");
  assert.ok(first.pitch < second.pitch && second.pitch < longRun.pitch);
  assert.ok(longRun.end < 0.3 && longRun.end < finish.end);
});

test("campus, roof, Arcade and battle themes switch without stacking or cutting off effects", async (t) => {
  const env = installFakeAudioEnv();
  let context = "overworld";
  const engine = createSoundEngine({ getBgmContext: () => context });
  t.after(() => engine.stopAll());
  await engine.ensureReady();
  engine.playSfx("lift");
  await Promise.resolve();
  const bell = env.starts();
  const themes = new Set();
  let previous = [];
  for (context of ["overworld", "sky", "arcade", "battle", "sky"]) {
    const before = env.starts().length;
    engine.startBgm();
    const notes = env.starts().slice(before);
    assert.ok(notes.length);
    assert.ok(previous.every(({ source }) => source.stopTime === 0));
    assert.ok(bell.every(({ source }) => source.stopTime > 0));
    themes.add(notes.map(({ source }) => `${source.type}:${source.frequency.value}`).join(","));
    engine.startBgm();
    assert.equal(env.starts().length, before + notes.length, "same context must not restart the track");
    previous = notes;
  }
  assert.equal(themes.size, 4);
});

test("firewall toggles signal opposite directions and fuller GKE nodes sound higher", async () => {
  const env = installFakeAudioEnv();
  const engine = createSoundEngine({ getMode: () => "sfx" });
  await engine.ensureReady();
  const play = async (type, options) => {
    engine.playSfx(type, options);
    await Promise.resolve();
    assert.equal(engine.isBgmRunning(), false);
    return env.starts().at(-1).source.frequency.value;
  };
  assert.ok(await play("shield", { blocking: true }) > await play("shield", { blocking: false }));
  assert.ok(await play("pod", { load: 1 }) < await play("pod", { load: 5 }));
});
