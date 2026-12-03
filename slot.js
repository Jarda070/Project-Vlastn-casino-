const dialog = document.getElementById("slot-dialog");
const modeDialog = document.getElementById("mode-dialog");
const openButton = document.getElementById("open-game");
const closeButton = document.getElementById("close-game");
const closeModeButton = document.getElementById("close-mode");
const demoModeButton = document.getElementById("demo-mode");
const moneyModeButton = document.getElementById("money-mode");
const reelsElement = document.getElementById("reels");
const spinButton = document.getElementById("spin-button");
const respinButton = document.getElementById("respin-button");
const creditsElement = document.getElementById("credits");
const betValueElement = document.getElementById("bet-value");
const lastWinElement = document.getElementById("last-win");
const winStatus = document.getElementById("win-status");
const betDownButton = document.getElementById("bet-down");
const betUpButton = document.getElementById("bet-up");
const maxBetButton = document.getElementById("max-bet");

const symbols = [
  { id: "cherry", glyph: "🍒", className: "", payout: [0, 0, 1, 3, 8] },
  { id: "lemon", glyph: "🍋", className: "", payout: [0, 0, 1, 3, 8] },
  { id: "orange", glyph: "🍊", className: "", payout: [0, 0, 2, 4, 10] },
  { id: "plum", glyph: "🍑", className: "", payout: [0, 0, 2, 5, 12] },
  { id: "grape", glyph: "🍇", className: "", payout: [0, 0, 3, 6, 15] },
  { id: "bell", glyph: "🔔", className: "", payout: [0, 0, 4, 8, 20] },
  { id: "seven", glyph: "7", className: "", payout: [0, 0, 5, 12, 30] },
  { id: "diamond", glyph: "💎", className: "diamond", payout: [0, 0, 8, 20, 50] }
];

let credits = 10000;
let bet = 50;
const betValues = [10, 20, 50, 100, 200, 500];
let spinning = false;
let pendingRespin = false;
let grid = Array.from({ length: 4 }, () => ["seven", "seven", "seven"]);
let mode = "demo";

function formatCredits(value) {
  return new Intl.NumberFormat("cs-CZ").format(value);
}

function randomSymbol() {
  const weights = [
    "cherry", "cherry", "cherry",
    "lemon", "lemon", "lemon",
    "orange", "orange",
    "plum", "plum", "grape", "grape",
    "bell", "bell",
    "seven",
    "diamond"
  ];
  return weights[Math.floor(Math.random() * weights.length)];
}

function makeGrid() {
  return Array.from({ length: 4 }, () =>
    Array.from({ length: 3 }, randomSymbol)
  );
}

function symbolInfo(id) {
  return symbols.find((symbol) => symbol.id === id);
}

function renderGrid(winnerCells = []) {
  reelsElement.innerHTML = "";

  grid.forEach((column, reelIndex) => {
    const reel = document.createElement("div");
    reel.className = "reel";
    reel.dataset.reel = reelIndex;

    column.forEach((id, rowIndex) => {
      reel.appendChild(createSymbolCell(id, reelIndex, rowIndex, winnerCells));
    });

    reelsElement.appendChild(reel);
  });
}

function createSymbolCell(id, reelIndex, rowIndex, winnerCells = []) {
  const info = symbolInfo(id);
  const cell = document.createElement("div");
  cell.className = `symbol ${info.className || ""}`;
  cell.dataset.reel = reelIndex;
  cell.dataset.row = rowIndex;
  if (winnerCells.some(([reel, row]) => reel === reelIndex && row === rowIndex)) {
    cell.classList.add("winner");
  }

  const graphic = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  graphic.classList.add("symbol-art");
  graphic.setAttribute("viewBox", "0 0 100 100");
  graphic.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `slot-symbols.svg#${id}`);
  use.setAttribute("width", "100");
  use.setAttribute("height", "100");
  graphic.appendChild(use);
  cell.appendChild(graphic);
  return cell;
}

