const dialog = document.getElementById("slot-dialog");
const modeDialog = document.getElementById("mode-dialog");
const openButton = document.getElementById("open-game");
const closeButton = document.getElementById("close-game");
const closeModeButton = document.getElementById("close-mode");
const demoModeButton = document.getElementById("demo-mode");
const moneyModeButton = document.getElementById("money-mode");
const reelsElement = document.getElementById("reels");
const spinButton = document.getElementById("spin-button");
const creditsElement = document.getElementById("credits");
const winStatus = document.getElementById("win-status");
const betButtons = [...document.querySelectorAll("[data-bet]")];

const symbols = [
  { id: "cherry", glyph: "🍒", className: "", payout: [0, 0, 1, 3, 8] },
  { id: "lemon", glyph: "🍋", className: "", payout: [0, 0, 1, 3, 8] },
  { id: "orange", glyph: "🍊", className: "", payout: [0, 0, 2, 4, 10] },
  { id: "plum", glyph: "●", className: "plum", payout: [0, 0, 2, 5, 12] },
  { id: "grape", glyph: "🍇", className: "", payout: [0, 0, 3, 6, 15] },
  { id: "seven", glyph: "7", className: "", payout: [0, 0, 5, 12, 30] },
  { id: "diamond", glyph: "♦", className: "diamond", payout: [0, 0, 8, 20, 50] }
];

let credits = 10000;
let bet = 50;
let spinning = false;
let grid = Array.from({ length: 5 }, () => ["7", "7", "7"]);
let mode = "demo";

function formatCredits(value) {
  return new Intl.NumberFormat("cs-CZ").format(value);
}

function randomSymbol() {
  const weights = [
    "cherry", "cherry", "cherry",
    "lemon", "lemon", "lemon",
    "orange", "orange",
    "plum", "plum",
    "grape", "grape",
    "seven",
    "diamond"
  ];
  return weights[Math.floor(Math.random() * weights.length)];
}

function makeGrid() {
  return Array.from({ length: 5 }, () =>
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
      const info = symbolInfo(id);
      const cell = document.createElement("div");
      cell.className = `symbol ${info.className || ""}`;
      cell.dataset.reel = reelIndex;
      cell.dataset.row = rowIndex;
      if (winnerCells.some(([r, c]) => r === reelIndex && c === rowIndex)) {
        cell.classList.add("winner");
      }
      if (id === "diamond") cell.classList.add("diamond");
      cell.textContent = info.glyph;
      reel.appendChild(cell);
    });

    reelsElement.appendChild(reel);
  });
}

function calculateWin() {
  let best = { amount: 0, symbol: null, reels: 0, cells: [] };
  const possible = symbols.filter((item) => item.id !== "diamond");

  for (const item of possible) {
    let reelCount = 0;
    let ways = 1;
    const winningCells = [];

    for (let reel = 0; reel < 5; reel += 1) {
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
  creditsElement.textContent = formatCredits(credits);
}

function setSpinning(value) {
  spinning = value;
  spinButton.disabled = value;
  betButtons.forEach((button) => {
    button.disabled = value;
  });
}

function hasDiamonds() {
  return grid.some((column) => column.includes("diamond"));
}

async function delay(milliseconds) {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function respin() {
  const heldColumns = grid.map((column) => column.includes("diamond"));

  if (!heldColumns.some((held) => held)) return;

  winStatus.textContent = "RESPIN DIAMOND — diamanty jsou drženy";
  document.querySelectorAll(".reel").forEach((reel, reelIndex) => {
    if (!heldColumns[reelIndex]) reel.classList.add("spinning");
  });

  await delay(900);

  grid = grid.map((column, reelIndex) => {
    if (heldColumns[reelIndex]) return column;
    return Array.from({ length: 3 }, randomSymbol);
  });

  document.querySelectorAll(".reel").forEach((reel) => reel.classList.remove("spinning"));
  renderGrid();
  await delay(180);
}

async function spin() {
  if (spinning) return;
  if (credits < bet) {
    winStatus.textContent = "Nedostatek kreditů";
    return;
  }

  setSpinning(true);
  credits -= bet;
  updateCredits();
  winStatus.textContent = "Točí se...";

  grid = makeGrid();
  const reels = [...document.querySelectorAll(".reel")];
  reels.forEach((reel) => reel.classList.add("spinning"));

  for (let reelIndex = 0; reelIndex < reels.length; reelIndex += 1) {
    await delay(360 + reelIndex * 150);
    reels[reelIndex].classList.remove("spinning");
    reels[reelIndex].innerHTML = "";

    grid[reelIndex].forEach((id, rowIndex) => {
      const info = symbolInfo(id);
      const cell = document.createElement("div");
      cell.className = `symbol ${info.className || ""}`;
      cell.dataset.reel = reelIndex;
      cell.dataset.row = rowIndex;
      if (id === "diamond") cell.classList.add("diamond");
      cell.textContent = info.glyph;
      reels[reelIndex].appendChild(cell);
    });

    reelIndex === reels.length - 1
      ? winStatus.textContent = "Kontrola výhry..."
      : winStatus.textContent = `Válec ${reelIndex + 1} zastaven`;
  }

  if (hasDiamonds()) await respin();

  const result = calculateWin();
  if (result.amount > 0) {
    credits += result.amount;
    updateCredits();
    renderGrid(result.cells);
    const label = result.symbol.id === "diamond" ? "RESPIN DIAMOND" : result.symbol.glyph;
    winStatus.textContent = `Výhra ${formatCredits(result.amount)} kreditů · ${label}`;
  } else {
    winStatus.textContent = "Zkus to znovu";
  }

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
  betButtons.forEach((button) => { button.disabled = false; });
  spinButton.innerHTML = 'ZATOČIT <span>↻</span>';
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
  spinButton.textContent = "18+";
});

closeButton.addEventListener("click", () => dialog.close());

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

betButtons.forEach((button) => {
  button.addEventListener("click", () => {
    bet = Number(button.dataset.bet);
    betButtons.forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
  });
});

spinButton.addEventListener("click", spin);

document.addEventListener("keydown", (event) => {
  if (dialog.open && event.code === "Space" && !event.repeat) {
    event.preventDefault();
    spin();
  }
});
