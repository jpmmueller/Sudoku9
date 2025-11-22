// sketch.js
// -----------------------------
// Globale Variablen, p5-Setup/Draw, Eingabe-Logik

let PANEL_SCALE = 1.3; // wird in updateLayout je nach Bildschirmbreite gesetzt

// --- State --------------------------------------------------------------

let board = [
  [0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0]
];

let conflicts = Array.from({ length: 9 }, () =>
  Array.from({ length: 9 }, () => false)
);

let hiddenCandidates = Array.from({ length: 9 }, () =>
  Array.from({ length: 9 }, () => Array(10).fill(false)) // Index 1..9 benutzt
);

let selectedRow = 0;
let selectedCol = 0;

// Layout / Geometrie
let cellSize = 50;
let originX = 0;
let originY = 0;

// Modi
let showCandidates = true;
let candidateEditMode = false;
let highlightDigit = null; // ausgewählte Zahl im Panel + Kandidaten-Highlight

// Nachricht vom Solver (wird im UI angezeigt)
let solverMessage = "";

// Referenz auf Canvas (für Touch-Handling)
let cnv;

// --- p5 Setup / Draw ----------------------------------------------------

function setup() {
  cnv = createCanvas(windowWidth, windowHeight);
  textFont('monospace');
  updateLayout();
  noLoop();
  syncModeControls(); // Checkboxen an Anfangszustand anpassen
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  updateLayout();
  redraw();
}

// responsive Layout: Gitter + Panel an Fenster anpassen
function updateLayout() {
  const marginSide   = 8;
  const marginTop    = 100;
  const marginBottom = 12;
  const panelGap     = 30;

  // Panel auf schmalen Bildschirmen größer machen
  if (width < 700) {
    PANEL_SCALE = 1.7; // Handy: Panel-Zellen deutlich größer
  } else {
    PANEL_SCALE = 1.3; // Desktop: moderat
  }

  // Zellgröße in Breite begrenzen
  const maxCellSizeByWidth  = (width - 2 * marginSide) / 9;

  // Höhe: 9*cellSize (Gitter) + panelGap + 3*cellSize*PANEL_SCALE (Panel)
  const availableHeight = height - marginTop - marginBottom;
  const maxCellSizeByHeight =
    (availableHeight - panelGap) / (9 + 3 * PANEL_SCALE);

  cellSize = Math.min(maxCellSizeByWidth, maxCellSizeByHeight);

  const gridWidth = cellSize * 9;
  originX = (width - gridWidth) / 2;
  originY = marginTop;
}

function draw() {
  background(100);
  drawGrid();
  drawCells();
  drawSelection();
  drawNumberPanel();
}

// --- Checkbox-Sync ------------------------------------------------------

function syncModeControls() {
  const candBox = document.getElementById('toggleCandidates');
  const editBox = document.getElementById('toggleEditMode');

  if (candBox) {
    candBox.checked = showCandidates;
  }

  if (editBox) {
    editBox.checked = candidateEditMode;
    editBox.disabled = !showCandidates;

    const label = editBox.closest('.toggle');
    if (label) {
      if (!showCandidates) {
        label.classList.add('disabled');
      } else {
        label.classList.remove('disabled');
      }
    }
  }
}

// Wird von der Checkbox "Kandidaten anzeigen" aufgerufen
function onToggleCandidates(checkbox) {
  showCandidates = checkbox.checked;
  if (!showCandidates) {
    candidateEditMode = false; // Editmodus aus, wenn keine Kandidaten
    highlightDigit = null;     // Highlight sinnlos ohne Kandidaten
  }
  solverMessage = "";
  syncModeControls();
  redraw();
}

// Wird von der Checkbox "Editmodus" aufgerufen
function onToggleEditMode(checkbox) {
  if (!showCandidates) {
    checkbox.checked = false;
    candidateEditMode = false;
  } else {
    candidateEditMode = checkbox.checked;
  }
  solverMessage = "";
  syncModeControls();
  redraw();
}

// --- Digit-Logik --------------------------------------------------------

