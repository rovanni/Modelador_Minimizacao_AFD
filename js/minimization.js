/* Motor de minimização (tabela de pares distinguíveis/partições) e visualização de partições */
// =========================================================================
// ----------------- MOTOR DE MINIMIZAÇÃO DE AFD ---------------------------
// =========================================================================

function computeMinimizationAlgorithm() {
    const reachableSet = getReachableStatesList();
    const reachable = states.filter(s => reachableSet.has(s.id));
    const unreachables = states.filter(s => !reachableSet.has(s.id));

    const sortedStates = [...reachable].sort((a, b) => a.id.localeCompare(b.id));
    const n = sortedStates.length;

    const pairMap = {};
    const pairs = [];
    for (let i = 1; i < n; i++) {
        for (let j = 0; j < i; j++) {
            const p = sortedStates[i].id;
            const q = sortedStates[j].id;
            const key = `${p},${q}`;
            const pairObj = { p, q, marked: false, step: null, symbol: null, reason: "" };
            pairMap[key] = pairObj;
            pairs.push(pairObj);
        }
    }

    const stepsHistory = [];

    // Passo 0: Base
    pairs.forEach(pair => {
        const pIsFinal = acceptingStateIds.includes(pair.p);
        const qIsFinal = acceptingStateIds.includes(pair.q);
        if (pIsFinal !== qIsFinal) {
            pair.marked = true;
            pair.step = 0;
            pair.symbol = "ε";
            pair.reason = `(${pair.p}, ${pair.q}) são 0-distinguíveis pois ${pIsFinal ? pair.p : pair.q} ∈ F e ${!pIsFinal ? pair.p : pair.q} ∉ F.`;
            stepsHistory.push({
                stepType: 'mark',
                iteration: 0,
                pair: `${pair.p},${pair.q}`,
                p: pair.p,
                q: pair.q,
                reason: pair.reason
            });
        }
    });

    // Iterações k >= 1
    let iteration = 1;
    let changed = true;

    function isPairMarked(u, v) {
        if (u === v) return false;
        const k1 = `${u},${v}`;
        const k2 = `${v},${u}`;
        const obj = pairMap[k1] || pairMap[k2];
        return obj ? obj.marked : false;
    }

    while (changed) {
        changed = false;
        for (let pair of pairs) {
            if (pair.marked) continue;
            for (let sym of alphabet) {
                const nextP = transitions[pair.p]?.[sym];
                const nextQ = transitions[pair.q]?.[sym];
                if (nextP && nextQ && nextP !== nextQ) {
                    if (isPairMarked(nextP, nextQ)) {
                        pair.marked = true;
                        pair.step = iteration;
                        pair.symbol = sym;
                        pair.reason = `(${pair.p}, ${pair.q}) são distinguidos por '${sym}', pois δ(${pair.p}, ${sym}) = ${nextP} e δ(${pair.q}, ${sym}) = ${nextQ}, e (${nextP}, ${nextQ}) já foi marcado!`;
                        changed = true;
                        stepsHistory.push({
                            stepType: 'mark',
                            iteration,
                            pair: `${pair.p},${pair.q}`,
                            p: pair.p,
                            q: pair.q,
                            reason: pair.reason
                        });
                        break;
                    }
                }
            }
        }
        iteration++;
    }

    // Equivalência Disjoint Set
    const parent = {};
    sortedStates.forEach(s => parent[s.id] = s.id);
    function find(i) { if (parent[i] === i) return i; return parent[i] = find(parent[i]); }
    function union(i, j) { const rI = find(i); const rJ = find(j); if (rI !== rJ) parent[rI] = rJ; }

    pairs.forEach(pair => { if (!pair.marked) union(pair.p, pair.q); });

    const groupsMap = {};
    sortedStates.forEach(s => {
        const root = find(s.id);
        if (!groupsMap[root]) groupsMap[root] = [];
        groupsMap[root].push(s.id);
    });

    const equivalenceClasses = Object.values(groupsMap).map(grp => grp.sort());

    // AFD Minimizado
    const minStates = [];
    const minTransitions = {};
    const minAccepting = [];
    let minInitial = "";

    equivalenceClasses.forEach((grp, idx) => {
        const grpId = grp.length > 1 ? `[${grp.join(',')}]` : grp[0];
        minStates.push({ id: grpId, members: grp, x: 100 + (idx % 3) * 120, y: 100 + Math.floor(idx / 3) * 100 });
        if (grp.includes(initialStateId)) minInitial = grpId;
        if (grp.some(sid => acceptingStateIds.includes(sid))) minAccepting.push(grpId);
    });

    equivalenceClasses.forEach(grp => {
        const rep = grp[0];
        const fromGrpId = grp.length > 1 ? `[${grp.join(',')}]` : grp[0];
        minTransitions[fromGrpId] = {};
        alphabet.forEach(sym => {
            const destOrig = transitions[rep]?.[sym];
            if (destOrig) {
                const targetGrp = equivalenceClasses.find(g => g.includes(destOrig));
                if (targetGrp) {
                    const targetGrpId = targetGrp.length > 1 ? `[${targetGrp.join(',')}]` : targetGrp[0];
                    minTransitions[fromGrpId][sym] = targetGrpId;
                }
            }
        });
    });

    const partitionsHistory = [];
    const p0_f = sortedStates.filter(s => acceptingStateIds.includes(s.id)).map(s => s.id);
    const p0_nf = sortedStates.filter(s => !acceptingStateIds.includes(s.id)).map(s => s.id);
    const p0 = [];
    if (p0_f.length > 0) p0.push(p0_f);
    if (p0_nf.length > 0) p0.push(p0_nf);
    partitionsHistory.push({ name: "P₀ (Finais vs Não-Finais)", groups: p0 });
    partitionsHistory.push({ name: "P_final (Classes de Equivalência Mínimas)", groups: equivalenceClasses });

    return {
        reachableStates: sortedStates,
        unreachableStates: unreachables,
        pairs,
        stepsHistory,
        equivalenceClasses,
        partitionsHistory,
        minimizedAutomaton: { alphabet: [...alphabet], states: minStates, initialState: minInitial, accepting: minAccepting, transitions: minTransitions }
    };
}

