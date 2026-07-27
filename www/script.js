(() => {
  const boardEl = document.getElementById("board");
  const movesEl = document.getElementById("moves");
  const timerEl = document.getElementById("timer");
  const sizeSelect = document.getElementById("size-select");
  const shuffleBtn = document.getElementById("shuffle-btn");
  const hintBtn = document.getElementById("hint-btn");
  const winOverlay = document.getElementById("win-overlay");
  const winSummary = document.getElementById("win-summary");
  const playAgainBtn = document.getElementById("play-again");

  let size = 4;
  let tiles = []; // tiles[index] = value at that board position (0 = blank)
  let emptyIndex = 0;
  let moves = 0;
  let seconds = 0;
  let timerHandle = null;
  let running = false;
  let solved = false;

  function idx(row, col) {
    return row * size + col;
  }

  function rowColOf(i) {
    return [Math.floor(i / size), i % size];
  }

  function solvedState() {
    const arr = [];
    for (let i = 1; i < size * size; i++) arr.push(i);
    arr.push(0);
    return arr;
  }

  function isSolved() {
    const target = solvedState();
    return tiles.every((v, i) => v === target[i]);
  }

  function countInversions(arr) {
    const flat = arr.filter((v) => v !== 0);
    let inv = 0;
    for (let i = 0; i < flat.length; i++) {
      for (let j = i + 1; j < flat.length; j++) {
        if (flat[i] > flat[j]) inv++;
      }
    }
    return inv;
  }

  function isSolvable(arr) {
    const inv = countInversions(arr);
    if (size % 2 === 1) {
      return inv % 2 === 0;
    }
    const blankIndex = arr.indexOf(0);
    const blankRowFromBottom = size - Math.floor(blankIndex / size);
    if (blankRowFromBottom % 2 === 0) {
      return inv % 2 === 1;
    }
    return inv % 2 === 0;
  }

  function shuffle() {
    let arr;
    do {
      arr = solvedState();
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    } while (!isSolvable(arr) || arraysEqual(arr, solvedState()));

    tiles = arr;
    emptyIndex = tiles.indexOf(0);
    moves = 0;
    seconds = 0;
    solved = false;
    running = false;
    updateStats();
    stopTimer();
    winOverlay.classList.add("hidden");
    render();
  }

  function arraysEqual(a, b) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }

  function neighbors(i) {
    const [r, c] = rowColOf(i);
    const result = [];
    if (r > 0) result.push(idx(r - 1, c));
    if (r < size - 1) result.push(idx(r + 1, c));
    if (c > 0) result.push(idx(r, c - 1));
    if (c < size - 1) result.push(idx(r, c + 1));
    return result;
  }

  function canMove(i) {
    return neighbors(i).includes(emptyIndex);
  }

  function moveTile(i, { countMove = true } = {}) {
    if (solved || !canMove(i)) return false;
    [tiles[i], tiles[emptyIndex]] = [tiles[emptyIndex], tiles[i]];
    emptyIndex = i;
    if (countMove) {
      moves++;
      updateStats();
    }
    if (!running) startTimer();
    render();
    if (isSolved()) {
      onWin();
    }
    return true;
  }

  function onWin() {
    solved = true;
    stopTimer();
    winSummary.textContent = `Solved in ${moves} moves and ${formatTime(seconds)}.`;
    winOverlay.classList.remove("hidden");
  }

  function updateStats() {
    movesEl.textContent = moves;
    timerEl.textContent = formatTime(seconds);
  }

  function formatTime(total) {
    const m = Math.floor(total / 60).toString().padStart(2, "0");
    const s = (total % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }

  function startTimer() {
    if (running) return;
    running = true;
    timerHandle = setInterval(() => {
      seconds++;
      updateStats();
    }, 1000);
  }

  function stopTimer() {
    running = false;
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function render() {
    boardEl.className = `board size-${size}`;
    boardEl.innerHTML = "";
    const gapPct = 2;
    const cellPct = (100 - gapPct) / size;

    tiles.forEach((value, i) => {
      if (value === 0) return;
      const [r, c] = rowColOf(i);
      const tileEl = document.createElement("div");
      tileEl.className = "tile";
      if (canMove(i)) tileEl.classList.add("movable");
      tileEl.textContent = value;
      tileEl.style.width = `calc(${cellPct}% - ${gapPct / 2}px)`;
      tileEl.style.height = `calc(${cellPct}% - ${gapPct / 2}px)`;
      tileEl.style.left = `calc(${c * cellPct}% + ${gapPct / 2}px)`;
      tileEl.style.top = `calc(${r * cellPct}% + ${gapPct / 2}px)`;
      const fontScale = size === 3 ? 2.2 : size === 4 ? 1.6 : 1.2;
      tileEl.style.fontSize = `${fontScale}rem`;
      tileEl.addEventListener("click", () => moveTile(i));
      boardEl.appendChild(tileEl);
    });
  }

  function handleKey(e) {
    if (solved) return;
    const [er, ec] = rowColOf(emptyIndex);
    let target = null;
    switch (e.key) {
      case "ArrowUp":
        if (er < size - 1) target = idx(er + 1, ec);
        break;
      case "ArrowDown":
        if (er > 0) target = idx(er - 1, ec);
        break;
      case "ArrowLeft":
        if (ec < size - 1) target = idx(er, ec + 1);
        break;
      case "ArrowRight":
        if (ec > 0) target = idx(er, ec - 1);
        break;
      default:
        return;
    }
    if (target !== null) {
      e.preventDefault();
      moveTile(target);
    }
  }

  function showHint() {
    const target = solvedState();
    let bestIndex = -1;
    let bestScore = -Infinity;
    neighbors(emptyIndex).forEach((i) => {
      const value = tiles[i];
      const [curR, curC] = rowColOf(i);
      const [goalIdx] = [target.indexOf(value)];
      const [goalR, goalC] = rowColOf(goalIdx);
      const [emptyR, emptyC] = rowColOf(emptyIndex);
      const distBefore = Math.abs(curR - goalR) + Math.abs(curC - goalC);
      const distAfter = Math.abs(emptyR - goalR) + Math.abs(emptyC - goalC);
      const score = distBefore - distAfter;
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    });
    if (bestIndex === -1) return;
    const els = boardEl.querySelectorAll(".tile");
    els.forEach((el) => {
      if (Number(el.textContent) === tiles[bestIndex]) {
        el.style.boxShadow = "0 0 0 3px var(--accent), 0 6px 16px rgba(255,180,84,0.6)";
        setTimeout(() => {
          el.style.boxShadow = "";
        }, 900);
      }
    });
  }

  sizeSelect.addEventListener("change", () => {
    size = Number(sizeSelect.value);
    shuffle();
  });

  shuffleBtn.addEventListener("click", shuffle);
  playAgainBtn.addEventListener("click", shuffle);
  hintBtn.addEventListener("click", showHint);
  document.addEventListener("keydown", handleKey);

  shuffle();
})();