function startReel(reel, startingColumn, targetColumn, duration) {
  const strip = document.createElement("div");
  strip.className = "reel-strip";
  const middleSymbols = Array.from({ length: 24 }, randomSymbol);
  const symbolsInStrip = [...startingColumn, ...middleSymbols, ...targetColumn];
  const targetOffset = startingColumn.length + middleSymbols.length;
  const rowHeight = reel.clientHeight / 3 || 100;
  strip.style.setProperty("--symbol-count", symbolsInStrip.length);
  strip.style.setProperty("--spin-duration", `${duration}ms`);
  strip.style.height = `${symbolsInStrip.length / 3 * 100}%`;
  strip.style.transform = "translateY(0)";
  symbolsInStrip.forEach((id) => {
    strip.appendChild(createSymbolCell(id, Number(reel.dataset.reel), 0));
  });
  reel.replaceChildren(strip);
  reel.classList.add("spinning");
  requestAnimationFrame(() => {
    strip.style.transform = `translateY(-${targetOffset * rowHeight}px)`;
  });
}

function stopReel(reel, column, reelIndex) {
  reel.classList.remove("spinning");
  reel.replaceChildren();
  column.forEach((id, rowIndex) => {
    reel.appendChild(createSymbolCell(id, reelIndex, rowIndex));
  });
}

function calculateWin() {
  let best = { amount: 0, symbol: null, reels: 0, cells: [] };
  const possible = symbols.filter((item) => item.id !== "diamond");

  for (const item of possible) {
    let reelCount = 0;
    let ways = 1;
    const winningCells = [];

    for (let reel = 0; reel < 4; reel += 1) {
      const matchingRows = [];

      grid[reel].forEach((id, row) => {
        if (id === item.id || id === "diamond") {
          matchingRows.push(row);
        }
      });

      if (reelCount === reel && matchingRows.length === 0) break;

      reelCount += 1;
      ways *= matchingRows.length;
      matchingRows.forEach((row) => winningCells.push([reel, row]));
    }

    if (reelCount >= 3) {
      const amount = bet * ways * item.payout[reelCount];
      if (amount > best.amount) {
        best = { amount, symbol: item, reels: reelCount, cells: winningCells, ways };
      }
    }
  }

  const diamondRows = [];
  let diamondCount = 0;
  grid.forEach((column, reel) => {
    column.forEach((id, row) => {
      if (id === "diamond") {
        diamondCount += 1;
        diamondRows.push([reel, row]);
      }
    });
  });

  if (diamondCount >= 3) {
    const diamondPayout = diamondCount === 3 ? 8 : diamondCount === 4 ? 20 : 50;
    const diamondAmount = bet * diamondPayout;
    if (diamondAmount > best.amount) {
      best = { amount: diamondAmount, symbol: symbolInfo("diamond"), reels: diamondCount, cells: diamondRows, ways: diamondCount };
    }
  }

  return best;
}

function updateCredits() {
  creditsElement.textContent = formatAmount(credits);
}