function recalculateMinimization() {
    const data = computeMinimizationAlgorithm();
    minAlgorithmState.reachableStates = data.reachableStates;
    minAlgorithmState.unreachableStates = data.unreachableStates;
    minAlgorithmState.pairs = data.pairs;
    minAlgorithmState.stepsHistory = data.stepsHistory;
    minAlgorithmState.equivalenceClasses = data.equivalenceClasses;
    minAlgorithmState.partitionsHistory = data.partitionsHistory;
    minAlgorithmState.minimizedAutomaton = data.minimizedAutomaton;
    minAlgorithmState.currentStepIndex = 0;
    minAlgorithmState.isPlaying = false;
    minAlgorithmState.activeHighlightPair = null;

    renderDistinguishabilityMatrix();
    updateTableStepUI();
}

function renderDistinguishabilityMatrix() {
    const container = document.getElementById('dist-matrix-container');
    const sorted = minAlgorithmState.reachableStates;
    const n = sorted.length;

    if (n <= 1) {
        container.innerHTML = `<div class="text-xs text-slate-400 p-4 text-center">Cadastre pelo menos 2 estados alcançáveis para renderizar a matriz.</div>`;
        return;
    }

    let html = `<table class="border-collapse text-xs code-font">`;
    html += `<thead><tr><th class="p-1.5"></th>`;
    for (let j = 0; j < n - 1; j++) {
        html += `<th class="p-1.5 text-center text-cyan-600 dark:text-cyan-400 font-bold border-b border-slate-200 dark:border-slate-800">${sorted[j].id}</th>`;
    }
    html += `</tr></thead><tbody>`;

    for (let i = 1; i < n; i++) {
        html += `<tr><th class="p-1.5 text-right text-cyan-600 dark:text-cyan-400 font-bold border-r border-slate-200 dark:border-slate-800 pr-2">${sorted[i].id}</th>`;
        for (let j = 0; j < n - 1; j++) {
            if (j < i) {
                const p = sorted[i].id;
                const q = sorted[j].id;
                const key = `${p},${q}`;
                const pair = minAlgorithmState.pairs.find(pObj => (pObj.p === p && pObj.q === q) || (pObj.p === q && pObj.q === p));
                
                let cellContent = "";
                let cellClass = "bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-center font-bold dist-matrix-cell cursor-pointer";
                
                if (minAlgorithmState.isChallengeMode) {
                    const isUserMarked = !!minAlgorithmState.userMarks[key];
                    cellContent = isUserMarked ? `<span class="text-cyan-500 font-extrabold">✕</span>` : `<span class="text-slate-300 dark:text-slate-700">·</span>`;
                    cellClass += isUserMarked ? " bg-cyan-500/10 border-cyan-500/30" : "";
                } else {
                    const currentStep = minAlgorithmState.stepsHistory[minAlgorithmState.currentStepIndex - 1];
                    const isMarkedUpToNow = minAlgorithmState.stepsHistory.slice(0, minAlgorithmState.currentStepIndex).some(s => s.pair === key);

                    if (isMarkedUpToNow && pair) {
                        if (pair.step === 0) {
                            cellContent = `<span class="text-rose-500 font-extrabold">X₀</span>`;
                            cellClass += " bg-rose-500/10 border-rose-500/30";
                        } else {
                            cellContent = `<span class="text-amber-500 font-extrabold">X<sub>${pair.step}</sub><span class="text-[8px] text-slate-400">(${pair.symbol})</span></span>`;
                            cellClass += " bg-amber-500/10 border-amber-500/30";
                        }
                    } else if (minAlgorithmState.currentStepIndex === minAlgorithmState.stepsHistory.length && !pair.marked) {
                        cellContent = `<span class="text-emerald-500 font-bold">≡</span>`;
                        cellClass += " bg-emerald-500/10 border-emerald-500/30";
                    } else {
                        cellContent = `<span class="text-slate-300 dark:text-slate-700">·</span>`;
                    }

                    if (currentStep && currentStep.pair === key) {
                        cellClass += " ring-2 ring-cyan-500 animate-pulse bg-cyan-500/20";
                    }
                }

                html += `<td class="${cellClass}" onclick="handleCellClick('${p}', '${q}')" style="width: 42px; height: 32px;">${cellContent}</td>`;
            } else {
                html += `<td class="bg-slate-200/20 dark:bg-slate-950/20 border border-transparent"></td>`;
            }
        }
        html += `</tr>`;
    }
    html += `</tbody></table>`;
    container.innerHTML = html;
}

