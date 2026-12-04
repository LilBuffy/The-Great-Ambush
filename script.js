(function () {
  "use strict";

  var AUDIO_SRC = "sounds/song.mp3";
  var TARGET_VOLUME = 0.7;
  var FADE_START_DELAY = 0;
  var FADE_DURATION = 0;
  var INTRO_FADE_MS = 0;

  var COLORS = ["#ff8fab", "#7cc4f5", "#ffa94d", "#b79cf2", "#86d9a5", "#ff7a7a", "#ffd23f", "#5fb3ff"];
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var intro = document.getElementById("intro");
  var birthday = document.getElementById("birthday");
  var button = document.getElementById("enter");
  var balloonLayer = document.getElementById("balloons");
  var canvas = document.getElementById("confetti");
  var ctx = canvas.getContext("2d");

  var triggered = false;
  var audio = null;
  var particles = [];
  var rafId = 0;
  var lastTime = 0;
  var dpr = 1;

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function startAudio() {
    if (audio) return;
    try {
      audio = new Audio(AUDIO_SRC);
      audio.loop = false;
      audio.preload = "auto";
      audio.volume = 0;
      var attempt = audio.play();
      if (attempt && typeof attempt.catch === "function") {
        attempt.catch(function () {});
      }
      audio.addEventListener("error", function () {}, { once: true });
      window.setTimeout(fadeAudioIn, FADE_START_DELAY);
    } catch (e) {
      audio = null;
    }
  }

  function fadeAudioIn() {
    if (!audio) return;
    var start = performance.now();
    function step(now) {
      if (!audio) return;
      var t = Math.min((now - start) / FADE_DURATION, 1);
      var eased = t * t * (3 - 2 * t);
      try {
        audio.volume = TARGET_VOLUME * eased;
      } catch (e) {
        return;
      }
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function buildBalloons() {
    var count = window.innerWidth < 600 ? 9 : 14;
    var fragment = document.createDocumentFragment();
    for (var i = 0; i < count; i++) {
      var balloon = document.createElement("div");
      var string = document.createElement("i");
      var size = rand(54, 108);
      balloon.className = "balloon";
      balloon.style.left = ((i + rand(0.1, 0.9)) / count) * 100 + "%";
      balloon.style.setProperty("--size", size.toFixed(0) + "px");
      balloon.style.setProperty("--color", COLORS[i % 6]);
      balloon.style.setProperty("--rise", rand(16, 28).toFixed(1) + "s");
      balloon.style.setProperty("--sway", rand(3, 5.5).toFixed(1) + "s");
      balloon.style.setProperty("--delay", (-rand(0, 20)).toFixed(1) + "s");
      balloon.style.setProperty("--static-top", rand(8, 70).toFixed(0) + "%");
      balloon.appendChild(string);
      fragment.appendChild(balloon);
    }
    balloonLayer.appendChild(fragment);
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createParticle(x, y, angle, speed) {
    var w = rand(6, 14);
    var isStrip = Math.random() < 0.45;
    return {
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: w,
      h: isStrip ? w * rand(0.3, 0.5) : w * rand(0.6, 1),
      round: !isStrip && Math.random() < 0.25,
      rot: rand(0, Math.PI * 2),
      vr: rand(-9, 9),
      tilt: rand(0, Math.PI * 2),
      vt: rand(4, 10),
      color: pick(COLORS),
      life: 0,
      maxLife: rand(2.6, 4.2)
    };
  }

  function burst() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    var small = w < 600;
    var perCannon = small ? 38 : 60;
    var cannons = [
      { x: w * 0.5, y: h * 0.55, spread: Math.PI * 2, base: 0, power: 1, count: perCannon },
      { x: w * 0.08, y: h * 0.9, spread: 0.9, base: -Math.PI / 2 + 0.55, power: 1.25, count: perCannon },
      { x: w * 0.92, y: h * 0.9, spread: 0.9, base: -Math.PI / 2 - 0.55, power: 1.25, count: perCannon }
    ];
    var scale = Math.min(Math.max(Math.min(w, h) / 700, 0.7), 1.4);
    cannons.forEach(function (c) {
      for (var i = 0; i < c.count; i++) {
        var angle = c.base + rand(-c.spread / 2, c.spread / 2);
        var speed = rand(260, 780) * c.power * scale;
        particles.push(createParticle(c.x, c.y, angle, speed));
      }
    });
    lastTime = performance.now();
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function tick(now) {
    var dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    var gravity = 620;
    var drag = Math.pow(0.12, dt);
    var alive = [];

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife || p.y > h + 40) continue;

      p.vx *= drag;
      p.vy = p.vy * drag + gravity * dt;
      p.vy = Math.min(p.vy, 260 + p.h * 12);
      p.x += p.vx * dt + Math.sin(p.tilt) * 0.6;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.tilt += p.vt * dt;

      var fadeStart = p.maxLife * 0.7;
      var alpha = p.life > fadeStart ? 1 - (p.life - fadeStart) / (p.maxLife - fadeStart) : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(alpha, 0);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.cos(p.tilt));
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
      alive.push(p);
    }

    particles = alive;

    if (particles.length) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
      ctx.clearRect(0, 0, w, h);
    }
  }

  function reveal() {
    intro.classList.add("is-leaving");
    window.setTimeout(function () {
      intro.hidden = true;
      intro.style.display = "none";
      birthday.setAttribute("aria-hidden", "false");
      birthday.classList.add("is-visible");
      if (!reduceMotion) burst();
    }, INTRO_FADE_MS);
  }

  function onEnter() {
    if (triggered) return;
    triggered = true;
    button.disabled = true;
    startAudio();
    reveal();
  }

  buildBalloons();
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  button.addEventListener("click", onEnter);
})();
