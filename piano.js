// The site's piano: the same soft, synthesised felt-piano as The Metacrisis Defined, so both sites sound alike.
// Hover steps through G4 A4 B4 D5 E5; links and buttons play an open fifth (G3 + D4); a click anywhere
// else plays one low note wandering through G3 A3 C4 D4 E4.
var Piano = (function(){
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, bus = null, lastHoverAt = 0, lastHoverIdx = -1;
  // G major pentatonic, middle register: G4 A4 B4 D5 E5 (MIDI numbers)
  var HOVER_NOTES = [67, 69, 71, 74, 76];
  var CLICK_CHORD = [55, 62]; // G3 + D4, an open fifth

  function freqOf(midi){ return 440 * Math.pow(2, (midi - 69) / 12); }

  function impulse(ac, seconds, decay){
    var len = Math.floor(ac.sampleRate * seconds);
    var buf = ac.createBuffer(2, len, ac.sampleRate);
    for (var ch = 0; ch < 2; ch++){
      var d = buf.getChannelData(ch);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function buildBus(ac){
    var input = ac.createGain();
    var tone = ac.createBiquadFilter();
    tone.type = 'lowpass'; tone.frequency.value = 3200; tone.Q.value = 0.3;
    var dry = ac.createGain(); dry.gain.value = 0.72;
    var wet = ac.createGain(); wet.gain.value = 0.38;
    var verb = ac.createConvolver(); verb.buffer = impulse(ac, 2.6, 3.4);
    var limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -10; limiter.knee.value = 8; limiter.ratio.value = 4;
    limiter.attack.value = 0.003; limiter.release.value = 0.25;
    input.connect(tone);
    tone.connect(dry); tone.connect(verb); verb.connect(wet);
    var master = ac.createGain(); master.gain.value = 0.55;
    dry.connect(limiter); wet.connect(limiter);
    limiter.connect(master); master.connect(ac.destination);
    return input;
  }

  // One felt-piano voice: stretched (inharmonic) partials with a steep
  // treble roll-off, a detuned second string on the lowest partials, and a
  // rounded 20ms swell instead of a hard hammer strike.
  function voice(ac, dest, freq, when, velocity, length){
    var B = 0.00028;
    var amps = [1, 0.32, 0.12, 0.05, 0.02];
    var out = ac.createGain(); out.gain.value = velocity;
    var bright = ac.createBiquadFilter();
    bright.type = 'lowpass';
    bright.frequency.value = Math.min(4000, freq * (2 + velocity * 4));
    bright.Q.value = 0.2;
    out.connect(bright); bright.connect(dest);
    var stopAt = when + length + 0.3;

    amps.forEach(function(amp, i){
      var n = i + 1;
      var f = freq * n * Math.sqrt(1 + B * n * n);
      var g = ac.createGain();
      var slow = length / (1 + i * 0.7);
      g.gain.setValueAtTime(0, when);
      g.gain.setTargetAtTime(amp, when, 0.007);
      g.gain.setTargetAtTime(amp * 0.6, when + 0.03, 0.15);
      g.gain.setTargetAtTime(0.0001, when + 0.3, slow * 0.3);
      g.connect(out);
      var strings = i < 3 ? [-1.4, 1.4] : [0];
      strings.forEach(function(cents){
        var o = ac.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        o.detune.value = cents;
        var s = ac.createGain(); s.gain.value = 1 / strings.length;
        o.connect(s); s.connect(g);
        o.start(when); o.stop(stopAt);
      });
    });
  }

  function unlock(){
    if (!AC) return null;
    if (!ctx){ ctx = new AC(); bus = buildBus(ctx); }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    return ctx;
  }

  function hover(){
    // Browsers only allow sound after the visitor has clicked or pressed a key.
    if (!ctx || ctx.state !== 'running') return;
    var now = performance.now();
    if (now - lastHoverAt < 90) return;
    lastHoverAt = now;
    // Step to a neighbouring scale note rather than leaping around.
    var last = HOVER_NOTES.length - 1, idx;
    if (lastHoverIdx < 0) idx = Math.floor(last / 2);
    else if (lastHoverIdx === 0) idx = 1;
    else if (lastHoverIdx === last) idx = last - 1;
    else idx = lastHoverIdx + (Math.random() < 0.5 ? -1 : 1);
    lastHoverIdx = idx;
    voice(ctx, bus, freqOf(HOVER_NOTES[idx]), ctx.currentTime + 0.005, 0.13, 1.5);
  }

  function click(){
    if (!unlock()) return;
    var t = ctx.currentTime + 0.005;
    voice(ctx, bus, freqOf(CLICK_CHORD[0]), t, 0.22, 2.6);
    voice(ctx, bus, freqOf(CLICK_CHORD[1]), t + 0.03, 0.16, 2.4);
  }

  // Anywhere else (open ground, text, the map), as on maxramsahoye.github.io/max:
  // one low, soft note wandering through the bottom of the scale (G3 A3 C4 D4
  // E4), so links and buttons keep their own chord. Rapid clicks are spaced.
  var GROUND_NOTES = [55, 57, 60, 62, 64], groundIdx = 2, lastGroundAt = 0;
  function ground(){
    if (!unlock()) return;
    var now = performance.now();
    if (now - lastGroundAt < 150) return;
    lastGroundAt = now;
    var moves = [-1, 1, -2, 2];
    groundIdx = Math.min(GROUND_NOTES.length - 1, Math.max(0, groundIdx + moves[Math.floor(Math.random() * moves.length)]));
    voice(ctx, bus, freqOf(GROUND_NOTES[groundIdx]), ctx.currentTime + 0.01, 0.17, 3);
  }

  return { unlock: unlock, hover: hover, click: click, ground: ground };
})();