function handleCellClick(p, q) {
    minAlgorithmState.activeHighlightPair = [p, q];
    const badge = document.getElementById('canvas-active-pair-badge');
    if (badge) {
        badge.textContent = `Par (${p}, ${q})`;
        badge.classList.remove('hidden');
    }
    redrawGraph();

    if (minAlgorithmState.isChallengeMode) {
        const key = `${p},${q}`;
        minAlgorithmState.userMarks[key] = !minAlgorithmState.userMarks[key];
        renderDistinguishabilityMatrix();
    }
}

function toggleChallengeMode() {
    const chk = document.getElementById('chk-challenge-mode');
    minAlgorithmState.isChallengeMode = chk.checked;
    document.getElementById('challenge-controls').classList.toggle('hidden', !chk.checked);
    minAlgorithmState.userMarks = {};
    renderDistinguishabilityMatrix();
}

function checkStudentChallenge() {
    const feedback = document.getElementById('challenge-feedback');
    feedback.classList.remove('hidden');
    let total = minAlgorithmState.pairs.length;
    let correct = 0;

    minAlgorithmState.pairs.forEach(pair => {
        const key = `${pair.p},${pair.q}`;
        const userMarked = !!minAlgorithmState.userMarks[key];
        if (userMarked === pair.marked) correct++;
    });

    const pct = Math.round((correct / total) * 100);
    if (pct === 100) {
        feedback.className = "text-xs font-bold text-center p-2 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30";
        feedback.innerHTML = `🎉 <strong>Perfeito! 100% de Acerto (${correct}/${total} células).</strong> Matriz preenchida corretamente!`;
    } else {
        feedback.className = "text-xs font-bold text-center p-2 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30";
        feedback.innerHTML = `Nota: <strong>${pct}%</strong> (${correct}/${total} células corretas). Revise suas marcações.`;
    }
}

