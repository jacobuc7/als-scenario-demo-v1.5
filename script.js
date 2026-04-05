console.log("JS IS RUNNING"); // 🔥 confirms script is loaded

const state = {
  score: 0,
  notes: [],
  explanations: [],

  vitalsChecked: false,
  ecgDone: false,
  aspirinGiven: false,
  ivDone: false,

  fluidCount: 0,
  nitroCount: 0,

  transportStarted: false,

  latestVitals: null,

  bpRange: { sysMin: 100, sysMax: 115, diaMin: 50, diaMax: 60 },
  hrRange: { min: 88, max: 104 },
  rrRange: { min: 18, max: 24 },
  spo2Range: { min: 94, max: 97 },

  earlyVitalsGiven: false,
  medsGivenBeforeECG: false
};

const totalPossible = 50;
let feedbackContinueFn = null;

/* ---------------- UI ---------------- */

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  const el = document.getElementById(id);
  if (el) el.classList.add("active");
}

function fadeButton(id) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.style.opacity = "0.4";
  btn.style.pointerEvents = "none";
}

/* ---------------- FIX (AMBULANCE BUTTON) ---------------- */

function goToTreatmentPhase() {
  showScreen("ecgScreen");
  refreshVitalsDisplay();
  shuffleTreatmentButtons();
}

/* ---------------- START ---------------- */

function startScenario() {
  showScreen("dispatchScreen");
  typeDispatch();
}

function typeDispatch() {
  const text = "You are dispatched to an 87-year-old male complaining of chest pain.";
  const el = document.getElementById("dispatchText");
  const btn = document.getElementById("goEnRouteBtn");

  if (!el || !btn) return;

  el.innerHTML = "";
  btn.style.display = "none";

  let i = 0;
  function type() {
    if (i < text.length) {
      el.innerHTML += text[i++];
      setTimeout(type, 20);
    } else {
      btn.style.display = "inline-block";
    }
  }
  type();
}

function goEnRoute() { showScreen("enRouteScreen"); }
function arriveOnScene() { showScreen("sceneScreen"); runSceneSequence(); }

/* ---------------- SCENE ---------------- */

function runSceneSequence() {
  const text = document.getElementById("sceneText");
  const prompt = document.getElementById("scenePrompt");
  const choices = document.getElementById("sceneChoices");

  if (text) {
    text.innerHTML =
      "You enter the residence.<br><br>Patient pale, diaphoretic, clutching chest.";
  }

  if (prompt) prompt.innerHTML = "\"My chest hurts…\"";

  if (choices) choices.style.display = "block";
}

function handleFirstChoice(choice) {
  if (choice === "abc") {
    addScore(5, "+5 ABCs");
    showFeedback("Good", "Primary assessment first.", goToHistory);
  }
  else if (choice === "nitro") {
    addScore(-5, "-5 early nitro");
    state.nitroCount++;
    state.medsGivenBeforeECG = true;
    lowerPressureRange();
    showFeedback("Bad Choice", "Blood pressure worsens.", goToHistory);
  }
  else {
    addScore(2.5, "+2.5 partial");
    showFeedback("Okay", "But ABCs come first.", goToHistory);
  }
}

/* ---------------- CORE ---------------- */

function showFeedback(t, b, fn) {
  feedbackContinueFn = fn;

  const title = document.getElementById("feedbackTitle");
  const body = document.getElementById("feedbackBody");

  if (title) title.innerText = t;
  if (body) body.innerText = b;

  showScreen("feedbackScreen");
}

function runFeedbackContinue() {
  if (feedbackContinueFn) feedbackContinueFn();
}

function feedback(msg) {
  showFeedback("Update", msg, () => showScreen("ecgScreen"));
}

function enRouteFeedback(msg) {
  showFeedback("Update", msg, () => showScreen("enRouteCareScreen"));
}

function goToHistory() {
  showScreen("historyScreen");

  if (!state.vitalsChecked) {
    recheckVitals();
  } else {
    refreshVitalsDisplay();
  }
}

/* ---------------- VITALS ---------------- */

function recheckVitals() {
  state.vitalsChecked = true;

  const sys = rand(state.bpRange.sysMin, state.bpRange.sysMax);
  const dia = rand(state.bpRange.diaMin, state.bpRange.diaMax);
  const hr = rand(state.hrRange.min, state.hrRange.max);
  const rr = rand(state.rrRange.min, state.rrRange.max);
  const spo2 = rand(state.spo2Range.min, state.spo2Range.max);

  state.latestVitals = { sys, dia, hr, rr, spo2 };
  refreshVitalsDisplay();

  if (!state.earlyVitalsGiven) {
    state.earlyVitalsGiven = true;
    addScore(2.5, "+2.5 early vitals");
    state.explanations.push("Early vital signs help guide decision making in chest pain patients.");
  }
}