// Grid-Tap (Zelle angeklickt/angetippt)
function handleGridTap(row, col) {
  selectedRow = row;
  selectedCol = col;

  // 1) Kandidaten-Editmodus: Kandidat der highlightDigit-Zahl toggeln
  if (showCandidates &&
      candidateEditMode &&
      highlightDigit !== null &&
      board[row][col] === 0) {

    const value = highlightDigit;
    if (isValueAllowed(row, col, value)) {
      hiddenCandidates[row][col][value] =
        !hiddenCandidates[row][col][value];
    }
    solverMessage = "";
    redraw();
    return;
  }

  // 2) Zahl setzen/löschen:
  //    - eine Panel-Zahl gewählt (highlightDigit)
  //    - Zelle leer -> Zahl setzen
  //    - Zelle gleiche Zahl -> Zahl löschen
  //    - andere Zahl -> nichts
  if (highlightDigit !== null) {
    const value = highlightDigit;
    const current = board[row][col];

    if (current === 0) {
      // Zelle leer -> Zahl setzen
      board[row][col] = value;
      recomputeConflicts();
      for (let v = 1; v <= 9; v++) {
        hiddenCandidates[row][col][v] = false;
      }
    } else if (current === value) {
      // gleiche Zahl -> löschen
      board[row][col] = 0;
      recomputeConflicts();
      for (let v = 1; v <= 9; v++) {
        hiddenCandidates[row][col][v] = false;
      }
    } else {
      // andere Zahl drin -> nichts tun
    }

    solverMessage = "";
    redraw();
    return;
  }

  // 3) Keine Zahl ausgewählt -> nur Auswahl ändern
  solverMessage = "";
  redraw();
}

// Panel-Tap (Zahl im Panel angeklickt/angetippt)
function handlePanelTap(digit) {
  if (highlightDigit === digit) {
    // gleiche Zahl nochmal anklicken -> Auswahl aufheben
    highlightDigit = null;
  } else {
    // neue Zahl wählen -> Kandidaten highlighten
    highlightDigit = digit;
  }
  solverMessage = "";
  redraw();
}

// --- Eingabe: Maus / Touch ----------------------------------------------

function mousePressed() {
  // 1) Klick/Tap ins Sudoku-Gitter?
  const cell = screenToCell(mouseX, mouseY);
  if (cell) {
    handleGridTap(cell.row, cell.col);
    return;
  }

  // 2) Klick/Tap ins Zahlenpanel?
  const digit = panelHitTest(mouseX, mouseY);
  if (digit !== null) {
    handlePanelTap(digit);
    return;
  }
}

// Touch auf Handy -> als Mausklick behandeln, aber nur fürs Canvas
function touchStarted(event) {
  if (event.target === cnv.elt) {
    mousePressed();
    return false; // Scroll/Zoom im Canvas verhindern
  }
}

// --- Eingabe: Tastatur (Desktop) ----------------------------------------

function keyPressed() {
  // K: Kandidaten anzeigen/verstecken
  if (key === 'k' || key === 'K') {
    showCandidates = !showCandidates;
    if (!showCandidates) {
      candidateEditMode = false;
      highlightDigit = null;
    }
    solverMessage = "";
    syncModeControls();
    redraw();
    return;
  }

  // E: Editmodus für Kandidaten nur, wenn Kandidaten sichtbar
  if (key === 'e' || key === 'E') {
    if (showCandidates) {
      candidateEditMode = !candidateEditMode;
      solverMessage = "";
      syncModeControls();
      redraw();
    }
    return;
  }

  // Pfeiltasten
  if (keyCode === LEFT_ARROW) {
    selectedCol = (selectedCol + 8) % 9;
    redraw();
    return;
  }
  if (keyCode === RIGHT_ARROW) {
    selectedCol = (selectedCol + 1) % 9;
    redraw();
    return;
  }
  if (keyCode === UP_ARROW) {
    selectedRow = (selectedRow + 8) % 9;
    redraw();
    return;
  }
  if (keyCode === DOWN_ARROW) {
    selectedRow = (selectedRow + 1) % 9;
    redraw();
    return;
  }

  // Löschen
  if (key === '0' || keyCode === BACKSPACE || keyCode === DELETE) {
    board[selectedRow][selectedCol] = 0;
    recomputeConflicts();
    for (let v = 1; v <= 9; v++) {
      hiddenCandidates[selectedRow][selectedCol][v] = false;
    }
    solverMessage = "";
    redraw();
    return;
  }

  // Ziffern 1..9 (Tastatur) – klassisches Verhalten: überschreibt direkt
  if (key >= '1' && key <= '9') {
    const value = int(key);
    board[selectedRow][selectedCol] = value;
    recomputeConflicts();
    for (let v = 1; v <= 9; v++) {
      hiddenCandidates[selectedRow][selectedCol][v] = false;
    }
    solverMessage = "";
    highlightDigit = value; // Tastatur-Eingabe wählt Zahl im Panel
    redraw();
  }
}
