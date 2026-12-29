/* Key Frenzy, a small browser remake of the 2024 Java game.
   Change the words, the speed or the number of hits right here. */
var WORDS = [
  'me us as so do we go up it oh hi no'.split(' '),
  'job low did can any her row rub sea ink fin joy key mix zip web'.split(' '),
  'glow tide wave reef haze jump byte swim dusk fizz loop code blue myth'.split(' '),
  'ghost coral ocean frenzy typing jelly vivid quick shine storm pixel tokens'.split(' '),
  'midnight tentacle keyboard phantom currents electric sparkling whirlpool arcade luminous'.split(' ')
];
var HITS = 5, POINTS = 10, POINTS_PER_LEVEL = 80;

(function () {
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('game'), c = canvas.getContext('2d'), screen = document.querySelector('.screen'), video = $('attract');
  var W = 720, H = 706, CX = 360, CY = 350, TOP = 112, BOTTOM = 596;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ghosts, sparks, typed, score, level, health, spawnIn, hurt, running = false, paused = false, last = 0, clock = 0;
  var best = 0; try { best = +localStorage.getItem('keyfrenzy-best') || 0; } catch (e) {}
  $('best').textContent = best;

  // ---------- Sound ----------
  var audio = null, soundOn = true;
  function beep(from, to, time, type) {
    if (!soundOn || !audio) return;
    var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = type || 'square'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0005, t + time);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + time);
  }
  $('sound').onclick = function () { soundOn = !soundOn; this.textContent = soundOn ? 'Sound on' : 'Sound off'; this.setAttribute('aria-pressed', soundOn); };

  // ---------- The reef: drawn once ----------
  var reef = document.createElement('canvas'); reef.width = W; reef.height = H;
  (function (r) {
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    r.fillStyle = '#07062b'; r.fillRect(0, 0, W, H);
    [[14, 118, 300, 200], [406, 118, 300, 200], [14, 400, 300, 200], [406, 400, 300, 200]].forEach(function (b) {
      r.filter = 'blur(12px)'; r.fillStyle = '#17197a'; r.fillRect(b[0] + 14, b[1] + 14, b[2] - 28, b[3] - 28); r.filter = 'none';
      for (var k = 0; k < 15; k++) {
        var x = b[0] + 35 + rnd() * (b[2] - 70), y = b[1] + 35 + rnd() * (b[3] - 70), s = 18 + rnd() * 34;
        r.fillStyle = ['#7c6cf0', '#5fbfae', '#8ee8c8', '#5a4fd0'][k % 4];
        for (var i = 0; i < 230; i++) {
          var a = rnd() * 6.283, d = (rnd() + rnd()) / 2 * s * 1.5, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
          if (px < b[0] || px > b[0] + b[2] || py < b[1] || py > b[1] + b[3]) continue;
          r.globalAlpha = .35 + rnd() * .5; r.beginPath(); r.arc(px, py, .8 + rnd() * 1.7, 0, 7); r.fill();
        }
      }
      r.globalAlpha = 1;
    });
  })(reef.getContext('2d'));

  // ---------- Characters ----------
  function jelly(t) {
    var y = CY - 12 + (calm ? 0 : Math.sin(t * 2) * 5), shake = hurt > 0 && !calm ? Math.sin(t * 60) * 5 : 0;
    c.save(); c.translate(CX + shake, y);
    c.lineCap = 'round';
    for (var i = -3; i <= 3; i++) {
      c.strokeStyle = i % 2 ? '#9bffd9' : '#57b4ea'; c.lineWidth = 8; c.beginPath();
      for (var k = 0; k <= 8; k++) { var yy = 14 + k * (7 - Math.abs(i) * .7), xx = i * 10 + (calm ? 0 : Math.sin(t * 4 + k * .7 + i) * k * .9); k ? c.lineTo(xx, yy) : c.moveTo(xx, yy); }
      c.stroke();
    }
    c.fillStyle = hurt > 0 ? '#ff9ec4' : '#5fb6ee'; c.strokeStyle = '#2d6fc0'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-44, 6); c.bezierCurveTo(-50, -56, 50, -56, 44, 6); c.quadraticCurveTo(34, 24, 0, 22); c.quadraticCurveTo(-34, 24, -44, 6); c.fill(); c.stroke();
    c.fillStyle = '#b5e6ff'; c.beginPath(); c.ellipse(-20, -24, 12, 6, -.5, 0, 7); c.fill();
    c.fillStyle = '#ff9ec4'; [-26, 26].forEach(function (x) { c.beginPath(); c.arc(x, 7, 4.5, 0, 7); c.fill(); });
    c.strokeStyle = '#14104a'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-23, -6); c.lineTo(-11, -1); c.moveTo(23, -6); c.lineTo(11, -1); c.moveTo(-5, 9); c.quadraticCurveTo(0, 6, 5, 9); c.stroke();
    c.restore();
  }
  function ghost(g, t, aimed) {
    c.save(); c.translate(g.x, g.y + (calm ? 0 : Math.sin(t * 5 + g.seed) * 3));
    c.fillStyle = '#a8ffe0'; c.beginPath(); c.moveTo(-20, 20); c.lineTo(-20, -4); c.bezierCurveTo(-20, -32, 20, -32, 20, -4); c.lineTo(20, 20);
    c.quadraticCurveTo(14, 26, 10, 18); c.quadraticCurveTo(5, 27, 0, 19); c.quadraticCurveTo(-5, 27, -10, 18); c.quadraticCurveTo(-14, 26, -20, 20); c.fill();
    c.beginPath(); c.ellipse(-24, 0, 7, 4.5, .5, 0, 7); c.ellipse(24, 0, 7, 4.5, -.5, 0, 7); c.fill();
    c.fillStyle = '#14104a'; c.beginPath(); c.arc(-7, -7, 3, 0, 7); c.arc(7, -7, 3, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, 3, 3.4, 4.6, 0, 0, 7); c.fill();
    c.font = '600 27px Jost, sans-serif'; c.textAlign = 'left';
    var w = c.measureText(g.word).width, x = -w / 2; x = Math.max(12 - g.x, Math.min(W - 12 - g.x - w, x));
    c.fillStyle = '#07062bd0'; c.beginPath(); c.roundRect(x - 9, -65, w + 18, 34, 8); c.fill();
    c.fillStyle = '#fff'; c.fillText(g.word, x, -40);
    if (aimed) { c.fillStyle = '#ffd36e'; c.fillText(typed, x, -40); }
    c.restore();
  }

  // ---------- Rules ----------
  function spawn() {
    var list = WORDS[Math.min(level, WORDS.length) - 1], used = ghosts.map(function (g) { return g.word; });
    var free = list.filter(function (w) { return used.indexOf(w) < 0; }); if (!free.length) return;
    var side = Math.floor(Math.random() * 4), x, y;
    if (side < 2) { x = side ? W + 25 : -25; y = 190 + Math.random() * 360; } else { x = 60 + Math.random() * 600; y = side === 2 ? TOP + 30 : BOTTOM; }
    ghosts.push({ x: x, y: y, word: free[Math.floor(Math.random() * free.length)], seed: Math.random() * 9, v: 34 + level * 5 + Math.random() * 10 });
  }
  function press(k) {
    if (!running || paused) return;
    var starts = function (s) { return s && ghosts.some(function (g) { return g.word.indexOf(s) === 0; }); };
    if (k === 'back') { typed = typed.slice(0, -1); return; }
    typed += k; if (!starts(typed)) { typed = starts(k) ? k : ''; if (!typed) beep(150, 90, .09); }
    for (var i = 0; i < ghosts.length; i++) if (ghosts[i].word === typed) {
      var g = ghosts.splice(i, 1)[0]; typed = ''; score += POINTS; beep(500, 1300, .14);
      for (var n = 0; n < 16; n++) sparks.push({ x: g.x, y: g.y, a: Math.random() * 6.3, v: 50 + Math.random() * 130, life: .5 });
      var next = 1 + Math.floor(score / POINTS_PER_LEVEL); if (next > level) { level = next; beep(400, 1700, .4, 'triangle'); $('live').textContent = 'Level ' + level; }
      return;
    }
    if (typed) beep(330, 360, .04);
  }
  function step(dt) {
    clock += dt; hurt = Math.max(0, hurt - dt); spawnIn -= dt;
    if (spawnIn <= 0 || !ghosts.length) { spawn(); spawnIn = Math.max(1, 2.9 - level * .22); }
    ghosts = ghosts.filter(function (g) {
      var dx = CX - g.x, dy = CY - g.y, d = Math.hypot(dx, dy);
      if (d < 55) { health--; hurt = .4; if (g.word.indexOf(typed) === 0) typed = ''; beep(260, 60, .35, 'sawtooth'); return false; }
      g.x += dx / d * g.v * dt; g.y += dy / d * g.v * dt; return true;
    });
    sparks = sparks.filter(function (s) { s.life -= dt; s.x += Math.cos(s.a) * s.v * dt; s.y += Math.sin(s.a) * s.v * dt; return s.life > 0; });
    if (health <= 0) end();
  }
  function draw() {
    c.drawImage(reef, 0, 0); jelly(clock);
    ghosts.forEach(function (g) { ghost(g, clock, typed && g.word.indexOf(typed) === 0); });
    c.fillStyle = '#9bffd9'; sparks.forEach(function (s) { c.globalAlpha = s.life * 2; c.fillRect(s.x - 3, s.y - 3, 6, 6); }); c.globalAlpha = 1;
    c.fillStyle = '#07062be6'; c.fillRect(0, 0, W, 84); c.textAlign = 'center';
    c.fillStyle = '#9bffd9'; c.font = '500 38px Jost, sans-serif'; c.fillText('Score ' + score, CX, 50);
    c.fillStyle = '#e9e6ff'; c.font = '500 25px Jost, sans-serif'; c.textAlign = 'left'; c.fillText('Level ' + level, 28, 48);
    c.fillStyle = '#07062be6'; c.fillRect(0, 622, W, 84);
    c.fillStyle = '#9bffd9'; c.beginPath(); c.roundRect(28, 640, 330, 46, 6); c.fill();
    c.fillStyle = '#14104a'; c.font = '600 28px Jost, sans-serif'; c.fillText(typed || '', 44, 673); if (!typed && ghosts.length) { c.globalAlpha = .65; c.fillText('type here', 44, 673); c.globalAlpha = 1; }
    c.fillStyle = '#e9e6ff'; c.font = '500 25px Jost, sans-serif'; c.fillText('Health', 392, 672);
    for (var i = 0; i < HITS; i++) { c.fillStyle = i < health ? '#8f80ff' : '#2a2560'; c.beginPath(); c.roundRect(482 + i * 43, 648, 36, 30, 5); c.fill(); }
  }
  function loop(now) {
    if (!running) return;
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!paused) step(dt); draw(); if (running) requestAnimationFrame(loop);
  }
  function show(title, sub, button) { $('msg').textContent = title; $('sub').textContent = sub; $('start').textContent = button; screen.classList.remove('live-game'); screen.classList.add('over'); }
  function start() {
    if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (audio && audio.resume) audio.resume();
    screen.classList.add('playing', 'live-game'); screen.classList.remove('over'); video.pause(); $('start').blur();
    if (paused && running) { paused = false; last = performance.now(); return; }
    ghosts = []; sparks = []; typed = ''; score = 0; level = 1; health = HITS; spawnIn = 0; hurt = 0; running = true; paused = false; last = performance.now();
    beep(300, 1200, .3, 'triangle'); $('live').textContent = 'Game started'; requestAnimationFrame(loop);
  }
  function pause() { if (running && !paused) { paused = true; show('Paused', 'The ghosts are waiting politely.', 'Keep going'); } }
  function end() {
    running = false; var record = score > best; if (record) { best = score; $('best').textContent = best; try { localStorage.setItem('keyfrenzy-best', best); } catch (e) {} }
    show(score + ' points', record && score ? 'New best. She would like to thank you.' : 'They got her. She wants a rematch.', 'Play again'); $('live').textContent = 'Game over. ' + score + ' points.';
  }
  $('start').onclick = start;

  // ---------- Keys: the real keyboard and the one on the cabinet ----------
  var keys = {};
  ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].forEach(function (r) {
    var row = document.createElement('div'); row.className = 'row';
    r.split('').forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'key'; b.textContent = k.toUpperCase(); b.tabIndex = -1; keys[k] = b;
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); light(k); press(k); }); row.appendChild(b);
    });
    $('deck').appendChild(row);
  });
  function light(k) { var b = keys[k]; if (!b) return; b.classList.add('hit'); setTimeout(function () { b.classList.remove('hit'); }, 110); }
  addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') return pause();
    if (!running || paused) return;
    if (e.key === 'Backspace') { e.preventDefault(); return press('back'); }
    var k = e.key.toLowerCase(); if (/^[a-z]$/.test(k)) { e.preventDefault(); light(k); press(k); }
  });
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });
  if (calm) { video.removeAttribute('autoplay'); video.pause(); }
})();
