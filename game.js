(() => {
  'use strict';

  // ===== CONSTANTS =====
  const CANVAS_W = 1080;
  const CANVAS_H = 580;
  const ROWS = 5;
  const COLS = 9;
  const GRID_X = 122;
  const GRID_Y = 50;
  const CELL_W = 94;
  const CELL_H = 98;
  const MATCH_DURATION = 180;
  const SUDDEN_TIME = 45;
  const ORB_AUTO_COLLECT_SEC = 2.0; // Tự nhặt Mặt Trời / Não sau 2 giây

  const PLANT_DEFS = [
    { id: 'sunflower', name: 'Hướng Dương', icon: '🌻', cost: 50, cd: 4.0, hp: 90, key: 'Q', maxCol: 5 },
    { id: 'peashooter', name: 'Đậu Bắn', icon: '🌿', cost: 100, cd: 3.5, hp: 110, key: 'W', maxCol: 5 },
    { id: 'snowpea', name: 'Đậu Băng', icon: '❄️', cost: 150, cd: 5.0, hp: 110, key: 'E', maxCol: 5 },
    { id: 'wallnut', name: 'Hạt Dẻ Đá', icon: '🥔', cost: 50, cd: 6.5, hp: 460, key: 'R', maxCol: 5 },
    { id: 'cherry', name: 'Bom Đào', icon: '🍒', cost: 150, cd: 11.0, hp: 999, key: 'T', maxCol: 6 },
    { id: 'bonkchoy', name: 'Cải Đấm', icon: '🥊', cost: 150, cd: 5.5, hp: 150, key: 'A', maxCol: 5, special: true },
    { id: 'hypno', name: 'Thôi Miên', icon: '🌀', cost: 125, cd: 8.5, hp: 85, key: 'S', maxCol: 5, special: true },
    { id: 'corn', name: 'Cây Bắp', icon: '🌽', cost: 175, cd: 5.5, hp: 125, key: 'D', maxCol: 5, special: true },
    { id: 'pumpkin', name: 'Bí Ngô', icon: '🎃', cost: 125, cd: 7.5, hp: 440, key: 'F', maxCol: 5, isArmor: true, special: true }
  ];

  const ZOMBIE_DEFS = [
    { id: 'grave', name: 'Bia Mộ', icon: '🪦', cost: 50, cd: 6.0, hp: 165, speed: 0, dps: 0, key: '1', isGrave: true },
    { id: 'walker', name: 'Thường', icon: '🧟', cost: 50, cd: 1.5, hp: 135, speed: 25, dps: 18, key: '2' },
    { id: 'cone', name: 'Đội Nón', icon: '🚧', cost: 100, cd: 2.8, hp: 295, speed: 24, dps: 21, key: '3' },
    { id: 'sprinter', name: 'Chạy Nhanh', icon: '🏃', cost: 125, cd: 3.6, hp: 195, speed: 44, dps: 23, key: '4' },
    { id: 'garg', name: 'Khổng Lồ', icon: '👹', cost: 225, cd: 8.0, hp: 620, speed: 15, dps: 52, key: '5', isBoss: true },
    { id: 'football', name: 'Bóng Chày', icon: '⚾', cost: 175, cd: 5.0, hp: 390, speed: 39, dps: 29, key: '6', special: true },
    { id: 'boss', name: 'Boss Zom', icon: '👑', cost: 325, cd: 14.0, hp: 1120, speed: 13, dps: 68, key: '7', isBoss: true },
    { id: 'gunner', name: 'Dùng Súng', icon: '🔫', cost: 150, cd: 4.8, hp: 185, speed: 21, dps: 16, key: '8', special: true },
    { id: 'naruto', name: 'Naruto', icon: '🍥', cost: 175, cd: 5.8, hp: 205, speed: 30, dps: 22, key: '9', special: true },
    { id: 'clone', name: 'Phân Thân', icon: '👥', cost: 160, cd: 5.2, hp: 175, speed: 25, dps: 19, key: '0', special: true }
  ];

  // Mini clone internal definition (not shown on deck)
  const CLONE_MINI_DEF = { id: 'cloneMini', name: 'Bản Sao', hp: 100, speed: 32, dps: 16 };

  const PLANT_MAP = Object.fromEntries(PLANT_DEFS.map((d) => [d.id, d]));
  const ZOMBIE_MAP = {
    ...Object.fromEntries(ZOMBIE_DEFS.map((d) => [d.id, d])),
    cloneMini: CLONE_MINI_DEF
  };

  // ===== AUDIO SYNTH =====
  let audioCtx = null;
  let soundEnabled = true;

  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playSfx(type) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'shoot') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.08);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.start(t); osc.stop(t + 0.08);
    } else if (type === 'ice') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.1);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.start(t); osc.stop(t + 0.1);
    } else if (type === 'punch') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(70, t + 0.08);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.start(t); osc.stop(t + 0.09);
    } else if (type === 'hypno') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.linearRampToValueAtTime(760, t + 0.16);
      osc.frequency.linearRampToValueAtTime(480, t + 0.3);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.start(t); osc.stop(t + 0.32);
    } else if (type === 'teleport') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(960, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.16);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      osc.start(t); osc.stop(t + 0.17);
    } else if (type === 'gun') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(360, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.09);
      gain.gain.setValueAtTime(0.055, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.start(t); osc.stop(t + 0.09);
    } else if (type === 'plant') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(480, t + 0.09);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.start(t); osc.stop(t + 0.1);
    } else if (type === 'sun') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, t);
      osc.frequency.setValueAtTime(880, t + 0.05);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.start(t); osc.stop(t + 0.16);
    } else if (type === 'brain') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360, t);
      osc.frequency.setValueAtTime(520, t + 0.05);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.start(t); osc.stop(t + 0.16);
    } else if (type === 'boom') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.38);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.start(t); osc.stop(t + 0.4);
    } else if (type === 'mower') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(90, t);
      osc.frequency.linearRampToValueAtTime(175, t + 0.35);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.start(t); osc.stop(t + 0.38);
    } else if (type === 'spawn') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(120, t + 0.09);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.start(t); osc.stop(t + 0.09);
    } else if (type === 'win') {
      [523, 659, 784, 1046].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, t + i * 0.1);
        g.gain.setValueAtTime(0.1, t + i * 0.1);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.1 + 0.28);
        o.start(t + i * 0.1); o.stop(t + i * 0.1 + 0.3);
      });
    } else if (type === 'err') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(150, t);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.start(t); osc.stop(t + 0.08);
    }
  }

  // ===== GAME & NETWORK STATE =====
  let mode = null; // 'online-host' | 'online-guest' | 'local' | 'solo-plant' | 'solo-zombie'
  let myRole = 'both';
  let selectedMap = 'day'; // 'day' | 'night'
  let running = false;
  let rafId = null;
  let lastFrameTime = 0;
  let animClock = 0;
  let syncTimer = 0;

  let selectedPlant = 'peashooter';
  let shovelActive = false;
  let selectedZombie = 'walker';
  let zombieCursorRow = 2;
  let hoverCell = null;

  let peer = null;
  let conn = null;
  let roomCode = '';
  let bc = null;
  let sim = null;

  function createFreshSim() {
    const isNight = selectedMap === 'night';
    return {
      mapTheme: selectedMap,
      timeLeft: MATCH_DURATION,
      over: false,
      winner: null,
      winReason: '',
      sun: isNight ? 200 : 150,
      brains: isNight ? 150 : 125,
      skySunTimer: isNight ? 6.5 : 3.2,
      brainOrbTimer: 5.5,
      nextId: 1,
      plants: [],       // { id, type, row, col, hp, maxHp, timer, recoil, hitFlash, punchAnim, punchDir, pumpkinHp, pumpkinMaxHp }
      zombies: [],      // { id, type, row, col, x, hp, maxHp, speed, dps, slowTimer, stunTimer, hitFlash, eating, graveTimer, phase, hypnotized, gunTimer, tpTimer, didSplit }
      bullets: [],      // { id, row, x, y, speed, dmg, ice, kind: 'pea'|'ice'|'corn'|'butter' }
      enemyBullets: [], // { id, row, x, y, speed, dmg }
      orbs: [],         // { id, kind: 'sun'|'brain', x, y, targetY, life, value }
      particles: [],
      floats: [],
      mowers: [0, 1, 2, 3, 4].map((row) => ({ row, active: true, running: false, x: GRID_X - 42 })),
      plantCd: {},
      zombieCd: {},
      shake: 0,
      stats: { plantsPlaced: 0, zombiesSpawned: 0, zombiesKilled: 0 },
      aiTimer: 1.4,
      suddenTriggered: false
    };
  }

  // ===== DOM =====
  const el = (id) => document.getElementById(id);
  const canvas = el('gameCanvas');
  const ctx = canvas.getContext('2d');

  function toast(msg, kind = 'info') {
    const wrap = el('toastWrap');
    const div = document.createElement('div');
    div.className = `toast ${kind === 'err' ? 'err' : kind === 'info' ? 'info' : ''}`;
    div.textContent = msg;
    wrap.appendChild(div);
    setTimeout(() => {
      div.style.opacity = '0';
      div.style.transition = 'opacity 0.25s ease';
      setTimeout(() => div.remove(), 260);
    }, 3000);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  // ===== NETWORKING =====
  function cleanupNetwork() {
    if (conn) { try { conn.close(); } catch {} conn = null; }
    if (peer) { try { peer.destroy(); } catch {} peer = null; }
    if (bc) { try { bc.close(); } catch {} bc = null; }
  }

  function randomRoomCode() {
    return 'PVZ' + String(Math.floor(1000 + Math.random() * 8999));
  }

  function peerIdFor(code) {
    return `viewcash-pvz-v2-${code.trim().toUpperCase()}`;
  }

  function sendNet(data) {
    if (conn && conn.open) {
      try { conn.send(data); } catch {}
    } else if (bc) {
      try { bc.postMessage(data); } catch {}
    }
  }

  function handleNetMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (mode === 'online-host') {
      if (msg.type === 'join') {
        el('hostStatusText').textContent = '✅ Đã kết nối phe Zombie! Đang vào trận...';
        toast('Người chơi phe Zombie đã vào phòng!', 'ok');
        if (!running) startGame('online-host');
      } else if (msg.type === 'cmd') {
        if (msg.cmd === 'spawnZombie') {
          trySpawnZombie(msg.kind, msg.row, msg.col, false);
        } else if (msg.cmd === 'collectOrb') {
          tryCollectOrbAt(msg.x, msg.y, 'zombie');
        } else if (msg.cmd === 'rematch') {
          restartMatch();
        }
      }
    } else if (mode === 'online-guest') {
      if (msg.type === 'start') {
        sim = msg.state || createFreshSim();
        selectedMap = sim.mapTheme || 'day';
        enterGameScreen();
      } else if (msg.type === 'state') {
        const wasOver = sim?.over;
        sim = msg.state;
        selectedMap = sim.mapTheme || 'day';
        updateHud();
        if (sim.over && !wasOver) showResultModal();
        else if (!sim.over && wasOver) el('resultModal').hidden = true;
      } else if (msg.type === 'sfx') {
        playSfx(msg.sound);
      }
    }
  }

  function createOnlineRoom() {
    cleanupNetwork();
    roomCode = randomRoomCode();
    mode = 'online-host';
    myRole = 'plant';

    el('roomCodeArea').hidden = false;
    el('hostRoomCode').textContent = roomCode;
    el('hostStatusText').textContent = 'Đang tạo phòng Online...';

    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(peerIdFor(roomCode));
      bc.onmessage = (e) => handleNetMessage(e.data);
    }
    if (typeof window.Peer !== 'function') {
      el('hostStatusText').textContent = 'Không tải được PeerJS — hỗ trợ mở 2 tab cùng máy với mã này.';
      return;
    }

    peer = new window.Peer(peerIdFor(roomCode), { debug: 0 });
    peer.on('open', () => {
      el('hostStatusText').textContent = '✅ Sẵn sàng! Gửi mã phòng cho bạn bè (phe Zombie)...';
    });
    peer.on('connection', (c) => {
      conn = c;
      conn.on('open', () => {
        el('hostStatusText').textContent = '✅ Bạn bè đã kết nối! Đang bắt đầu...';
        if (!running) startGame('online-host');
      });
      conn.on('data', handleNetMessage);
      conn.on('close', () => {
        if (running) toast('Người chơi phe Zombie đã ngắt kết nối.', 'err');
      });
    });
    peer.on('error', (err) => {
      el('hostStatusText').textContent = `Lỗi kết nối (${err.type}). Thử tạo lại phòng.`;
      toast('Lỗi PeerJS: ' + err.type, 'err');
    });
  }

  function joinOnlineRoom() {
    const code = (el('joinCodeInput').value || '').trim().toUpperCase();
    if (code.length < 4) {
      toast('Vui lòng nhập mã phòng hợp lệ.', 'err');
      return;
    }
    cleanupNetwork();
    roomCode = code;
    mode = 'online-guest';
    myRole = 'zombie';
    el('guestStatusText').textContent = `Đang kết nối tới phòng ${code}...`;

    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(peerIdFor(code));
      bc.onmessage = (e) => handleNetMessage(e.data);
      bc.postMessage({ type: 'join' });
    }
    if (typeof window.Peer !== 'function') {
      el('guestStatusText').textContent = 'Không tải được PeerJS (đang thử 2 tab cùng máy...).';
      return;
    }

    peer = new window.Peer({ debug: 0 });
    peer.on('open', () => {
      conn = peer.connect(peerIdFor(code), { reliable: true });
      conn.on('open', () => {
        el('guestStatusText').textContent = '✅ Đã kết nối! Chờ chủ phòng bắt đầu...';
        toast('Đã vào phòng phe Zombie!', 'ok');
      });
      conn.on('data', handleNetMessage);
      conn.on('close', () => {
        if (running) toast('Mất kết nối với chủ phòng (phe Cây).', 'err');
      });
      conn.on('error', () => {
        el('guestStatusText').textContent = 'Không tìm thấy phòng hoặc kết nối bị chặn.';
      });
    });
    peer.on('error', (err) => {
      el('guestStatusText').textContent = `Không thể kết nối (${err.type}).`;
      toast('Không tìm thấy phòng ' + code, 'err');
    });
  }

  // ===== START / STOP / DECKS =====
  function startGame(newMode) {
    mode = newMode;
    if (mode === 'online-host' || mode === 'solo-plant') myRole = 'plant';
    else if (mode === 'online-guest' || mode === 'solo-zombie') myRole = 'zombie';
    else myRole = 'both';

    sim = createFreshSim();
    shovelActive = false;
    selectedPlant = 'peashooter';
    selectedZombie = 'walker';
    zombieCursorRow = 2;

    if (mode === 'online-host') {
      sendNet({ type: 'start', state: serializeState() });
    }
    enterGameScreen();
  }

  function restartMatch() {
    if (mode === 'online-guest') {
      sendNet({ type: 'cmd', cmd: 'rematch' });
      return;
    }
    sim = createFreshSim();
    el('resultModal').hidden = true;
    el('waveBanner').hidden = true;
    if (mode === 'online-host') {
      sendNet({ type: 'start', state: serializeState() });
    }
    playSfx('plant');
    renderDecks();
    updateHud();
  }

  function enterGameScreen() {
    ensureAudio();
    el('lobbyScreen').hidden = true;
    el('gameScreen').hidden = false;
    el('resultModal').hidden = true;
    el('waveBanner').hidden = true;

    const netPill = el('netStatusPill');
    if (mode === 'online-host') {
      netPill.textContent = `Online · ${roomCode}`;
      netPill.className = 'net-pill online';
      el('plantRoleChip').textContent = 'BẠN (Cây)';
      el('zombieRoleChip').textContent = 'Đối thủ (Zombie)';
      el('arenaHint').textContent = 'Nắng/Não tự nhặt sau 2s · Bí Ngô trồng đè được lên cây khác!';
    } else if (mode === 'online-guest') {
      netPill.textContent = `Online · ${roomCode}`;
      netPill.className = 'net-pill online';
      el('plantRoleChip').textContent = 'Đối thủ (Cây)';
      el('zombieRoleChip').textContent = 'BẠN (Zombie)';
      el('arenaHint').textContent = 'Phím 1–9, 0 chọn Zombie · Click cột 7–9 hoặc ↑↓ + Enter để thả!';
    } else if (mode === 'local') {
      netPill.textContent = '2P · 1 máy';
      netPill.className = 'net-pill';
      el('plantRoleChip').textContent = 'P1 (Q-T, A-F)';
      el('zombieRoleChip').textContent = 'P2 (1-0 + ↑↓ + Enter)';
      el('arenaHint').textContent = 'Nắng/Não tự nhặt sau 2s · P1 Cây: Chuột/Q-T/A-F · P2 Zombie: 1-0 + ↑↓ + Enter';
    } else if (mode === 'solo-plant') {
      netPill.textContent = 'Đấu Máy';
      netPill.className = 'net-pill';
      el('plantRoleChip').textContent = 'BẠN (Cây)';
      el('zombieRoleChip').textContent = 'Máy (Zombie)';
      el('arenaHint').textContent = 'Thử ngay Cải Đấm, Thôi Miên, Cây Bắp & Bí Ngô bọc giáp! Nắng tự nhặt sau 2s.';
    } else {
      netPill.textContent = 'Đấu Máy';
      netPill.className = 'net-pill';
      el('plantRoleChip').textContent = 'Máy (Cây)';
      el('zombieRoleChip').textContent = 'BẠN (Zombie)';
      el('arenaHint').textContent = 'Thử Boss Zombie, Dùng Súng, Naruto dịch chuyển & Phân Thân! Não tự nhặt sau 2s.';
    }

    renderDecks();
    updateHud();
    running = true;
    lastFrameTime = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function leaveGame() {
    running = false;
    cancelAnimationFrame(rafId);
    cleanupNetwork();
    el('gameScreen').hidden = true;
    el('lobbyScreen').hidden = false;
    el('resultModal').hidden = true;
    el('roomCodeArea').hidden = true;
    el('hostStatusText').textContent = '';
    el('guestStatusText').textContent = '';
  }

  function renderDecks() {
    const pDeck = el('plantDeck');
    const zDeck = el('zombieDeck');
    const div = el('deckDivider');

    const showPlant = myRole === 'plant' || myRole === 'both';
    const showZombie = myRole === 'zombie' || myRole === 'both';
    pDeck.hidden = !showPlant;
    zDeck.hidden = !showZombie;
    div.hidden = !(showPlant && showZombie);

    if (showPlant) {
      pDeck.innerHTML =
        PLANT_DEFS.map(
          (d) => `
          <button class="unit-card ${d.special ? 'special-card' : ''}" type="button" data-plant="${d.id}" title="${d.name} (${d.cost} Nắng)">
            <span class="unit-key">${d.key}</span>
            <span class="unit-icon">${d.icon}</span>
            <span class="unit-name">${d.name}</span>
            <span class="unit-cost">${d.cost}☀️</span>
            <div class="cd-overlay" data-pcd="${d.id}" style="height:0%"></div>
          </button>`
        ).join('') +
        `<button class="unit-card shovel-card" type="button" data-shovel="1" title="Xẻng đào cây (hoàn 30% Nắng)">
          <span class="unit-key">X</span>
          <span class="unit-icon">🪏</span>
          <span class="unit-name">Xẻng</span>
          <span class="unit-cost">+30%</span>
        </button>`;
    }

    if (showZombie) {
      zDeck.innerHTML = ZOMBIE_DEFS.map(
        (d) => `
        <button class="unit-card zombie-card ${d.isBoss ? 'boss-card' : d.special ? 'special-card' : ''}" type="button" data-zombie="${d.id}" title="${d.name} (${d.cost} Não)">
          <span class="unit-key">${d.key}</span>
          <span class="unit-icon">${d.icon}</span>
          <span class="unit-name">${d.name}</span>
          <span class="unit-cost">${d.cost}🧠</span>
          <div class="cd-overlay" data-zcd="${d.id}" style="height:0%"></div>
        </button>`
      ).join('');
    }
    updateHud();
  }

  function updateHud() {
    if (!sim) return;
    const isNight = sim.mapTheme === 'night';
    el('sunCount').textContent = Math.floor(sim.sun);
    el('brainCount').textContent = Math.floor(sim.brains);
    el('gameTimer').textContent = formatTime(sim.timeLeft);

    const mapBadge = el('mapHudBadge');
    mapBadge.textContent = isNight ? '🌙 Bóng tối' : '☀️ Ngày';
    mapBadge.classList.toggle('night', isNight);
    el('gameCanvas').closest('.arena-wrap').classList.toggle('night-mode', isNight);

    const urgent = sim.timeLeft <= SUDDEN_TIME;
    el('timerBox').classList.toggle('urgent', urgent);
    el('waveLabel').textContent = urgent ? 'ĐỢT CUỐI' : 'Còn lại';
    if (urgent && !sim.over) el('waveBanner').hidden = false;

    document.querySelectorAll('[data-plant]').forEach((btn) => {
      const id = btn.dataset.plant;
      const def = PLANT_MAP[id];
      const cdLeft = sim.plantCd[id] || 0;
      btn.classList.toggle('selected', !shovelActive && selectedPlant === id);
      btn.classList.toggle('cant-afford', sim.sun < def.cost || cdLeft > 0);
      const ov = btn.querySelector(`[data-pcd="${id}"]`);
      if (ov) ov.style.height = `${Math.min(100, (cdLeft / def.cd) * 100)}%`;
    });
    const shv = document.querySelector('[data-shovel]');
    if (shv) shv.classList.toggle('selected', shovelActive);

    document.querySelectorAll('[data-zombie]').forEach((btn) => {
      const id = btn.dataset.zombie;
      const def = ZOMBIE_MAP[id];
      const cdLeft = sim.zombieCd[id] || 0;
      btn.classList.toggle('selected', selectedZombie === id);
      btn.classList.toggle('cant-afford', sim.brains < def.cost || cdLeft > 0);
      const ov = btn.querySelector(`[data-zcd="${id}"]`);
      if (ov) ov.style.height = `${Math.min(100, (cdLeft / def.cd) * 100)}%`;
    });
  }

  // ===== PARTICLES & FLOATS =====
  function spawnParticles(x, y, color, count = 10, speed = 110) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.8) * speed;
      sim.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        r: 3 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }

  function spawnFloat(x, y, text, color = '#fff') {
    sim.floats.push({ x, y, text, color, life: 0.9 });
  }

  function cellCenter(row, col) {
    return { x: GRID_X + col * CELL_W + CELL_W / 2, y: GRID_Y + row * CELL_H + CELL_H / 2 };
  }

  function emitSfx(name) {
    playSfx(name);
    if (mode === 'online-host') sendNet({ type: 'sfx', sound: name });
  }

  // ===== ACTIONS =====
  function tryPlacePlant(type, row, col, isLocalUser = true) {
    if (!sim || sim.over) return false;
    const def = PLANT_MAP[type];
    if (!def) return false;
    if (row < 0 || row >= ROWS || col < 0 || col > def.maxCol) {
      if (isLocalUser) {
        toast(type === 'cherry' ? 'Bom Đào đặt tối đa ở cột 7.' : 'Cây chỉ trồng ở cột 1–6!', 'err');
        playSfx('err');
      }
      return false;
    }
    if ((sim.plantCd[type] || 0) > 0) { if (isLocalUser) playSfx('err'); return false; }
    if (sim.sun < def.cost) {
      if (isLocalUser) { toast('Không đủ Nắng ☀️!', 'err'); playSfx('err'); }
      return false;
    }
    if (sim.zombies.some((z) => z.type === 'grave' && z.row === row && z.col === col)) {
      if (isLocalUser) { toast('Không thể trồng lên Bia Mộ!', 'err'); playSfx('err'); }
      return false;
    }

    const existing = sim.plants.find((p) => p.row === row && p.col === col);

    // Special Pumpkin Armor: can wrap around an existing plant!
    if (type === 'pumpkin' && existing) {
      if (existing.type === 'pumpkin' || existing.type === 'cherry' || existing.pumpkinHp > 0) {
        if (isLocalUser) { toast('Cây này đã có giáp Bí Ngô hoặc không thể bọc giáp!', 'err'); playSfx('err'); }
        return false;
      }
      sim.sun -= def.cost;
      sim.plantCd[type] = def.cd;
      sim.stats.plantsPlaced += 1;
      existing.pumpkinHp = def.hp;
      existing.pumpkinMaxHp = def.hp;
      const c = cellCenter(row, col);
      spawnParticles(c.x, c.y + 10, '#fb923c', 12, 90);
      spawnFloat(c.x, c.y - 24, '🎃 +Giáp!', '#fed7aa');
      emitSfx('plant');
      updateHud();
      return true;
    }

    if (existing) {
      if (isLocalUser) { toast('Ô này đã có cây rồi (dùng Bí Ngô để bọc giáp).', 'err'); playSfx('err'); }
      return false;
    }

    sim.sun -= def.cost;
    sim.plantCd[type] = def.cd;
    sim.stats.plantsPlaced += 1;
    sim.plants.push({
      id: sim.nextId++,
      type, row, col,
      hp: def.hp,
      maxHp: def.hp,
      timer: type === 'sunflower' ? 4.2 : type === 'cherry' ? 0.72 : type === 'bonkchoy' ? 0.15 : 0.75,
      recoil: 0,
      hitFlash: 0,
      punchAnim: 0,
      punchDir: 1,
      pumpkinHp: 0,
      pumpkinMaxHp: 0
    });
    const c = cellCenter(row, col);
    spawnParticles(c.x, c.y + 18, type === 'hypno' ? '#e879f9' : type === 'pumpkin' ? '#fb923c' : '#86efac', 9, 75);
    emitSfx('plant');
    updateHud();
    return true;
  }

  function tryDigPlant(row, col) {
    const idx = sim.plants.findIndex((p) => p.row === row && p.col === col);
    if (idx === -1) return false;
    const p = sim.plants[idx];
    const c = cellCenter(row, col);
    if (p.pumpkinHp > 0) {
      p.pumpkinHp = 0;
      p.pumpkinMaxHp = 0;
      const refund = Math.round(PLANT_MAP.pumpkin.cost * 0.3);
      sim.sun += refund;
      spawnParticles(c.x, c.y + 12, '#fb923c', 10, 80);
      spawnFloat(c.x, c.y - 10, `+${refund}☀️`, '#facc15');
    } else {
      const refund = Math.round((PLANT_MAP[p.type].cost || 0) * 0.3);
      sim.plants.splice(idx, 1);
      sim.sun += refund;
      spawnParticles(c.x, c.y + 12, '#a16207', 10, 80);
      spawnFloat(c.x, c.y - 10, `+${refund}☀️`, '#facc15');
    }
    playSfx('plant');
    shovelActive = false;
    updateHud();
    return true;
  }

  function trySpawnZombie(type, row, col, isLocalUser = true) {
    if (!sim || sim.over) return false;
    const def = ZOMBIE_MAP[type];
    if (!def || row < 0 || row >= ROWS) return false;
    const spawnCol = Math.max(6, Math.min(8, Number.isFinite(col) ? col : 8));
    if ((sim.zombieCd[type] || 0) > 0) { if (isLocalUser) playSfx('err'); return false; }
    if (sim.brains < def.cost) {
      if (isLocalUser) { toast('Không đủ Não 🧠!', 'err'); playSfx('err'); }
      return false;
    }
    if (def.isGrave && sim.zombies.some((z) => z.type === 'grave' && z.row === row && z.col === spawnCol)) {
      if (isLocalUser) { toast('Ô này đã có Bia Mộ rồi.', 'err'); playSfx('err'); }
      return false;
    }

    sim.brains -= def.cost;
    sim.zombieCd[type] = def.cd;
    sim.stats.zombiesSpawned += 1;

    const spawnX = def.isGrave
      ? GRID_X + spawnCol * CELL_W + CELL_W / 2
      : Math.max(GRID_X + spawnCol * CELL_W + CELL_W * 0.65, GRID_X + 6 * CELL_W + 40);

    sim.zombies.push({
      id: sim.nextId++,
      type, row, col: spawnCol,
      x: spawnX,
      hp: def.hp,
      maxHp: def.hp,
      speed: def.speed,
      dps: def.dps,
      slowTimer: 0,
      stunTimer: 0,
      hitFlash: 0,
      eating: false,
      graveTimer: 6.2,
      phase: Math.random() * Math.PI * 2,
      hypnotized: false,
      gunTimer: 1.1,
      tpTimer: 4.4,
      didSplit: false
    });
    spawnParticles(spawnX, GRID_Y + row * CELL_H + 58, def.isGrave ? '#94a3b8' : type === 'boss' ? '#ef4444' : type === 'naruto' ? '#fb923c' : '#c084fc', type === 'boss' ? 18 : 9, 85);
    emitSfx('spawn');
    if (type === 'boss') toast('👑 BOSS ZOMBIE XUẤT HIỆN!', 'err');
    updateHud();
    return true;
  }

  function tryCollectOrbAt(x, y, actorRole) {
    if (!sim) return false;
    for (let i = sim.orbs.length - 1; i >= 0; i--) {
      const o = sim.orbs[i];
      const dx = x - o.x;
      const dy = y - o.y;
      if (dx * dx + dy * dy <= 34 * 34) {
        if (o.kind === 'sun' && (actorRole === 'plant' || actorRole === 'both')) {
          sim.sun = Math.min(999, sim.sun + o.value);
          spawnFloat(o.x, o.y - 8, `+${o.value}☀️`, '#fef08a');
          playSfx('sun');
          sim.orbs.splice(i, 1);
          updateHud();
          return true;
        }
        if (o.kind === 'brain' && (actorRole === 'zombie' || actorRole === 'both')) {
          sim.brains = Math.min(999, sim.brains + o.value);
          spawnFloat(o.x, o.y - 8, `+${o.value}🧠`, '#f5d0fe');
          playSfx('brain');
          sim.orbs.splice(i, 1);
          updateHud();
          return true;
        }
      }
    }
    return false;
  }

  function damagePlant(plant, dmg) {
    plant.hitFlash = 0.08;
    if (plant.pumpkinHp > 0) {
      plant.pumpkinHp -= dmg;
      if (plant.pumpkinHp <= 0) {
        const overflow = Math.abs(plant.pumpkinHp);
        plant.pumpkinHp = 0;
        plant.pumpkinMaxHp = 0;
        spawnParticles(GRID_X + plant.col * CELL_W + 47, GRID_Y + plant.row * CELL_H + 54, '#fb923c', 12, 95);
        plant.hp -= overflow;
      }
    } else {
      plant.hp -= dmg;
    }
  }

  function explodeCherry(plant) {
    const cx = GRID_X + plant.col * CELL_W + CELL_W / 2;
    const cy = GRID_Y + plant.row * CELL_H + CELL_H / 2;
    sim.shake = 12;
    spawnParticles(cx, cy, '#ef4444', 28, 220);
    spawnParticles(cx, cy, '#facc15', 18, 170);
    spawnFloat(cx, cy - 22, 'BÙM!!', '#fef08a');
    emitSfx('boom');

    for (let i = sim.zombies.length - 1; i >= 0; i--) {
      const z = sim.zombies[i];
      if (z.hypnotized) continue;
      const zCol = (z.x - GRID_X) / CELL_W;
      if (Math.abs(z.row - plant.row) <= 1 && Math.abs(zCol - (plant.col + 0.5)) <= 1.85) {
        z.hp -= 285;
        z.hitFlash = 0.25;
        if (z.hp <= 0) {
          spawnParticles(z.x, GRID_Y + z.row * CELL_H + 52, '#7e22ce', 12, 110);
          sim.zombies.splice(i, 1);
          sim.stats.zombiesKilled += 1;
        }
      }
    }
  }

  function splitCloneZombie(z) {
    z.didSplit = true;
    const yBase = GRID_Y + z.row * CELL_H + 52;
    spawnParticles(z.x, yBase, '#e2e8f0', 16, 120);
    spawnFloat(z.x, yBase - 34, 'PHÂN THÂN!', '#67e8f9');
    emitSfx('teleport');

    const offsets = [
      { row: z.row, dx: 18 },
      { row: z.row + (z.row < ROWS - 1 ? 1 : -1), dx: -8 }
    ];
    offsets.forEach((off) => {
      sim.zombies.push({
        id: sim.nextId++,
        type: 'cloneMini',
        row: off.row,
        col: z.col,
        x: Math.min(CANVAS_W - 24, Math.max(GRID_X + 30, z.x + off.dx)),
        hp: CLONE_MINI_DEF.hp,
        maxHp: CLONE_MINI_DEF.hp,
        speed: CLONE_MINI_DEF.speed,
        dps: CLONE_MINI_DEF.dps,
        slowTimer: z.slowTimer,
        stunTimer: 0,
        hitFlash: 0.15,
        eating: false,
        graveTimer: 0,
        phase: Math.random() * Math.PI * 2,
        hypnotized: z.hypnotized,
        gunTimer: 0,
        tpTimer: 0,
        didSplit: true
      });
    });
  }

  // ===== AI (SOLO MODE) =====
  function runAi(dt) {
    if (mode !== 'solo-plant' && mode !== 'solo-zombie') return;
    sim.aiTimer -= dt;
    if (sim.aiTimer > 0) return;

    if (mode === 'solo-plant') {
      const graves = sim.zombies.filter((z) => z.type === 'grave' && !z.hypnotized).length;
      const rush = sim.timeLeft <= SUDDEN_TIME;
      sim.aiTimer = rush ? 1.0 : 1.95;

      if (graves < 2 && sim.brains >= 50 && Math.random() < 0.4) {
        trySpawnZombie('grave', Math.floor(Math.random() * ROWS), 7 + Math.floor(Math.random() * 2), false);
        return;
      }

      const laneScores = [0, 1, 2, 3, 4].map((r) =>
        sim.plants.filter((p) => p.row === r && p.type !== 'sunflower').length
      );
      const targetRow = Math.random() < 0.6
        ? laneScores.indexOf(Math.min(...laneScores))
        : Math.floor(Math.random() * ROWS);

      const roll = Math.random();
      if (sim.brains >= 325 && (rush || roll < 0.25)) trySpawnZombie('boss', targetRow, 8, false);
      else if (sim.brains >= 225 && roll < 0.35) trySpawnZombie('garg', targetRow, 8, false);
      else if (sim.brains >= 175 && roll < 0.5) trySpawnZombie(Math.random() < 0.5 ? 'naruto' : 'football', targetRow, 8, false);
      else if (sim.brains >= 160 && roll < 0.68) trySpawnZombie(Math.random() < 0.5 ? 'clone' : 'gunner', targetRow, 8, false);
      else if (sim.brains >= 125 && roll < 0.8) trySpawnZombie('sprinter', targetRow, 8, false);
      else if (sim.brains >= 100 && roll < 0.9) trySpawnZombie('cone', targetRow, 8, false);
      else if (sim.brains >= 50) trySpawnZombie('walker', targetRow, 8, false);
    } else {
      // Plant AI
      sim.aiTimer = 1.5;
      const sunflowers = sim.plants.filter((p) => p.type === 'sunflower').length;
      const rowThreats = [0, 1, 2, 3, 4].map((r) =>
        sim.zombies.filter((z) => z.row === r && z.type !== 'grave' && !z.hypnotized)
      );

      const hotRow = rowThreats.findIndex((arr) => arr.length >= 2 && arr.some((z) => z.x < GRID_X + 5.2 * CELL_W));
      if (hotRow !== -1 && sim.sun >= 150 && (sim.plantCd.cherry || 0) <= 0) {
        const z = rowThreats[hotRow][0];
        const col = Math.max(0, Math.min(5, Math.floor((z.x - GRID_X) / CELL_W)));
        if (tryPlacePlant('cherry', hotRow, col, false)) return;
      }

      if (sunflowers < 4 && sim.sun >= 50) {
        for (let r = 0; r < ROWS; r++) {
          if (!sim.plants.some((p) => p.row === r && p.col === 0)) {
            if (tryPlacePlant('sunflower', r, 0, false)) return;
          }
        }
      }

      for (let r = 0; r < ROWS; r++) {
        if (rowThreats[r].length > 0) {
          const attackers = sim.plants.filter((p) => p.row === r && ['peashooter', 'snowpea', 'corn', 'bonkchoy'].includes(p.type)).length;
          if (attackers < 2) {
            for (const col of [1, 2, 3]) {
              if (!sim.plants.some((p) => p.row === r && p.col === col)) {
                const pick = sim.sun >= 175 && Math.random() < 0.38
                  ? 'corn'
                  : sim.sun >= 150 && Math.random() < 0.55
                  ? (Math.random() < 0.5 ? 'snowpea' : 'bonkchoy')
                  : 'peashooter';
                if (tryPlacePlant(pick, r, col, false)) return;
              }
            }
          }
          const threatClose = rowThreats[r].some((z) => z.x < GRID_X + 5.6 * CELL_W);
          if (threatClose && sim.sun >= 125 && Math.random() < 0.25 && !sim.plants.some((p) => p.row === r && p.col === 4)) {
            if (tryPlacePlant('hypno', r, 4, false)) return;
          }
          if (sim.sun >= 50 && !sim.plants.some((p) => p.row === r && p.col === 4)) {
            if (tryPlacePlant('wallnut', r, 4, false)) return;
          }
          // Pumpkin armor on front shooter
          const front = sim.plants.find((p) => p.row === r && p.pumpkinHp <= 0 && p.type !== 'cherry');
          if (front && sim.sun >= 125 && Math.random() < 0.25) {
            if (tryPlacePlant('pumpkin', front.row, front.col, false)) return;
          }
        }
      }

      if (sim.sun >= 100) {
        const r = Math.floor(Math.random() * ROWS);
        for (const col of [1, 2]) {
          if (!sim.plants.some((p) => p.row === r && p.col === col)) {
            if (tryPlacePlant('peashooter', r, col, false)) return;
          }
        }
      }
    }
  }

  // ===== UPDATE SIMULATION =====
  function updateSim(dt) {
    if (!sim || sim.over) return;
    const isNight = sim.mapTheme === 'night';

    sim.timeLeft = Math.max(0, sim.timeLeft - dt);
    const econMult = sim.timeLeft <= SUDDEN_TIME ? 1.5 : 1.0;

    if (sim.timeLeft <= SUDDEN_TIME && !sim.suddenTriggered) {
      sim.suddenTriggered = true;
      toast('⚡ Đợt tấn công cuối! Nắng & Não tăng ×1.5!', 'info');
    }

    Object.keys(sim.plantCd).forEach((k) => { sim.plantCd[k] = Math.max(0, sim.plantCd[k] - dt); });
    Object.keys(sim.zombieCd).forEach((k) => { sim.zombieCd[k] = Math.max(0, sim.zombieCd[k] - dt); });

    // Passive Brain income
    sim.brains = Math.min(999, sim.brains + 13.0 * econMult * dt);

    // Sky Sun drops (slower at night like PvZ Night mode)
    sim.skySunTimer -= dt * econMult;
    if (sim.skySunTimer <= 0) {
      sim.skySunTimer = isNight ? 8.2 : 5.4;
      const col = Math.floor(Math.random() * 6);
      const row = Math.floor(Math.random() * ROWS);
      sim.orbs.push({
        id: sim.nextId++,
        kind: 'sun',
        x: GRID_X + col * CELL_W + 25 + Math.random() * 44,
        y: 12,
        targetY: GRID_Y + row * CELL_H + 56,
        life: ORB_AUTO_COLLECT_SEC,
        value: 25
      });
    }

    // Bonus Brain orb drops
    sim.brainOrbTimer -= dt * econMult;
    if (sim.brainOrbTimer <= 0) {
      sim.brainOrbTimer = 7.2;
      const row = Math.floor(Math.random() * ROWS);
      sim.orbs.push({
        id: sim.nextId++,
        kind: 'brain',
        x: GRID_X + (6 + Math.random() * 2.6) * CELL_W,
        y: 16,
        targetY: GRID_Y + row * CELL_H + 56,
        life: ORB_AUTO_COLLECT_SEC,
        value: 25
      });
    }

    // AUTO-COLLECT ORBS AFTER 2 SECONDS
    for (let i = sim.orbs.length - 1; i >= 0; i--) {
      const o = sim.orbs[i];
      if (o.y < o.targetY) o.y = Math.min(o.targetY, o.y + 110 * dt);
      o.life -= dt;
      if (o.life <= 0) {
        if (o.kind === 'sun') {
          sim.sun = Math.min(999, sim.sun + o.value);
          spawnFloat(o.x, o.y - 8, `+${o.value}☀️`, '#fef08a');
          playSfx('sun');
        } else {
          sim.brains = Math.min(999, sim.brains + o.value);
          spawnFloat(o.x, o.y - 8, `+${o.value}🧠`, '#f5d0fe');
          playSfx('brain');
        }
        sim.orbs.splice(i, 1);
      }
    }

    // Update Plants
    for (let i = sim.plants.length - 1; i >= 0; i--) {
      const p = sim.plants[i];
      p.recoil = Math.max(0, p.recoil - dt * 5);
      p.punchAnim = Math.max(0, p.punchAnim - dt * 6);
      p.hitFlash = Math.max(0, p.hitFlash - dt);
      p.timer -= dt;

      const px = GRID_X + p.col * CELL_W + CELL_W / 2;
      const py = GRID_Y + p.row * CELL_H + 40;

      if (p.type === 'sunflower' && p.timer <= 0) {
        p.timer = 7.0 / econMult;
        const c = cellCenter(p.row, p.col);
        sim.orbs.push({
          id: sim.nextId++,
          kind: 'sun',
          x: c.x + (Math.random() * 24 - 12),
          y: c.y - 26,
          targetY: c.y + 18,
          life: ORB_AUTO_COLLECT_SEC,
          value: 25
        });
      } else if (p.type === 'cherry' && p.timer <= 0) {
        sim.plants.splice(i, 1);
        explodeCherry(p);
      } else if (p.type === 'bonkchoy' && p.timer <= 0) {
        // Punch closest enemy zombie within 1.25 cells in front OR behind!
        let target = null;
        let bestDist = Infinity;
        for (const z of sim.zombies) {
          if (z.hypnotized || z.row !== p.row) continue;
          const dx = z.x - px;
          if (Math.abs(dx) <= CELL_W * 1.25 && Math.abs(dx) < bestDist) {
            bestDist = Math.abs(dx);
            target = z;
          }
        }
        if (target) {
          p.timer = 0.52;
          p.punchAnim = 1;
          p.punchDir = target.x >= px ? 1 : -1;
          target.hp -= 34;
          target.hitFlash = 0.14;
          spawnParticles(target.x, py + 12, '#fef08a', 5, 85);
          playSfx('punch');
        } else {
          p.timer = 0.15;
        }
      } else if ((p.type === 'peashooter' || p.type === 'snowpea' || p.type === 'corn') && p.timer <= 0) {
        const hasTarget = sim.zombies.some((z) => !z.hypnotized && z.row === p.row && z.x > px - 10);
        if (hasTarget) {
          p.recoil = 1;
          if (p.type === 'corn') {
            p.timer = 1.42;
            const isButter = Math.random() < 0.30;
            sim.bullets.push({
              id: sim.nextId++,
              row: p.row,
              x: px + 24,
              y: py - 2,
              speed: isButter ? 330 : 375,
              dmg: isButter ? 44 : 22,
              ice: false,
              kind: isButter ? 'butter' : 'corn'
            });
            playSfx('shoot');
          } else {
            p.timer = p.type === 'snowpea' ? 1.42 : 1.3;
            sim.bullets.push({
              id: sim.nextId++,
              row: p.row,
              x: px + 24,
              y: py,
              speed: 380,
              dmg: p.type === 'snowpea' ? 19 : 23,
              ice: p.type === 'snowpea',
              kind: p.type === 'snowpea' ? 'ice' : 'pea'
            });
            playSfx(p.type === 'snowpea' ? 'ice' : 'shoot');
          }
        } else {
          p.timer = 0.25;
        }
      }
    }

    // Update Plant Bullets
    for (let i = sim.bullets.length - 1; i >= 0; i--) {
      const b = sim.bullets[i];
      b.x += b.speed * dt;
      if (b.x > CANVAS_W + 24) { sim.bullets.splice(i, 1); continue; }
      let hit = false;
      for (let j = sim.zombies.length - 1; j >= 0; j--) {
        const z = sim.zombies[j];
        if (z.hypnotized) continue; // Don't shoot friendly hypnotized zombies!
        if (z.row === b.row && Math.abs(z.x - b.x) < 28) {
          z.hp -= b.dmg;
          z.hitFlash = 0.14;
          if (b.ice && z.type !== 'grave') z.slowTimer = 3.0;
          if (b.kind === 'butter' && z.type !== 'grave') {
            z.stunTimer = 2.6;
            spawnFloat(z.x, GRID_Y + z.row * CELL_H + 14, 'CHOÁNG!', '#fde047');
          }
          spawnParticles(b.x, b.y, b.kind === 'butter' ? '#facc15' : b.ice ? '#38bdf8' : b.kind === 'corn' ? '#fde047' : '#86efac', 5, 75);
          hit = true;
          break;
        }
      }
      if (hit) sim.bullets.splice(i, 1);
    }

    // Update Enemy Gunner Bullets (fly LEFT hitting Plants)
    for (let i = sim.enemyBullets.length - 1; i >= 0; i--) {
      const b = sim.enemyBullets[i];
      b.x -= b.speed * dt;
      if (b.x < GRID_X - 20) { sim.enemyBullets.splice(i, 1); continue; }
      let hit = false;
      for (let j = sim.plants.length - 1; j >= 0; j--) {
        const p = sim.plants[j];
        if (p.row === b.row && p.type !== 'cherry') {
          const px = GRID_X + p.col * CELL_W + CELL_W / 2;
          if (Math.abs(px - b.x) < 28) {
            damagePlant(p, b.dmg);
            spawnParticles(b.x, b.y, '#c084fc', 5, 65);
            if (p.hp <= 0) {
              sim.plants.splice(j, 1);
              spawnParticles(px, GRID_Y + p.row * CELL_H + 54, '#22c55e', 9, 85);
            }
            hit = true;
            break;
          }
        }
      }
      if (hit) sim.enemyBullets.splice(i, 1);
    }

    // Update Zombies (including Hypnotized, Gunner, Naruto, Clone, Boss!)
    for (let i = sim.zombies.length - 1; i >= 0; i--) {
      const z = sim.zombies[i];

      // Check Clone split before death removal
      if (z.type === 'clone' && !z.didSplit && z.hp > 0 && z.hp <= z.maxHp * 0.55) {
        splitCloneZombie(z);
      }

      if (z.hp <= 0) {
        spawnParticles(z.x, GRID_Y + z.row * CELL_H + 54, z.type === 'grave' ? '#94a3b8' : z.type === 'boss' ? '#ef4444' : '#a855f7', z.type === 'boss' ? 22 : 11, 110);
        sim.zombies.splice(i, 1);
        if (!z.hypnotized) sim.stats.zombiesKilled += 1;
        continue;
      }

      z.hitFlash = Math.max(0, z.hitFlash - dt);
      if (z.slowTimer > 0) z.slowTimer = Math.max(0, z.slowTimer - dt);
      if (z.stunTimer > 0) {
        z.stunTimer = Math.max(0, z.stunTimer - dt);
        continue; // Buttered/Stunned in place!
      }
      z.phase += dt * (z.slowTimer > 0 ? 3.2 : 6.0);

      // Tombstone passive Brain gen
      if (z.type === 'grave') {
        z.graveTimer -= dt * econMult;
        if (z.graveTimer <= 0) {
          z.graveTimer = 7.6;
          sim.brains = Math.min(999, sim.brains + 12);
          spawnFloat(z.x, GRID_Y + z.row * CELL_H + 18, '+12🧠', '#e9d5ff');
        }
        continue;
      }

      const slowFactor = z.slowTimer > 0 ? 0.55 : 1.0;

      // HYPNOTIZED ZOMBIE walks RIGHT and fights enemy zombies/graves!
      if (z.hypnotized) {
        let enemy = null;
        for (const other of sim.zombies) {
          if (!other.hypnotized && other.row === z.row && other.x >= z.x - 16 && other.x <= z.x + 42) {
            enemy = other;
            break;
          }
        }
        if (enemy) {
          z.eating = true;
          enemy.hp -= z.dps * 1.15 * slowFactor * dt;
          enemy.hitFlash = 0.08;
        } else {
          z.eating = false;
          z.x += z.speed * slowFactor * dt;
        }
        if (z.x > CANVAS_W + 40) sim.zombies.splice(i, 1);
        continue;
      }

      // NARUTO TELEPORT
      if (z.type === 'naruto' && z.x > GRID_X + 180) {
        z.tpTimer -= dt * slowFactor;
        if (z.tpTimer <= 0) {
          z.tpTimer = 4.8;
          const yMid = GRID_Y + z.row * CELL_H + 54;
          spawnParticles(z.x, yMid, '#f8fafc', 14, 110);
          const newX = Math.max(GRID_X + 36, z.x - 148);
          z.x = newX;
          spawnParticles(z.x, yMid, '#fb923c', 14, 115);
          spawnFloat(z.x, yMid - 34, 'DỊCH CHUYỂN!', '#fdba74');
          emitSfx('teleport');
        }
      }

      // GUNNER RANGED ATTACK (stops within ~350px of a plant in its row to shoot!)
      let gunnerShooting = false;
      if (z.type === 'gunner') {
        const plantInFront = sim.plants.find((p) => {
          if (p.row !== z.row || p.type === 'cherry') return false;
          const px = GRID_X + p.col * CELL_W + CELL_W / 2;
          return px < z.x - 18 && z.x - px <= 370;
        });
        if (plantInFront) {
          gunnerShooting = true;
          z.gunTimer -= dt * slowFactor;
          if (z.gunTimer <= 0) {
            z.gunTimer = 1.38;
            sim.enemyBullets.push({
              id: sim.nextId++,
              row: z.row,
              x: z.x - 22,
              y: GRID_Y + z.row * CELL_H + 44,
              speed: 310,
              dmg: 18
            });
            playSfx('gun');
          }
        }
      }

      // Check biting plant
      let target = null;
      for (const p of sim.plants) {
        if (p.row === z.row && p.type !== 'cherry') {
          const px = GRID_X + p.col * CELL_W + CELL_W / 2;
          if (z.x >= px - 12 && z.x <= px + 36) {
            target = p;
            break;
          }
        }
      }

      if (target) {
        z.eating = true;
        // Hypno-shroom turns zombie to Plant's side when bitten (unless protected by pumpkin armor!)
        if (target.type === 'hypno' && target.pumpkinHp <= 0) {
          const pIdx = sim.plants.indexOf(target);
          if (pIdx !== -1) sim.plants.splice(pIdx, 1);
          z.hypnotized = true;
          z.hp = Math.min(z.maxHp, z.hp + 45);
          spawnParticles(z.x, GRID_Y + z.row * CELL_H + 52, '#e879f9', 18, 130);
          spawnFloat(z.x, GRID_Y + z.row * CELL_H + 16, 'THÔI MIÊN!', '#f0abfc');
          emitSfx('hypno');
          continue;
        }
        damagePlant(target, z.dps * slowFactor * dt);
        if (target.hp <= 0) {
          const idx = sim.plants.indexOf(target);
          if (idx !== -1) sim.plants.splice(idx, 1);
          spawnParticles(GRID_X + target.col * CELL_W + 47, GRID_Y + target.row * CELL_H + 54, '#22c55e', 10, 90);
        }
      } else if (!gunnerShooting) {
        z.eating = false;
        z.x -= z.speed * slowFactor * dt;
      } else {
        z.eating = false;
      }

      // Lawnmower or house breach check
      if (z.x <= GRID_X - 6) {
        const m = sim.mowers[z.row];
        if (m && m.active && !m.running) {
          m.running = true;
          emitSfx('mower');
          toast(`🚜 Xe cắt cỏ hàng ${z.row + 1} xuất kích!`, 'info');
        } else if (z.x <= GRID_X - 58) {
          endGame('zombie', `Zombie đã tràn vào nhà ở hàng ${z.row + 1}!`);
          return;
        }
      }
    }

    // Update Lawnmowers
    sim.mowers.forEach((m) => {
      if (!m.running) return;
      m.x += 520 * dt;
      for (let i = sim.zombies.length - 1; i >= 0; i--) {
        const z = sim.zombies[i];
        if (!z.hypnotized && z.row === m.row && z.type !== 'grave' && Math.abs(z.x - m.x) < 44) {
          spawnParticles(z.x, GRID_Y + z.row * CELL_H + 52, '#a855f7', 12, 130);
          sim.zombies.splice(i, 1);
          sim.stats.zombiesKilled += 1;
        }
      }
      if (m.x > CANVAS_W + 40) { m.running = false; m.active = false; }
    });

    // Particles & Floating texts
    for (let i = sim.particles.length - 1; i >= 0; i--) {
      const pt = sim.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 220 * dt;
      pt.life -= dt;
      if (pt.life <= 0) sim.particles.splice(i, 1);
    }
    for (let i = sim.floats.length - 1; i >= 0; i--) {
      const f = sim.floats[i];
      f.y -= 42 * dt;
      f.life -= dt;
      if (f.life <= 0) sim.floats.splice(i, 1);
    }
    sim.shake = Math.max(0, sim.shake - dt * 32);

    runAi(dt);

    if (sim.timeLeft <= 0) {
      endGame('plant', 'Khu vườn đã đứng vững suốt 3 phút!');
    }
  }

  function endGame(winner, reason) {
    sim.over = true;
    sim.winner = winner;
    sim.winReason = reason;
    playSfx('win');
    if (mode === 'online-host') {
      sendNet({ type: 'state', state: serializeState() });
      sendNet({ type: 'sfx', sound: 'win' });
    }
    showResultModal();
  }

  function showResultModal() {
    const isPlantWin = sim.winner === 'plant';
    el('resultEmoji').textContent = isPlantWin ? '🌻🏆' : '🧟👑';
    el('resultTitle').textContent = isPlantWin ? 'Phe Cây Chiến Thắng!' : 'Phe Zombie Chiến Thắng!';
    el('resultSub').textContent = sim.winReason || '';
    el('resultStats').innerHTML = `
      <div class="stat-chip"><strong>${sim.stats.plantsPlaced}</strong><span>Cây đã trồng</span></div>
      <div class="stat-chip"><strong>${sim.stats.zombiesSpawned}</strong><span>Zombie đã thả</span></div>
      <div class="stat-chip"><strong>${sim.stats.zombiesKilled}</strong><span>Đã tiêu diệt</span></div>
    `;
    el('resultModal').hidden = false;
  }

  function serializeState() {
    return {
      mapTheme: sim.mapTheme,
      timeLeft: sim.timeLeft,
      over: sim.over,
      winner: sim.winner,
      winReason: sim.winReason,
      sun: Math.round(sim.sun),
      brains: Math.round(sim.brains),
      plants: sim.plants,
      zombies: sim.zombies,
      bullets: sim.bullets,
      enemyBullets: sim.enemyBullets,
      orbs: sim.orbs,
      particles: sim.particles,
      floats: sim.floats,
      mowers: sim.mowers,
      plantCd: sim.plantCd,
      zombieCd: sim.zombieCd,
      shake: sim.shake,
      stats: sim.stats
    };
  }

  // ===== RENDERER =====
  function drawHpBar(x, y, w, ratio, color, tall = false) {
    if (ratio >= 0.99 && !tall) return;
    const h = tall ? 8 : 6;
    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    ctx.fillRect(x - w / 2, y, w, h);
    ctx.fillStyle = ratio > 0.45 ? color : '#ef4444';
    ctx.fillRect(x - w / 2 + 1, y + 1, Math.max(0, (w - 2) * Math.max(0, ratio)), h - 2);
  }

  function drawPumpkinShell(cx, cy, ratio) {
    ctx.save();
    ctx.translate(cx, cy + 16);
    ctx.fillStyle = '#ea580c';
    ctx.beginPath(); ctx.ellipse(-18, 0, 14, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(18, 0, 14, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.ellipse(0, 2, 24, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 2; ctx.stroke();
    // Carved smile
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(-4, -8); ctx.lineTo(-1, -2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(4, -8); ctx.lineTo(1, -2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 6, 8, 0.1, Math.PI - 0.1); ctx.fill();
    ctx.restore();
    drawHpBar(cx, cy + 36, 48, ratio, '#fb923c');
  }

  function drawPlant(p) {
    const cx = GRID_X + p.col * CELL_W + CELL_W / 2;
    const cy = GRID_Y + p.row * CELL_H + CELL_H / 2 + 10;
    const bob = Math.sin(animClock * 4.5 + p.row + p.col) * 2.4;
    const flash = p.hitFlash > 0;

    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 28, 26, 9, 0, 0, Math.PI * 2); ctx.fill();

    // Draw back rim of pumpkin armor if wrapping another plant
    if (p.pumpkinHp > 0 && p.type !== 'pumpkin') {
      ctx.fillStyle = '#c2410c';
      ctx.beginPath(); ctx.ellipse(cx, cy + 12, 32, 18, 0, 0, Math.PI * 2); ctx.fill();
    }

    ctx.save();
    ctx.translate(cx - p.recoil * 5, cy + bob);

    if (p.type === 'sunflower') {
      ctx.strokeStyle = '#15803d'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(0, 0); ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.ellipse(-12, 18, 12, 6, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(12, 18, 12, 6, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#facc15';
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 / 12) * i + animClock * 0.4;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * 19, -8 + Math.sin(a) * 19, 8, 5, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#92400e';
      ctx.beginPath(); ctx.arc(0, -8, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-5, -11, 2.5, 0, Math.PI * 2); ctx.arc(5, -11, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -6, 6, 0.15, Math.PI - 0.15); ctx.stroke();
    } else if (p.type === 'peashooter' || p.type === 'snowpea') {
      const isIce = p.type === 'snowpea';
      ctx.strokeStyle = isIce ? '#0284c7' : '#15803d'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(0, 0); ctx.stroke();
      ctx.fillStyle = isIce ? '#38bdf8' : '#22c55e';
      ctx.beginPath(); ctx.ellipse(-11, 22, 13, 6, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(11, 22, 13, 6, 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : (isIce ? '#7dd3fc' : '#4ade80');
      ctx.beginPath(); ctx.arc(-2, -10, 18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isIce ? '#0369a1' : '#15803d'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = flash ? '#fff' : (isIce ? '#38bdf8' : '#22c55e');
      ctx.beginPath(); ctx.roundRect(10, -18, 17, 15, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.ellipse(25, -10.5, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(4, -15, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(5, -16, 1.2, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'wallnut') {
      const dmg = p.hp / p.maxHp;
      ctx.fillStyle = flash ? '#fff' : '#b45309';
      ctx.beginPath(); ctx.ellipse(0, 2, 23, 27, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.ellipse(-6, -4, 10, 14, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-8, -6, 5.5, 0, Math.PI * 2); ctx.arc(8, -6, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(-7, -5, 2.5, 0, Math.PI * 2); ctx.arc(9, -5, 2.5, 0, Math.PI * 2); ctx.fill();
      if (dmg < 0.65) {
        ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-12, -18); ctx.lineTo(-4, -10); ctx.lineTo(-9, 0); ctx.stroke();
      }
      if (dmg < 0.35) {
        ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(2, 12); ctx.lineTo(9, 20); ctx.stroke();
      }
    } else if (p.type === 'cherry') {
      const pulse = 1 + Math.sin(animClock * 26) * 0.14;
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = '#15803d'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-12, -2); ctx.quadraticCurveTo(-2, -28, 12, -2); ctx.stroke();
      [-12, 12].forEach((ox) => {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.arc(ox, 8, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(ox - 5, 4, 3, 0, Math.PI * 2); ctx.arc(ox + 4, 4, 3, 0, Math.PI * 2); ctx.fill();
      });
    } else if (p.type === 'bonkchoy') {
      // Bắp Cải Đấm — leafy boxer with extending boxing glove!
      ctx.fillStyle = flash ? '#fff' : '#16a34a';
      ctx.beginPath(); ctx.ellipse(0, 6, 20, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath(); ctx.ellipse(-10, -10, 9, 14, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(10, -10, 9, 14, 0.35, 0, Math.PI * 2); ctx.fill();
      // Angry eyes & brow
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-6, -2, 4.5, 0, Math.PI * 2); ctx.arc(6, -2, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(-5, -2, 2.2, 0, Math.PI * 2); ctx.arc(7, -2, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#14532d'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(-2, -5); ctx.moveTo(11, -8); ctx.lineTo(2, -5); ctx.stroke();
      // Boxing gloves!
      const rightReach = p.punchDir === 1 ? p.punchAnim * 26 : 0;
      const leftReach = p.punchDir === -1 ? p.punchAnim * 26 : 0;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(18 + rightReach, 2, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(-18 - leftReach, 4, leftReach > 0 ? 10 : 8, 0, Math.PI * 2); ctx.fill();
      ctx.stroke();
    } else if (p.type === 'hypno') {
      // Cây Thôi Miên — glowing swirling hypno mushroom!
      ctx.fillStyle = 'rgba(232,121,249,0.28)';
      ctx.beginPath(); ctx.arc(0, -6, 30 + Math.sin(animClock * 6) * 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#f5d0fe';
      ctx.beginPath(); ctx.roundRect(-9, 2, 18, 22, 6); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#d946ef';
      ctx.beginPath(); ctx.ellipse(0, -6, 22, 16, 0, Math.PI, 0, false); ctx.lineTo(22, -4); ctx.lineTo(-22, -4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, -10, 8, animClock * 3, animClock * 3 + Math.PI * 1.4); ctx.stroke();
      ctx.fillStyle = '#86198f';
      ctx.beginPath(); ctx.arc(-4, 10, 2.2, 0, Math.PI * 2); ctx.arc(4, 10, 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'corn') {
      // Cây Bắp — Kernel-pult with golden butter on catapult!
      ctx.fillStyle = flash ? '#fff' : '#16a34a';
      ctx.beginPath(); ctx.ellipse(-10, 20, 14, 7, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(10, 20, 14, 7, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#facc15';
      ctx.beginPath(); ctx.roundRect(-15, -18, 30, 38, 13); ctx.fill();
      ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 2; ctx.stroke();
      // Kernels grid lines
      ctx.strokeStyle = 'rgba(161,98,7,0.4)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(14, -4); ctx.moveTo(-14, 6); ctx.lineTo(14, 6); ctx.moveTo(0, -18); ctx.lineTo(0, 18); ctx.stroke();
      // Eyes
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(-6, -10, 2.8, 0, Math.PI * 2); ctx.arc(6, -10, 2.8, 0, Math.PI * 2); ctx.fill();
      // Little butter spoon on top
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(-16, -28); ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-22, -35, 13, 9);
    } else if (p.type === 'pumpkin') {
      ctx.restore();
      drawPumpkinShell(cx, cy - 12, p.hp / p.maxHp);
      return;
    }

    ctx.restore();

    if (p.pumpkinHp > 0 && p.type !== 'pumpkin') {
      drawPumpkinShell(cx, cy, p.pumpkinHp / p.pumpkinMaxHp);
    }
    drawHpBar(cx, cy - 36, 48, p.hp / p.maxHp, '#22c55e');
  }

  function drawZombie(z) {
    const cy = GRID_Y + z.row * CELL_H + CELL_H / 2 + 12;
    const isSlow = z.slowTimer > 0;
    const flash = z.hitFlash > 0;
    const isNight = sim.mapTheme === 'night';

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(z.x, cy + 28, z.type === 'boss' ? 36 : z.type === 'garg' ? 30 : 21, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(z.x, cy);

    if (z.hypnotized) {
      // Pink hypnotized aura & flip facing RIGHT!
      ctx.fillStyle = 'rgba(232,121,249,0.28)';
      ctx.beginPath(); ctx.arc(0, -4, 34, 0, Math.PI * 2); ctx.fill();
      ctx.scale(-1, 1);
    }

    if (z.type === 'grave') {
      ctx.fillStyle = flash ? '#fff' : '#64748b';
      ctx.beginPath(); ctx.roundRect(-22, -20, 44, 48, [22, 22, 4, 4]); ctx.fill();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = isNight ? '#c4b5fd' : '#e9d5ff';
      ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('RIP', 0, 6);
      ctx.restore();
      drawHpBar(z.x, cy - 32, 44, z.hp / z.maxHp, '#c084fc');
      return;
    }

    const scale = z.type === 'boss' ? 1.48 : z.type === 'garg' ? 1.26 : z.type === 'cloneMini' ? 0.78 : 1.0;
    const sway = Math.sin(z.phase) * 3;
    ctx.scale(scale, scale);
    ctx.translate(0, Math.abs(Math.sin(z.phase)) * -3);

    // Boss cape + aura
    if (z.type === 'boss') {
      ctx.fillStyle = 'rgba(239,68,68,0.22)';
      ctx.beginPath(); ctx.arc(0, -10, 32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#991b1b';
      ctx.beginPath(); ctx.moveTo(6, -10); ctx.lineTo(24, 24); ctx.lineTo(6, 22); ctx.closePath(); ctx.fill();
    }

    // Torso
    const bodyColors = {
      walker: '#52525b', cone: '#52525b', sprinter: '#be123c', garg: '#312e81',
      football: '#dc2626', boss: '#1e1b4b', gunner: '#0f766e',
      naruto: '#f97316', clone: '#0e7490', cloneMini: '#22d3ee'
    };
    ctx.fillStyle = flash ? '#fff' : (isSlow ? '#3b82f6' : (bodyColors[z.type] || '#52525b'));
    ctx.beginPath(); ctx.roundRect(-13, -6, 26, 28, 7); ctx.fill();

    // Legs
    ctx.fillStyle = z.type === 'naruto' ? '#ea580c' : '#1e293b';
    ctx.fillRect(-10 + sway * 0.6, 18, 8, 12);
    ctx.fillRect(2 - sway * 0.6, 18, 8, 12);

    // Arms / Weapon
    if (z.type === 'gunner') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-30, 0, 22, 9);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(-34, 1, 6, 7);
    } else {
      ctx.fillStyle = flash ? '#fff' : (isSlow ? '#93c5fd' : '#84a98c');
      ctx.beginPath(); ctx.roundRect(-24, -2 + (z.eating ? sway : 0), 16, 7, 3); ctx.fill();
    }

    // Head
    ctx.fillStyle = flash ? '#fff' : (z.hypnotized ? '#f0abfc' : isSlow ? '#93c5fd' : '#a3b18a');
    ctx.beginPath(); ctx.arc(-2, -18, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = z.type === 'boss' ? '#ef4444' : '#3f6212'; ctx.lineWidth = 2; ctx.stroke();

    // Eyes (glow extra bright at night!)
    ctx.fillStyle = z.hypnotized ? '#fff' : (isNight ? '#fef08a' : '#fef08a');
    ctx.beginPath(); ctx.arc(-8, -20, 4.2, 0, Math.PI * 2); ctx.arc(2, -20, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = z.hypnotized ? '#d946ef' : '#0f172a';
    ctx.beginPath(); ctx.arc(-9, -20, 2, 0, Math.PI * 2); ctx.arc(1, -20, 1.8, 0, Math.PI * 2); ctx.fill();

    // Accessories per type
    if (z.type === 'cone') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(-14, -29); ctx.lineTo(10, -29); ctx.lineTo(-2, -52); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-7, -38, 10, 4);
    } else if (z.type === 'sprinter') {
      ctx.fillStyle = '#facc15'; ctx.fillRect(-16, -29, 28, 6);
    } else if (z.type === 'garg') {
      ctx.fillStyle = '#7c2d12'; ctx.fillRect(-26, -38, 7, 50);
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(-22.5, -38, 8, 0, Math.PI * 2); ctx.fill();
    } else if (z.type === 'football') {
      // Baseball/Football cap with visor
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath(); ctx.arc(-2, -24, 15, Math.PI, 0); ctx.fill();
      ctx.fillRect(-22, -26, 20, 5);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('7', 0, 12);
    } else if (z.type === 'boss') {
      // Golden Crown!
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-14, -30); ctx.lineTo(-14, -44); ctx.lineTo(-6, -36);
      ctx.lineTo(0, -48); ctx.lineTo(6, -36); ctx.lineTo(12, -44); ctx.lineTo(12, -30);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#a16207'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (z.type === 'naruto') {
      // Blonde spiky hair + headband!
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-15, -28); ctx.lineTo(-12, -42); ctx.lineTo(-4, -33);
      ctx.lineTo(2, -44); ctx.lineTo(8, -32); ctx.lineTo(14, -38); ctx.lineTo(12, -26);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-16, -28, 28, 6);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-10, -27, 12, 4);
    } else if (z.type === 'clone') {
      ctx.fillStyle = '#67e8f9'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('x2', 0, -36);
    }

    // Golden Butter block when stunned by Corn!
    if (z.stunTimer > 0) {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#eab308'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-12, -42, 24, 15, 4); ctx.fill(); ctx.stroke();
    }

    ctx.restore();

    const barW = z.type === 'boss' ? 74 : z.type === 'garg' ? 56 : 42;
    const barY = cy - (z.type === 'boss' ? 76 : z.type === 'garg' ? 58 : 46);
    drawHpBar(z.x, barY, barW, z.hp / z.maxHp, z.hypnotized ? '#e879f9' : z.type === 'boss' ? '#ef4444' : '#a855f7', z.type === 'boss');
  }

  function draw() {
    if (!sim) return;
    const isNight = sim.mapTheme === 'night';
    ctx.save();
    if (sim.shake > 0) {
      ctx.translate((Math.random() - 0.5) * sim.shake, (Math.random() - 0.5) * sim.shake);
    }

    // Top fence / sky
    const topGrad = ctx.createLinearGradient(0, 0, 0, GRID_Y);
    if (isNight) {
      topGrad.addColorStop(0, '#0f172a');
      topGrad.addColorStop(1, '#1e1b4b');
    } else {
      topGrad.addColorStop(0, '#5c3a21');
      topGrad.addColorStop(1, '#3f2e1d');
    }
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, CANVAS_W, GRID_Y);

    if (isNight) {
      // Moon & stars
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath(); ctx.arc(70, 24, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#141733';
      ctx.beginPath(); ctx.arc(77, 20, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 16; i++) {
        const sx = (i * 73 + 120) % CANVAS_W;
        const sy = 10 + (i * 19) % 30;
        const r = 1 + Math.sin(animClock * 3 + i) * 0.6;
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(0.5, r), 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#855834';
      for (let x = 20; x < CANVAS_W; x += 64) ctx.fillRect(x, 8, 20, 36);
    }

    // Left patio
    ctx.fillStyle = isNight ? '#334155' : '#d6d3d1';
    ctx.fillRect(0, GRID_Y, GRID_X, ROWS * CELL_H);
    ctx.fillStyle = isNight ? '#1e293b' : '#78716c';
    ctx.fillRect(0, GRID_Y, 18, ROWS * CELL_H);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(GRID_X - 4, GRID_Y, 4, ROWS * CELL_H);

    // Right graveyard zone strip
    ctx.fillStyle = isNight ? '#090920' : '#312e81';
    ctx.fillRect(GRID_X + COLS * CELL_W, GRID_Y, CANVAS_W - (GRID_X + COLS * CELL_W), ROWS * CELL_H);

    // Bottom border
    ctx.fillStyle = isNight ? '#0a2018' : '#14532d';
    ctx.fillRect(0, GRID_Y + ROWS * CELL_H, CANVAS_W, CANVAS_H - (GRID_Y + ROWS * CELL_H));

    // Checkerboard 5x9 tiles
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = GRID_X + c * CELL_W;
        const y = GRID_Y + r * CELL_H;
        const isZombieZone = c >= 6;
        if (isNight) {
          if (isZombieZone) ctx.fillStyle = (r + c) % 2 === 0 ? '#1e2438' : '#151a2b';
          else ctx.fillStyle = (r + c) % 2 === 0 ? '#1a4731' : '#133827';
        } else {
          if (isZombieZone) ctx.fillStyle = (r + c) % 2 === 0 ? '#475569' : '#3b4758';
          else ctx.fillStyle = (r + c) % 2 === 0 ? '#4ade80' : '#22c55e';
        }
        ctx.fillRect(x, y, CELL_W, CELL_H);
      }
    }

    // Center divider
    ctx.strokeStyle = isNight ? 'rgba(167,139,250,0.45)' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(GRID_X + 6 * CELL_W, GRID_Y);
    ctx.lineTo(GRID_X + 6 * CELL_W, GRID_Y + ROWS * CELL_H);
    ctx.stroke();
    ctx.setLineDash([]);

    // Keyboard row indicator for Zombie
    if (myRole === 'both' || myRole === 'zombie') {
      const y = GRID_Y + zombieCursorRow * CELL_H;
      ctx.strokeStyle = 'rgba(192,132,252,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeRect(GRID_X + 6 * CELL_W + 2, y + 2, 3 * CELL_W - 4, CELL_H - 4);
      ctx.fillStyle = 'rgba(91,33,182,0.85)';
      ctx.beginPath();
      ctx.roundRect(GRID_X + COLS * CELL_W + 8, y + CELL_H / 2 - 14, 96, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Hàng ${zombieCursorRow + 1} [Enter]`, GRID_X + COLS * CELL_W + 56, y + CELL_H / 2 + 4);
    }

    // Hover highlight
    if (hoverCell && !sim.over) {
      const { row, col } = hoverCell;
      if (row >= 0 && row < ROWS && col >= 0 && col < COLS) {
        const x = GRID_X + col * CELL_W;
        const y = GRID_Y + row * CELL_H;
        const isPlantSide = col <= 5 || (col === 6 && selectedPlant === 'cherry' && myRole !== 'zombie');
        const valid =
          (myRole === 'plant' && (shovelActive ? col <= 6 : isPlantSide)) ||
          (myRole === 'zombie' && col >= 6) ||
          (myRole === 'both');
        ctx.fillStyle = valid ? 'rgba(255,255,255,0.22)' : 'rgba(239,68,68,0.25)';
        ctx.fillRect(x, y, CELL_W, CELL_H);
        ctx.strokeStyle = valid ? '#fef08a' : '#ef4444';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
      }
    }

    // Lawnmowers
    sim.mowers.forEach((m) => {
      if (!m.active) return;
      const my = GRID_Y + m.row * CELL_H + CELL_H / 2 + 12;
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.roundRect(m.x - 24, my - 14, 48, 26, 8); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(m.x - 14, my + 12, 9, 0, Math.PI * 2); ctx.arc(m.x + 14, my + 12, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(m.x - 10, my - 8, 20, 8);
    });

    sim.plants.forEach(drawPlant);
    sim.zombies.slice().sort((a, b) => a.row - b.row || b.x - a.x).forEach(drawZombie);

    // Plant bullets
    sim.bullets.forEach((b) => {
      if (b.kind === 'butter') {
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(b.x - 10, b.y - 7, 20, 14, 4); ctx.fill(); ctx.stroke();
      } else if (b.kind === 'corn') {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#a16207'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(b.x, b.y, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        ctx.fillStyle = b.ice ? '#38bdf8' : '#22c55e';
        ctx.beginPath(); ctx.arc(b.x, b.y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = b.ice ? '#0284c7' : '#14532d'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath(); ctx.arc(b.x - 3, b.y - 3, 2.8, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Enemy Gunner Bullets
    sim.enemyBullets.forEach((b) => {
      ctx.fillStyle = '#d946ef';
      ctx.beginPath(); ctx.roundRect(b.x - 10, b.y - 4.5, 20, 9, 4.5); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(b.x - 6, b.y, 3.2, 0, Math.PI * 2); ctx.fill();
    });

    // Orbs with subtle 2s countdown ring!
    sim.orbs.forEach((o) => {
      const pulse = 1 + Math.sin(animClock * 9 + o.id) * 0.08;
      const frac = Math.max(0, Math.min(1, o.life / ORB_AUTO_COLLECT_SEC));
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = o.kind === 'sun' ? '#fef08a' : '#e9d5ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.fillStyle = o.kind === 'sun' ? '#facc15' : '#e9d5ff';
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(o.kind === 'sun' ? '☀️' : '🧠', 0, 5.5);
      ctx.restore();
    });

    // Night mode drifting fireflies & subtle moonlight haze
    if (isNight) {
      for (let i = 0; i < 14; i++) {
        const fx = (GRID_X + (i * 97 + animClock * (14 + (i % 4) * 5)) % (COLS * CELL_W));
        const fy = GRID_Y + 25 + ((i * 71) % (ROWS * CELL_H - 50)) + Math.sin(animClock * 2.5 + i) * 14;
        const alpha = 0.25 + 0.55 * Math.abs(Math.sin(animClock * 3 + i * 1.7));
        ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(2)})`;
        ctx.beginPath(); ctx.arc(fx, fy, 2.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.fillRect(0, GRID_Y, CANVAS_W, ROWS * CELL_H);
    }

    // Particles
    sim.particles.forEach((pt) => {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Floating text
    ctx.textAlign = 'center';
    ctx.font = '800 18px "Baloo 2", sans-serif';
    sim.floats.forEach((f) => {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;

    // Header labels
    ctx.fillStyle = '#bbf7d0';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isNight ? '🌙 KHU VỰC PHE CÂY (ĐÊM)' : '🌻 KHU VỰC PHE CÂY (Cột 1–6)', GRID_X + 3 * CELL_W, 31);
    ctx.fillStyle = '#ddd6fe';
    ctx.fillText('🧟 PHE ZOMBIE (Cột 7–9)', GRID_X + 7.5 * CELL_W, 31);

    ctx.restore();
  }

  // ===== MAIN LOOP =====
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    animClock += dt;

    if (mode !== 'online-guest') {
      updateSim(dt);
      updateHud();
      if (mode === 'online-host') {
        syncTimer += dt;
        if (syncTimer >= 0.066) {
          syncTimer = 0;
          sendNet({ type: 'state', state: serializeState() });
        }
      }
    }

    draw();
    rafId = requestAnimationFrame(loop);
  }

  // ===== INPUT HANDLERS =====
  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (CANVAS_W / rect.width),
      y: (e.clientY - rect.top) * (CANVAS_H / rect.height)
    };
  }

  canvas.addEventListener('pointermove', (e) => {
    const pt = canvasPoint(e);
    hoverCell = {
      row: Math.floor((pt.y - GRID_Y) / CELL_H),
      col: Math.floor((pt.x - GRID_X) / CELL_W),
      x: pt.x, y: pt.y
    };
  });
  canvas.addEventListener('pointerleave', () => { hoverCell = null; });

  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    if (!sim || sim.over) return;
    const pt = canvasPoint(e);

    if (mode === 'online-guest') {
      if (tryCollectOrbAt(pt.x, pt.y, 'zombie')) {
        sendNet({ type: 'cmd', cmd: 'collectOrb', x: pt.x, y: pt.y });
        return;
      }
      const col = Math.floor((pt.x - GRID_X) / CELL_W);
      const row = Math.floor((pt.y - GRID_Y) / CELL_H);
      if (row >= 0 && row < ROWS && col >= 6 && col < COLS) {
        sendNet({ type: 'cmd', cmd: 'spawnZombie', kind: selectedZombie, row, col });
      }
      return;
    }

    if (tryCollectOrbAt(pt.x, pt.y, myRole)) return;

    const col = Math.floor((pt.x - GRID_X) / CELL_W);
    const row = Math.floor((pt.y - GRID_Y) / CELL_H);
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;

    if (myRole === 'plant') {
      if (shovelActive) tryDigPlant(row, col);
      else tryPlacePlant(selectedPlant, row, col, true);
    } else if (myRole === 'zombie') {
      trySpawnZombie(selectedZombie, row, col, true);
    } else {
      if (col <= 5 || (col === 6 && shovelActive) || (col === 6 && selectedPlant === 'cherry' && !ZOMBIE_MAP[selectedZombie]?.isGrave)) {
        if (shovelActive) tryDigPlant(row, col);
        else tryPlacePlant(selectedPlant, row, col, true);
      } else {
        trySpawnZombie(selectedZombie, row, col, true);
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (!running || !sim || sim.over) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const k = e.key.toUpperCase();

    if (myRole === 'plant' || myRole === 'both') {
      const pd = PLANT_DEFS.find((d) => d.key === k);
      if (pd) {
        shovelActive = false;
        selectedPlant = pd.id;
        updateHud();
        return;
      }
      if (k === 'X') {
        shovelActive = !shovelActive;
        updateHud();
        return;
      }
    }

    if (myRole === 'zombie' || myRole === 'both') {
      const zd = ZOMBIE_DEFS.find((d) => d.key === k);
      if (zd) {
        selectedZombie = zd.id;
        updateHud();
        return;
      }
      if (e.key === 'ArrowUp' || (myRole === 'zombie' && k === 'W')) {
        zombieCursorRow = (zombieCursorRow + ROWS - 1) % ROWS;
        e.preventDefault();
        return;
      }
      if (e.key === 'ArrowDown' || (myRole === 'zombie' && k === 'S')) {
        zombieCursorRow = (zombieCursorRow + 1) % ROWS;
        e.preventDefault();
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const col = selectedZombie === 'grave' ? 7 : 8;
        if (mode === 'online-guest') {
          sendNet({ type: 'cmd', cmd: 'spawnZombie', kind: selectedZombie, row: zombieCursorRow, col });
        } else {
          trySpawnZombie(selectedZombie, zombieCursorRow, col, true);
        }
      }
    }
  });

  el('deckBar').addEventListener('click', (e) => {
    const pBtn = e.target.closest('[data-plant]');
    if (pBtn) { shovelActive = false; selectedPlant = pBtn.dataset.plant; updateHud(); return; }
    if (e.target.closest('[data-shovel]')) { shovelActive = !shovelActive; updateHud(); return; }
    const zBtn = e.target.closest('[data-zombie]');
    if (zBtn) { selectedZombie = zBtn.dataset.zombie; updateHud(); }
  });

  // Map selector in Lobby
  document.querySelectorAll('[data-map]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-map]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMap = btn.dataset.map;
      toast(selectedMap === 'night' ? '🌙 Đã chọn Màn Bóng Tối!' : '☀️ Đã chọn Màn Ban Ngày!', 'info');
    });
  });

  // Quick toggle map inside HUD (for Host / Local / Solo)
  el('mapHudBadge').addEventListener('click', () => {
    if (!sim || mode === 'online-guest') return;
    sim.mapTheme = sim.mapTheme === 'night' ? 'day' : 'night';
    selectedMap = sim.mapTheme;
    updateHud();
    toast(sim.mapTheme === 'night' ? '🌙 Đã chuyển sang Màn Bóng Tối!' : '☀️ Đã chuyển sang Ban Ngày!', 'info');
  });

  // Lobby Tabs & Buttons
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.mode-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const key = tab.dataset.tab;
      el('tabOnline').hidden = key !== 'online';
      el('tabLocal').hidden = key !== 'local';
      el('tabSolo').hidden = key !== 'solo';
    });
  });

  el('createRoomBtn').addEventListener('click', createOnlineRoom);
  el('joinRoomBtn').addEventListener('click', joinOnlineRoom);
  el('copyRoomCodeBtn').addEventListener('click', () => {
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    toast(`Đã sao chép mã phòng ${roomCode}!`, 'ok');
  });
  el('copyRoomLinkBtn').addEventListener('click', () => {
    const base = location.href.split('#')[0].split('?')[0];
    const url = `${base}?room=${roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    toast('Đã sao chép link mời bạn bè!', 'ok');
  });

  el('startLocalBtn').addEventListener('click', () => startGame('local'));
  el('startSoloPlantBtn').addEventListener('click', () => startGame('solo-plant'));
  el('startSoloZombieBtn').addEventListener('click', () => startGame('solo-zombie'));

  el('soundToggleBtn').addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    el('soundToggleBtn').textContent = soundEnabled ? '🔊' : '🔇';
  });
  el('leaveGameBtn').addEventListener('click', leaveGame);
  el('rematchBtn').addEventListener('click', restartMatch);
  el('backLobbyBtn').addEventListener('click', leaveGame);

  const params = new URLSearchParams(location.search);
  const autoRoom = params.get('room');
  if (autoRoom) {
    el('joinCodeInput').value = autoRoom.toUpperCase();
    toast(`Đã điền sẵn mã phòng ${autoRoom.toUpperCase()}. Bấm "Vào trận" để bắt đầu!`, 'info');
  }
})();