function refreshVitalsDisplay() {
  const txt = state.latestVitals
    ? `BP: ${state.latestVitals.sys}/${state.latestVitals.dia}<br>
       HR: ${state.latestVitals.hr}<br>
       RR: ${state.latestVitals.rr}<br>
       SpO2: ${state.latestVitals.spo2}%`
    : "BP: --/--<br>HR: --<br>RR: --<br>SpO2: --";

  const ids = [
    "vitalsBoxHistory",
    "vitalsBoxPriority",
    "vitalsBoxECG",
    "vitalsBoxEnRoute"
  ];

  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = txt;
  });
}

/* ---------------- PRIORITY ---------------- */

function goToNextPriority() { showScreen("priorityScreen"); }

function handlePriorityChoice(choice) {
  if (choice === "ecg") {
    state.ecgDone = true;
    addScore(5, "+5 ECG");
    showScreen("ecgQuestionScreen");
    return;
  }

  if (choice === "aspirin") {
    addScore(2.5, "+2.5 aspirin early");
    showFeedback("Okay", "Helpful, but ECG should come first.", goToNextPriority);
    return;
  }

  if (choice === "iv") {
    addScore(2.5, "+2.5 IV early");
    showFeedback("Okay", "IV is useful, but ECG is the next priority.", goToNextPriority);
    return;
  }

  if (choice === "nitro") {
    addScore(-5, "-5 nitro early");
    state.nitroCount++;
    state.medsGivenBeforeECG = true;
    lowerPressureRange();
    showFeedback("Not Ideal", "You gave nitroglycerin before confirming the ECG.", goToNextPriority);
    return;
  }
}

/* ---------------- ECG ---------------- */

function handleECGAnswer(correct) {
  if (correct) {
    addScore(5, "+5 correct ECG");
    state.explanations.push(
      "Inferior STEMI is identified by ST elevation in leads II, III, and aVF, indicating involvement of the inferior wall of the heart."
    );
  } else {
    addScore(-5, "-5 incorrect ECG");
    state.explanations.push(
      "Incorrect interpretation. This ECG represents an inferior STEMI."
    );
  }

  showScreen("moveToAmbulanceScreen");
}

/* ---------------- TREATMENT ---------------- */

function handleTreatmentChoice(choice) {

  if (choice === "aspirin") {
    if (state.aspirinGiven) return;
    state.aspirinGiven = true;
    fadeButton("aspirinBtn");
    addScore(5, "+5 aspirin");
    state.explanations.push("Aspirin is appropriate in suspected acute coronary syndrome.");
    return feedback("You administer aspirin.");
  }

  if (choice === "iv") {
    if (state.ivDone) return;
    state.ivDone = true;
    fadeButton("ivBtn");
    addScore(5, "+5 IV");
    state.explanations.push("IV access is appropriate for medications and ongoing management.");
    return feedback("IV access established.");
  }

  if (choice === "fluids") {
    if (!state.ivDone) return feedback("You need IV first.");
    if (state.fluidCount >= 2) return;

    state.fluidCount++;
    addScore(5, "+5 fluids");
    state.explanations.push(
      "Fluids improve preload and support blood pressure in inferior STEMI."
    );

    applyFluidEffect();
    raisePressureRange();

    if (state.fluidCount >= 2) {
      fadeButton("fluidsBtn");
    }

    return feedback("Fluids given. Blood pressure improves.");
  }

  if (choice === "nitro") {
    if (state.nitroCount >= 1) return;

    state.nitroCount++;
    addScore(-5, "-5 nitro");
    state.explanations.push(
      "Nitroglycerin reduces preload and can cause hypotension in inferior STEMI."
    );

    applyNitroEffect();
    lowerPressureRange();

    fadeButton("nitroBtn");

    return feedback("Nitroglycerin given. Blood pressure drops.");
  }

  if (choice === "transport") {
    showScreen("enRouteCareScreen");
    refreshVitalsDisplay();
    return;
  }
}

/* ---------------- EN ROUTE ---------------- */

function handleEnRouteChoice(choice) {

  if (choice === "fluids") {
    fadeButton("enRouteFluidsBtn");
    addScore(2.5, "+2.5 en route fluids"); // ✅ UPDATED
    state.explanations.push("Additional fluids can help support borderline blood pressure en route.");

    applyFluidEffect();
    raisePressureRange();

    return enRouteFeedback("Fluids given.");
  }

  if (choice === "pain") {
    fadeButton("enRoutePainBtn");
    addScore(5, "+5 pain management"); // ✅ UPDATED
    state.explanations.push(
      "Pain management can reduce sympathetic stress and myocardial oxygen demand."
    );
    return enRouteFeedback("Pain meds given. The patient states the chest pain is improving.");
  }

  if (choice === "continue") {
    showScreen("transportDestinationScreen");
    return;
  }
}

/* ---------------- TRANSPORT ---------------- */