function formatAmount(value) {
  return new Intl.NumberFormat("cs-CZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value);
}

function updateBet() {
  betValueElement.textContent = formatAmount(bet);
}

function setSpinning(value) {
  spinning = value;
  spinButton.disabled = value || pendingRespin;
  respinButton.disabled = value || !pendingRespin;
  betDownButton.disabled = value;
  betUpButton.disabled = value;
  maxBetButton.disabled = value;
}

function hasDiamonds() {
  return grid.some((column) => column.includes("diamond"));
}

async function delay(milliseconds) {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function respin() {
  if (spinning || !pendingRespin) return;
  const heldColumns = grid.map((column) => column.includes("diamond"));
  if (!heldColumns.some((held) => held)) return;

  setSpinning(true);
  pendingRespin = false;
  winStatus.textContent = "RESPIN DIAMOND — diamanty zůstávají";
  const reels = [...reelsElement.children];
  const startingGrid = grid.map((column) => [...column]);
  grid = grid.map((column, reelIndex) =>
    heldColumns[reelIndex] ? column : Array.from({ length: 3 }, randomSymbol)
  );

  reels.forEach((reel, reelIndex) => {
    if (!heldColumns[reelIndex]) {
      startReel(reel, startingGrid[reelIndex], grid[reelIndex], 1750 + reelIndex * 220);
    }
  });

  await Promise.all(reels.map(async (reel, reelIndex) => {
    if (heldColumns[reelIndex]) return;
    await delay(1750 + reelIndex * 220);
    stopReel(reel, grid[reelIndex], reelIndex);
    winStatus.textContent = `Respin — válec ${reelIndex + 1} zastaven`;
  }));

  finishSpin();
}

async function spin() {
  if (spinning || pendingRespin) return;
  if (credits < bet) {
    winStatus.textContent = "Nedostatek kreditů";
    return;
  }

  setSpinning(true);
  credits -= bet;
  updateCredits();
  lastWinElement.textContent = formatAmount(0);
  winStatus.textContent = "Točí se...";

  const reels = [...document.querySelectorAll(".reel")];
  const startingGrid = grid.map((column) => [...column]);
  grid = makeGrid();
  const durations = reels.map((_, reelIndex) => 1900 + reelIndex * 260);
  reels.forEach((reel, reelIndex) => {
    startReel(reel, startingGrid[reelIndex], grid[reelIndex], durations[reelIndex]);
  });

  await Promise.all(reels.map(async (reel, reelIndex) => {
    await delay(durations[reelIndex]);
    stopReel(reels[reelIndex], grid[reelIndex], reelIndex);
    winStatus.textContent = `Válec ${reelIndex + 1} zastaven`;
  }));

  if (hasDiamonds()) {
    pendingRespin = true;
    winStatus.textContent = "Diamant! Spusť Respin";
    setSpinning(false);
    return;
  }

  finishSpin();
}

function finishSpin() {
  const result = calculateWin();
  if (result.amount > 0) {
    credits += result.amount;
    updateCredits();
    renderGrid(result.cells);
    lastWinElement.textContent = formatAmount(result.amount);
    const label = result.symbol.id === "diamond" ? "RESPIN DIAMOND" : result.symbol.glyph;
    winStatus.textContent = `Výhra ${formatCredits(result.amount)} kreditů · ${label}`;
  } else {
    lastWinElement.textContent = formatAmount(0);
    winStatus.textContent = "Zkus to znovu";
  }

  pendingRespin = false;
  setSpinning(false);
}

openButton.addEventListener("click", () => modeDialog.showModal());

closeModeButton.addEventListener("click", () => modeDialog.close());

demoModeButton.addEventListener("click", () => {
  mode = "demo";
  modeDialog.close();
  dialog.showModal();
  dialog.querySelector(".slot-kicker").textContent = "MAXIWIN DEMO";
  spinButton.disabled = false;
  spinButton.innerHTML = '<span aria-hidden="true">↻</span>';
  if (!reelsElement.children.length) {
    grid = makeGrid();
    renderGrid();
  }
});

moneyModeButton.addEventListener("click", () => {
  winStatus.textContent = "Reálná hra bude dostupná po připojení licencovaného provozovatele";
  modeDialog.close();
  dialog.showModal();
  mode = "demo";
  dialog.querySelector(".slot-kicker").textContent = "MAXIWIN · REÁLNÁ HRA — NEDOSTUPNÉ";
  if (!reelsElement.children.length) {
    grid = makeGrid();
    renderGrid();
  }
  setSpinning(true);
  spinButton.innerHTML = '<span aria-hidden="true">18+</span>';
});

closeButton.addEventListener("click", () => dialog.close());

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

function changeBet(direction) {
  const index = betValues.indexOf(bet);
  bet = betValues[Math.min(betValues.length - 1, Math.max(0, index + direction))];
  updateBet();
}

betDownButton.addEventListener("click", () => changeBet(-1));
betUpButton.addEventListener("click", () => changeBet(1));
maxBetButton.addEventListener("click", () => {
  bet = betValues[betValues.length - 1];
  updateBet();
});

spinButton.addEventListener("click", spin);
respinButton.addEventListener("click", respin);
updateCredits();
updateBet();

document.addEventListener("keydown", (event) => {
  if (dialog.open && event.code === "Space" && !event.repeat) {
    event.preventDefault();
    spin();
  }
});