function updateTableStepUI() {
    const totalSteps = minAlgorithmState.stepsHistory.length;
    const curr = minAlgorithmState.currentStepIndex;
    document.getElementById('table-step-indicator').textContent = `Passo ${curr} de ${totalSteps}`;
    document.getElementById('btn-table-prev').disabled = (curr <= 0);
    document.getElementById('btn-table-next').disabled = (curr >= totalSteps);

    const expBox = document.getElementById('table-step-explanation');
    const badge = document.getElementById('canvas-active-pair-badge');

    if (curr === 0) {
        expBox.innerHTML = `<strong>Início do Algoritmo:</strong> Clique em <strong>"Avançar"</strong> ou <strong>"▶ Executar Passo a Passo"</strong> para iniciar a marcação inicial dos pares entre estados finais e não-finais (0-distinguibilidade).`;
        minAlgorithmState.activeHighlightPair = null;
        badge?.classList.add('hidden');
    } else if (curr <= totalSteps) {
        const step = minAlgorithmState.stepsHistory[curr - 1];
        expBox.innerHTML = `<strong>Iteração ${step.iteration}:</strong> ${step.reason}`;
        minAlgorithmState.activeHighlightPair = [step.p, step.q];
        if (badge) {
            badge.textContent = `Destacando (${step.p}, ${step.q})`;
            badge.classList.remove('hidden');
        }
    }

    if (curr === totalSteps && totalSteps > 0) {
        expBox.innerHTML += `<br><span class="text-emerald-600 dark:text-emerald-400 font-bold">✓ Concluído! Pares não marcados são equivalentes e foram agrupados.</span>`;
    }

    renderEquivalenceClassesUI();
    renderDistinguishabilityMatrix();
    redrawGraph();
}

function nextTableStep() {
    if (minAlgorithmState.currentStepIndex < minAlgorithmState.stepsHistory.length) {
        minAlgorithmState.currentStepIndex++;
        updateTableStepUI();
    }
}

function prevTableStep() {
    if (minAlgorithmState.currentStepIndex > 0) {
        minAlgorithmState.currentStepIndex--;
        updateTableStepUI();
    }
}

function toggleTablePlay() {
    const btn = document.getElementById('btn-table-play');
    if (minAlgorithmState.isPlaying) {
        clearInterval(minAlgorithmState.playTimer);
        minAlgorithmState.isPlaying = false;
        btn.textContent = "▶ Executar Passo a Passo";
    } else {
        minAlgorithmState.isPlaying = true;
        btn.textContent = "⏸ Pausar";
        minAlgorithmState.playTimer = setInterval(() => {
            if (minAlgorithmState.currentStepIndex >= minAlgorithmState.stepsHistory.length) {
                clearInterval(minAlgorithmState.playTimer);
                minAlgorithmState.isPlaying = false;
                btn.textContent = "▶ Executar Passo a Passo";
            } else {
                nextTableStep();
            }
        }, 850);
    }
}

function finishTableMinimization() {
    if (minAlgorithmState.isPlaying) {
        clearInterval(minAlgorithmState.playTimer);
        minAlgorithmState.isPlaying = false;
        document.getElementById('btn-table-play').textContent = "▶ Executar Passo a Passo";
    }
    minAlgorithmState.currentStepIndex = minAlgorithmState.stepsHistory.length;
    updateTableStepUI();
}

function resetTableMinimization() {
    if (minAlgorithmState.isPlaying) {
        clearInterval(minAlgorithmState.playTimer);
        minAlgorithmState.isPlaying = false;
        document.getElementById('btn-table-play').textContent = "▶ Executar Passo a Passo";
    }
    minAlgorithmState.currentStepIndex = 0;
    updateTableStepUI();
}