function handleTransportDestination(choice) {
  if (choice === "cath") {
    addScore(5, "+5 cath lab");
    state.explanations.push("Correct destination — STEMI requires access to a cath lab.");
  } else {
    addScore(-5, "-5 no cath");
    state.explanations.push("A non-cath facility delays definitive STEMI treatment.");
  }

  showScreen("transportModeScreen");
}

function handleTransportMode(choice) {
  if (choice === "emergent") {
    addScore(5, "+5 emergent");
    state.explanations.push("Emergent transport reduces time to reperfusion.");
  } else {
    addScore(-5, "-5 delayed");
    state.explanations.push("Non-emergent transport delays definitive care in STEMI.");
  }

  finishScenario();
}

/* ---------------- END ---------------- */

function finishScenario() {
  showScreen("finalScreen");

  const finalScore = document.getElementById("finalScoreText");
  const finalBreakdown = document.getElementById("finalBreakdown");
  const finalExplanations = document.getElementById("finalExplanations");
  const finalOutcome = document.getElementById("finalOutcomeText");

  const final = Math.min(state.score, totalPossible);

  if (finalScore) {
    finalScore.innerText = `Score: ${final} / ${totalPossible}`;
  }

  if (finalBreakdown) {
    finalBreakdown.innerText = state.notes.join("\n");
  }

  if (finalExplanations) {
    finalExplanations.innerText = state.explanations.join("\n\n");
  }

  let parts = [];

  if (state.ecgDone) {
    parts.push("recognized an inferior STEMI and obtained a 12-lead ECG");
  }

  if (state.ivDone) {
    parts.push("established IV access");
  }

  if (state.aspirinGiven) {
    parts.push("administered aspirin");
  }

  if (state.fluidCount > 0) {
    parts.push("supported blood pressure with fluids");
  }

  if (state.notes.some(n => n.includes("pain"))) {
    parts.push("provided pain management");
  }

  if (parts.length === 0) {
    parts.push("performed minimal treatment prior to transport");
  }

  let outcomeText = "You " + parts.join(", ") + ", and transported the patient.";

  if (state.nitroCount > 0 && state.fluidCount === 0) {
    outcomeText = "Nitroglycerin was given in the setting of low preload, leading to hemodynamic instability.";
  }

  if (finalOutcome) {
    finalOutcome.innerText = outcomeText;
  }
}

/* ---------------- UTIL ---------------- */

function addScore(p, n) {
  state.score += p;
  state.notes.push(n);
}

function lowerPressureRange() {
  state.bpRange = { sysMin: 80, sysMax: 95, diaMin: 40, diaMax: 55 };
}

function raisePressureRange() {
  state.bpRange = { sysMin: 96, sysMax: 110, diaMin: 50, diaMax: 64 };
}

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function applyNitroEffect() {
  if (!state.latestVitals) return;

  state.latestVitals.sys = Math.max(70, state.latestVitals.sys - 12);
  state.latestVitals.dia = Math.max(40, state.latestVitals.dia - 6);

  refreshVitalsDisplay();
}

function applyFluidEffect() {
  if (!state.latestVitals) return;

  state.latestVitals.sys = Math.min(140, state.latestVitals.sys + 10);
  state.latestVitals.dia = Math.min(90, state.latestVitals.dia + 5);

  refreshVitalsDisplay();
}

/* ---------------- NOTES ---------------- */

function openNotes() {
  const m = document.getElementById("notesModal");
  const content = document.getElementById("notesContent");

  const patientInfo = `
PATIENT INFO
------------
Age: 87 y/o male
Chief Complaint: Chest pain
Onset: 20 minutes ago
Description: Pressure, center chest
Severity: 8/10

History:
- Hypertension

Allergies:
- None reported
`;

  const scoreNotes = state.notes.length
    ? "\n\nACTIONS / SCORE\n----------------\n" + state.notes.join("\n")
    : "";

  if (content) {
    content.innerText = patientInfo + scoreNotes;
  }

  if (m) {
    m.style.display = "block";

    const modalCard = m.querySelector("div");
    if (modalCard) {
      modalCard.style.maxHeight = "80vh";
      modalCard.style.overflowY = "auto";
    }
  }
}

function closeNotes() {
  const m = document.getElementById("notesModal");
  if (m) m.style.display = "none";
}

/* ---------------- RESTART ---------------- */

function restartScenario() {
  location.reload();
}

/* ---------------- SHUFFLE ---------------- */

function shuffleTreatmentButtons() {
  const container = document.querySelector("#ecgScreen .mainPanel");
  if (!container) return;

  const buttons = [
    document.getElementById("aspirinBtn"),
    document.getElementById("ivBtn"),
    document.getElementById("fluidsBtn"),
    document.getElementById("nitroBtn"),
    document.getElementById("transportBtn")
  ].filter(Boolean);

  for (let i = buttons.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [buttons[i], buttons[j]] = [buttons[j], buttons[i]];
  }

  buttons.forEach(btn => container.appendChild(btn));
}