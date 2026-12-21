// The site's sound effects (homepage and All Writings): a soft, synthesised piano, no audio files.
// Loudness is matched to The Metacrisis Defined; the notes, chords and theme roll are this site's own.
// --- Sound: soft, synthesised piano notes (no audio files) ---
// Kept deliberately low, mellow and quiet: notes stay at or below E5, only the lower harmonics are used,
// the top end is filtered off, and a cap on ringing notes stops rapid hovering or clicking from piling up
const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx, pianoOut;
const PIANO_LEAD = 0.03;      // schedule slightly ahead so a busy page never starts a note abruptly (a click)
const MAX_RINGING = 6;        // most notes allowed to ring at once
// How loud each kind of sound is, set so that each matches the same sound on The Metacrisis Defined
const LOUDNESS = { hover: 1.9, click: 2.4, ground: 1.95, theme: 1.75 };
let ringingUntil = [];

// Shared output: low-pass for warmth, a soft room reverb, a fixed master volume and a gentle
// safety limiter (a soft curve that only touches the signal if it ever gets loud)
function buildPianoOutput(ctx) {
    const input = ctx.createGain();
    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowpass'; warmth.frequency.value = 2400; warmth.Q.value = 0.4;
    const dry = ctx.createGain(); dry.gain.value = 0.85;
    const wet = ctx.createGain(); wet.gain.value = 0.3;
    const reverb = ctx.createConvolver();
    const seconds = 2.6, length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
        const data = impulse.getChannelData(c);
        for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
    }
    reverb.buffer = impulse;
    const master = ctx.createGain(); master.gain.value = 1.4;
    const limiter = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) { const x = (i / (curve.length - 1)) * 2 - 1; curve[i] = Math.tanh(x); }   // passes quiet sounds unchanged, only rounds off loud peaks
    limiter.curve = curve;
    input.connect(warmth);
    warmth.connect(dry); warmth.connect(reverb); reverb.connect(wet);
    dry.connect(master); wet.connect(master);
    master.connect(limiter); limiter.connect(ctx.destination);
    return input;
}

// One piano note: a few slightly stretched harmonics (as in real strings), a soft hammer attack,
// a quick initial fall then a long fade, with the higher harmonics dying away sooner
function pianoNote(ctx, out, freq, when, level, length = 2.6) {
    const partials = [1, 0.35, 0.14, 0.05];
    const norm = level / partials.reduce((a, b) => a + b, 0);
    const stretch = 0.00035;
    partials.forEach((amp, i) => {
        const n = i + 1;
        const voices = n === 1 ? [0, 1.8] : [0];   // a second, faintly detuned string on the fundamental
        voices.forEach((cents, v) => {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq * n * Math.sqrt(1 + stretch * n * n);
            osc.detune.value = cents;
            const env = ctx.createGain();
            const peak = amp * norm * (v ? 0.5 : 1);
            const fade = (length / 4) / (1 + 1.2 * i);
            env.gain.setValueAtTime(0, when);
            env.gain.linearRampToValueAtTime(peak, when + 0.012);
            env.gain.setTargetAtTime(peak * 0.45, when + 0.012, 0.08);
            env.gain.setTargetAtTime(0, when + 0.25, fade);
            osc.connect(env); env.connect(out);
            osc.start(when);
            osc.stop(when + length + 0.5);
        });
    });
}

// C major pentatonic from G3 up to E5 only: every combination sounds consonant and nothing is shrill
const pianoScale = [196.00, 220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];

// Plays a note only if fewer than MAX_RINGING notes are still sounding (unless it must play)
function playPiano(freq, level, length, delay = 0, force = false) {
    const when = audioCtx.currentTime + PIANO_LEAD + delay;
    ringingUntil = ringingUntil.filter(t => t > audioCtx.currentTime);
    if (!force && ringingUntil.length >= MAX_RINGING) return;
    ringingUntil.push(when + length * 0.5);
    pianoNote(audioCtx, pianoOut, freq, when, level, length);
}

function initAudio() {
    if (!audioCtx) {
        audioCtx = new AudioContext();
        pianoOut = buildPianoOutput(audioCtx);
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}
document.body.addEventListener('click', initAudio, { once: true });
document.body.addEventListener('keydown', initAudio, { once: true });

// Hovering wanders gently up and down the scale (E4 to E5), so moving across links plays a slow melody
let hoverStep = 7, lastHoverAt = 0;
function playHoverSound() {
    if (!audioCtx || audioCtx.state === 'suspended') return;
    const now = audioCtx.currentTime;
    if (now - lastHoverAt < 0.12) return;
    lastHoverAt = now;
    const moves = [-2, -1, -1, 1, 1, 2];
    hoverStep = Math.min(pianoScale.length - 1, Math.max(4, hoverStep + moves[Math.floor(Math.random() * moves.length)]));
    playPiano(pianoScale[hoverStep], 0.04 * LOUDNESS.hover, 2.2);
}

// A soft two-note chord: a mid note with the one a fifth below; rapid repeat clicks are spaced out
let lastClickAt = -1;
function playClickSound() {
    initAudio();   // a first click wakes the audio, and the note waits for it
    const now = audioCtx.currentTime;
    if (now - lastClickAt < 0.15) return;
    lastClickAt = now;
    const top = pianoScale[Math.min(hoverStep, 7)];   // never above C5
    playPiano(top / 1.5, 0.05 * LOUDNESS.click, 2.6, 0, true);
    playPiano(top, 0.04 * LOUDNESS.click, 2.6, 0.03, true);
}

// Clicking anywhere else on the page (open ground, text, the background) plays a single low, soft note,
// wandering through the bottom of the scale (G3 to E4), so links keep their own brighter chord
let groundStep = 2, lastGroundAt = -1;
function playGroundSound() {
    initAudio();   // the first click on the page also wakes the audio, and this note waits for it
    const now = audioCtx.currentTime;
    if (now - lastGroundAt < 0.15) return;
    lastGroundAt = now;
    const moves = [-1, 1, -2, 2];
    groundStep = Math.min(4, Math.max(0, groundStep + moves[Math.floor(Math.random() * moves.length)]));
    playPiano(pianoScale[groundStep], 0.05 * LOUDNESS.ground, 3.0, 0, true);
}

// A rolled chord: falling for dark themes, rising for light ones
let lastThemeAt = -1;
function playThemeSound(isDark) {
    initAudio();   // a first click wakes the audio, and the note waits for it
    const now = audioCtx.currentTime;
    if (now - lastThemeAt < 0.25) return;
    lastThemeAt = now;
    const chord = isDark ? [523.25, 392.00, 329.63, 220.00] : [261.63, 392.00, 493.88, 659.25];
    chord.forEach((freq, i) => playPiano(freq, 0.045 * LOUDNESS.theme, 3.0, i * 0.085, true));
}