function renderEquivalenceClassesUI() {
    const container = document.getElementById('equivalence-classes-container');
    const eqClasses = minAlgorithmState.equivalenceClasses;
    container.innerHTML = '';

    document.getElementById('eq-original-count').textContent = states.length;
    document.getElementById('eq-minimized-count').textContent = eqClasses.length;

    eqClasses.forEach(grp => {
        const badge = document.createElement('div');
        const isMerged = grp.length > 1;
        badge.className = `px-2 py-0.5 rounded-lg text-xs font-mono font-bold border ${isMerged ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-600 dark:text-cyan-300' : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`;
        badge.innerHTML = `[${grp.join(', ')}]`;
        container.appendChild(badge);
    });
}

function applyMinimizedDFA() {
    if (!minAlgorithmState.minimizedAutomaton) {
        showAlert("Aviso", "Execute a minimização primeiro.");
        return;
    }
    saveHistory();
    const min = minAlgorithmState.minimizedAutomaton;
    alphabet = [...min.alphabet];
    document.getElementById('alphabet-input').value = alphabet.join(', ');
    states = JSON.parse(JSON.stringify(min.states));
    initialStateId = min.initialState;
    acceptingStateIds = [...min.accepting];
    transitions = JSON.parse(JSON.stringify(min.transitions));

    autoLayoutCircle();
    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
    showAlert("Sucesso", "O AFD minimizado foi aplicado diretamente na tela de desenho!");
}

// ----------------- RENDERIZAÇÃO DE PARTIÇÕES E COMPARAÇÃO -----------------
function renderPartitionsContent() {
    const data = computeMinimizationAlgorithm();
    const list = document.getElementById('partition-steps-list');
    list.innerHTML = '';

    data.partitionsHistory.forEach(part => {
        const card = document.createElement('div');
        card.className = "p-2.5 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col gap-1.5";
        
        const title = document.createElement('div');
        title.className = "text-xs font-bold text-slate-700 dark:text-slate-200 font-mono";
        title.textContent = part.name;
        card.appendChild(title);

        const grpsBox = document.createElement('div');
        grpsBox.className = "flex flex-wrap gap-1.5";
        part.groups.forEach(g => {
            const pill = document.createElement('span');
            pill.className = "px-2 py-0.5 rounded text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-cyan-600 dark:text-cyan-400";
            pill.textContent = `{ ${g.join(', ')} }`;
            grpsBox.appendChild(pill);
        });
        card.appendChild(grpsBox);
        list.appendChild(card);
    });

    const min = data.minimizedAutomaton;
    document.getElementById('formal-5tuple-display').innerHTML = `
                <div><strong>Q'</strong> = { ${min.states.map(s => s.id).join(', ')} }</div>
                <div><strong>Σ</strong> = { ${min.alphabet.join(', ')} }</div>
                <div><strong>q₀'</strong> = ${min.initialState}</div>
                <div><strong>F'</strong> = { ${min.accepting.join(', ')} }</div>
            `;

    const table = document.getElementById('min-trans-table');
    let ths = `<thead><tr class="text-slate-400 border-b border-slate-200 dark:border-slate-800 text-[11px]"><th class="py-1">Estado [q]</th>`;
    min.alphabet.forEach(sym => { ths += `<th class="py-1 font-mono text-cyan-600 dark:text-cyan-400 text-center">δ'([q], ${sym})</th>`; });
    ths += `</tr></thead><tbody class="divide-y divide-slate-100 dark:divide-slate-900/40 text-[11px]">`;

    min.states.forEach(s => {
        let isInit = (s.id === min.initialState) ? "→ " : "";
        let isFinal = min.accepting.includes(s.id) ? " *" : "";
        ths += `<tr><td class="py-1 font-mono font-bold text-slate-700 dark:text-slate-200">${isInit}${s.id}${isFinal}</td>`;
        min.alphabet.forEach(sym => {
            const dest = min.transitions[s.id]?.[sym] || "—";
            ths += `<td class="py-1 text-center font-mono font-semibold text-slate-600 dark:text-slate-300">${dest}</td>`;
        });
        ths += `</tr>`;
    });
    ths += `</tbody>`;
    table.innerHTML = ths;
}

