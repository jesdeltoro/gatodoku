(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const boardEl = $("#board");
  const timerEl = $("#timer");
  const progressEl = $("#progressText");
  const progressBar = $("#progressBar");
  const levelEl = $("#levelLabel");
  const streakEl = $("#streak");
  const hintCountEl = $("#hintCount");
  const toastEl = $("#toast");
  const winDialog = $("#winDialog");
  const rulesDialog = $("#rulesDialog");
  const PUBLIC_GAME_URL = "https://jesdeltoro.github.io/gatodoku/";
  const STORAGE_KEY = "gatodoku-save-v2";
  const RECORDS_KEY = "gatodoku-records-v1";

  let state = {
    level: 1, streak: 0, size: 6, solution: [], regions: [], cells: [],
    mode: "mark", elapsed: 0, hints: 3, history: [], sound: true, won: false, revealed: false,
    recorded: false, recordedInitials: ""
  };
  let timerId;
  let records = [];

  const shuffle = (values) => {
    const a = [...values];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function validPermutation(p) {
    return p.every((col, row) => row === 0 || Math.abs(col - p[row - 1]) !== 1);
  }

  function makeSolution(n) {
    const base = Array.from({ length: n }, (_, i) => i);
    for (let tries = 0; tries < 2000; tries++) {
      const candidate = shuffle(base);
      if (validPermutation(candidate)) return candidate;
    }
    return base.map((_, i) => (i * 2) % n);
  }

  function growRegions(n, solution) {
    const region = Array(n * n).fill(-1);
    const frontiers = solution.map((col, row) => {
      const idx = row * n + col;
      region[idx] = row;
      return [idx];
    });
    let remaining = n * n - n;
    const neighbors = (idx) => {
      const r = Math.floor(idx / n), c = idx % n, out = [];
      if (r) out.push(idx - n); if (r < n - 1) out.push(idx + n);
      if (c) out.push(idx - 1); if (c < n - 1) out.push(idx + 1);
      return out;
    };
    while (remaining) {
      let changed = false;
      for (const id of shuffle(Array.from({ length: n }, (_, i) => i))) {
        const candidates = [];
        for (const owned of frontiers[id]) {
          for (const next of neighbors(owned)) if (region[next] < 0) candidates.push(next);
        }
        if (candidates.length) {
          const next = candidates[Math.floor(Math.random() * candidates.length)];
          region[next] = id;
          frontiers[id].push(next);
          remaining--;
          changed = true;
        }
      }
      if (!changed) break;
    }
    return region;
  }

  function countSolutions(n, regions, limit = 2) {
    let count = 0;
    const usedCols = new Set(), usedRegions = new Set(), placement = [];
    function search(row) {
      if (count >= limit) return;
      if (row === n) { count++; return; }
      for (let col = 0; col < n; col++) {
        const reg = regions[row * n + col];
        const diagonalTouch = row > 0 && Math.abs(placement[row - 1] - col) === 1;
        if (usedCols.has(col) || usedRegions.has(reg) || diagonalTouch) continue;
        usedCols.add(col); usedRegions.add(reg); placement[row] = col;
        search(row + 1);
        usedCols.delete(col); usedRegions.delete(reg);
      }
    }
    search(0);
    return count;
  }

  function regionIsConnected(n, regions, id) {
    const members = regions.map((region, idx) => region === id ? idx : -1).filter(idx => idx >= 0);
    if (!members.length) return false;
    const pending = [members[0]], seen = new Set(pending);
    while (pending.length) {
      const idx = pending.pop(), row = Math.floor(idx / n), col = idx % n;
      const neighbors = [];
      if (row) neighbors.push(idx - n);
      if (row < n - 1) neighbors.push(idx + n);
      if (col) neighbors.push(idx - 1);
      if (col < n - 1) neighbors.push(idx + 1);
      for (const next of neighbors) {
        if (regions[next] === id && !seen.has(next)) { seen.add(next); pending.push(next); }
      }
    }
    return seen.size === members.length;
  }

  function makeUniqueFallback(n, solution) {
    const regions = Array(n * n).fill(0);
    for (let row = 1; row < n; row++) regions[row * n + solution[row]] = row;

    // Grow every forced seed in rounds. A move is accepted only while all
    // territories stay connected and the puzzle still has one solution.
    for (let targetSize = 2; targetSize <= n + 2; targetSize++) {
      const ids = Array.from({ length: n - 1 }, (_, i) => i + 1).sort((a, b) =>
        regions.filter(region => region === a).length - regions.filter(region => region === b).length
      );
      for (const id of ids) {
        const candidates = shuffle(regions.map((region, idx) => {
          if (region !== 0) return -1;
          const row = Math.floor(idx / n), col = idx % n;
          const touches = (row && regions[idx - n] === id) ||
            (row < n - 1 && regions[idx + n] === id) ||
            (col && regions[idx - 1] === id) ||
            (col < n - 1 && regions[idx + 1] === id);
          return touches ? idx : -1;
        }).filter(idx => idx >= 0));
        for (const idx of candidates) {
          regions[idx] = id;
          if (regionIsConnected(n, regions, 0) && countSolutions(n, regions) === 1) break;
          regions[idx] = 0;
        }
      }
    }
    return regions;
  }

  function createPuzzle(size) {
    let solution, regions;
    // Try attractive organic territories first, but keep generation bounded so
    // a run of bad luck never freezes the interface.
    for (let attempt = 0; attempt < 20; attempt++) {
      solution = makeSolution(size);
      regions = growRegions(size, solution);
      if (countSolutions(size, regions) === 1) return { solution, regions };
    }

    // Guaranteed unique, connected fallback with territories expanded as
    // evenly as possible instead of one huge territory and singleton cells.
    let best;
    for (let attempt = 0; attempt < 12; attempt++) {
      solution = makeSolution(size);
      regions = makeUniqueFallback(size, solution);
      const sizes = Array.from({ length: size }, (_, id) => regions.filter(region => region === id).length);
      const min = Math.min(...sizes), max = Math.max(...sizes);
      const score = (max - min) * size + sizes.reduce((sum, value) => sum + Math.abs(value - size), 0);
      if (!best || score < best.score) best = { solution, regions, score };
      if (min >= 3 && max <= size * 2) return { solution, regions };
    }
    return { solution: best.solution, regions: best.regions };
  }

  function newGame(increment = false) {
    if (increment) state.level++;
    const size = state.level < 4 ? 6 : state.level < 8 ? 7 : 8;
    const { solution, regions } = createPuzzle(size);
    state = { ...state, size, solution, regions, cells: Array(size * size).fill(0), elapsed: 0, hints: 3, history: [], won: false, revealed: false, recorded: false, recordedInitials: "" };
    render();
    restartTimer();
    save();
  }

  function render() {
    const { size, cells, regions } = state;
    boardEl.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    boardEl.style.gridTemplateRows = `repeat(${size}, minmax(0, 1fr))`;
    boardEl.innerHTML = "";
    cells.forEach((value, idx) => {
      const row = Math.floor(idx / size), col = idx % size;
      const button = document.createElement("button");
      button.className = `cell region-${regions[idx] % 9}`;
      button.dataset.index = idx;
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", `Fila ${row + 1}, columna ${col + 1}${value === 1 ? ", descartada" : value === 2 ? ", con gato" : ""}`);
      if (value === 1) button.innerHTML = '<span class="mark">×</span>';
      if (value === 2) button.innerHTML = '<span class="cat">🐱</span>';
      boardEl.appendChild(button);
    });
    levelEl.textContent = state.level;
    streakEl.textContent = state.streak;
    hintCountEl.textContent = state.hints;
    $("#hintBtn").disabled = state.hints <= 0 || state.won;
    $("#solutionBtn").disabled = state.won;
    $("#undoBtn").disabled = !state.history.length || state.won;
    $("#soundBtn").textContent = state.sound ? "🔊" : "🔇";
    document.querySelectorAll(".mode-btn").forEach(btn => btn.classList.toggle("active", btn.dataset.mode === state.mode));
    updateProgress();
    timerEl.textContent = formatTime(state.elapsed);
  }

  function updateProgress() {
    const cats = state.cells.filter(v => v === 2).length;
    progressEl.textContent = `${cats} de ${state.size} gatos`;
    progressBar.style.width = `${Math.min(100, cats / state.size * 100)}%`;
  }

  function interact(idx) {
    if (state.won) return;
    snapshot();
    if (state.mode === "mark") state.cells[idx] = state.cells[idx] === 1 ? 0 : 1;
    else state.cells[idx] = state.cells[idx] === 2 ? 0 : 2;
    if (state.mode === "cat" && state.cells[idx] === 2) {
      const conflicts = getConflicts(idx);
      if (conflicts.length > 1) {
        state.cells[idx] = 0;
        state.history.pop();
        render();
        conflicts.forEach(i => boardEl.children[i].classList.add("conflict"));
        showToast("Esos michis están demasiado cerca");
        tone(150, .08);
        save();
        return;
      }
      tone(430, .05);
    }
    render();
    checkWin();
    save();
  }

  function getConflicts(idx) {
    const { size, regions, cells } = state;
    const r = Math.floor(idx / size), c = idx % size, reg = regions[idx];
    return cells.reduce((out, value, other) => {
      if (value !== 2 || other === idx) return out;
      const or = Math.floor(other / size), oc = other % size;
      if (or === r || oc === c || regions[other] === reg || (Math.abs(or-r) === 1 && Math.abs(oc-c) === 1)) out.push(other);
      return out;
    }, [idx]);
  }

  function checkWin() {
    if (state.cells.filter(v => v === 2).length !== state.size) return;
    const cats = state.cells.map((v, i) => v === 2 ? i : -1).filter(i => i >= 0);
    if (cats.some(idx => getConflicts(idx).length > 1)) return showToast("Aún hay gatos que comparten espacio");
    state.won = true;
    state.revealed = false;
    state.recorded = false;
    state.recordedInitials = "";
    state.streak++;
    clearInterval(timerId);
    $("#winTime").textContent = formatTime(state.elapsed);
    $("#winStreak").textContent = state.streak;
    streakEl.textContent = state.streak;
    save();
    winTune();
    prepareWinDialog();
    setTimeout(() => {
      winDialog.showModal();
      $("#initialsInput").focus();
    }, 350);
  }

  function snapshot() {
    state.history.push([...state.cells]);
    if (state.history.length > 80) state.history.shift();
  }

  function undo() {
    if (!state.history.length || state.won) return;
    state.cells = state.history.pop(); render(); save();
  }

  function hint() {
    if (!state.hints || state.won) return;
    const candidates = state.solution.map((col, row) => row * state.size + col).filter(idx => state.cells[idx] !== 2);
    if (!candidates.length) return;
    snapshot();
    const idx = candidates[Math.floor(Math.random() * candidates.length)];
    state.cells[idx] = 2; state.hints--;
    render();
    boardEl.children[idx].classList.add("hinted");
    showToast("Este rincón es perfecto");
    tone(620, .09); checkWin(); save();
  }

  function revealSolution() {
    if (state.won) return;
    state.cells.fill(1);
    state.solution.forEach((col, row) => { state.cells[row * state.size + col] = 2; });
    state.history = [];
    state.won = true;
    state.revealed = true;
    clearInterval(timerId);
    render();
    showToast("Solución mostrada: los demás rincones quedan descartados");
    tone(520, .1);
    save();
  }

  function reset() {
    if (!state.cells.some(Boolean) || state.won) return;
    // Restarting is a new attempt. Clearing history prevents restoring an
    // advanced board after the clock has been reset to zero.
    state.history = []; state.cells.fill(0); state.elapsed = 0; render(); save();
  }

  function restartTimer() {
    clearInterval(timerId);
    timerId = setInterval(() => {
      if (!state.won && !document.hidden) {
        state.elapsed++;
        timerEl.textContent = formatTime(state.elapsed);
        if (state.elapsed % 10 === 0) save();
      }
    }, 1000);
  }

  const formatTime = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2,"0")}:${String(seconds % 60).padStart(2,"0")}`;

  function loadRecords() {
    try {
      const saved = JSON.parse(localStorage.getItem(RECORDS_KEY));
      records = Array.isArray(saved) ? saved.filter(record =>
        record && typeof record.initials === "string" && /^\p{L}{3}$/u.test(record.initials) &&
        Number.isInteger(record.elapsed) && record.elapsed >= 0
      ).sort((a, b) => a.elapsed - b.elapsed).slice(0, 30) : [];
    } catch (_) { records = []; }
  }

  function renderRecords() {
    const list = $("#recordsList"), empty = $("#recordsEmpty");
    list.innerHTML = "";
    records.forEach(record => {
      const item = document.createElement("li");
      const initials = document.createElement("span"), time = document.createElement("time");
      initials.textContent = record.initials;
      time.textContent = formatTime(record.elapsed);
      item.append(initials, time);
      list.appendChild(item);
    });
    list.hidden = !records.length;
    empty.hidden = !!records.length;
    $("#clearRecordsBtn").disabled = !records.length;
  }

  function prepareWinDialog() {
    const input = $("#initialsInput"), button = $("#saveTimeBtn"), message = $("#initialsMessage");
    input.value = state.recordedInitials || "";
    input.disabled = state.recorded === true;
    button.disabled = state.recorded === true;
    button.textContent = state.recorded ? "Tiempo guardado" : "Guardar tiempo";
    message.classList.remove("error");
    message.textContent = state.recorded ? "Este tiempo ya está en la lista." : "Escribe exactamente tres letras.";
  }

  function saveRecord() {
    if (!state.won || state.revealed || state.recorded) return;
    const input = $("#initialsInput"), message = $("#initialsMessage");
    const initials = input.value.trim().toLocaleUpperCase("es-ES");
    if (!/^\p{L}{3}$/u.test(initials)) {
      message.textContent = "Escribe exactamente tres letras.";
      message.classList.add("error");
      input.focus();
      return;
    }
    records.push({ initials, elapsed: state.elapsed });
    records.sort((a, b) => a.elapsed - b.elapsed);
    records = records.slice(0, 30);
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
    state.recorded = true;
    state.recordedInitials = initials;
    save();
    renderRecords();
    prepareWinDialog();
  }

  function clearRecords() {
    if (!records.length || !window.confirm("¿Borrar todos los tiempos guardados?")) return;
    records = [];
    localStorage.removeItem(RECORDS_KEY);
    renderRecords();
  }

  function showToast(message) {
    toastEl.textContent = message; toastEl.classList.add("show");
    clearTimeout(showToast.timeout); showToast.timeout = setTimeout(() => toastEl.classList.remove("show"), 1900);
  }

  async function shareGame() {
    const shareData = {
      title: "Gatodoku — puzles con bigotes",
      text: "¡Juega a Gatodoku conmigo! Abre el enlace en Safari para instalarlo en tu iPhone.",
      url: PUBLIC_GAME_URL
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(PUBLIC_GAME_URL);
        showToast("Enlace copiado");
      } else {
        window.prompt("Copia este enlace para compartir Gatodoku:", PUBLIC_GAME_URL);
      }
    } catch (error) {
      if (error.name !== "AbortError") showToast("No se pudo compartir el enlace");
    }
  }

  function tone(freq, duration) {
    if (!state.sound) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = ctx.createOscillator(), gain = ctx.createGain();
      oscillator.frequency.value = freq; oscillator.type = "sine";
      gain.gain.setValueAtTime(.08, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + duration);
      oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(); oscillator.stop(ctx.currentTime + duration);
    } catch (_) { /* Audio is optional. */ }
  }

  function winTune() {
    [520, 650, 780].forEach((freq, i) => setTimeout(() => tone(freq, .16), i * 120));
  }

  function save() {
    const copy = { ...state, history: state.history.slice(-20) };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(copy));
  }

  function isValidSavedGame(saved) {
    if (!saved || !Number.isInteger(saved.size) || saved.size < 6 || saved.size > 8) return false;
    const total = saved.size * saved.size;
    if (!Array.isArray(saved.cells) || saved.cells.length !== total) return false;
    if (!saved.cells.every(value => value === 0 || value === 1 || value === 2)) return false;
    // An entire board full of cats can only come from an incompatible/corrupt save.
    if (saved.cells.every(value => value === 2)) return false;
    if (!Array.isArray(saved.solution) || saved.solution.length !== saved.size) return false;
    if (!saved.solution.every(col => Number.isInteger(col) && col >= 0 && col < saved.size)) return false;
    if (new Set(saved.solution).size !== saved.size) return false;
    if (!Array.isArray(saved.regions) || saved.regions.length !== total) return false;
    return saved.regions.every(region => Number.isInteger(region) && region >= 0 && region < saved.size);
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!isValidSavedGame(saved)) {
        localStorage.removeItem(STORAGE_KEY);
        return false;
      }
      state = {
        ...state,
        ...saved,
        mode: saved.mode === "cat" ? "cat" : "mark",
        history: Array.isArray(saved.history) ? saved.history.filter(entry =>
          Array.isArray(entry) && entry.length === saved.cells.length &&
          entry.every(value => value === 0 || value === 1 || value === 2)
        ).slice(-20) : [],
        won: saved.won === true,
        revealed: saved.won === true && saved.revealed === true,
        recorded: saved.won === true && saved.recorded === true,
        recordedInitials: typeof saved.recordedInitials === "string" ? saved.recordedInitials : ""
      };
      return true;
    } catch (_) { return false; }
  }

  boardEl.addEventListener("click", e => {
    const cell = e.target.closest(".cell");
    if (cell) interact(Number(cell.dataset.index));
  });
  document.querySelectorAll(".mode-btn").forEach(btn => btn.addEventListener("click", () => { state.mode = btn.dataset.mode; render(); save(); }));
  $("#undoBtn").addEventListener("click", undo);
  $("#hintBtn").addEventListener("click", hint);
  $("#solutionBtn").addEventListener("click", revealSolution);
  $("#saveTimeBtn").addEventListener("click", saveRecord);
  $("#initialsInput").addEventListener("input", e => { e.target.value = e.target.value.toLocaleUpperCase("es-ES"); });
  $("#initialsInput").addEventListener("keydown", e => { if (e.key === "Enter") saveRecord(); });
  $("#clearRecordsBtn").addEventListener("click", clearRecords);
  $("#resetBtn").addEventListener("click", reset);
  $("#newGameBtn").addEventListener("click", () => newGame(false));
  $("#nextLevelBtn").addEventListener("click", () => { winDialog.close(); newGame(true); });
  $("#rulesBtn").addEventListener("click", () => rulesDialog.showModal());
  $("#shareBtn").addEventListener("click", shareGame);
  $("#soundBtn").addEventListener("click", () => { state.sound = !state.sound; render(); save(); if (state.sound) tone(500, .06); });
  document.querySelectorAll("[data-close]").forEach(btn => btn.addEventListener("click", () => btn.closest("dialog").close()));
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); }
    if (e.key === "1") { state.mode = "mark"; render(); save(); }
    if (e.key === "2") { state.mode = "cat"; render(); save(); }
  });

  loadRecords();
  renderRecords();
  if (!load()) newGame();
  else {
    render();
    if (state.won && !state.revealed) {
      $("#winTime").textContent = formatTime(state.elapsed);
      $("#winStreak").textContent = state.streak;
      prepareWinDialog();
      setTimeout(() => {
        winDialog.showModal();
        if (!state.recorded) $("#initialsInput").focus();
      }, 350);
    } else if (!state.won) restartTimer();
  }
  if (!localStorage.getItem("gatodoku-welcomed")) {
    setTimeout(() => rulesDialog.showModal(), 500);
    localStorage.setItem("gatodoku-welcomed", "1");
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
