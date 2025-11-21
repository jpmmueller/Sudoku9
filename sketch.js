// sketch.js
// -----------------------------
// Globale Variablen, p5-Setup/Draw, Eingabe-Logik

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
let highlightDigit = null;
let highlightMode = true; // steuert, ob Panel zum Highlighten benutzt wird

// Nachricht vom Solver (wird im UI angezeigt)
let solverMessage = "";

let cnv;  // NEU: Referenz auf das Canvas

// --- p5 Setup / Draw ----------------------------------------------------

function setup() {
  cnv = createCanvas(windowWidth, windowHeight); // hier merken
  // cnv ist ein p5-Renderer-Objekt, das echte DOM-Canvas ist cnv.elt in touchstarted(event) in der mousepressed Funktion.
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

// responsive Layout: Gittergröße an Fenster anpassen
function updateLayout() {
  // Gitter max. 90% der Breite und max. 60% der Höhe
  const maxGridWidth = width * 0.9;
  const maxGridHeight = height * 0.6;
  const gridSize = Math.min(maxGridWidth, maxGridHeight);

  cellSize = gridSize / 9;

  const actualGridSize = cellSize * 9;
  originX = (width - actualGridSize) / 2;
  originY = (height - actualGridSize) / 2;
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
  const hlBox   = document.getElementById('toggleHighlight');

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

  if (hlBox) {
    hlBox.checked = highlightMode;
  }
}

// Wird von der Checkbox "Kandidaten anzeigen" aufgerufen
function onToggleCandidates(checkbox) {
  showCandidates = checkbox.checked;
  if (!showCandidates) {
    candidateEditMode = false; // Editmodus aus, wenn keine Kandidaten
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

// Wird von der Checkbox "Kandidaten hervorheben" aufgerufen
function onToggleHighlightMode(checkbox) {
  highlightMode = checkbox.checked;
  solverMessage = "";
  redraw();
}

// --- Gemeinsame Digit-Logik ---------------------------------------------

// Diese Funktion behandelt JEDE Eingabe einer Ziffer 1..9
// egal ob von Tastatur oder aus dem Klick auf das Zahlenpanel.
function handleDigitInput(value) {
  // Fall A: Kandidaten bearbeiten (nur wenn Kandidaten sichtbar + Editmodus + Zelle leer)
  if (showCandidates && candidateEditMode && board[selectedRow][selectedCol] === 0) {
    if (isValueAllowed(selectedRow, selectedCol, value)) {
      hiddenCandidates[selectedRow][selectedCol][value] =
        !hiddenCandidates[selectedRow][selectedCol][value];
    }
  } else {
    // Fall B: Echte Zahl ins Sudoku schreiben
    board[selectedRow][selectedCol] = value;
    recomputeConflicts();
    for (let v = 1; v <= 9; v++) {
      hiddenCandidates[selectedRow][selectedCol][v] = false;
    }
  }

  solverMessage = "";
  redraw();
}

// --- Eingabe: Maus / Touch ----------------------------------------------

function mousePressed() {
  // 1) Klick/Tap ins Sudoku-Gitter?
  const cell = screenToCell(mouseX, mouseY);
  if (cell) {
    selectedRow = cell.row;
    selectedCol = cell.col;
    solverMessage = "";
    redraw();
    return;
  }

  // 2) Klick/Tap ins Zahlenpanel?
  const digit = panelHitTest(mouseX, mouseY);
  if (digit !== null) {
    // Wenn Highlight-Modus aktiv ist und wir NICHT im Editmodus sind,
    // dann dient das Panel zum Hervorheben.
    if (highlightMode && showCandidates && !candidateEditMode) {
      if (highlightDigit === digit) {
        highlightDigit = null;
      } else {
        highlightDigit = digit;
      }
      solverMessage = "";
      redraw();
    } else {
      // Sonst: Panel verhält sich wie Zahleneingabe
      handleDigitInput(digit);
    }
  }
}

function touchStarted(event) {
  // Nur reagieren, wenn auf das p5-Canvas getippt wurde
  if (event.target === cnv.elt) {
    mousePressed();  // gleiche Logik wie bei einem Mausklick
    // Standardverhalten (Scrollen/Zoomen) NUR im Canvas verhindern
    return false;
  }

  // Wenn auf etwas anderes getippt wurde (z.B. Checkboxen, Buttons),
  // dann NICHT eingreifen → Browser darf das normal behandeln.
}




// --- Eingabe: Tastatur --------------------------------------------------

function keyPressed() {
  // K: Kandidaten anzeigen/verstecken
  if (key === 'k' || key === 'K') {
    showCandidates = !showCandidates;
    if (!showCandidates) {
      candidateEditMode = false;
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

  // Ziffern 1..9 -> alles über handleDigitInput
  if (key >= '1' && key <= '9') {
    const value = int(key);
    handleDigitInput(value);
  }
}