let compareMinAutomaton = null;
function renderCompareContent() {
    const data = computeMinimizationAlgorithm();
    compareMinAutomaton = data.minimizedAutomaton;
    document.getElementById('compare-original-badge').textContent = states.length;
    document.getElementById('compare-min-badge').textContent = compareMinAutomaton.states.length;
    redrawCompareCanvases();
}

function redrawCompareCanvases() {
    const cvOrig = document.getElementById('canvas-compare-orig');
    const cvMin = document.getElementById('canvas-compare-min');
    if (!cvOrig || !cvMin || !cvOrig.parentElement) return;

    const rect1 = cvOrig.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    cvOrig.width = rect1.width * dpr; cvOrig.height = rect1.height * dpr;
    cvOrig.style.width = `${rect1.width}` + 'px'; cvOrig.style.height = `${rect1.height}` + 'px';
    const ctx1 = cvOrig.getContext('2d'); ctx1.setTransform(dpr, 0, 0, dpr, 0, 0);

    cvMin.width = rect1.width * dpr; cvMin.height = rect1.height * dpr;
    cvMin.style.width = `${rect1.width}` + 'px'; cvMin.style.height = `${rect1.height}` + 'px';
    const ctx2 = cvMin.getContext('2d'); ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawGrid(ctx1);
    drawGenericGraph(ctx1, states, transitions, initialStateId, acceptingStateIds, alphabet, rect1.width, rect1.height);

    if (compareMinAutomaton) {
        drawGrid(ctx2);
        drawGenericGraph(ctx2, compareMinAutomaton.states, compareMinAutomaton.transitions, compareMinAutomaton.initialState, compareMinAutomaton.accepting, compareMinAutomaton.alphabet, rect1.width, rect1.height);
    }
}

function drawGenericGraph(c, gStates, gTrans, gInitial, gAccepting, gAlphabet, w, h) {
    if (!gStates || gStates.length === 0) return;
    const isDark = isDarkTheme();
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(cx, cy) * 0.6;
    const angleStep = (Math.PI * 2) / gStates.length;

    const posMap = {};
    gStates.forEach((node, idx) => {
        const nx = (gStates.length === 1) ? cx : cx + radius * Math.cos(idx * angleStep - Math.PI / 2);
        const ny = (gStates.length === 1) ? cy : cy + radius * Math.sin(idx * angleStep - Math.PI / 2);
        posMap[node.id] = { x: nx, y: ny };
    });

    // Transições
    const edgeGroups = {};
    gStates.forEach(fromNode => {
        const trans = gTrans[fromNode.id] || {};
        gAlphabet.forEach(sym => {
            const destId = trans[sym];
            if (destId && posMap[destId]) {
                const key = `${fromNode.id}->${destId}`;
                if (!edgeGroups[key]) edgeGroups[key] = [];
                edgeGroups[key].push(sym);
            }
        });
    });

    c.strokeStyle = isDark ? '#94a3b8' : '#475569';
    c.lineWidth = 1.4;

    for (let key in edgeGroups) {
        const [fromId, toId] = key.split("->");
        const fromP = posMap[fromId];
        const toP = posMap[toId];
        const label = edgeGroups[key].join(", ");

        if (fromId === toId) {
            const loopR = 12;
            const lcx = fromP.x;
            const lcy = fromP.y - 18 - loopR + 4;
            c.beginPath();
            c.arc(lcx, lcy, loopR, 0.4, Math.PI * 2 - 0.4);
            c.stroke();
            drawArrowHead(c, lcx + loopR * Math.cos(0.4), lcy + loopR * Math.sin(0.4), 0.4 + Math.PI / 2);
            c.fillStyle = isDark ? '#38bdf8' : '#0284c7';
            c.font = "bold 9px 'Fira Code', monospace";
            c.textAlign = 'center';
            c.fillText(label, lcx, lcy - loopR - 2);
        } else {
            const dx = toP.x - fromP.x;
            const dy = toP.y - fromP.y;
            const angle = Math.atan2(dy, dx);
            const sx = fromP.x + 18 * Math.cos(angle);
            const sy = fromP.y + 18 * Math.sin(angle);
            const ex = toP.x - 18 * Math.cos(angle);
            const ey = toP.y - 18 * Math.sin(angle);

            c.beginPath();
            c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
            drawArrowHead(c, ex, ey, angle);

            c.fillStyle = isDark ? '#38bdf8' : '#0284c7';
            c.font = "bold 9px 'Fira Code', monospace";
            c.textAlign = 'center';
            c.fillText(label, (sx + ex) / 2 - Math.sin(angle) * 6, (sy + ey) / 2 + Math.cos(angle) * 6);
        }
    }

    // Estados
    gStates.forEach(node => {
        const pos = posMap[node.id];
        const isInitial = (node.id === gInitial);
        const isFinal = gAccepting.includes(node.id);

        c.beginPath();
        c.arc(pos.x, pos.y, 18, 0, Math.PI * 2);
        c.fillStyle = isDark ? '#0f172a' : '#ffffff';
        c.fill();
        c.strokeStyle = isDark ? '#e2e8f0' : '#1e293b';
        c.lineWidth = 1.5;
        c.stroke();

        if (isFinal) {
            c.beginPath();
            c.arc(pos.x, pos.y, 14, 0, Math.PI * 2);
            c.stroke();
        }

        if (isInitial) {
            c.strokeStyle = '#06b6d4';
            c.fillStyle = '#06b6d4';
            c.lineWidth = 1.8;
            c.beginPath();
            c.moveTo(pos.x - 30, pos.y);
            c.lineTo(pos.x - 18, pos.y);
            c.stroke();
            drawArrowHead(c, pos.x - 18, pos.y, 0);
        }

        c.fillStyle = isDark ? '#f8fafc' : '#0f172a';
        const fontSize = getNodeFontSize(c, node.id, 10, 18);
        c.font = `bold ${fontSize}px 'Fira Code', monospace`;
        c.textAlign = 'center';
        c.fillText(node.id, pos.x, pos.y + (fontSize / 3));
    });
}

