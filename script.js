(function () {
  "use strict";

  const DIFFICULTY = {
    easy: { rows: 9, cols: 9, mines: 10 },
    medium: { rows: 16, cols: 16, mines: 40 },
    hard: { rows: 16, cols: 30, mines: 99 },
  };

  const boardEl = document.getElementById("board");
  const difficultyEl = document.getElementById("difficulty");
  const minesLeftEl = document.getElementById("minesLeft");
  const timerEl = document.getElementById("timer");
  const restartBtn = document.getElementById("restart");
  const messageEl = document.getElementById("message");

  let config = { ...DIFFICULTY.easy };
  let grid = [];
  let revealed = 0;
  let flagged = 0;
  let gameOver = false;
  let won = false;
  let firstClick = true;
  let timerId = null;
  let seconds = 0;

  function idx(r, c) {
    return r * config.cols + c;
  }

  function inBounds(r, c) {
    return r >= 0 && r < config.rows && c >= 0 && c < config.cols;
  }

  function neighbors(r, c) {
    const list = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc)) list.push([nr, nc]);
      }
    }
    return list;
  }

  function placeMines(excludeR, excludeC) {
    const exclude = new Set();
    for (const [r, c] of neighbors(excludeR, excludeC)) {
      exclude.add(idx(r, c));
    }
    exclude.add(idx(excludeR, excludeC));

    const candidates = [];
    for (let i = 0; i < grid.length; i++) {
      if (!exclude.has(i)) candidates.push(i);
    }

    for (let m = 0; m < config.mines; m++) {
      const pick = Math.floor(Math.random() * candidates.length);
      const cellIndex = candidates.splice(pick, 1)[0];
      grid[cellIndex].mine = true;
    }

    for (let r = 0; r < config.rows; r++) {
      for (let c = 0; c < config.cols; c++) {
        const cell = grid[idx(r, c)];
        if (cell.mine) {
          cell.adjacent = 0;
          continue;
        }
        let count = 0;
        for (const [nr, nc] of neighbors(r, c)) {
          if (grid[idx(nr, nc)].mine) count++;
        }
        cell.adjacent = count;
      }
    }
  }

  function stopTimer() {
    if (timerId != null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    seconds = 0;
    timerEl.textContent = "0";
    timerId = setInterval(function () {
      seconds++;
      timerEl.textContent = String(seconds);
    }, 1000);
  }

  function updateMinesDisplay() {
    minesLeftEl.textContent = String(Math.max(0, config.mines - flagged));
  }

  function setFace(emoji) {
    restartBtn.textContent = emoji;
  }

  function setMessage(text, type) {
    messageEl.textContent = text;
    messageEl.className = "message" + (type ? " " + type : "");
  }

  function buildBoard() {
    boardEl.innerHTML = "";
    boardEl.style.gridTemplateColumns = `repeat(${config.cols}, 1fr)`;

    grid = [];
    for (let r = 0; r < config.rows; r++) {
      for (let c = 0; c < config.cols; c++) {
        const cell = {
          r,
          c,
          mine: false,
          adjacent: 0,
          revealed: false,
          flagged: false,
        };
        grid.push(cell);

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cell hidden";
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.setAttribute("aria-label", `셀 ${r + 1}, ${c + 1}`);
        btn.addEventListener("click", onLeftClick);
        btn.addEventListener("contextmenu", onRightClick);
        cell.el = btn;
        boardEl.appendChild(btn);
      }
    }

    revealed = 0;
    flagged = 0;
    gameOver = false;
    won = false;
    firstClick = true;
    stopTimer();
    timerEl.textContent = "0";
    setFace("😊");
    setMessage("");
    updateMinesDisplay();
  }

  function revealCell(r, c) {
    const cell = grid[idx(r, c)];
    if (cell.revealed || cell.flagged || gameOver) return;

    if (firstClick) {
      firstClick = false;
      placeMines(r, c);
      startTimer();
    }

    cell.revealed = true;
    revealed++;
    const btn = cell.el;
    btn.classList.remove("hidden", "flagged");
    btn.classList.add("open");

    if (cell.mine) {
      btn.classList.add("mine", "revealed");
      endGame(false);
      return;
    }

    if (cell.adjacent > 0) {
      btn.textContent = String(cell.adjacent);
      btn.classList.add("n" + cell.adjacent);
    } else {
      btn.textContent = "";
      for (const [nr, nc] of neighbors(r, c)) {
        revealCell(nr, nc);
      }
    }

    const safe = config.rows * config.cols - config.mines;
    if (revealed >= safe) {
      endGame(true);
    }
  }

  function revealAllMines(hitR, hitC) {
    for (const cell of grid) {
      if (!cell.mine) continue;
      const btn = cell.el;
      if (cell.r === hitR && cell.c === hitC) {
        btn.classList.remove("hidden", "flagged");
        btn.classList.add("open", "mine", "revealed");
        continue;
      }
      if (cell.flagged) continue;
      btn.classList.remove("hidden");
      btn.classList.add("open", "mine", "revealed");
    }
    for (const cell of grid) {
      if (!cell.mine && cell.flagged) {
        cell.el.classList.add("dud-flag");
      }
    }
  }

  function endGame(isWin) {
    gameOver = true;
    won = isWin;
    stopTimer();
    if (isWin) {
      setFace("😎");
      setMessage("승리! 모든 안전한 칸을 열었습니다.", "win");
      for (const cell of grid) {
        if (cell.mine && !cell.flagged) {
          cell.flagged = true;
          cell.el.classList.add("flagged");
        }
        cell.el.disabled = true;
      }
      flagged = config.mines;
      updateMinesDisplay();
    } else {
      setFace("😵");
      setMessage("게임 오버 — 지뢰를 밟았습니다.", "lose");
      let hitR = -1;
      let hitC = -1;
      for (const cell of grid) {
        if (cell.mine && cell.revealed) {
          hitR = cell.r;
          hitC = cell.c;
          break;
        }
      }
      revealAllMines(hitR, hitC);
      for (const cell of grid) {
        cell.el.disabled = true;
      }
    }
  }

  function onLeftClick(ev) {
    ev.preventDefault();
    if (gameOver) return;
    const r = Number(ev.currentTarget.dataset.r);
    const c = Number(ev.currentTarget.dataset.c);
    revealCell(r, c);
  }

  function onRightClick(ev) {
    ev.preventDefault();
    if (gameOver) return;
    const r = Number(ev.currentTarget.dataset.r);
    const c = Number(ev.currentTarget.dataset.c);
    const cell = grid[idx(r, c)];
    if (cell.revealed) return;

    cell.flagged = !cell.flagged;
    const btn = cell.el;
    if (cell.flagged) {
      flagged++;
      btn.classList.add("flagged");
    } else {
      flagged--;
      btn.classList.remove("flagged");
    }
    updateMinesDisplay();
  }

  function onDifficultyChange() {
    const key = difficultyEl.value;
    config = { ...DIFFICULTY[key] };
    buildBoard();
  }

  difficultyEl.addEventListener("change", onDifficultyChange);
  restartBtn.addEventListener("click", function () {
    buildBoard();
  });

  buildBoard();
})();
