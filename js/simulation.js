/* Simulador de cadeias */
// ----------------- SIMULADOR DE CADEIAS -----------------
let simInterval = null;
let simStepState = { string: "", index: 0, currentState: null, history: [] };

function runFastSimulation() {
    stopSimulation();
    const input = document.getElementById('simulation-input').value.trim();
    const feedback = document.getElementById('simulation-feedback');
    feedback.classList.remove('hidden');

    if (!initialStateId) {
        feedback.className = "p-2 rounded-lg text-center font-bold text-xs bg-rose-500/10 text-rose-600 border border-rose-500/20";
        feedback.textContent = "Defina o estado inicial.";
        return;
    }

    let curr = initialStateId;
    let path = [curr];
    for (let i = 0; i < input.length; i++) {
        const sym = input[i];
        if (!alphabet.includes(sym) || !transitions[curr]?.[sym]) {
            feedback.className = "p-2 rounded-lg text-center font-bold text-xs bg-rose-500/10 text-rose-600 border border-rose-500/20";
            feedback.textContent = `Transição indefinida ou símbolo inválido '${sym}'. Rejeitada!`;
            return;
        }
        curr = transitions[curr][sym];
        path.push(curr);
    }

    const isAccepted = acceptingStateIds.includes(curr);
    feedback.className = `p-2 rounded-lg text-center font-bold text-xs ${isAccepted ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-600 dark:text-rose-455 border border-rose-500/20'}`;
    feedback.innerHTML = `${isAccepted ? '✓ Aceita!' : '✕ Rejeitada!'} Terminou em <strong>${curr}</strong> (${path.join(' → ')})`;
    redrawGraph(curr);
}

function startStepByStep() {
    const input = document.getElementById('simulation-input').value.trim();
    if (!initialStateId) { showAlert("Erro", "Defina o estado inicial."); return; }
    stopSimulation();
    document.getElementById('step-panel').classList.remove('hidden');
    simStepState = { string: input, index: 0, currentState: initialStateId, history: [initialStateId] };
    updateStepDisplay();
    redrawGraph(initialStateId);
}

function updateStepDisplay() {
    const strDisplay = document.getElementById('step-string-display');
    const statusDisplay = document.getElementById('step-status');
    const s = simStepState.string;
    const idx = simStepState.index;

    let html = "";
    for (let i = 0; i < s.length; i++) {
        if (i === idx) html += `<span class="bg-cyan-500 text-slate-950 px-1 rounded shadow">${s[i]}</span>`;
        else if (i < idx) html += `<span class="text-slate-400">${s[i]}</span>`;
        else html += `<span>${s[i]}</span>`;
    }
    strDisplay.innerHTML = html || "<span class='text-slate-400'>ε</span>";
    statusDisplay.textContent = `Estado: ${simStepState.currentState} (${idx}/${s.length})`;
}

/* Volta ao início da simulação passo a passo. */
function firstStep() {
    if (!simStepState || simStepState.string === undefined) return;
    if (simInterval) { clearInterval(simInterval); simInterval = null; document.getElementById('play-pause-btn').textContent = "▶ Play"; }
    simStepState.index = 0;
    simStepState.currentState = initialStateId;
    simStepState.history = [initialStateId];
    document.getElementById('simulation-feedback').classList.add('hidden');
    updateStepDisplay();
    redrawGraph(simStepState.currentState);
}

/* Executa tudo até o fim e mostra o veredito. */
function lastStep() {
    if (!simStepState || simStepState.string === undefined) return;
    if (simInterval) { clearInterval(simInterval); simInterval = null; document.getElementById('play-pause-btn').textContent = "▶ Play"; }
    const s = simStepState.string;
    while (simStepState.index < s.length) {
        const sym = s[simStepState.index];
        const next = transitions[simStepState.currentState]?.[sym];
        if (!next) { showAlert("Erro", `Transição indefinida em "${simStepState.currentState}" por "${sym}".`); break; }
        simStepState.currentState = next;
        simStepState.index++;
        simStepState.history.push(next);
    }
    updateStepDisplay();
    redrawGraph(simStepState.currentState);
    if (simStepState.index === s.length) runFastSimulation();
}

function nextStep() {
    const s = simStepState.string;
    const idx = simStepState.index;
    if (idx >= s.length) { stopSimulation(); runFastSimulation(); return; }
    const sym = s[idx];
    const next = transitions[simStepState.currentState]?.[sym];
    if (!next) { showAlert("Erro", `Transição indefinida em "${simStepState.currentState}" por "${sym}".`); stopSimulation(); return; }
    simStepState.currentState = next;
    simStepState.index++;
    simStepState.history.push(next);
    updateStepDisplay();
    redrawGraph(next);
    if (simStepState.index === s.length) runFastSimulation();
}

function prevStep() {
    if (simStepState.index <= 0) return;
    simStepState.index--;
    simStepState.history.pop();
    simStepState.currentState = simStepState.history[simStepState.history.length - 1];
    updateStepDisplay();
    redrawGraph(simStepState.currentState);
}

function togglePlayPause() {
    const btn = document.getElementById('play-pause-btn');
    if (simInterval) {
        clearInterval(simInterval);
        simInterval = null;
        btn.textContent = "▶ Play";
    } else {
        btn.textContent = "⏸ Pause";
        simInterval = setInterval(() => {
            if (simStepState.index >= simStepState.string.length) {
                clearInterval(simInterval);
                simInterval = null;
                btn.textContent = "▶ Play";
            } else nextStep();
        }, 800);
    }
}

function stopSimulation() {
    if (simInterval) { clearInterval(simInterval); simInterval = null; }
    document.getElementById('play-pause-btn').textContent = "▶ Play";
    document.getElementById('step-panel').classList.add('hidden');
    document.getElementById('simulation-feedback').classList.add('hidden');
    redrawGraph();
}