function runSideBySideEquivalenceTest() {
    if (!compareMinAutomaton) { showAlert("Aviso", "Execute a minimização."); return; }
    const tbody = document.getElementById('cross-test-results-body');
    tbody.innerHTML = '';

    const testStrings = ["", "0", "1", "00", "01", "10", "11", "000", "001", "010", "011", "100", "101", "110", "111", "0101", "1100", "10101"];
    let allMatch = true;

    testStrings.forEach(w => {
        let curr1 = initialStateId;
        let valid1 = true;
        for (let i = 0; i < w.length; i++) {
            const s = w[i];
            if (!alphabet.includes(s) || !transitions[curr1]?.[s]) { valid1 = false; break; }
            curr1 = transitions[curr1][s];
        }
        const res1 = valid1 && acceptingStateIds.includes(curr1);

        let curr2 = compareMinAutomaton.initialState;
        let valid2 = true;
        for (let i = 0; i < w.length; i++) {
            const s = w[i];
            if (!compareMinAutomaton.alphabet.includes(s) || !compareMinAutomaton.transitions[curr2]?.[s]) { valid2 = false; break; }
            curr2 = compareMinAutomaton.transitions[curr2][s];
        }
        const res2 = valid2 && compareMinAutomaton.accepting.includes(curr2);

        const match = (res1 === res2);
        if (!match) allMatch = false;

        const tr = document.createElement('tr');
        tr.innerHTML = `
                    <td class="py-1 px-3 font-mono font-bold text-slate-700 dark:text-slate-300 text-xs">${w === "" ? "ε" : w}</td>
                    <td class="py-1 px-3 text-xs"><span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${res1 ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'}">${res1 ? 'Aceita' : 'Rejeitada'}</span></td>
                    <td class="py-1 px-3 text-xs"><span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${res2 ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'}">${res2 ? 'Aceita' : 'Rejeitada'}</span></td>
                    <td class="py-1 px-3 text-center text-xs font-bold ${match ? 'text-emerald-500' : 'text-rose-500'}">${match ? '✓ Idêntico' : '✕ Diferente'}</td>
                `;
        tbody.appendChild(tr);
    });

    if (allMatch) showAlert("Equivalência Confirmada", "100% de equivalência comprovada nos 18 testes cruzados!");
}
