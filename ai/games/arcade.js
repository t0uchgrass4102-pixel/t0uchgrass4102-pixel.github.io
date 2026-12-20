/* Xies Games — original playable mini editions built for Xies. No accounts, no downloads. */
(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = 960, H = 600;
  var keys = {}, just = {}, pointer = { x: W / 2, y: H / 2, down: 0, just: 0 };
  var GAMES = {}, order = [];
  var cur = null, curId = '', curMeta = null, last = 0, errText = '', winFlash = 0;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
  function circ(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 6.2832); c.fill(); }
  function ring(c, x, y, r, col, w) { c.strokeStyle = col; c.lineWidth = w || 2; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 6.2832); c.stroke(); }
  function line(c, x1, y1, x2, y2, col, w) { c.strokeStyle = col; c.lineWidth = w || 2; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  function txt(c, s, x, y, size, col, align) {
    c.font = '700 ' + (size || 14) + 'px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
    c.textAlign = align || 'left'; c.textBaseline = 'middle'; c.fillStyle = col || '#fff';
    c.fillText(String(s), x, y);
  }
  function bar(c, x, y, w, h, p, col, bg) {
    rect(c, x, y, w, h, bg || 'rgba(255,255,255,.18)');
    rect(c, x, y, w * clamp(p, 0, 1), h, col || '#a78bfa');
  }
  function hit(a, b, r) { return Math.abs(a.x - b.x) < r && Math.abs(a.y - b.y) < r * 0.8; }

  function def(id, title, hint, make) { GAMES[id] = { title: title, hint: hint, make: make }; order.push(id); }

  function api() {
    return {
      keys: keys, just: just, pointer: pointer, W: W, H: H,
      down: function (c) { return !!keys[c]; },
      hit: function (c) { return !!just[c]; },
      act: function () { return !!(keys.Space || keys.KeyJ || keys.Enter); },
      actHit: function () { return !!(just.Space || just.KeyJ || just.Enter); },
      special: function () { return !!keys.KeyE; },
      specialHit: function () { return !!just.KeyE; },
      axis: function () {
        return {
          x: ((keys.ArrowRight || keys.KeyD) ? 1 : 0) - ((keys.ArrowLeft || keys.KeyA) ? 1 : 0),
          y: ((keys.ArrowDown || keys.KeyS) ? 1 : 0) - ((keys.ArrowUp || keys.KeyW) ? 1 : 0)
        };
      }
    };
  }

  /* ---------- shared battle helpers (top-down arenas) ---------- */
  function moveEnt(e, dx, dy, speed, dt, walls) {
    var nx = e.x + dx * speed * dt;
    var ny = e.y + dy * speed * dt;
    if (!walls || !walls.some(function (w) { return nx > w.x - 8 && nx < w.x + w.w + 8 && e.y > w.y - 8 && e.y < w.y + w.h + 8; })) e.x = nx;
    if (!walls || !walls.some(function (w) { return ny > w.y - 8 && ny < w.y + w.h + 8 && e.x > w.x - 8 && e.x < w.x + w.w + 8; })) e.y = ny;
    e.x = clamp(e.x, 16, W - 16); e.y = clamp(e.y, 16, H - 16);
  }
  function drawArenaBg(c, col1, col2) {
    rect(c, 0, 0, W, H, col1);
    c.strokeStyle = col2; c.lineWidth = 1;
    for (var x = 0; x < W; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (var y = 0; y < H; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  }
  function nearest(list, x, y, maxD) {
    var best = null, bd = maxD || 1e9;
    for (var i = 0; i < list.length; i++) {
      var d = Math.hypot(list[i].x - x, list[i].y - y);
      if (d < bd) { bd = d; best = list[i]; }
    }
    return best;
  }
  function updateBullets(list, dt, speed, onHit, walls) {
    for (var i = list.length - 1; i >= 0; i--) {
      var b = list[i];
      b.x += b.vx * dt * speed; b.y += b.vy * dt * speed; b.life -= dt;
      var dead = b.life <= 0 || b.x < 0 || b.x > W || b.y < 0 || b.y > H;
      if (!dead && walls) {
        for (var k = 0; k < walls.length; k++) {
          var w = walls[k];
          if (b.x > w.x && b.x < w.x + w.w && b.y > w.y && b.y < w.y + w.h) { if (w.breakable) { w.hp = (w.hp || 3) - 1; if (w.hp <= 0) w.gone = true; } dead = true; break; }
        }
      }
      if (!dead && onHit) dead = onHit(b);
      if (dead) list.splice(i, 1);
    }
  }
  function shootAt(bullets, from, to, speed, col, owner) {
    var a = Math.atan2(to.y - from.y, to.x - from.x);
    bullets.push({ x: from.x, y: from.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, col: col, life: 1.6, owner: owner });
  }
  function drawBullets(c, list, r) {
    for (var i = 0; i < list.length; i++) circ(c, list[i].x, list[i].y, r || 4, list[i].col || '#fff');
  }
  function banner(c, s, sub) {
    rect(c, 0, H / 2 - 64, W, 118, 'rgba(18,10,40,.86)');
    txt(c, s, W / 2, H / 2 - 14, 34, '#e9d5ff', 'center');
    if (sub) txt(c, sub, W / 2, H / 2 + 26, 15, '#b9a3ea', 'center');
  }

  /* ===================== PC & CONSOLE ===================== */
  def('valorant', 'VALORANT', 'WASD move · Space shoot nearest · E plant/defuse Spike', function (A) {
    var walls = [{ x: 300, y: 140, w: 40, h: 220 }, { x: 620, y: 250, w: 40, h: 220 }, { x: 420, y: 80, w: 160, h: 30 }];
    var site = { x: 800, y: 120, r: 85 };
    var p = { x: 120, y: 520, hp: 100, cd: 0 }, enemies = [], bullets = [], ebullets = [], planted = 0, defusing = 0, done = '', defs = 0;
    function spawnDef() {
      defs = 0; enemies = [];
      for (var i = 0; i < 5; i++) enemies.push({ x: 640 + (i % 2) * 140, y: 110 + i * 76, hp: 48, cd: rnd(1.4, 2.6), dir: i % 2 ? 1 : -1 });
    }
    spawnDef();
    return {
      u: function (dt) {
        if (done) {
          if (A.actHit()) {
            done = ''; p.hp = 100; p.x = 120; p.y = 520; planted = 0; defusing = 0; bullets = []; ebullets = []; spawnDef();
          }
          return;
        }
        var ax = A.axis(); moveEnt(p, ax.x, ax.y, 210, dt, walls);
        p.cd -= dt;
        if (A.act() && p.cd <= 0) {
          var t = nearest(enemies, p.x, p.y, 520);
          if (t) { p.cd = 0.14; shootAt(bullets, p, t, 720, '#ff5e7a', 'p'); }
        }
        var inSite = Math.hypot(p.x - site.x, p.y - site.y) < site.r;
        if (inSite && enemies.length === 0 && !planted) {
          if (A.special()) { defusing += dt; if (defusing > 1.2) { planted = 1; done = 'SPIKE PLANTED — ROUND WON'; } }
          else defusing = Math.max(0, defusing - dt);
        }
        enemies.forEach(function (e) {
          e.cd -= dt;
          var d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < 400) {
            if (d > 210) { var a = Math.atan2(p.y - e.y, p.x - e.x); moveEnt(e, Math.cos(a), Math.sin(a), 80, dt, walls); }
            if (e.cd <= 0) { e.cd = rnd(1.4, 2.4); shootAt(ebullets, e, p, 380, '#ffd166', 'e'); }
          } else moveEnt(e, e.dir, 0.2, 60, dt, walls);
        });
        updateBullets(bullets, dt, 1, function (b) {
          for (var j = 0; j < enemies.length; j++) {
            if (Math.hypot(b.x - enemies[j].x, b.y - enemies[j].y) < 20) { enemies[j].hp -= 24; if (enemies[j].hp <= 0) { enemies.splice(j, 1); break; } return true; }
          }
          return false;
        }, walls);
        updateBullets(ebullets, dt, 1, function (b) {
          if (Math.hypot(b.x - p.x, b.y - p.y) < 16) { p.hp -= 8; if (p.hp <= 0) { done = 'DEFEATED — PRESS SPACE'; } return true; }
          return false;
        }, walls);
      },
      d: function (c) {
        drawArenaBg(c, '#1e1240', 'rgba(150,120,255,.08)');
        ring(c, site.x, site.y, site.r, 'rgba(255,94,122,.5)', 2);
        txt(c, 'SITE A', site.x, site.y - site.r - 12, 12, 'rgba(255,160,180,.8)', 'center');
        walls.forEach(function (w) { rect(c, w.x, w.y, w.w, w.h, '#4c2f8a'); rect(c, w.x, w.y, w.w, 4, '#7c5cc4'); });
        enemies.forEach(function (e) { circ(c, e.x, e.y, 15, '#ff5e7a'); bar(c, e.x - 18, e.y - 26, 36, 4, e.hp / 60, '#ff8fa3'); });
        circ(c, p.x, p.y, 14, '#7dd3fc');
        if (planted) ring(c, p.x, p.y, 24, '#fde047', 3);
        drawBullets(c, bullets, 4); drawBullets(c, ebullets, 3.5);
        txt(c, 'HP ' + Math.max(0, Math.round(p.hp)), 18, 24, 15, '#e9d5ff');
        txt(c, enemies.length ? 'Eliminate the defenders: ' + enemies.length : (planted ? 'Spike planted!' : 'Go to Site A, hold E to plant'), W / 2, 24, 14, '#c4b5fd', 'center');
        if (defusing > 0 && enemies.length === 0 && !planted) bar(c, W / 2 - 80, 40, 160, 8, defusing / 1.2, '#fde047');
        if (done) banner(c, done, 'Press Space to play again');
      }
    };
  });

  def('apex', 'Apex Legends', 'WASD move · Space shoot · survive the closing ring', function (A) {
    var p = { x: 480, y: 300, hp: 100, shield: 50, cd: 0 }, bots = [], bullets = [], ringR = 520, t = 0, done = '', kills = 0;
    for (var i = 0; i < 7; i++) bots.push({ x: rnd(120, 840), y: rnd(100, 500), hp: 50, cd: rnd(0.4, 1.6), vx: rnd(-1, 1), vy: rnd(-1, 1) });
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { p.hp = 100; p.shield = 50; bots = []; kills = 0; ringR = 520; t = 0; done = ''; bullets = []; for (var k = 0; k < 7; k++) bots.push({ x: rnd(120, 840), y: rnd(100, 500), hp: 50, cd: rnd(0.4, 1.6), vx: rnd(-1, 1), vy: rnd(-1, 1) }); } return; }
        t += dt; ringR = Math.max(90, 520 - t * 12);
        var ax = A.axis(); moveEnt(p, ax.x, ax.y, 200, dt);
        if (Math.hypot(p.x - 480, p.y - 300) > ringR) p.hp -= 14 * dt;
        if (p.hp <= 0) { done = 'ELIMINATED — PRESS SPACE'; return; }
        p.cd -= dt;
        if (A.act() && p.cd <= 0) {
          var tgt = nearest(bots, p.x, p.y, 420);
          if (tgt) { p.cd = 0.14; shootAt(bullets, p, tgt, 680, '#fbbf24', 'p'); }
        }
        bots.forEach(function (b) {
          b.cd -= dt;
          if (Math.hypot(b.x - 480, b.y - 300) > ringR) b.hp -= 10 * dt;
          var other = nearest(bots.filter(function (o) { return o !== b; }), b.x, b.y, 280);
          var d = Math.hypot(b.x - p.x, b.y - p.y);
          if (b.cd <= 0) {
            if (other && d > 200) { b.cd = rnd(0.9, 1.8); shootAt(bullets, b, other, 420, '#f87171', 'b'); }
            else if (d < 420) { b.cd = rnd(1.2, 2.3); shootAt(bullets, b, p, 420, '#f87171', 'b'); }
          }
          b.x += b.vx * 70 * dt; b.y += b.vy * 70 * dt;
          if (b.x < 30 || b.x > W - 30) b.vx *= -1; if (b.y < 30 || b.y > H - 30) b.vy *= -1;
        });
        for (var j = bots.length - 1; j >= 0; j--) if (bots[j].hp <= 0) { bots.splice(j, 1); kills++; }
        updateBullets(bullets, dt, 1, function (b) {
          if (b.owner === 'p') {
            for (var j = 0; j < bots.length; j++) if (Math.hypot(b.x - bots[j].x, b.y - bots[j].y) < 18) { bots[j].hp -= 18; return true; }
          } else if (b.owner === 'b') {
            for (var k = 0; k < bots.length; k++) if (bots[k] !== b && Math.hypot(b.x - bots[k].x, b.y - bots[k].y) < 18) { bots[k].hp -= 12; return true; }
            if (Math.hypot(b.x - p.x, b.y - p.y) < 15) {
              if (p.shield > 0) p.shield -= 8; else p.hp -= 8;
              return true;
            }
          }
          return false;
        });
        if (!bots.length && !done) done = 'CHAMPION — ' + kills + ' KILLS';
      },
      d: function (c) {
        rect(c, 0, 0, W, H, '#24153f');
        for (var gx = 0; gx < W; gx += 60) for (var gy = 0; gy < H; gy += 60) if ((gx + gy) % 120 === 0) rect(c, gx, gy, 60, 60, 'rgba(120,80,200,.12)');
        ring(c, 480, 300, ringR + 40, 'rgba(244,114,182,.25)', 3);
        ring(c, 480, 300, ringR, 'rgba(244,114,182,.85)', 4);
        bots.forEach(function (b) { circ(c, b.x, b.y, 14, '#f87171'); bar(c, b.x - 18, b.y - 25, 36, 4, b.hp / 50, '#fca5a5'); });
        circ(c, p.x, p.y, 14, '#fbbf24');
        bar(c, p.x - 18, p.y - 26, 36, 5, p.shield / 50, '#60a5fa');
        drawBullets(c, bullets, 3.5);
        txt(c, 'HP ' + Math.max(0, Math.round(p.hp)) + '  SHIELD ' + Math.max(0, Math.round(p.shield)), 18, 24, 15, '#e9d5ff');
        txt(c, 'Squads left: ' + (bots.length + 1), W - 18, 24, 15, '#c4b5fd', 'right');
        if (done) banner(c, done, 'Press Space to drop again');
      }
    };
  });

  def('siege', 'Rainbow Six Siege', 'WASD move · Space shoot · E breach barricades', function (A) {
    var walls = [{ x: 0, y: 0, w: W, h: 26 }, { x: 0, y: H - 26, w: W, h: 26 }, { x: 0, y: 0, w: 26, h: H }, { x: W - 26, y: 0, w: 26, h: H },
      { x: 640, y: 26, w: 34, h: 210, breakable: true, hp: 4 }, { x: 640, y: 360, w: 34, h: 214, breakable: true, hp: 4 }, { x: 360, y: 210, w: 180, h: 26 }];
    var p = { x: 120, y: 300, hp: 100, ammo: 30 }, enemies = [{ x: 800, y: 160, hp: 70, cd: 1 }, { x: 820, y: 300, hp: 70, cd: 1.4 }, { x: 790, y: 460, hp: 70, cd: 0.8 }];
    var bullets = [], ebullets = [], hostage = { x: 760, y: 300 }, done = '', t = 0;
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; p.hp = 100; enemies.forEach(function (e, i) { e.hp = 70; e.cd = i * 0.4 + 0.6; }); } return; }
        walls = walls.filter(function (w) { return !w.gone; });
        t += dt;
        var ax = A.axis(); moveEnt(p, ax.x, ax.y, 190, dt, walls);
        walls.forEach(function (w) {
          if (w.breakable && Math.hypot(p.x - (w.x + w.w / 2), p.y - (w.y + w.h / 2)) < 95 && A.special()) {
            w.hp -= dt * 2.2; if (w.hp <= 0) w.gone = true;
          }
        });
        if (A.actHit()) {
          var tgt = nearest(enemies, p.x, p.y, 480);
          if (tgt && p.ammo > 0) { p.ammo--; shootAt(bullets, p, tgt, 820, '#c4b5fd', 'p'); }
        }
        if (p.ammo <= 0 && A.hit('KeyR')) p.ammo = 30;
        enemies.forEach(function (e) {
          e.cd -= dt;
          var blocked = walls.some(function (w) { return w.breakable && w.x > Math.min(p.x, e.x) && w.x < Math.max(p.x, e.x) && p.y > w.y - 30 && p.y < w.y + w.h + 30; });
          if (!blocked && e.cd <= 0) {
            e.cd = rnd(1.3, 2.3); ebullets.push({ x: e.x, y: e.y, vx: (p.x - e.x) / 300, vy: (p.y - e.y) / 300, col: '#fda4af', life: 1.8 });
          }
        });
        updateBullets(bullets, dt, 1, function (b) {
          for (var j = 0; j < enemies.length; j++) if (Math.hypot(b.x - enemies[j].x, b.y - enemies[j].y) < 18) { enemies[j].hp -= 24; if (enemies[j].hp <= 0) enemies.splice(j, 1); return true; }
          return false;
        }, walls);
        updateBullets(ebullets, dt, 1, function (b) {
          if (Math.hypot(b.x - p.x, b.y - p.y) < 15) { p.hp -= 8; if (p.hp <= 0) done = 'DEFENDERS WON — PRESS SPACE'; return true; }
          if (b.x < 640 && b.x > 600) return Math.random() < 0.04;
          return false;
        });
        if (!enemies.length && Math.hypot(p.x - hostage.x, p.y - hostage.y) < 40) done = 'HOSTAGE RESCUED';
      },
      d: function (c) {
        rect(c, 0, 0, W, H, '#1b1136');
        rect(c, 640, 26, W - 666, H - 52, '#2a1a52');
        rect(c, 700, 90, 190, 90, '#3b2770'); rect(c, 700, 400, 190, 90, '#3b2770');
        walls.forEach(function (w) { rect(c, w.x, w.y, w.w, w.h, w.breakable ? '#b45309' : '#422a78'); if (w.breakable) { for (var yy = w.y + 8; yy < w.y + w.h - 8; yy += 30) rect(c, w.x + 3, yy, w.w - 6, 5, '#78350f'); bar(c, w.x - 6, w.y - 14, w.w + 12, 4, w.hp / 4, '#f59e0b'); } });
        circ(c, hostage.x, hostage.y, 12, '#fde68a'); txt(c, 'HOSTAGE', hostage.x, hostage.y + 24, 10, '#fde68a', 'center');
        enemies.forEach(function (e) { circ(c, e.x, e.y, 14, '#f87171'); bar(c, e.x - 18, e.y - 25, 36, 4, e.hp / 70, '#fecaca'); });
        circ(c, p.x, p.y, 14, '#7dd3fc'); drawBullets(c, bullets, 4); drawBullets(c, ebullets, 3);
        txt(c, 'HP ' + Math.max(0, Math.round(p.hp)) + '   AMMO ' + p.ammo + ' (R reload)', 18, 24, 14, '#e9d5ff');
        txt(c, enemies.length ? 'Breach the wall with E, clear ' + enemies.length + ' defenders' : 'Reach the hostage', W / 2, 24, 14, '#c4b5fd', 'center');
        if (done) banner(c, done, 'Press Space to go again');
      }
    };
  });

  def('fortnite', 'Fortnite', 'WASD move · Space shoot · E build wall · survive the storm', function (A) {
    var p = { x: 480, y: 300, hp: 100, wood: 60, wallCd: 0, cd: 0 }, bots = [], bullets = [], walls = [], storm = 560, t = 0, done = '', placed = 0;
    function spawn() { bots = []; for (var i = 0; i < 8; i++) bots.push({ x: rnd(80, 880), y: rnd(80, 520), hp: 60, cd: rnd(0.5, 1.8), vx: rnd(-1, 1), vy: rnd(-1, 1) }); }
    spawn();
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; t = 0; storm = 560; p.hp = 100; p.wood = 60; walls = []; placed = 0; spawn(); } return; }
        t += dt; storm = Math.max(110, 560 - t * 10);
        var ax = A.axis(); moveEnt(p, ax.x, ax.y, 205, dt, walls.filter(function (w) { return w.t > 0; }));
        if (Math.hypot(p.x - 480, p.y - 300) > storm) p.hp -= 12 * dt;
        if (p.hp <= 0) { done = 'ELIMINATED — PRESS SPACE'; return; }
        walls.forEach(function (w) { w.t -= dt; });
        p.wood = Math.min(300, p.wood + 8 * dt);
        p.wallCd -= dt;
        if (A.special() && p.wood >= 10 && p.wallCd <= 0) {
          p.wallCd = 0.5; p.wood -= 10; placed++;
          walls.push({ x: p.x - 34, y: p.y - 16, w: 68, h: 32, t: 6, hp: 4 });
        }
        p.cd -= dt;
        if (A.act() && p.cd <= 0) {
          var tgt = nearest(bots, p.x, p.y, 440);
          if (tgt) { p.cd = 0.14; shootAt(bullets, p, tgt, 720, '#fde047', 'p'); }
        }
        bots.forEach(function (b) {
          b.cd -= dt;
          if (Math.hypot(b.x - 480, b.y - 300) > storm) b.hp -= 9 * dt;
          var d = Math.hypot(b.x - p.x, b.y - p.y);
          if (d < 420 && b.cd <= 0) { b.cd = rnd(1.4, 2.4); shootAt(bullets, b, p, 380, '#93c5fd', 'b'); }
          b.x += b.vx * 65 * dt; b.y += b.vy * 65 * dt;
          if (b.x < 30 || b.x > W - 30) b.vx *= -1; if (b.y < 30 || b.y > H - 30) b.vy *= -1;
        });
        for (var j = bots.length - 1; j >= 0; j--) if (bots[j].hp <= 0) bots.splice(j, 1);
        walls = walls.filter(function (w) { return w.t > 0; });
        updateBullets(bullets, dt, 1, function (b) {
          if (b.owner === 'p') {
            for (var j = 0; j < bots.length; j++) if (Math.hypot(b.x - bots[j].x, b.y - bots[j].y) < 18) { bots[j].hp -= 20; return true; }
          } else {
            for (var w = 0; w < walls.length; w++) { var wl = walls[w]; if (b.x > wl.x && b.x < wl.x + wl.w && b.y > wl.y && b.y < wl.y + wl.h) { wl.hp--; if (wl.hp <= 0) walls.splice(w, 1); return true; } }
            if (Math.hypot(b.x - p.x, b.y - p.y) < 15) { p.hp -= 8; return true; }
          }
          return false;
        });
        if (!bots.length && !done) done = 'VICTORY ROYALE';
      },
      d: function (c) {
        rect(c, 0, 0, W, H, '#1c1240');
        for (var gx = 0; gx < W; gx += 48) for (var gy = 0; gy < H; gy += 48) if (((gx + gy) / 48) % 2 === 0) rect(c, gx, gy, 48, 48, 'rgba(124,92,255,.08)');
        ring(c, 480, 300, storm + 34, 'rgba(147,197,253,.22)', 3);
        ring(c, 480, 300, storm, 'rgba(96,165,250,.85)', 4);
        walls.forEach(function (w) { rect(c, w.x, w.y, w.w, w.h, '#a16207'); rect(c, w.x, w.y, w.w, 5, '#eab308'); });
        bots.forEach(function (b) { circ(c, b.x, b.y, 14, '#60a5fa'); bar(c, b.x - 18, b.y - 25, 36, 4, b.hp / 60, '#bfdbfe'); });
        circ(c, p.x, p.y, 14, '#fde047'); drawBullets(c, bullets, 3.5);
        txt(c, 'HP ' + Math.max(0, Math.round(p.hp)) + '   WOOD ' + Math.floor(p.wood), 18, 24, 14, '#e9d5ff');
        txt(c, 'Storm closes in ' + Math.max(0, 50 - Math.floor(t)) + 's · left: ' + (bots.length + 1), W - 18, 24, 14, '#c4b5fd', 'right');
        if (done) banner(c, done, 'Press Space to queue again');
      }
    };
  });

  def('roblox', 'Roblox', 'WASD move · Space jump · reach the goal, collect Robux coins', function (A) {
    var p = { x: 60, y: 470, vx: 0, vy: 0, ground: 1, coins: 0, stage: 0 };
    var platforms = [], coins = [], goal = { x: 880, y: 460 }, done = '', deaths = 0;
    function level(n) {
      platforms = [{ x: 0, y: 520, w: 960, h: 80 }];
      coins = [];
      if (n === 0) {
        platforms.push({ x: 180, y: 450, w: 110, h: 16 }, { x: 350, y: 380, w: 90, h: 16 }, { x: 500, y: 300, w: 90, h: 16, mv: 1 }, { x: 660, y: 390, w: 100, h: 16 }, { x: 810, y: 470, w: 120, h: 16 });
        coins.push({ x: 230, y: 420 }, { x: 395, y: 350 }, { x: 545, y: 270 }, { x: 710, y: 360 });
        goal = { x: 880, y: 430 };
      } else {
        platforms.push({ x: 200, y: 470, w: 80, h: 16 }, { x: 320, y: 410, w: 70, h: 16, mv: 1 }, { x: 450, y: 350, w: 70, h: 16 }, { x: 580, y: 290, w: 70, h: 16, mv: 1 }, { x: 710, y: 350, w: 70, h: 16 }, { x: 830, y: 420, w: 70, h: 16 });
        coins.push({ x: 240, y: 440 }, { x: 355, y: 380 }, { x: 485, y: 320 }, { x: 615, y: 260 }, { x: 745, y: 320 }, { x: 865, y: 390 });
        goal = { x: 890, y: 380 };
      }
      p.x = 60; p.y = 460; p.vx = 0; p.vy = 0;
    }
    level(0);
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; p.coins = 0; p.stage = 0; level(0); } return; }
        var ax = A.axis();
        p.vx = ax.x * 210; p.vy += 1250 * dt;
        p.x = clamp(p.x + p.vx * dt, 18, W - 18);
        var py = p.y; p.y += p.vy * dt; p.ground = 0;
        platforms.forEach(function (pl) {
          if (pl.mv) { pl.x += Math.sin(Date.now() / 600) * 40 * dt * 4; pl.x = clamp(pl.x, 100, W - pl.w - 20); }
          if (p.vy >= 0 && p.x + 12 > pl.x && p.x - 12 < pl.x + pl.w && py + 16 <= pl.y + 2 && p.y + 16 >= pl.y) { p.y = pl.y - 16; p.vy = 0; p.ground = 1; }
        });
        if (p.ground && A.actHit()) p.vy = -520;
        coins.forEach(function (c, i) { if (Math.hypot(c.x - p.x, c.y - p.y) < 22) { coins.splice(i, 1); p.coins++; } });
        if (p.y > H + 40) { deaths++; level(p.stage); }
        if (Math.abs(p.x - goal.x) < 24 && Math.abs(p.y - goal.y) < 40) {
          if (p.stage === 0) { p.stage = 1; level(1); } else done = 'OBBY COMPLETE — ' + p.coins + ' ROBUX';
        }
      },
      d: function (c) {
        var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b1466'); g.addColorStop(1, '#0f0a26');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (var s = 0; s < 24; s++) circ(c, (s * 173) % W, (s * 97) % 320, 2 + (s % 3), 'rgba(196,181,253,.4)');
        platforms.forEach(function (pl) { rect(c, pl.x, pl.y, pl.w, pl.h, '#7c3aed'); rect(c, pl.x, pl.y, pl.w, 5, '#c4b5fd'); });
        coins.forEach(function (co) { circ(c, co.x, co.y, 9, '#fbbf24'); txt(c, 'R$', co.x, co.y + 1, 10, '#78350f', 'center'); });
        rect(c, goal.x - 22, goal.y - 26, 44, 50, 'rgba(52,211,153,.25)'); ring(c, goal.x, goal.y, 22, '#34d399', 3); txt(c, 'GOAL', goal.x, goal.y - 34, 11, '#6ee7b7', 'center');
        rect(c, p.x - 12, p.y - 16, 24, 34, '#22d3ee'); rect(c, p.x - 9, p.y - 16, 18, 10, '#a5f3fc'); circ(c, p.x - 4, p.y - 11, 2, '#0f172a'); circ(c, p.x + 4, p.y - 11, 2, '#0f172a');
        txt(c, 'Robux ' + p.coins + '   Falls ' + deaths + '   Stage ' + (p.stage + 1) + '/2', 18, 24, 14, '#e9d5ff');
        if (done) banner(c, done, 'Press Space to run it again');
      }
    };
  });

  def('lol', 'League of Legends', 'WASD move · Space attack · E cast burst · Q heal', function (A) {
    var p = { x: 120, y: 300, hp: 260, max: 260, cd: 0, qcd: 0, hcd: 0 }, nexus = { x: 70, y: 300, hp: 400 }, eNexus = { x: 890, y: 300, hp: 500 }, turret = { x: 590, y: 300, hp: 220, range: 190 };
    var minions = [], bullets = [], done = '', wave = 0, wt = 0, pbul = [];
    function spawnWave() {
      wave++;
      var side = wave % 2 ? -1 : 1;
      for (var i = 0; i < 4; i++) minions.push({ x: 860, y: 300 + side * (40 + i * 34), hp: 40, cd: rnd(0.6, 1.4), side: side });
      minions.push({ x: 120, y: 300 - side * 70, hp: 40, cd: 1, side: -side, ally: 1 });
    }
    spawnWave();
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; p.hp = 260; eNexus.hp = 500; turret.hp = 220; minions = []; wave = 0; spawnWave(); } return; }
        wt += dt; if (wt > 6) { wt = 0; spawnWave(); }
        p.cd -= dt; p.qcd -= dt; p.hcd -= dt;
        var ax = A.axis(); moveEnt(p, ax.x, ax.y, 185, dt);
        if (A.act() && p.cd <= 0) {
          var t = nearest(minions.filter(function (m) { return !m.ally; }).concat([turret, eNexus].filter(function (o) { return o.hp > 0; })), p.x, p.y, 360);
          if (t) { p.cd = 0.45; shootAt(pbul, p, t, 720, '#fbbf24', 'p'); }
        }
        if (A.specialHit() && p.qcd <= 0) {
          p.qcd = 3; p.hp = Math.min(p.max, p.hp + 45);
          minions.forEach(function (m) { if (!m.ally && Math.hypot(m.x - p.x, m.y - p.y) < 130) m.hp -= 55; });
          if (turret.hp > 0 && Math.hypot(turret.x - p.x, turret.y - p.y) < 130) turret.hp -= 55;
          if (Math.hypot(eNexus.x - p.x, eNexus.y - p.y) < 130) eNexus.hp -= 55;
        }
        if (A.keys.KeyQ && p.hp < p.max && p.hcd <= 0) { p.hcd = 8; p.hp = Math.min(p.max, p.hp + 45); }
        minions.forEach(function (m) {
          m.cd -= dt;
          var tgt = m.ally ? nearest(minions.filter(function (o) { return !o.ally; }).concat([eNexus]), m.x, m.y, 260) : nearest(minions.filter(function (o) { return o.ally; }).concat([p, nexus]), m.x, m.y, 260);
          if (tgt) {
            var d = Math.hypot(tgt.x - m.x, tgt.y - m.y);
            if (d > 60) { var a = Math.atan2(tgt.y - m.y, tgt.x - m.x); m.x += Math.cos(a) * 80 * dt; m.y += Math.sin(a) * 80 * dt; }
            if (d < 130 && m.cd <= 0) { m.cd = 1.2; bullets.push({ x: m.x, y: m.y, vx: (tgt.x - m.x) / 240, vy: (tgt.y - m.y) / 240, col: m.ally ? '#93c5fd' : '#fca5a5', life: 2, owner: m.ally ? 'aa' : 'ea' }); }
          }
        });
        if (turret.hp > 0 && Math.hypot(turret.x - p.x, turret.y - p.y) < turret.range && p.cd <= 0) {
          p.cd = 0.75; shootAt(bullets, turret, p, 380, '#fb7185', 't');
        }
        for (var i = minions.length - 1; i >= 0; i--) if (minions[i].hp <= 0) minions.splice(i, 1);
        updateBullets(pbul, dt, 1, function (b) {
          for (var j = 0; j < minions.length; j++) if (!minions[j].ally && Math.hypot(b.x - minions[j].x, b.y - minions[j].y) < 16) { minions[j].hp -= 24; return true; }
          if (turret.hp > 0 && Math.hypot(b.x - turret.x, b.y - turret.y) < 30) { turret.hp -= 24; return true; }
          if (Math.hypot(b.x - eNexus.x, b.y - eNexus.y) < 44) { eNexus.hp -= 24; return true; }
          return false;
        });
        updateBullets(bullets, dt, 1, function (b) {
          if (b.owner === 'ea') {
            for (var j = 0; j < minions.length; j++) if (minions[j].ally && Math.hypot(b.x - minions[j].x, b.y - minions[j].y) < 16) { minions[j].hp -= 12; return true; }
            if (Math.hypot(b.x - p.x, b.y - p.y) < 16) { p.hp -= 9; return true; }
          } else if (b.owner === 't') {
            if (Math.hypot(b.x - p.x, b.y - p.y) < 16) { p.hp -= 16; return true; }
          } else if (b.owner === 'aa') {
            for (var k = 0; k < minions.length; k++) if (!minions[k].ally && Math.hypot(b.x - minions[k].x, b.y - minions[k].y) < 16) { minions[k].hp -= 12; return true; }
            if (turret.hp > 0 && Math.hypot(b.x - turret.x, b.y - turret.y) < 30) { turret.hp -= 12; return true; }
            if (Math.hypot(b.x - eNexus.x, b.y - eNexus.y) < 44) { eNexus.hp -= 12; return true; }
          }
          return false;
        });
        if (eNexus.hp <= 0) done = 'VICTORY — ENEMY NEXUS DESTROYED';
        if (p.hp <= 0) { done = 'DEFEAT — PRESS SPACE'; p.hp = 1; }
      },
      d: function (c) {
        rect(c, 0, 0, W, H, '#15213f');
        rect(c, 0, 250, W, 100, '#27375f');
        line(c, 0, 250, W, 250, '#4f6bb3', 3); line(c, 0, 350, W, 350, '#4f6bb3', 3);
        circ(c, nexus.x, nexus.y, 38, '#3b82f6'); txt(c, 'NEXUS', nexus.x, nexus.y, 11, '#dbeafe', 'center');
        circ(c, eNexus.x, eNexus.y, 40, eNexus.hp > 0 ? '#ef4444' : '#52525b'); txt(c, 'NEXUS', eNexus.x, eNexus.y, 11, '#fee2e2', 'center');
        if (turret.hp > 0) { rect(c, turret.x - 18, turret.y - 30, 36, 60, '#b91c1c'); rect(c, turret.x - 24, turret.y - 40, 48, 16, '#ef4444'); bar(c, turret.x - 26, turret.y - 54, 52, 5, turret.hp / 220, '#f87171'); }
        minions.forEach(function (m) { circ(c, m.x, m.y, 9, m.ally ? '#60a5fa' : '#f87171'); });
        drawBullets(c, bullets, 4); drawBullets(c, pbul, 5);
        circ(c, p.x, p.y, 16, '#fbbf24'); ring(c, p.x, p.y, 26, 'rgba(251,191,36,.35)', 2);
        bar(c, p.x - 26, p.y - 34, 52, 5, p.hp / p.max, '#34d399');
        bar(c, 18, 20, 240, 12, p.hp / p.max, '#34d399'); txt(c, 'CHAMPION ' + Math.round(p.hp) + '/' + p.max, 18, 44, 12, '#c4b5fd');
        bar(c, W - 258, 20, 240, 12, eNexus.hp / 500, '#f87171'); txt(c, 'ENEMY NEXUS', W - 258, 44, 12, '#fca5a5');
        txt(c, 'E burst/heal (' + (p.qcd > 0 ? p.qcd.toFixed(1) : 'ready') + ') · Q heal over time', W / 2, 576, 12, '#b9a3ea', 'center');
        if (done) banner(c, done, 'Press Space to queue again');
      }
    };
  });

  def('zelda-botw', 'Zelda: Breath of the Wild', 'WASD move · Space sword · E activate shrine · explore Hyrule', function (A) {
    var p = { x: 480, y: 320, hp: 100, swordCd: 0, shrines: 0 }, enemies = [], items = [], trees = [], shrines = [], done = '';
    for (var i = 0; i < 26; i++) trees.push({ x: rnd(40, 920), y: rnd(60, 540) });
    for (var s = 0; s < 3; s++) shrines.push({ x: [160, 790, 480][s], y: [120, 150, 520][s], on: 0 });
    for (var e = 0; e < 6; e++) enemies.push({ x: rnd(80, 880), y: rnd(80, 520), hp: 40, cd: rnd(0.5, 1.5), vx: rnd(-1, 1), vy: rnd(-1, 1) });
    for (var it = 0; it < 8; it++) items.push({ x: rnd(60, 900), y: rnd(60, 540) });
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; p.hp = 100; p.shrines = 0; shrines.forEach(function (s) { s.on = 0; }); enemies = enemies.concat([]); } return; }
        p.swordCd -= dt;
        var ax = A.axis();
        p.x = clamp(p.x + ax.x * 190 * dt, 18, W - 18); p.y = clamp(p.y + ax.y * 190 * dt, 18, H - 18);
        if (A.actHit() && p.swordCd <= 0) {
          p.swordCd = 0.35;
          enemies.forEach(function (en) { if (Math.hypot(en.x - p.x, en.y - p.y) < 92) en.hp -= 22; });
        }
        enemies.forEach(function (en) {
          en.cd -= dt;
          var d = Math.hypot(en.x - p.x, en.y - p.y);
          if (d < 330) { var a = Math.atan2(p.y - en.y, p.x - en.x); en.x += Math.cos(a) * 70 * dt; en.y += Math.sin(a) * 70 * dt; if (d < 34 && en.cd <= 0) { en.cd = 1; p.hp -= 8; } }
          else { en.x += en.vx * 40 * dt; en.y += en.vy * 40 * dt; if (en.x < 30 || en.x > W - 30) en.vx *= -1; if (en.y < 30 || en.y > H - 30) en.vy *= -1; }
        });
        enemies = enemies.filter(function (en) { return en.hp > 0; });
        items = items.filter(function (it) { if (Math.hypot(it.x - p.x, it.y - p.y) < 24) { p.hp = Math.min(100, p.hp + 15); return false; } return true; });
        shrines.forEach(function (s) { if (!s.on && Math.hypot(s.x - p.x, s.y - p.y) < 44 && A.special()) { s.on = 1; p.shrines++; } });
        if (p.shrines >= 3) done = 'ALL SHRINES AWAKENED — HYRULE IS SAFE';
        if (p.hp <= 0) { done = 'LINK FELL — PRESS SPACE'; p.hp = 100; }
      },
      d: function (c) {
        var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#163b2b'); g.addColorStop(1, '#0c2418'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (var i = 0; i < 30; i++) rect(c, (i * 131) % W, (i * 71) % H, 3, 3, 'rgba(190,242,100,.3)');
        trees.forEach(function (t) { circ(c, t.x, t.y, 13, '#166534'); circ(c, t.x - 4, t.y - 4, 8, '#22c55e'); });
        shrines.forEach(function (s) { rect(c, s.x - 18, s.y - 22, 36, 44, s.on ? '#38bdf8' : '#475569'); ring(c, s.x, s.y, 26, s.on ? '#7dd3fc' : 'rgba(196,181,253,.4)', 2); });
        items.forEach(function (it) { circ(c, it.x, it.y, 8, '#f87171'); rect(c, it.x - 1, it.y - 10, 2, 5, '#78350f'); });
        enemies.forEach(function (en) { circ(c, en.x, en.y, 13, '#a855f7'); circ(c, en.x - 4, en.y - 3, 3, '#fde047'); bar(c, en.x - 16, en.y - 22, 32, 3, en.hp / 40, '#e9d5ff'); });
        circ(c, p.x, p.y, 14, '#22c55e'); circ(c, p.x, p.y, 7, '#fde68a');
        bar(c, p.x - 22, p.y - 30, 44, 5, p.hp / 100, '#f87171');
        txt(c, 'HEARTS ' + Math.max(0, Math.round(p.hp)) + '   SHRINES ' + p.shrines + '/3', 18, 24, 14, '#e9d5ff');
        txt(c, 'Stand on a shrine and hold E', W / 2, 24, 13, '#c4b5fd', 'center');
        if (done) banner(c, done, 'Press Space to wake up again');
      }
    };
  });

  def('mario-kart-8', 'Mario Kart 8 Deluxe', 'A/D steer · Space boost · W/S speed · finish 3 laps first', function (A) {
    var p = { x: 0, speed: 0.42, lap: 1, place: 4, boost: 0, coin: 0 }, rivals = [], items = [], t = 0, done = '', road = 0;
    for (var i = 0; i < 5; i++) rivals.push({ x: rnd(-1, 1) * 160, z: rnd(0.15, 0.95), speed: rnd(0.3, 0.4), col: ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6'][i] });
    var cw = W / 2, keyQ = 0;
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; p.lap = 1; p.x = 0; p.place = 4; p.speed = 0.42; rivals.forEach(function (r) { r.z = rnd(0.15, 0.95); }); } return; }
        t += dt;
        if (A.actHit() && p.boost <= 0) p.boost = 1.4;
        p.boost = Math.max(0, p.boost - dt);
        p.speed = clamp(p.speed + (A.down('KeyW') || A.down('ArrowUp') ? 0.25 : 0) * dt - (A.down('KeyS') || A.down('ArrowDown') ? 0.3 : 0) * dt, 0.25, 1.4) + (p.boost > 0 ? 0.6 : 0);
        p.x = clamp(p.x + A.axis().x * 260 * dt, -1, 1);
        road += p.speed * dt * 260;
        rivals.forEach(function (r) {
          r.z -= r.speed * dt * 0.35;
          if (r.z < 0.05) { r.z = 1; r.x = rnd(-1, 1) * 150; }
          r.speed = 0.32 + 0.06 * Math.sin(t + r.z * 5);
          if (r.z < 1 && Math.abs(r.x - p.x) < 46) { p.speed *= 0.86; r.x += r.x > p.x ? 30 : -30; }
          if (Math.sin(t * 0.6 + r.z * 8) > 0.996) items.push({ x: r.x, z: r.z });
        });
        items = items.filter(function (it) { it.z -= 0.4 * dt; if (it.z < 0.1 && Math.abs(it.x - p.x) < 50) { p.coin++; p.boost = Math.max(p.boost, 0.6); return false; } return it.z > 0.04; });
        p.lap = 1 + Math.floor(road / 1900);
        p.place = 1 + rivals.filter(function (r) { return r.z < 0.92 && (r.speed * 2 + r.z) > (p.speed * 2 + 0.5); }).length;
        if (p.lap > 3) done = 'RACE FINISHED — POSITION ' + p.place;
      },
      d: function (c) {
        var sky = c.createLinearGradient(0, 0, 0, 240); sky.addColorStop(0, '#2e1065'); sky.addColorStop(1, '#7c3aed'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
        rect(c, 0, 240, W, H - 240, '#1a0f37');
        for (var i = 0; i < 12; i++) { var hx = ((i * 173 - road * 0.12) % W + W) % W; rect(c, hx, 120 + (i % 3) * 34, 90, 58, i % 2 ? '#4c1d95' : '#5b21b6'); rect(c, hx + 20, 132 + (i % 3) * 34, 20, 18, '#fde68a'); }
        var horizon = 250, cx = W / 2;
        var roadTop = 120, roadBottom = 470;
        c.fillStyle = '#3b2568'; c.beginPath(); c.moveTo(cx - roadTop, horizon); c.lineTo(cx + roadTop, horizon); c.lineTo(cx + roadBottom, H); c.lineTo(cx - roadBottom, H); c.closePath(); c.fill();
        for (var k = 0; k < 16; k++) {
          var zz = ((k / 16) + (road / 1400) % (1 / 16) * 16) % 1; if (zz < 0.06) continue;
          var z1 = zz, z2 = Math.min(1, zz + 0.035);
          var y1 = horizon + Math.pow(z1, 2.1) * (H - horizon), y2 = horizon + Math.pow(z2, 2.1) * (H - horizon);
          var w1 = roadTop + (roadBottom - roadTop) * z1, w2 = roadTop + (roadBottom - roadTop) * z2;
          rect(c, cx - w1, y1, w1 * 2, y2 - y1 + 1, k % 2 ? '#f5d0fe' : '#c084fc');
        }
        c.save(); c.beginPath(); c.moveTo(cx - roadTop, horizon); c.lineTo(cx + roadTop, horizon); c.lineTo(cx + roadBottom, H); c.lineTo(cx - roadBottom, H); c.closePath(); c.clip();
        for (var s = 0; s < 16; s++) {
          var z = ((s / 16) + (road / 1400)) % 1; var y = horizon + Math.pow(z, 2.1) * (H - horizon);
          var w = (roadTop + (roadBottom - roadTop) * z) * 2;
          rect(c, cx - w * 0.5, y, w, Math.max(2, 6 * z), 'rgba(233,213,255,.35)');
        }
        rivals.forEach(function (r) {
          var z = clamp(r.z, 0.08, 1); var y = horizon + Math.pow(z, 2.1) * (H - horizon);
          var w = (roadTop + (roadBottom - roadTop) * z); var px = cx + (r.x / 190) * w;
          var sz = 10 + z * 44; rect(c, px - sz * 0.5, y - sz * 0.8, sz, sz * 0.7, r.col); circ(c, px, y - sz * 0.9, sz * 0.26, '#fde68a');
        });
        items.forEach(function (it) { var z = clamp(it.z, 0.08, 1); var y = horizon + Math.pow(z, 2.1) * (H - horizon); var w = (roadTop + (roadBottom - roadTop) * z); circ(c, cx + (it.x / 190) * w, y, 5 + z * 10, 'rgba(250,204,21,.8)'); });
        c.restore();
        var szp = 86; var pxp = cx + (p.x / 1.1) * (roadBottom * 0.82);
        rect(c, pxp - szp * 0.5, H - 152, szp, 58, '#f43f5e'); rect(c, pxp - szp * 0.34, H - 178, szp * 0.68, 34, '#fb7185'); circ(c, pxp, H - 190, 20, '#fde68a');
        rect(c, pxp - szp * 0.56, H - 106, 18, 30, '#1e1b4b'); rect(c, pxp + szp * 0.56 - 18, H - 106, 18, 30, '#1e1b4b');
        txt(c, 'LAP ' + Math.min(3, p.lap) + '/3   POS ' + p.place + '/6   COINS ' + p.coin, 18, 24, 15, '#e9d5ff');
        if (p.boost > 0) txt(c, 'BOOST!', W / 2, 56, 20, '#fde047', 'center');
        if (done) banner(c, done, 'Press Space to race again');
      }
    };
  });

  def('astro-bot', 'Astro Bot', 'A/D move · Space jump (twice) · E punch · rescue the bots', function (A) {
    var p = { x: 80, y: 460, vx: 0, vy: 0, ground: 1, jumps: 0, bots: 0, hp: 3 }, plats = [], bots = [], foes = [], goal = { x: 880, y: 440 }, done = '', checkpoint = 80;
    function reset() { p.x = checkpoint; p.y = 420; p.vx = p.vy = 0; }
    reset();
    plats = [{ x: 0, y: 500, w: 200, h: 100 }, { x: 250, y: 450, w: 120, h: 14 }, { x: 420, y: 380, w: 120, h: 14 }, { x: 590, y: 310, w: 100, h: 14 }, { x: 740, y: 470, w: 220, h: 130 }, { x: 320, y: 250, w: 120, h: 14 }, { x: 520, y: 200, w: 100, h: 14 }];
    for (var i = 0; i < 7; i++) bots.push({ x: [300, 470, 630, 780, 370, 560, 820][i], y: [420, 350, 280, 420, 220, 170, 400][i], got: 0 });
    for (var f = 0; f < 3; f++) foes.push({ x: 430 + f * 180, y: 340 - f * 40, hp: 2, dir: f % 2 ? 1 : -1, base: 430 + f * 180 });
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; p.bots = 0; p.hp = 3; checkpoint = 80; reset(); bots.forEach(function (b) { b.got = 0; }); foes.forEach(function (fo) { fo.hp = 2; }); } return; }
        var ax = A.axis();
        p.vx = ax.x * 235;
        p.x = clamp(p.x + p.vx * dt, 14, W - 14);
        p.vy += 1250 * dt;
        var oldY = p.y; p.y += p.vy * dt; var wasGround = p.ground; p.ground = 0;
        plats.forEach(function (pl) {
          if (p.vy >= 0 && p.x + 12 > pl.x && p.x - 12 < pl.x + pl.w && oldY + 16 <= pl.y + 2 && p.y + 16 >= pl.y) { p.y = pl.y - 16; p.vy = 0; p.ground = 1; }
        });
        if (p.ground) { p.jumps = 0; if (p.x > checkpoint) checkpoint = p.x; }
        if (A.actHit() && p.jumps < 2) { p.vy = p.jumps === 0 ? -540 : -460; p.jumps++; }
        if (p.y > H + 40) { p.hp--; reset(); if (p.hp <= 0) { done = 'NO BOTS LEFT — PRESS SPACE'; } }
        if (A.special()) foes.forEach(function (fo) { if (Math.abs(fo.x - p.x) < 70 && Math.abs(fo.y - p.y) < 80) { fo.hp -= dt * 3; } });
        foes.forEach(function (fo) { fo.x += fo.dir * 60 * dt; if (Math.abs(fo.x - fo.base) > 90) fo.dir *= -1; if (fo.hp > 0 && Math.hypot(fo.x - p.x, fo.y - p.y) < 30) { p.hp -= dt * 0.9; if (p.hp <= 0) { done = 'ASTRO IS DOWN — PRESS SPACE'; } } });
        bots.forEach(function (b) { if (!b.got && Math.hypot(b.x - p.x, b.y - p.y) < 28) { b.got = 1; p.bots++; } });
        if (Math.abs(p.x - goal.x) < 34 && p.y > 360) done = 'SHIP LAUNCHED — ' + p.bots + '/7 BOTS RESCUED';
      },
      d: function (c) {
        var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a0a3a'); g.addColorStop(1, '#4c1d95'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (var s = 0; s < 30; s++) circ(c, (s * 157) % W, (s * 83) % 260, 1.6, 'rgba(255,255,255,.55)');
        plats.forEach(function (pl) { rect(c, pl.x, pl.y, pl.w, pl.h, '#312e81'); rect(c, pl.x, pl.y, pl.w, 5, '#818cf8'); });
        bots.forEach(function (b) { if (b.got) return; circ(c, b.x, b.y, 8, '#f0abfc'); circ(c, b.x - 3, b.y - 2, 2, '#1e1b4b'); circ(c, b.x + 3, b.y - 2, 2, '#1e1b4b'); rect(c, b.x - 6, b.y - 14, 12, 4, '#c084fc'); });
        foes.forEach(function (fo) { if (fo.hp <= 0) return; rect(c, fo.x - 12, fo.y - 12, 24, 22, '#ef4444'); circ(c, fo.x - 4, fo.y - 4, 3, '#fde68a'); circ(c, fo.x + 4, fo.y - 4, 3, '#fde68a'); });
        rect(c, goal.x - 22, goal.y - 30, 44, 34, '#a5b4fc'); circ(c, goal.x, goal.y, 18, '#c4b5fd'); rect(c, goal.x - 4, goal.y + 20, 8, 22, '#a5b4fc');
        rect(c, p.x - 10, p.y - 14, 20, 30, '#e2e8f0'); rect(c, p.x - 8, p.y - 20, 16, 12, '#f8fafc'); circ(c, p.x - 4, p.y - 15, 2.4, '#0f172a'); circ(c, p.x + 4, p.y - 15, 2.4, '#0f172a'); rect(c, p.x - 12, p.y - 4, 24, 5, '#0ea5e9');
        txt(c, 'BOTS ' + p.bots + '/7   HP ' + Math.max(0, Math.ceil(p.hp)), 18, 24, 14, '#e9d5ff');
        if (done) banner(c, done, 'Press Space to fly again');
      }
    };
  });

  /* ===================== CHROMEBOOK: SANDBOX & SURVIVAL ===================== */
  function sideGrid(cols, rows, tile, heights, palette) {
    var g = [];
    for (var y = 0; y < rows; y++) { g[y] = []; for (var x = 0; x < cols; x++) g[y][x] = y >= heights[x] ? (y === heights[x] ? palette.grass : (y < heights[x] + 3 ? palette.dirt : (Math.random() < 0.09 ? palette.coal : Math.random() < 0.05 ? palette.iron : Math.random() < 0.018 ? palette.gem : palette.stone))) : 0; }
    return g;
  }
  function sideSolid(grid, tile, px, py) {
    var cx = Math.floor(px / tile), cy = Math.floor(py / tile);
    if (cx < 0 || cy < 0 || cy >= grid.length || cx >= grid[0].length) return cx < 0 || cx >= grid[0].length || cy >= grid.length;
    return !!grid[cy][cx];
  }
  function sideMove(p, grid, tile, dt, jump, speed) {
    var ax = jump.ax || 0;
    p.vx = ax * (speed || 170);
    p.x += p.vx * dt;
    var hw = 10, hh = 28;
    if (sideSolid(grid, tile, p.x + hw, p.y - hh + 2) || sideSolid(grid, tile, p.x + hw, p.y - 2)) p.x -= hw;
    if (sideSolid(grid, tile, p.x - hw, p.y - hh + 2) || sideSolid(grid, tile, p.x - hw, p.y - 2)) p.x += hw;
    p.vy += 1400 * dt;
    p.y += p.vy * dt;
    p.ground = 0;
    if (p.vy >= 0 && sideSolid(grid, tile, p.x, p.y)) {
      p.y = Math.floor(p.y / tile) * tile; p.vy = 0; p.ground = 1;
    } else if (p.vy < 0 && sideSolid(grid, tile, p.x, p.y - hh)) {
      p.y = (Math.floor((p.y - hh) / tile) + 1) * tile + hh; p.vy = 0;
    }
    if (jump.jump && p.ground) p.vy = -470;
    p.x = clamp(p.x, 14, grid[0].length * tile - 14);
    if (p.y > grid.length * tile + 200) { p.y = 60; p.vy = 0; }
  }
  function removeBlock(grid, tile, px, py) {
    var cx = Math.floor(px / tile), cy = Math.floor(py / tile);
    if (cy < 0 || cy >= grid.length || cx < 0 || cx >= grid[0].length) return 0;
    var b = grid[cy][cx]; if (!b) return 0;
    grid[cy][cx] = 0; return b;
  }

  def('minecraft-bedrock', 'Minecraft: Bedrock Edition', 'A/D move · Space jump · E mine blocks · collect iron and diamonds', function (A) {
    var T = 24, cols = 40, rows = 20, heights = [], pal = { grass: 1, dirt: 2, stone: 3, coal: 4, iron: 5, gem: 6 };
    for (var x = 0; x < cols; x++) heights.push(9 + Math.round(Math.sin(x / 3) * 2 + Math.cos(x / 7) * 2));
    var grid = sideGrid(cols, rows, T, heights, pal);
    var p = { x: 480, y: 0, vx: 0, vy: 0, face: 1 }, inv = { coal: 0, iron: 0, gem: 0 }, mine = 0, target = null, done = '';
    p.y = heights[Math.floor(p.x / T)] * T;
    function blockAt(cx, cy) { if (cy < 0 || cy >= rows || cx < 0 || cx >= cols) return 0; return grid[cy][cx]; }
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; heights = []; for (var i = 0; i < cols; i++) heights.push(9 + Math.round(Math.sin(i / 3) * 2 + Math.cos(i / 7) * 2)); grid = sideGrid(cols, rows, T, heights, pal); p.x = 480; p.y = heights[20] * T; inv = { coal: 0, iron: 0, gem: 0 }; } return; }
        var ax = A.axis(); if (ax.x) p.face = ax.x;
        sideMove(p, grid, T, dt, { ax: ax.x, jump: A.actHit() && p.ground }, 165);
        var fx = p.x + p.face * 22, fy = p.y - 14;
        var cx = Math.floor(fx / T), cy = Math.floor(fy / T);
        if (!blockAt(cx, cy)) { cy = Math.floor((p.y + 6) / T); }
        target = { x: cx, y: cy, b: blockAt(cx, cy) };
        if (target.b && A.special()) {
          mine += dt;
          if (mine > (target.b === pal.gem ? 0.9 : target.b === pal.iron ? 0.6 : 0.3)) {
            mine = 0;
            var got = removeBlock(grid, T, cx * T + 4, cy * T + 4);
            if (got === pal.gem) inv.gem++; else if (got === pal.iron) inv.iron++; else if (got === pal.coal) inv.coal++;
          }
        } else mine = Math.max(0, mine - dt * 1.5);
        if (inv.gem >= 6 && inv.iron >= 4) done = 'MINED ' + inv.gem + ' DIAMONDS + ' + inv.iron + ' IRON';
      },
      d: function (c) {
        var sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#3b1c7a'); sky.addColorStop(1, '#7c3aed'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
        circ(c, 820, 78, 34, 'rgba(253,224,71,.85)');
        var cols2 = ['#8b5cf6', '#a78bfa'];
        for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
          var b = grid[y][x]; if (!b) continue;
          var px = x * T, py = y * T + 120, col = b === pal.grass ? '#22c55e' : b === pal.dirt ? '#7c4a1e' : b === pal.stone ? '#64748b' : b === pal.coal ? '#334155' : b === pal.iron ? '#cbd5e1' : '#67e8f9';
          rect(c, px, py, T, T, col);
          if (b === pal.grass) rect(c, px, py, T, 6, '#86efac');
          if (b === pal.coal || b === pal.iron || b === pal.gem) circ(c, px + 12, py + 12, 5, b === pal.coal ? '#0f172a' : b === pal.iron ? '#f8fafc' : '#a5f3fc');
          rect(c, px, py, T, T, 'rgba(0,0,0,.06)');
        }
        if (target && target.b) { c.strokeStyle = '#fde047'; c.lineWidth = 2; c.strokeRect(target.x * T + 1, target.y * T + 121, T - 2, T - 2); if (mine > 0) bar(c, target.x * T, target.y * T + 114, T, 4, mine / 0.9, '#fde047'); }
        rect(c, p.x - 10, p.y - 28 + 120, 20, 28, '#38bdf8'); rect(c, p.x - 8, p.y - 34 + 120, 16, 10, '#fde68a'); rect(c, p.x + p.face * 11 - 2, p.y - 20 + 120, 6, 4, '#0ea5e9');
        txt(c, 'Coal ' + inv.coal + '  Iron ' + inv.iron + '/4  Diamonds ' + inv.gem + '/6', 18, 24, 15, '#f5f3ff');
        txt(c, 'Bedrock style · hold E on the glowing block to mine', W / 2, 500 + 82, 13, '#ddd6fe', 'center');
        if (done) banner(c, done, 'Press Space to mine a new world');
      }
    };
  });

  def('terraria', 'Terraria', 'A/D move · Space jump & slash · E place torch · survive the night and mine gold', function (A) {
    var T = 24, cols = 40, rows = 20, heights = [], pal = { grass: 1, dirt: 2, stone: 3, coal: 4, iron: 5, gem: 7 };
    for (var x = 0; x < cols; x++) heights.push(11 + Math.round(Math.sin(x / 4) * 2 + Math.cos(x / 5) * 1.5));
    var grid = sideGrid(cols, rows, T, heights, pal);
    var p = { x: 300, y: 0, vx: 0, vy: 0, hp: 100, face: 1, hitCd: 0 }, zombies = [], gold = 0, night = 0, t = 0, slot = 7, torches = [], done = '';
    p.y = heights[Math.floor(p.x / T)] * T;
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; heights = []; for (var i = 0; i < cols; i++) heights.push(11 + Math.round(Math.sin(i / 4) * 2 + Math.cos(i / 5) * 1.5)); grid = sideGrid(cols, rows, T, heights, pal); p.x = 300; p.y = heights[12] * T; p.hp = 100; zombies = []; gold = 0; t = 0; } return; }
        t += dt; night = Math.floor(t / 30) % 2;
        var ax = A.axis(); if (ax.x) p.face = ax.x;
        sideMove(p, grid, T, dt, { ax: ax.x, jump: A.actHit() && p.ground }, 175);
        p.hitCd -= dt;
        if (A.actHit() && p.hitCd <= 0) { p.hitCd = 0.4; zombies.forEach(function (z) { if (Math.hypot(z.x - p.x, z.y - p.y) < 76) z.hp -= 24; }); }
        if (night && zombies.length < 3 && Math.random() < dt * 1.4) zombies.push({ x: p.x + (Math.random() < 0.5 ? -1 : 1) * 220, y: p.y - 10, hp: 40, cd: 0 });
        zombies.forEach(function (z) {
          z.cd -= dt;
          z.x += Math.sign(p.x - z.x) * 62 * dt;
          z.y += Math.sign(p.y - z.y) * 40 * dt;
          if (Math.hypot(z.x - p.x, z.y - p.y) < 26 && z.cd <= 0) { z.cd = 1; p.hp -= 10; }
        });
        zombies = zombies.filter(function (z) { return z.hp > 0 && z.x > -80 && z.x < W + 80; });
        var tx = Math.floor((p.x + p.face * 24) / T), ty = Math.floor((p.y + 4) / T);
        if (!night && A.special()) {
          var b = grid[ty] && grid[ty][tx];
          if (b === pal.gem && Math.hypot(tx * T + 12 - p.x, ty * T + 12 - p.y) < 60) { grid[ty][tx] = 0; gold++; }
        }
        if (p.hp <= 0) done = 'YOU FELL TO THE HORDE — PRESS SPACE';
        if (gold >= 5) done = 'GOLD ' + gold + '/5 — TERRARIA MASTERED';
      },
      d: function (c) {
        var g = c.createLinearGradient(0, 0, 0, H);
        if (night) { g.addColorStop(0, '#1e1b4b'); g.addColorStop(1, '#4c1d95'); } else { g.addColorStop(0, '#3b82f6'); g.addColorStop(1, '#a78bfa'); }
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        if (night) circ(c, 800, 84, 30, '#e9d5ff'); else circ(c, 800, 84, 36, '#fde047');
        for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
          var b = grid[y][x]; if (!b) continue;
          var col = b === pal.grass ? '#16a34a' : b === pal.dirt ? '#78350f' : b === pal.stone ? '#57534e' : b === pal.coal ? '#3f3f46' : b === pal.iron ? '#d6d3d1' : '#fbbf24';
          rect(c, x * T, y * T + 120, T, T, col);
          if (b === pal.grass) rect(c, x * T, y * T + 120, T, 5, '#4ade80');
          if (b === pal.gem) circ(c, x * T + 12, y * T + 132, 6, '#fde047');
        }
        zombies.forEach(function (z) { rect(c, z.x - 9, z.y - 26, 18, 26, '#4ade80'); circ(c, z.x, z.y - 32, 9, '#86efac'); rect(c, z.x - 5, z.y - 34, 3, 3, '#0f172a'); rect(c, z.x + 2, z.y - 34, 3, 3, '#0f172a'); normBar(c, z.x, z.y - 46, z.hp / 40); });
        rect(c, p.x - 10, p.y - 28 + 120, 20, 28, '#a855f7'); rect(c, p.x - 8, p.y - 34 + 120, 16, 10, '#fde68a'); rect(c, p.x + p.face * 14 - 2, p.y - 18 + 120, 16, 4, '#e9d5ff');
        bar(c, 18, 20, 220, 10, p.hp / 100, '#f87171'); txt(c, 'HP ' + Math.max(0, Math.round(p.hp)) + (night ? '  NIGHT' : '  DAY') + '  GOLD ' + gold + '/5', 18, 42, 13, '#f5f3ff');
        if (done) banner(c, done, 'Press Space to explore again');
      }
    };
  });
  function normBar(c, x, y, p) { bar(c, x - 16, y, 32, 3, p, '#fca5a5'); }

  def('stardew', 'Stardew Valley', 'WASD move · Space use tool · E sleep · earn 500g from your farm', function (A) {
    var cell = 56, ox = 40, oy = 80, cols = 11, rows = 8;
    var tiles = [], p = { x: ox + 5 * cell + 28, y: oy + 5 * cell + 28 }, seeds = 12, gold = 0, energy = 100, day = 1, sel = { x: 5, y: 5 }, done = '', flash = '';
    for (var y = 0; y < rows; y++) { tiles[y] = []; for (var x = 0; x < cols; x++) tiles[y][x] = { s: 0, crop: 0 }; }
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; gold = 0; seeds = 12; energy = 100; day = 1; for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) tiles[y][x] = { s: 0, crop: 0 }; } return; }
        var ax = A.axis();
        p.x = clamp(p.x + ax.x * 190 * dt, ox + 16, ox + cols * cell - 16);
        p.y = clamp(p.y + ax.y * 190 * dt, oy + 16, oy + rows * cell - 16);
        sel.x = clamp(Math.floor((p.x - ox) / cell), 0, cols - 1); sel.y = clamp(Math.floor((p.y - oy) / cell), 0, rows - 1);
        flash = '';
        if (A.actHit()) {
          var t = tiles[sel.y][sel.x];
          if (energy < 2) flash = 'Too tired — press E to sleep';
          else if (t.s === 0) { t.s = 1; energy -= 2; flash = 'Soil tilled'; }
          else if (t.s === 1) { if (seeds > 0) { t.s = 2; t.crop = 0; seeds--; energy -= 2; flash = 'Seeds planted'; } else flash = 'No seeds — harvest or sleep'; }
          else if (t.s === 2) { t.s = 3; energy -= 2; flash = 'Watered'; }
          else if (t.s === 3) { flash = 'Already watered'; }
          else if (t.s === 4) { t.s = 0; gold += 60; seeds += 1; energy -= 2; flash = 'Harvested +60g'; }
        }
        if (A.special()) {
          if (energy < 25) { day++; energy = 100; for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) { var tt = tiles[y][x]; if (tt.s === 3) { tt.s = 4; } else if (tt.s === 2) tt.s = 1; } flash = 'You slept. Day ' + day; }
          else flash = 'Not sleepy yet';
        }
        if (gold >= 500) done = 'FARM SAVED — ' + gold + 'g IN ' + day + ' DAYS';
      },
      d: function (c) {
        var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b1b57'); g.addColorStop(1, '#1a1038'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        rect(c, ox - 8, oy - 8, cols * cell + 16, rows * cell + 16, '#4c1d95');
        for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
          var t = tiles[y][x], px = ox + x * cell, py = oy + y * cell, col = t.s === 0 ? '#6d28d9' : t.s === 3 ? '#92400e' : '#a16207';
          rect(c, px + 2, py + 2, cell - 4, cell - 4, col);
          if (t.s === 2) circ(c, px + 28, py + 30, 7, '#84cc16');
          if (t.s === 4) { circ(c, px + 22, py + 28, 8, '#fbbf24'); circ(c, px + 34, py + 32, 8, '#f97316'); }
          if (x === sel.x && y === sel.y) { c.strokeStyle = '#fde047'; c.lineWidth = 2; c.strokeRect(px + 2, py + 2, cell - 4, cell - 4); }
        }
        rect(c, p.x - 10, p.y - 22, 20, 26, '#38bdf8'); rect(c, p.x - 9, p.y - 30, 18, 10, '#fde68a'); rect(c, p.x + axv(p, sel, ox, cell) * 12 - 2, p.y - 10, 10, 4, '#a16207');
        txt(c, 'Gold ' + gold + '/500   Seeds ' + seeds + '   Day ' + day, 18, 24, 15, '#f5f3ff');
        bar(c, 18, 44, 220, 8, energy / 100, '#34d399'); txt(c, 'Energy ' + Math.round(energy), 246, 48, 12, '#bbf7d0');
        if (flash) txt(c, flash, W / 2, 584, 14, '#fde68a', 'center');
        txt(c, 'Space: till / plant / water / harvest · E: sleep', W / 2, 24, 13, '#c4b5fd', 'center');
        if (done) banner(c, done, 'Press Space to start a new farm');
      }
    };
  });
  function axv(p, sel, ox, cell) { return (ox + sel.x * cell + 28) < p.x ? -1 : 1; }

  def('dead-cells', 'Dead Cells', 'A/D move · Space jump & slash · E roll · clear 3 rooms and the boss', function (A) {
    var room = 1, p = { x: 80, y: 440, vx: 0, vy: 0, hp: 100, inv: 0 }, plats = [], foes = [], cells = 0, done = '', door = null, msg = '';
    function makeRoom(n) {
      plats = [{ x: 0, y: 520, w: W, h: 80 }, { x: 180, y: 430, w: 140, h: 14 }, { x: 420, y: 360, w: 140, h: 14 }, { x: 660, y: 290, w: 160, h: 14 }, { x: 800, y: 450, w: 120, h: 14 }];
      foes = []; door = null;
      var count = n >= 3 ? 1 : 3 + n;
      for (var i = 0; i < count; i++) foes.push({ x: 280 + i * 160, y: 470 - (i % 2) * 60, hp: n >= 3 ? 260 : 50, max: n >= 3 ? 260 : 50, boss: n >= 3, cd: rnd(0.4, 1.2) });
      p.x = 80; p.y = 470;
    }
    makeRoom(1);
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; room = 1; p.hp = 100; cells = 0; makeRoom(1); } return; }
        var ax = A.axis();
        p.inv -= dt;
        p.vx = ax.x * 230; p.x = clamp(p.x + p.vx * dt, 14, W - 14);
        p.vy += 1350 * dt; var oy = p.y; p.y += p.vy * dt; var g = 0;
        plats.forEach(function (pl) { if (p.vy >= 0 && p.x + 12 > pl.x && p.x - 12 < pl.x + pl.w && oy + 18 <= pl.y + 2 && p.y + 18 >= pl.y) { p.y = pl.y - 18; p.vy = 0; g = 1; } });
        if (g && A.actHit()) {
          if (A.down('KeyS') || A.down('ArrowDown')) { p.y += 28; }
          p.vy = -520;
        }
        if (A.hit('KeyE') && p.inv <= 0) { p.inv = 0.4; var dir = ax.x || 1; p.x = clamp(p.x + dir * 130, 20, W - 20); p.roll = 0.2; }
        if (A.actHit()) {
          var tgt = nearest(foes, p.x, p.y, 85);
          if (tgt) { tgt.hp -= 26; msg = 'Slash!'; }
        }
        foes.forEach(function (f) {
          f.cd -= dt;
          var d = Math.hypot(f.x - p.x, f.y - p.y);
          if (d < 420) { f.x += Math.sign(p.x - f.x) * (f.boss ? 55 : 85) * dt; f.y += Math.sign(p.y - f.y) * 30 * dt; }
          if (d < 34 && f.cd <= 0 && p.inv <= 0) { p.hp -= f.boss ? 20 : 10; f.cd = 1.1; }
        });
        for (var i = foes.length - 1; i >= 0; i--) if (foes[i].hp <= 0) { cells += foes[i].boss ? 20 : 2; foes.splice(i, 1); }
        if (!foes.length) {
          if (!door) door = { x: W - 70, y: 420 };
          if (Math.abs(p.x - door.x) < 34 && Math.abs(p.y - door.y) < 60) {
            if (room >= 3) done = 'BOSS SLAIN — ' + cells + ' CELLS'; else { room++; makeRoom(room); msg = 'Room ' + room; }
          }
        }
        if (p.hp <= 0) { done = 'YOU DIED — PRESS SPACE'; }
      },
      d: function (c) {
        var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b1055'); g.addColorStop(1, '#120a26'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (var i = 0; i < 12; i++) rect(c, 60 + i * 76, 140 + (i % 3) * 60, 44, 90, 'rgba(139,92,246,.14)');
        plats.forEach(function (pl) { rect(c, pl.x, pl.y, pl.w, pl.h, '#3b1e6e'); rect(c, pl.x, pl.y, pl.w, 4, '#a855f7'); });
        if (door) { rect(c, door.x - 22, door.y - 70, 44, 90, 'rgba(52,211,153,.25)'); ring(c, door.x, door.y - 20, 24, '#34d399', 3); txt(c, 'NEXT', door.x, door.y - 80, 11, '#6ee7b7', 'center'); }
        foes.forEach(function (f) { circ(c, f.x, f.y, f.boss ? 30 : 15, f.boss ? '#ef4444' : '#f472b6'); circ(c, f.x - 6, f.y - 4, 3, '#fde68a'); circ(c, f.x + 6, f.y - 4, 3, '#fde68a'); bar(c, f.x - (f.boss ? 36 : 18), f.y - (f.boss ? 46 : 28), f.boss ? 72 : 36, 4, f.hp / f.max, '#fca5a5'); });
        rect(c, p.x - 9, p.y - 26, 18, 32, p.inv > 0 ? '#a5b4fc' : '#22d3ee'); rect(c, p.x - 7, p.y - 32, 14, 9, '#fde68a');
        bar(c, 18, 20, 220, 10, p.hp / 100, '#34d399'); txt(c, 'HP ' + Math.max(0, Math.round(p.hp)) + '  CELLS ' + cells + '  ROOM ' + room + '/3', 18, 44, 13, '#f5f3ff');
        if (msg) { txt(c, msg, W / 2, 576, 13, '#fde68a', 'center'); msg = ''; }
        if (done) banner(c, done, 'Press Space to start again');
      }
    };
  });

  def('among-us', 'Among Us', 'WASD move · hold Space to do tasks · E emergency · finish 5 tasks', function (A) {
    var rooms = [{ x: 120, y: 110, w: 200, h: 140, n: 'Reactor' }, { x: 640, y: 110, w: 210, h: 140, n: 'Admin' }, { x: 380, y: 270, w: 220, h: 150, n: 'Cafeteria' }, { x: 130, y: 400, w: 200, h: 140, n: 'Engine' }, { x: 650, y: 400, w: 200, h: 140, n: 'Shields' }];
    var p = { x: 490, y: 345, hp: 100 }, tasks = [], crew = [], imp = null, done = '', progress = 0, panic = 0, freeze = 0, message = 'Complete 5 tasks before the impostor gets you';
    rooms.forEach(function (r, i) { tasks.push({ x: r.x + r.w / 2, y: r.y + r.h / 2, done: 0, room: r }); });
    for (var i = 0; i < 4; i++) crew.push({ x: rnd(160, 800), y: rnd(140, 520), vx: rnd(-1, 1), vy: rnd(-1, 1), col: ['#f87171', '#60a5fa', '#34d399', '#fbbf24'][i], t: rnd(1, 3) });
    imp = { x: 820, y: 180, cd: 2.5 };
    var cam = { x: 490, y: 345 };
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; tasks.forEach(function (t) { t.done = 0; }); p.x = 490; p.y = 345; imp.x = 820; imp.y = 180; imp.cd = 2.5; panic = 0; } return; }
        if (panic > 0) { panic -= dt; if (panic <= 0) crew.push({ x: rnd(160, 800), y: rnd(140, 520), vx: rnd(-1, 1), vy: rnd(-1, 1), col: ['#f87171', '#60a5fa', '#34d399', '#fbbf24'][Math.floor(rnd(0, 4))], t: rnd(1, 3) }); return; }
        var ax = A.axis(); p.x = clamp(p.x + ax.x * 175 * dt, 30, W - 30); p.y = clamp(p.y + ax.y * 175 * dt, 30, H - 30);
        var near = nearest(tasks.filter(function (t) { return !t.done; }), p.x, p.y, 60);
        if (near && A.act()) { progress += dt; if (progress > 1.2) { progress = 0; near.done = 1; message = 'Task complete in ' + near.room.n; } }
        else progress = Math.max(0, progress - dt);
        crew.forEach(function (cr) {
          cr.t -= dt;
          if (cr.t <= 0) { cr.t = rnd(1.5, 3.5); cr.vx = rnd(-1, 1); cr.vy = rnd(-1, 1); }
          cr.x = clamp(cr.x + cr.vx * 60 * dt, 60, W - 60); cr.y = clamp(cr.y + cr.vy * 60 * dt, 80, H - 60);
        });
        if (freeze > 0) freeze -= dt;
        else {
          imp.cd -= dt;
          imp.x += Math.sign(p.x - imp.x) * 108 * dt; imp.y += Math.sign(p.y - imp.y) * 108 * dt;
          if (Math.hypot(imp.x - p.x, imp.y - p.y) < 70 && imp.cd <= 0) {
            imp.cd = 1.4; panic = 1.2;
            if (crew.length) { var idx = Math.floor(rnd(0, crew.length)); message = 'Body reported near ' + (crew[idx] ? 'the vents' : 'storage'); crew.splice(idx, 1); }
            else { p.hp -= 34; }
          }
        }
        if (A.specialHit() && freeze <= 0) { freeze = 3; message = 'Emergency meeting — impostor frozen'; }
        var total = tasks.filter(function (t) { return t.done; }).length;
        if (total >= 5) done = 'ALL TASKS DONE — CREWMATES WIN';
        if (p.hp <= 0) done = 'YOU WERE ELIMINATED';
      },
      d: function (c) {
        rect(c, 0, 0, W, H, '#1c1140');
        c.strokeStyle = '#4c2d94'; c.lineWidth = 4; c.strokeRect(40, 60, W - 80, H - 120);
        rooms.forEach(function (r) {
          rect(c, r.x, r.y, r.w, r.h, '#2e1b61'); c.strokeStyle = 'rgba(167,139,250,.45)'; c.lineWidth = 2; c.strokeRect(r.x, r.y, r.w, r.h);
          txt(c, r.n, r.x + r.w / 2, r.y + 16, 12, '#c4b5fd', 'center');
        });
        tasks.forEach(function (t) { if (t.done) return; rect(c, t.x - 16, t.y - 12, 32, 24, '#fbbf24'); rect(c, t.x - 6, t.y - 4, 12, 8, '#78350f'); });
        if (progress > 0) bar(c, p.x - 30, p.y - 36, 60, 5, progress / 1.2, '#34d399');
        crew.forEach(function (cr) { circ(c, cr.x, cr.y, 12, cr.col); rect(c, cr.x - 14, cr.y - 22, 10, 6, '#93c5fd'); });
        circ(c, imp.x, imp.y, 13, freeze > 0 ? '#a78bfa' : '#ef4444'); rect(c, imp.x - 15, imp.y - 24, 10, 6, '#ef4444');
        circ(c, p.x, p.y, 13, '#f8fafc'); rect(c, p.x - 10, p.y - 30, 20, 12, '#93c5fd'); txt(c, 'You', p.x, p.y + 24, 10, '#e9d5ff', 'center');
        txt(c, 'Tasks ' + tasks.filter(function (t) { return t.done; }).length + '/5   ' + Math.max(0, Math.round(p.hp)) + ' HP', 18, 24, 14, '#f5f3ff');
        txt(c, message, W / 2, 584, 13, '#fde68a', 'center');
        if (done) banner(c, done, 'Press Space to play again');
      }
    };
  });

  def('albion', 'Albion Online', 'WASD move · Space attack · E gather · craft a better sword and beat the boss', function (A) {
    var p = { x: 480, y: 300, hp: 140, atk: 14, tier: 1 }, nodes = [], mobs = [], boss = { x: 820, y: 140, hp: 320, cd: 1.5, alive: 0 }, wood = 0, ore = 0, done = '', msg = '', cd = 0, gather = 0;
    for (var i = 0; i < 9; i++) nodes.push({ x: [120, 300, 860, 140, 640, 700, 180, 520, 400][i], y: [120, 480, 480, 300, 110, 280, 500, 110, 120][i], kind: i % 2 ? 'ore' : 'wood', left: 4 });
    for (var m = 0; m < 5; m++) mobs.push({ x: rnd(100, 860), y: rnd(90, 520), hp: 42, cd: rnd(0.5, 1.4), vx: rnd(-1, 1), vy: rnd(-1, 1) });
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; p.hp = 140; p.atk = 14; p.tier = 1; wood = 0; ore = 0; mobs.forEach(function (mb) { mb.hp = 42; }); boss.alive = 0; boss.hp = 320; nodes.forEach(function (n) { n.left = 4; }); } return; }
        cd -= dt; msg = '';
        var ax = A.axis(); p.x = clamp(p.x + ax.x * 190 * dt, 24, W - 24); p.y = clamp(p.y + ax.y * 190 * dt, 24, H - 24);
        var inCity = Math.hypot(p.x - 480, p.y - 300) < 80;
        var nd = nearest(nodes.filter(function (n) { return n.left > 0; }), p.x, p.y, 46);
        if (nd && A.special()) {
          gather += dt;
          if (gather > 0.7) { gather = 0; nd.left--; if (nd.kind === 'wood') wood++; else ore++; msg = 'Gathered ' + nd.kind; }
        } else gather = 0;
        if (inCity && wood >= 4 && ore >= 4 && p.tier < 4) { wood -= 4; ore -= 4; p.tier++; p.atk += 12; msg = 'Crafted tier ' + p.tier + ' sword'; }
        if (p.tier >= 4 && !boss.alive) { boss.alive = 1; msg = 'The boss has appeared!'; }
        if (A.act() && cd <= 0) {
          cd = 0.4;
          var tgt = nearest(mobs.concat(boss.alive ? [boss] : []), p.x, p.y, 90);
          if (tgt) tgt.hp -= p.atk;
        }
        mobs.forEach(function (mb) {
          mb.cd -= dt;
          if (mb.hp <= 0) return;
          var d = Math.hypot(mb.x - p.x, mb.y - p.y);
          if (d < 320) { mb.x += Math.sign(p.x - mb.x) * 62 * dt; mb.y += Math.sign(p.y - mb.y) * 62 * dt; if (d < 30 && mb.cd <= 0) { mb.cd = 1.1; p.hp -= 7; } }
          else { mb.x += mb.vx * 30 * dt; mb.y += mb.vy * 30 * dt; }
        });
        for (var i = mobs.length - 1; i >= 0; i--) if (mobs[i].hp <= 0) mobs.splice(i, 1);
        if (boss.alive) {
          boss.cd -= dt;
          var db = Math.hypot(boss.x - p.x, boss.y - p.y);
          boss.x += Math.sign(p.x - boss.x) * 45 * dt; boss.y += Math.sign(p.y - boss.y) * 45 * dt;
          if (db < 46 && boss.cd <= 0) { boss.cd = 1.3; p.hp -= 16; }
          if (boss.hp <= 0) done = 'BOSS DEFEATED — TIER ' + p.tier + ' SWORD';
        }
        if (p.hp <= 0) done = 'YOU FELL IN ALBION — PRESS SPACE';
      },
      d: function (c) {
        var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#14352a'); g.addColorStop(1, '#0b1f1a'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        circ(c, 480, 300, 84, 'rgba(167,139,250,.16)'); ring(c, 480, 300, 84, 'rgba(196,181,253,.5)', 2); txt(c, 'CITY', 480, 300, 28, 'rgba(221,214,254,.35)', 'center');
        txt(c, 'Craft: 4 wood + 4 ore', 480, 376, 12, '#c4b5fd', 'center');
        nodes.forEach(function (n) { if (n.left <= 0) return; if (n.kind === 'wood') { rect(c, n.x - 5, n.y - 4, 10, 22, '#78350f'); circ(c, n.x, n.y - 14, 16, '#166534'); } else { circ(c, n.x, n.y, 14, '#64748b'); circ(c, n.x - 4, n.y - 3, 5, '#e2e8f0'); } });
        mobs.forEach(function (mb) { circ(c, mb.x, mb.y, 13, '#f97316'); bar(c, mb.x - 16, mb.y - 22, 32, 3, mb.hp / 42, '#fdba74'); });
        if (boss.alive) { circ(c, boss.x, boss.y, 28, '#dc2626'); bar(c, boss.x - 36, boss.y - 42, 72, 5, boss.hp / 320, '#fca5a5'); txt(c, 'BOSS', boss.x, boss.y - 56, 11, '#fecaca', 'center'); }
        circ(c, p.x, p.y, 14, '#34d399'); rect(c, p.x + 10, p.y - 4, 20 + p.tier * 5, 4, '#fde68a');
        txt(c, 'HP ' + Math.max(0, Math.round(p.hp)) + '  Wood ' + wood + '  Ore ' + ore + '  Sword T' + p.tier, 18, 24, 14, '#f5f3ff');
        if (msg) txt(c, msg, W / 2, 584, 13, '#fde68a', 'center');
        if (done) banner(c, done, 'Press Space to return to Albion');
      }
    };
  });

  /* ===================== CHROMEBOOK: ACTION & ARCADE ===================== */
  def('hades', 'Hades', 'WASD move · Space strike · E dash · clear 3 rooms and the boss', function (A) {
    var p = { x: 480, y: 420, hp: 150, max: 150, dmg: 24, cd: 0, dash: 0, inv: 0 }, room = 1, foes = [], bullets = [], state = 'combat', done = '', boons = [], pick = 0, msg = 'Escape the Underworld', t = 0;
    function startRoom(n) {
      room = n; state = 'combat'; foes = []; bullets = []; p.x = 480; p.y = 430;
      if (n >= 3) { foes.push({ x: 480, y: 150, hp: 520, max: 520, boss: 1, cd: 1.4, sp: 55 }); }
      else { for (var i = 0; i < 3 + n; i++) foes.push({ x: 120 + i * 160, y: 110 + (i % 2) * 60, hp: 60, max: 60, cd: rnd(0.5, 1.6), sp: 70 }); }
    }
    startRoom(1);
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; p.hp = p.max; p.dmg = 24; p.max = 150; startRoom(1); } return; }
        if (state === 'boon') {
          var ax = A.axis(); if (ax.x) pick = clamp(pick + ax.x, 0, 1);
          if (A.actHit()) {
            var b = boons[pick];
            if (b.kind === 'dmg') { p.dmg += 12; msg = 'Boon: +12 strike damage'; } else { p.max += 40; p.hp = p.max; msg = 'Boon: +40 max health'; }
            startRoom(room + 1);
          }
          return;
        }
        t += dt;
        p.cd -= dt; p.dash -= dt; p.inv -= dt;
        var mv = A.axis();
        if (A.hit('KeyE') && p.dash <= 0) { p.dash = 0.25; p.inv = 0.4; p.x = clamp(p.x + (mv.x || 0) * 190, 30, W - 30); p.y = clamp(p.y + (mv.y || 0) * 190, 30, H - 30); }
        p.x = clamp(p.x + mv.x * 200 * dt, 24, W - 24); p.y = clamp(p.y + mv.y * 200 * dt, 24, H - 24);
        if (A.act() && p.cd <= 0) {
          p.cd = 0.38;
          var tgt = nearest(foes, p.x, p.y, 120);
          if (tgt) { tgt.hp -= p.dmg; }
          else bullets.push({ x: p.x, y: p.y - 10, vx: 0, vy: -560, life: 0.9, dmg: p.dmg, col: '#c4b5fd' });
        }
        foes.forEach(function (f) {
          f.cd -= dt;
          var d = Math.hypot(f.x - p.x, f.y - p.y);
          if (d > 70) { f.x += Math.sign(p.x - f.x) * f.sp * dt; f.y += Math.sign(p.y - f.y) * f.sp * dt; }
          if (f.boss) {
            if (f.cd <= 0) { f.cd = 1.6; for (var k = -1; k <= 1; k += 2) bullets.push({ x: f.x, y: f.y, vx: k * 180, vy: 260, life: 2.4, dmg: 14, col: '#f87171' }); }
          } else if (d < 30 && f.cd <= 0 && p.inv <= 0) { f.cd = 1.2; p.hp -= 11; }
        });
        updateBullets(bullets, dt, 1, function (b) {
          if (b.col === '#c4b5fd') {
            for (var j = 0; j < foes.length; j++) if (Math.hypot(b.x - foes[j].x, b.y - foes[j].y) < 26) { foes[j].hp -= b.dmg; return true; }
            return false;
          }
          if (Math.hypot(b.x - p.x, b.y - p.y) < 18) { if (p.inv <= 0) p.hp -= b.dmg; return true; }
          return false;
        });
        for (var i = foes.length - 1; i >= 0; i--) if (foes[i].hp <= 0) foes.splice(i, 1);
        if (!foes.length) {
          if (room >= 3) { done = 'HADES CLEARED — ZAGREUS WINS'; return; }
          state = 'boon'; pick = 0;
          boons = [{ kind: 'dmg', txt: 'Boon of Fury: +12 strike damage' }, { kind: 'hp', txt: 'Boon of Vitality: +40 max health' }];
        }
        if (p.hp <= 0) done = 'ZAGREUS FELL — PRESS SPACE';
      },
      d: function (c) {
        var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2a0e4a'); g.addColorStop(1, '#120726'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (var i = 0; i < 7; i++) { rect(c, 80 + i * 130, 70, 46, 420, 'rgba(139,92,246,.12)'); rect(c, 92 + i * 130, 60, 22, 440, 'rgba(233,213,255,.1)'); }
        ring(c, 480, 330, 250, 'rgba(167,139,250,.25)', 2);
        drawBullets(c, bullets, 4);
        foes.forEach(function (f) { circ(c, f.x, f.y, f.boss ? 34 : 15, f.boss ? '#dc2626' : '#c084fc'); circ(c, f.x - 6, f.y - 4, 3, '#fde68a'); circ(c, f.x + 6, f.y - 4, 3, '#fde68a'); bar(c, f.x - (f.boss ? 40 : 18), f.y - (f.boss ? 50 : 28), f.boss ? 80 : 36, 4, f.hp / f.max, '#fca5a5'); });
        circ(c, p.x, p.y, 15, p.inv > 0 ? '#a5b4fc' : '#fbbf24'); if (p.dash > 0) ring(c, p.x, p.y, 26, 'rgba(253,224,71,.6)', 3);
        bar(c, 18, 20, 240, 11, p.hp / p.max, '#34d399'); txt(c, 'HP ' + Math.max(0, Math.round(p.hp)) + '/' + p.max + '  DMG ' + p.dmg + '  ROOM ' + room + '/3', 18, 44, 13, '#f5f3ff');
        if (state === 'boon') {
          rect(c, 0, 180, W, 240, 'rgba(15,8,34,.86)');
          txt(c, 'Choose a boon', W / 2, 220, 24, '#e9d5ff', 'center');
          boons.forEach(function (b, i) {
            rect(c, W / 2 - 330 + i * 350, 260, 310, 90, i === pick ? 'rgba(124,58,237,.75)' : 'rgba(60,30,120,.6)');
            c.strokeStyle = i === pick ? '#fde047' : 'rgba(167,139,250,.4)'; c.lineWidth = 2; c.strokeRect(W / 2 - 330 + i * 350, 260, 310, 90);
            txt(c, b.txt, W / 2 - 175 + i * 350, 305, 15, '#f5f3ff', 'center');
          });
          txt(c, 'A/D choose · Space accept', W / 2, 384, 13, '#c4b5fd', 'center');
        }
        if (msg) txt(c, msg, W / 2, 584, 13, '#fde68a', 'center');
        if (done) banner(c, done, 'Press Space to escape again');
      }
    };
  });

  def('half-life-2', 'Half-Life 2', 'A/D strafe · Space fire · E gravity gun · hold the corridor', function (A) {
    var p = { hp: 100, x: 0, wave: 1 }, enemies = [], waveT = 0, r = { x: 0, x2: 0 }, shots = [], msg = 'City 17: hold the corridor', done = '', recoil = 0, gg = 0, cross = 0, t = 0;
    function spawnWave() {
      enemies = [];
      for (var i = 0; i < 3 + p.wave; i++) enemies.push({ x: rnd(-1, 1), z: rnd(0.45, 1.1), hp: 40 + p.wave * 10, max: 40 + p.wave * 10, cd: rnd(0.8, 2) });
    }
    spawnWave();
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; p.hp = 100; p.wave = 1; spawnWave(); } return; }
        t += dt; recoil = Math.max(0, recoil - dt * 4); gg = Math.max(0, gg - dt);
        var ax = A.axis();
        cross = clamp(cross + ax.x * 1.7 * dt, -1, 1);
        if (A.actHit()) {
          recoil = 1;
          var hitIdx = -1, bestZ = 9;
          enemies.forEach(function (e, i) { if (Math.abs(e.x - cross) < 0.24 && e.z < bestZ) { bestZ = e.z; hitIdx = i; } });
          if (hitIdx >= 0) { enemies[hitIdx].hp -= 26; }
          for (var s = shots.length - 1; s >= 0; s--) shots[s].life -= 0.08;
        }
        if (A.specialHit() && gg <= 0) {
          gg = 3; var tgt = enemies.filter(function (e) { return e.hp > 0; }).sort(function (a, b) { return a.z - b.z; })[0];
          if (tgt) { tgt.hp -= 70; msg = 'Gravity gun smash!'; }
        }
        enemies.forEach(function (e) {
          e.z -= dt * (0.14 + p.wave * 0.015);
          e.cd -= dt;
          if (e.z <= 0.22 && e.hp > 0) { if (e.cd <= 0) { e.cd = 1.1; p.hp -= 8; } e.z = 0.22; }
        });
        enemies = enemies.filter(function (e) { return e.hp > 0; });
        if (!enemies.length) {
          if (p.wave >= 3) { done = 'CITY 17 HELD — ' + p.wave + ' WAVES CLEARED'; return; }
          p.wave++; waveT += dt;
          if (waveT > 1.4) { waveT = 0; spawnWave(); msg = 'Wave ' + p.wave + ' incoming'; }
        }
        if (p.hp <= 0) done = 'YOU FELL — PRESS SPACE';
      },
      d: function (c) {
        var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0f0a24'); g.addColorStop(1, '#2a1550'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        c.fillStyle = '#241348'; c.beginPath(); c.moveTo(300, 300); c.lineTo(660, 300); c.lineTo(960, 600); c.lineTo(0, 600); c.closePath(); c.fill();
        rect(c, 0, 0, 300, 300, '#1a0d36'); rect(c, 660, 0, 300, 300, '#1a0d36');
        for (var i = 1; i < 7; i++) { var y = 300 + Math.pow(i / 7, 2) * 300; line(c, 300 - (i / 7) * 300, y, 660 + (i / 7) * 300, y, 'rgba(167,139,250,.22)', 2); }
        enemies.forEach(function (e) {
          var z = clamp(e.z, 0.05, 1.2), y = 300 + Math.pow(Math.min(1, z), 2) * 290, sx = W / 2 + e.x * (220 + z * 300);
          var h = 26 + (1 - z) * 150;
          rect(c, sx - h * 0.18, y - h, h * 0.36, h, e.z <= 0.24 ? '#f43f5e' : '#64748b');
          circ(c, sx, y - h - h * 0.1, h * 0.12, '#e2e8f0');
          txt(c, 'COMBINE', sx, y - h - h * 0.3, 10 + (1 - z) * 6, 'rgba(196,181,253,.7)', 'center');
        });
        for (var s = 0; s < shots.length; s++) { var sh = shots[s]; line(c, W / 2 + cross * 220, 300 + sh.z * 200, W / 2 + cross * 230, 300 + sh.z * 210, '#fde047', 3); }
        if (recoil > 0) { rect(c, 0, 0, W, H, 'rgba(253,224,71,' + (recoil * 0.12) + ')'); }
        circ(c, W / 2, H / 2, 7, 'rgba(253,224,71,.8)'); line(c, W / 2 - 18, H / 2, W / 2 - 7, H / 2, '#fde047', 2); line(c, W / 2 + 7, H / 2, W / 2 + 18, H / 2, '#fde047', 2);
        var cx2 = W / 2 + cross * 300; rect(c, cx2 - 2, 300, 4, 22, '#fde047'); circ(c, cx2, 300, 16, 'rgba(253,224,71,.16)');
        txt(c, 'Crosshair ' + Math.round(cross * 100) / 100 + ' · A/D strafe', 18, 560, 13, '#c4b5fd');
        bar(c, 18, 20, 240, 12, p.hp / 100, '#f97316'); txt(c, 'HEALTH ' + Math.max(0, Math.round(p.hp)) + '   WAVE ' + p.wave + '/3', 18, 46, 13, '#f5f3ff');
        txt(c, 'Gravity gun ' + (gg > 0 ? ('ready in ' + gg.toFixed(1) + 's') : 'ready (E)'), W - 18, 24, 13, '#fde68a', 'right');
        if (msg) txt(c, msg, W / 2, 580, 13, '#fde68a', 'center');
        if (done) banner(c, done, 'Press Space to fight again');
      }
    };
  });

  def('factorio', 'Factorio', 'Arrow keys/WASD move the cursor · 1 miner 2 belt 3 furnace · Space build · E erase · make 20 plates', function (A) {
    var cols = 12, rows = 8, cell = 60, ox = 120, oy = 90;
    var grid = [], sel = 0, names = ['Miner', 'Belt', 'Furnace', 'Erase'], plates = 0, ore = 0, msg = 'Place a miner on glowing ore, then belts to a furnace', items = [], lastCell = { x: -1, y: -1 }, done = '', cur = { x: 0, y: 2 }, kb = 0;
    for (var y = 0; y < rows; y++) { grid[y] = []; for (var x = 0; x < cols; x++) grid[y][x] = { ore: (y === 2 && x < 4) || (y === 4 && x > 7 && x < 11) || (y === 5 && x === 2), b: 0, t: 0, item: 0, cook: 0 }; }
    function place(cx, cy) {
      var g = grid[cy][cx]; if (!g) return;
      if (sel === 0) { if (g.ore && !g.b) { g.b = 1; g.t = 0; msg = 'Miner placed'; } else msg = 'Miners need an ore tile'; }
      else if (sel === 1) { if (!g.b) { g.b = 2; msg = 'Belt placed'; } }
      else if (sel === 2) { if (!g.b) { g.b = 3; msg = 'Furnace placed'; } }
      else { if (g.b) { g.b = 0; g.item = 0; msg = 'Removed'; } }
    }
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; plates = 0; ore = 0; items = []; for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) grid[y][x].b = 0; } return; }
        if (A.hit('Digit1')) sel = 0; if (A.hit('Digit2')) sel = 1; if (A.hit('Digit3')) sel = 2; if (A.hit('Digit4')) sel = 3;
        kb -= dt;
        var ka = A.axis();
        if (kb <= 0 && (ka.x || ka.y)) { cur.x = clamp(cur.x + ka.x, 0, cols - 1); cur.y = clamp(cur.y + ka.y, 0, rows - 1); kb = 0.13; }
        if (A.pointer.just) {
          cur.x = clamp(Math.floor((A.pointer.x - ox) / cell), 0, cols - 1);
          cur.y = clamp(Math.floor((A.pointer.y - oy) / cell), 0, rows - 1);
          place(cur.x, cur.y);
        }
        if (A.pointer.down) {
          var pcx0 = Math.floor((A.pointer.x - ox) / cell), pcy0 = Math.floor((A.pointer.y - oy) / cell);
          if (pcx0 >= 0 && pcy0 >= 0 && pcx0 < cols && pcy0 < rows && (lastCell.x !== pcx0 || lastCell.y !== pcy0)) {
            cur.x = pcx0; cur.y = pcy0; place(pcx0, pcy0);
          }
          lastCell.x = pcx0; lastCell.y = pcy0;
        }
        if (A.actHit()) place(cur.x, cur.y);
        if (A.specialHit()) { var eg = grid[cur.y] && grid[cur.y][cur.x]; if (eg && eg.b) { eg.b = 0; eg.item = 0; msg = 'Removed'; } }
        var dirty = 0;
        for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
          var g = grid[y][x];
          if (g.b === 1 && g.ore && !g.item) { g.t += dt; if (g.t > 1.1) { g.t = 0; g.item = 1; ore++; } }
          if (g.b === 2 && g.item) {
            g.t += dt;
            if (g.t > 0.35) {
              g.t = 0;
              var nx = x + 1;
              if (nx < cols && grid[y][nx].b === 2 && !grid[y][nx].item) { grid[y][nx].item = 1; g.item = 0; }
              else if (nx < cols && grid[y][nx].b === 3) { grid[y][nx].cook += 1; g.item = 0; }
              else if (nx >= cols) g.item = 0;
            }
          }
          if (g.b === 1 && g.item) {
            g.t += dt;
            if (g.t > 0.4) {
              g.t = 0; var mx = x + 1;
              if (mx < cols && grid[y][mx].b === 2 && !grid[y][mx].item) { grid[y][mx].item = 1; g.item = 0; }
              else if (mx < cols && grid[y][mx].b === 3) { grid[y][mx].cook += 1; g.item = 0; }
            }
          }
          if (g.b === 3 && g.cook > 0) {
            g.cook -= dt * 0.8;
            if (g.cook <= 0) { g.cook = 0; plates++; msg = 'Plate made (' + plates + '/20)'; }
          }
        }
        if (plates >= 20) done = 'FACTORY RUNNING — 20 PLATES';
      },
      d: function (c) {
        rect(c, 0, 0, W, H, '#140c30');
        for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
          var g = grid[y][x], px = ox + x * cell, py = oy + y * cell;
          rect(c, px + 1, py + 1, cell - 2, cell - 2, g.ore ? '#4c1d95' : '#1d1240');
          if (g.ore) circ(c, px + cell / 2, py + cell / 2, 13, '#a855f7');
          if (g.b === 1) { rect(c, px + 10, py + 10, cell - 20, cell - 20, '#8b5cf6'); circ(c, px + cell / 2, py + cell / 2, 9, '#311042'); }
          if (g.b === 2) { rect(c, px + 6, py + 18, cell - 12, cell - 36, '#6d28d9'); line(c, px + 16, py + 30, px + cell - 16, py + 42, '#e9d5ff', 2); }
          if (g.b === 3) { rect(c, px + 8, py + 8, cell - 16, cell - 16, '#c2410c'); rect(c, px + 18, py + 26, cell - 36, 16, '#fbbf24'); if (g.cook > 0) bar(c, px + 12, py + 4, cell - 24, 4, g.cook, '#fde047'); }
          if (g.item) circ(c, px + cell / 2, py + cell / 2, 8, '#e9d5ff');
        }
        var pcx = cur.x, pcy = cur.y;
        c.strokeStyle = '#fde047'; c.lineWidth = 2; c.strokeRect(ox + pcx * cell + 1, oy + pcy * cell + 1, cell - 2, cell - 2);
        for (var i = 0; i < 4; i++) {
          var bx = 18, by = 120 + i * 62;
          rect(c, bx, by, 76, 48, i === sel ? 'rgba(124,58,237,.85)' : '#26164e');
          txt(c, (i + 1) + ' ' + names[i], bx + 38, by + 16, 11, '#f5f3ff', 'center');
          txt(c, ['ore', 'moves >', 'cooks', 'remove'][i], bx + 38, by + 34, 10, '#c4b5fd', 'center');
        }
        txt(c, 'Plates ' + plates + '/20   Ore mined ' + ore, W - 18, 24, 15, '#f5f3ff', 'right');
        txt(c, msg, W / 2, 580, 13, '#fde68a', 'center');
        if (done) banner(c, done, 'Press Space to start a new factory');
      }
    };
  });

  def('hollow-knight', 'Hollow Knight', 'A/D move · Space jump (twice) · E nail slash · beat the Hollow Knight', function (A) {
    var p = { x: 70, y: 450, vx: 0, vy: 0, hp: 100, jumps: 0, cd: 0 }, plats = [{ x: 0, y: 520, w: 320, h: 80 }, { x: 380, y: 480, w: 140, h: 14 }, { x: 580, y: 410, w: 140, h: 14 }, { x: 760, y: 500, w: 200, h: 100 }, { x: 200, y: 360, w: 140, h: 14 }, { x: 470, y: 290, w: 140, h: 14 }];
    var bugs = [{ x: 430, y: 450, hp: 50, max: 50, cd: 1, dir: 1, home: 430 }, { x: 640, y: 380, hp: 50, max: 50, cd: 1.4, dir: -1, home: 640 }, { x: 820, y: 460, hp: 50, max: 50, cd: 0.8, dir: 1, home: 820 }];
    var boss = { x: 850, y: 430, hp: 300, max: 300, cd: 1.5, alive: 0 }, bench = { x: 120, y: 480 }, done = '', msg = 'Explore Hallownest and strike the bugs', go = 0;
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; p.hp = 100; bugs.forEach(function (b) { b.hp = b.max; }); boss.hp = 300; boss.alive = 0; p.x = 70; p.y = 450; } return; }
        var ax = A.axis();
        p.x = clamp(p.x + ax.x * 220 * dt, 14, W - 14);
        p.vy += 1300 * dt; var oy = p.y; p.y += p.vy * dt; var g = 0;
        plats.forEach(function (pl) { if (p.vy >= 0 && p.x + 12 > pl.x && p.x - 12 < pl.x + pl.w && oy + 18 <= pl.y + 2 && p.y + 18 >= pl.y) { p.y = pl.y - 18; p.vy = 0; g = 1; } });
        if (g) p.jumps = 0;
        if (A.actHit() && p.jumps < 2) { p.vy = p.jumps === 0 ? -520 : -450; p.jumps++; }
        p.cd -= dt;
        if (A.hit('KeyE') && p.cd <= 0) {
          p.cd = 0.34;
          bugs.concat(boss.alive ? [boss] : []).forEach(function (b) { if (Math.hypot(b.x - p.x, b.y - p.y) < 88) b.hp -= 24; });
        }
        if (Math.hypot(p.x - bench.x, p.y - bench.y) < 40) p.hp = Math.min(100, p.hp + 30);
        bugs.forEach(function (b) { b.cd -= dt; b.x += b.dir * 55 * dt; if (Math.abs(b.x - b.home) > 110) b.dir *= -1; if (Math.hypot(b.x - p.x, b.y - p.y) < 28 && b.cd <= 0) { b.cd = 1.2; p.hp -= 10; } });
        bugs = bugs.filter(function (b) { return b.hp > 0; });
        if (!bugs.length && !boss.alive) { boss.alive = 1; msg = 'The Hollow Knight awakens!'; }
        if (boss.alive) {
          boss.cd -= dt;
          boss.x += Math.sign(p.x - boss.x) * 70 * dt;
          if (Math.hypot(boss.x - p.x, boss.y - p.y) < 40 && boss.cd <= 0) { boss.cd = 1.3; p.hp -= 18; }
          if (boss.hp <= 0) done = 'HOLLOW KNIGHT DEFEATED';
        }
        if (p.y > H + 60) { p.hp -= 12; p.x = 70; p.y = 440; p.vy = 0; }
        if (p.hp <= 0) done = 'THE KNIGHT FELL — PRESS SPACE';
      },
      d: function (c) {
        var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120b2e'); g.addColorStop(1, '#07041a'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (var i = 0; i < 14; i++) { circ(c, (i * 173) % W, 40 + (i * 47) % 180, 2, 'rgba(196,181,253,.4)'); }
        plats.forEach(function (pl) { rect(c, pl.x, pl.y, pl.w, pl.h, '#231a4a'); rect(c, pl.x, pl.y, pl.w, 5, '#8b5cf6'); });
        rect(c, bench.x - 30, bench.y - 6, 60, 12, '#facc15'); txt(c, 'BENCH', bench.x, bench.y - 18, 10, '#fde68a', 'center');
        bugs.forEach(function (b) { circ(c, b.x, b.y, 15, '#a855f7'); rect(c, b.x - 16, b.y - 5, 8, 4, '#e9d5ff'); bar(c, b.x - 18, b.y - 26, 36, 4, b.hp / b.max, '#e9d5ff'); });
        if (boss.alive) { circ(c, boss.x, boss.y, 34, '#3b1d6e'); ring(c, boss.x, boss.y, 34, '#fbbf24', 3); rect(c, boss.x - 40, boss.y - 14, 20, 8, '#fde68a'); bar(c, boss.x - 46, boss.y - 48, 92, 5, boss.hp / boss.max, '#fde047'); txt(c, 'THE HOLLOW KNIGHT', boss.x, boss.y - 62, 12, '#fde68a', 'center'); }
        rect(c, p.x - 9, p.y - 26, 18, 32, '#e2e8f0'); rect(c, p.x - 12, p.y - 36, 24, 12, '#f8fafc'); rect(c, p.x - 16, p.y - 40, 6, 16, '#f8fafc'); rect(c, p.x + 10, p.y - 40, 6, 16, '#f8fafc'); circ(c, p.x - 4, p.y - 22, 2, '#0f172a'); circ(c, p.x + 4, p.y - 22, 2, '#0f172a');
        bar(c, 18, 20, 240, 11, p.hp / 100, '#93c5fd'); txt(c, 'HEALTH ' + Math.max(0, Math.round(p.hp)), 18, 44, 13, '#e9d5ff');
        if (msg) txt(c, msg.replace('!', ''), W / 2, 584, 13, '#fde68a', 'center');
        if (done) banner(c, done, 'Press Space to return to Hallownest');
      }
    };
  });

  def('vampire-survivors', 'Vampire Survivors', 'WASD move · attacks are automatic · collect gems and survive 60 seconds', function (A) {
    var p = { x: 480, y: 300, hp: 100, max: 100, sp: 175, dmg: 20, rate: 0.55, cd: 0, lvl: 1, xp: 0, need: 12 }, enemies = [], gems = [], bolts = [], t = 0, done = '', spawn = 0, kills = 0, msg = '';
    for (var i = 0; i < 4; i++) enemies.push({ x: rnd(60, 900), y: rnd(60, 540), hp: 26, sp: 62 });
    return {
      u: function (dt) {
        if (done) { if (A.actHit()) { done = ''; t = 0; p.hp = 100; p.max = 100; p.lvl = 1; p.xp = 0; p.need = 12; p.dmg = 20; p.rate = 0.55; kills = 0; enemies = []; gems = []; bolts = []; for (var k = 0; k < 4; k++) enemies.push({ x: rnd(60, 900), y: rnd(60, 540), hp: 26, sp: 62 }); } return; }
        t += dt; msg = '';
        var ax = A.axis(); p.x = clamp(p.x + ax.x * p.sp * dt, 18, W - 18); p.y = clamp(p.y + ax.y * p.sp * dt, 18, H - 18);
        spawn -= dt;
        if (spawn <= 0) { spawn = Math.max(0.35, 1.1 - t * 0.01); var side = Math.floor(rnd(0, 4)); var ex = side === 0 ? 0 : side === 1 ? W : rnd(50, 910), ey = side === 2 ? 0 : side === 3 ? H : rnd(50, 550); enemies.push({ x: ex, y: ey, hp: 24 + t * 0.8, sp: rnd(42, 78) + t * 0.25 }); }
        p.cd -= dt;
        if (p.cd <= 0) {
          var tgt = nearest(enemies, p.x, p.y, 520);
          if (tgt) { p.cd = p.rate; var a = Math.atan2(tgt.y - p.y, tgt.x - p.x); bolts.push({ x: p.x, y: p.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, life: 1.4, col: '#f0abfc', dmg: p.dmg }); }
        }
        enemies.forEach(function (e) {
          var a = Math.atan2(p.y - e.y, p.x - e.x); e.x += Math.cos(a) * e.sp * dt; e.y += Math.sin(a) * e.sp * dt;
          if (Math.hypot(e.x - p.x, e.y - p.y) < 24) p.hp -= 13 * dt;
        });
        updateBullets(bolts, dt, 1, function (b) {
          for (var j = 0; j < enemies.length; j++) if (Math.hypot(b.x - enemies[j].x, b.y - enemies[j].y) < 18) { enemies[j].hp -= b.dmg; return true; }
          return false;
        });
        for (var j = enemies.length - 1; j >= 0; j--) if (enemies[j].hp <= 0) { enemies.splice(j, 1); kills++; if (Math.random() < 0.85) gems.push({ x: enemies[j] ? enemies[j].x : p.x, y: p.y, v: 1 }); }
        gems = gems.filter(function (g) { var d = Math.hypot(g.x - p.x, g.y - p.y); if (d < 90) { g.x += (p.x - g.x) * dt * 5; g.y += (p.y - g.y) * dt * 5; } if (d < 22) { p.xp += g.v; return false; } return true; });
        if (p.xp >= p.need) { p.xp -= p.need; p.lvl++; p.need = Math.round(p.need * 1.35); p.max += 12; p.hp = Math.min(p.max, p.hp + 30); msg = 'LEVEL ' + p.lvl + ' — stronger bolts!'; if (p.lvl % 2 === 0) p.rate = Math.max(0.2, p.rate * 0.86); else p.dmg += 8; }
        if (p.hp <= 0) done = 'THE NIGHT TOOK YOU — PRESS SPACE';
        if (t >= 60) done = 'SURVIVED THE NIGHT — ' + kills + ' KILLS';
      },
      d: function (c) {
        rect(c, 0, 0, W, H, '#170a30');
        for (var i = 0; i < 12; i++) rect(c, (i * 97) % W, (i * 61) % H, 60, 2, 'rgba(139,92,246,.14)');
        gems.forEach(function (g) { circ(c, g.x, g.y, 6, '#67e8f9'); });
        enemies.forEach(function (e) { circ(c, e.x, e.y, 13, '#ef4444'); circ(c, e.x - 4, e.y - 2, 3, '#fde68a'); circ(c, e.x + 4, e.y - 2, 3, '#fde68a'); });
        drawBullets(c, bolts, 5);
        circ(c, p.x, p.y, 14, '#a78bfa'); circ(c, p.x, p.y, 7, '#fde68a');
        bar(c, 18, 20, 240, 11, p.hp / p.max, '#34d399'); txt(c, 'HP ' + Math.max(0, Math.round(p.hp)) + '/' + p.max + '  LEVEL ' + p.lvl + '  KILLS ' + kills, 18, 44, 13, '#f5f3ff');
        bar(c, 18, 64, 240, 6, p.xp / p.need, '#67e8f9'); txt(c, 'Survive ' + Math.max(0, Math.ceil(60 - t)) + 's', W - 18, 24, 15, '#f5f3ff', 'right');
        if (msg) txt(c, msg, W / 2, 584, 13, '#fde68a', 'center');
        if (done) banner(c, done, 'Press Space to hunt again');
      }
    };
  });

  def('townscaper', 'Townscaper', 'Arrow keys/WASD move · Space build · E remove · C colour · tap works too', function (A) {
    var cell = 64, cols = 12, rows = 8, ox = 96, oy = 70;
    var cells = [], hov = { x: 5, y: 4 }, pal = ['#f9a8d4', '#c4b5fd', '#fcd34d', '#86efac', '#7dd3fc', '#fca5a5'], pi = 0, houses = 0, msg = 'Build a little purple seaside town', kb = 0;
    for (var y = 0; y < rows; y++) { cells[y] = []; for (var x = 0; x < cols; x++) cells[y][x] = 0; }
    return {
      u: function (dt) {
        kb -= dt;
        var ka = A.axis();
        if (kb <= 0 && (ka.x || ka.y)) { hov.x = clamp(hov.x + ka.x, 0, cols - 1); hov.y = clamp(hov.y + ka.y, 0, rows - 1); kb = 0.13; }
        if (A.pointer.just) {
          var pcx = Math.floor((A.pointer.x - ox) / cell), pcy = Math.floor((A.pointer.y - oy) / cell);
          if (pcx >= 0 && pcy >= 0 && pcx < cols && pcy < rows) {
            hov.x = pcx; hov.y = pcy;
            if (cells[pcy][pcx] < 3) { cells[pcy][pcx]++; houses++; msg = 'House raised'; }
          }
        }
        if (A.actHit()) { if (cells[hov.y][hov.x] < 3) { cells[hov.y][hov.x]++; houses++; msg = 'House raised'; } }
        if (A.hit('KeyC')) { pi = (pi + 1) % pal.length; msg = 'Colour changed'; }
        if (A.specialHit() && cells[hov.y][hov.x] > 0) { cells[hov.y][hov.x]--; houses--; msg = 'Removed a storey'; }
      },
      d: function (c) {
        var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1760'); g.addColorStop(0.52, '#4c2a9c'); g.addColorStop(0.54, '#3b1e7d'); g.addColorStop(1, '#241257');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (var w = 0; w < 12; w++) { c.strokeStyle = 'rgba(196,181,253,.15)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 330 + w * 26); for (var xx = 0; xx <= W; xx += 40) c.lineTo(xx, 330 + w * 26 + Math.sin((xx + w * 30) / 60) * 5); c.stroke(); }
        for (var i = 0; i < 5; i++) { rect(c, 100 + i * 190, 560 - i * 3, 60, 8, 'rgba(196,181,253,.22)'); }
        for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
          var n = cells[y][x], px = ox + x * cell, py = oy + y * cell;
          if (x === hov.x && y === hov.y) { c.strokeStyle = 'rgba(253,224,71,.75)'; c.lineWidth = 2; c.strokeRect(px + 2, py + 2, cell - 4, cell - 4); }
          for (var lv = 0; lv < n; lv++) {
            var by = py + cell - 12 - lv * 30, col = pal[(x + y + lv) % pal.length];
            rect(c, px + 8, by - 22, cell - 16, 28, col);
            c.fillStyle = 'rgba(15,8,34,.35)'; c.beginPath(); c.moveTo(px + 4, by - 22); c.lineTo(px + cell / 2, by - 40); c.lineTo(px + cell - 4, by - 22); c.closePath(); c.fill();
            rect(c, px + cell / 2 - 5, by - 10, 10, 16, 'rgba(42,23,96,.7)');
            rect(c, px + 14, by - 16, 8, 8, 'rgba(253,224,71,.85)');
          }
        }
        txt(c, 'Houses ' + houses + '   ·   arrows/WASD move, Space builds, E removes, C colour', W / 2, 24, 13, '#e9d5ff', 'center');
        if (msg) txt(c, msg, W / 2, 584, 13, '#fde68a', 'center');
      }
    };
  });

  /* @more-games@ */

  /* ---------- framework ---------- */
  function showErr(msg) {
    rect(ctx, 0, 0, W, H, '#160b2e');
    txt(ctx, 'Xies Games', W / 2, H / 2 - 20, 26, '#e9d5ff', 'center');
    txt(ctx, msg, W / 2, H / 2 + 20, 14, '#c4b5fd', 'center');
  }
  function start(id) {
    var key = GAMES[id] ? id : objectFirst();
    curId = key; curMeta = GAMES[key];
    try {
      cur = curMeta.make(api());
      errText = '';
      document.getElementById('gName').textContent = curMeta.title;
      document.getElementById('gHint').textContent = curMeta.hint;
      document.title = curMeta.title + ' — Xies Games';
    } catch (e) {
      cur = null; errText = e && e.message ? e.message : 'Could not start';
      showErr(errText);
    }
  }
  function objectFirst() {
    if (keysFresh.length) return keysFresh[0];
    return order[0];
  }
  var keysFresh = order;
  var lastT = 0;
  function frame(t) {
    var dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;
    if (cur) {
      try { cur.u(dt); } catch (e) { errText = e && e.message ? e.message : 'game error'; }
    }
    try { cur ? cur.d(ctx) : showErr(errText || 'Pick a game'); } catch (e2) { errText = e2 && e2.message ? e2.message : 'draw error'; showErr(errText); }
    if (errText && cur) { rect(ctx, 12, H - 34, 360, 24, 'rgba(15,8,34,.8)'); txt(ctx, errText, 20, H - 22, 12, '#fda4af'); }
    for (var k in just) just[k] = 0;
    pointer.just = 0;
    requestAnimationFrame(frame);
  }

  function toCanvas(e) {
    var r = canvas.getBoundingClientRect();
    var sc = Math.min(r.width / W, r.height / H) || 1;
    var ox = r.left + (r.width - W * sc) / 2, oy = r.top + (r.height - H * sc) / 2;
    return { x: clamp((e.clientX - ox) / sc, 0, W), y: clamp((e.clientY - oy) / sc, 0, H) };
  }
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Escape') { try { parent.postMessage({ source: 'xies', type: 'open-games' }, '*'); } catch (err) {} }
    if (!keys[e.code]) just[e.code] = 1;
    keys[e.code] = 1;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
  });
  window.addEventListener('message', function (ev) {
    var d = ev.data;
    if (!d || d.source !== 'xies' || d.type !== 'game-key') return;
    var code = d.code;
    if (!code) return;
    if (d.down) { if (!keys[code]) just[code] = 1; keys[code] = 1; }
    else keys[code] = 0;
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = 0; });
  canvas.addEventListener('pointerdown', function (e) {
    var p = toCanvas(e); pointer.x = p.x; pointer.y = p.y; pointer.down = 1; pointer.just = 1;
    try { window.focus(); } catch (err) {}
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  canvas.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { var p = toCanvas(e); pointer.x = p.x; pointer.y = p.y; } });
  canvas.addEventListener('pointerup', function (e) { pointer.down = 0; pointer.x = toCanvas(e).x; pointer.y = toCanvas(e).y; });
  window.__arcadeKey = function (code, down) {
    if (down) { if (!keys[code]) just[code] = 1; keys[code] = 1; } else keys[code] = 0;
  };
  Array.prototype.forEach.call(document.querySelectorAll('.touch button[data-key]'), function (b) {
    var code = b.getAttribute('data-key');
    var on = function (e) { e.preventDefault(); window.__arcadeKey(code, true); };
    var off = function (e) { e.preventDefault(); window.__arcadeKey(code, false); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
  });
  document.getElementById('gRestart').addEventListener('click', function () { start(curId); });
  document.getElementById('gList').addEventListener('click', function () {
    try { parent.postMessage({ source: 'xies', type: 'open-games' }, '*'); } catch (e) {}
  });
  window.xiesArcade = { games: order, start: start, current: function () { return curId; }, err: function () { return errText; } };
  try { window.focus(); } catch (e) {}
  document.addEventListener('pointerdown', function () { try { window.focus(); } catch (e) {} });

  var params = new URLSearchParams(location.search);
  var startId = params.get('g');
  if (!startId) {
    var wrapped = params.get('url');
    if (wrapped) { try { startId = new URL(wrapped).searchParams.get('g'); } catch (e) {} }
  }
  if (!startId && location.hash) {
    try { startId = new URLSearchParams(location.hash.replace(/^#/, '')).get('g'); } catch (e) {}
  }
  start(startId || order[0]);
  requestAnimationFrame(frame);
})();
