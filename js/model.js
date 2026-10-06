/* Tema, abas, estado global do autômato, estado do algoritmo e CRUD de estados/transições */
document.getElementById('year-display').textContent = new Date().getFullYear();

// ----------------- CONTROLE DE TEMAS (CLARO E ESCURO) -----------------
function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    const hasDarkClass = document.documentElement.classList.contains('dark');
    if (savedTheme === 'light' || (!savedTheme && !hasDarkClass)) {
        setLightTheme();
    } else {
        setDarkTheme();
    }
}

function setLightTheme() {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('theme', 'light');
    document.getElementById('theme-sun').classList.add('hidden');
    document.getElementById('theme-moon').classList.remove('hidden');
    redrawGraph();
    redrawCompareCanvases();
}

function setDarkTheme() {
    document.documentElement.classList.add('dark');
    localStorage.setItem('theme', 'dark');
    document.getElementById('theme-moon').classList.add('hidden');
    document.getElementById('theme-sun').classList.remove('hidden');
    redrawGraph();
    redrawCompareCanvases();
}

function toggleTheme() {
    if (document.documentElement.classList.contains('dark')) {
        setLightTheme();
    } else {
        setDarkTheme();
    }
}

function isDarkTheme() {
    return document.documentElement.classList.contains('dark');
}

// ----------------- CONTROLE DAS SUB-ABAS DA COLUNA ESQUERDA -----------------
function switchLeftSubTab(tab) {
    const tabs = ['delta', 'simulator', 'diag'];
    tabs.forEach(t => {
        const p = document.getElementById(`left-panel-${t}`);
        const b = document.getElementById(`left-subtab-${t}`);
        if (t === tab) {
            if (p) p.classList.remove('hidden');
            if (b) b.className = "px-2.5 py-1 text-xs font-bold rounded-lg bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 transition";
        } else {
            if (p) p.classList.add('hidden');
            if (b) b.className = "px-2.5 py-1 text-xs font-bold rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition";
        }
    });
}

// ----------------- CONTROLE DAS ABAS DA MINIMIZAÇÃO (COLUNA DIREITA) -----------------
let currentMinTab = 'matrix';
function switchMinTab(tab) {
    currentMinTab = tab;
    const tabs = ['matrix', 'partitions', 'compare'];
    tabs.forEach(t => {
        const p = document.getElementById(`min-panel-${t}`);
        const b = document.getElementById(`min-tab-${t}`);
        if (t === tab) {
            if (p) p.classList.remove('hidden');
            if (b) {
                b.classList.remove('text-slate-600', 'dark:text-slate-400', 'hover:bg-slate-200/50', 'dark:hover:bg-slate-800/60');
                b.classList.add('bg-cyan-500', 'text-slate-950', 'shadow-sm');
            }
        } else {
            if (p) p.classList.add('hidden');
            if (b) {
                b.classList.remove('bg-cyan-500', 'text-slate-950', 'shadow-sm');
                b.classList.add('text-slate-600', 'dark:text-slate-400', 'hover:bg-slate-200/50', 'dark:hover:bg-slate-800/60');
            }
        }
    });

    if (tab === 'partitions') {
        renderPartitionsContent();
    } else if (tab === 'compare') {
        renderCompareContent();
    }
}

// ----------------- ESTADO GLOBAL DO AUTÔMATO -----------------
let alphabet = ['0', '1'];
let states = []; 
let initialStateId = "";
let acceptingStateIds = [];
let transitions = {}; 
let selectedStateIds = [];
let dragStartPos = null;
let initialSelectedPositions = [];

let historyStack = [];
let redoStack = [];

function saveHistory() {
    const currentSnapshot = JSON.stringify({
        alphabet: [...alphabet],
        states: JSON.parse(JSON.stringify(states)),
        initialStateId,
        acceptingStateIds: [...acceptingStateIds],
        transitions: JSON.parse(JSON.stringify(transitions))
    });
    if (historyStack.length > 0 && historyStack[historyStack.length - 1] === currentSnapshot) return;
    historyStack.push(currentSnapshot);
    if (historyStack.length > 30) historyStack.shift();
    redoStack = [];
    updateUndoRedoButtons();
}

function restoreFromSnapshot(snapshotStr) {
    const data = JSON.parse(snapshotStr);
    alphabet = [...data.alphabet];
    document.getElementById('alphabet-input').value = alphabet.join(', ');
    states = JSON.parse(JSON.stringify(data.states));
    initialStateId = data.initialStateId;
    acceptingStateIds = [...data.acceptingStateIds];
    transitions = JSON.parse(JSON.stringify(data.transitions));
    selectedStateIds = [];
    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
}

function undo() {
    if (historyStack.length <= 1) return;
    const current = historyStack.pop();
    redoStack.push(current);
    const prev = historyStack[historyStack.length - 1];
    restoreFromSnapshot(prev);
    updateUndoRedoButtons();
}

function redo() {
    if (redoStack.length === 0) return;
    const next = redoStack.pop();
    historyStack.push(next);
    restoreFromSnapshot(next);
    updateUndoRedoButtons();
}

function updateUndoRedoButtons() {
    const btnUndo = document.getElementById('btn-undo');
    const btnRedo = document.getElementById('btn-redo');
    if (btnUndo) btnUndo.disabled = historyStack.length <= 1;
    if (btnRedo) btnRedo.disabled = redoStack.length === 0;
}

// ----------------- ESTADO DO ALGORITMO DE MINIMIZAÇÃO -----------------
let minAlgorithmState = {
    reachableStates: [],
    unreachableStates: [],
    pairs: [],
    stepsHistory: [],
    currentStepIndex: 0,
    isPlaying: false,
    playTimer: null,
    isChallengeMode: false,
    userMarks: {},
    partitionsHistory: [],
    equivalenceClasses: [],
    minimizedAutomaton: null,
    activeHighlightPair: null // [p, q] para iluminar no canvas
};

// ----------------- CRUD DE ESTADOS E TRANSIÇÕES -----------------
let promptModalCallback = null;

function openPromptModal(title, desc, defaultValue, callback) {
    document.getElementById('prompt-modal-title').textContent = title;
    document.getElementById('prompt-modal-desc').textContent = desc;
    const input = document.getElementById('prompt-modal-input');
    input.value = defaultValue;
    promptModalCallback = callback;
    document.getElementById('prompt-modal').classList.remove('hidden');
    setTimeout(() => { input.focus(); input.select(); }, 100);
}

function closePromptModal() {
    document.getElementById('prompt-modal').classList.add('hidden');
    promptModalCallback = null;
}

function confirmPromptModal() {
    const input = document.getElementById('prompt-modal-input');
    const val = input.value.trim();
    if (promptModalCallback) promptModalCallback(val);
    closePromptModal();
}

function handleAddStateClick() {
    openPromptModal("Criar Novo Estado", "Identificador para o estado:", getNextStateId(), (val) => {
        if (!val) return;
        if (states.some(s => s.id === val)) {
            showAlert("Identificador Existente", `O estado "${val}" já existe.`);
            return;
        }
        addNewState(null, null, val);
    });
}

function getNextStateId() {
    let idx = 0;
    while (states.some(s => s.id === `q${idx}`)) idx++;
    return `q${idx}`;
}

function addNewState(x = null, y = null, customId = null) {
    saveHistory();
    const id = customId || getNextStateId();
    const posX = x !== null ? x : 100 + (states.length % 4) * 90;
    const posY = y !== null ? y : 100 + Math.floor(states.length / 4) * 90;
    
    states.push({ id, x: posX, y: posY });
    if (!initialStateId) initialStateId = id;
    if (!transitions[id]) transitions[id] = {};

    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
}

function removeState(id) {
    saveHistory();
    states = states.filter(s => s.id !== id);
    acceptingStateIds = acceptingStateIds.filter(fid => fid !== id);
    if (initialStateId === id) {
        initialStateId = states[0] ? states[0].id : "";
    }
    delete transitions[id];
    for (let from in transitions) {
        for (let sym in transitions[from]) {
            if (transitions[from][sym] === id) {
                delete transitions[from][sym];
            }
        }
    }
    selectedStateIds = selectedStateIds.filter(sid => sid !== id);
    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
}

function toggleAcceptance(id) {
    saveHistory();
    if (acceptingStateIds.includes(id)) {
        acceptingStateIds = acceptingStateIds.filter(fid => fid !== id);
    } else {
        acceptingStateIds.push(id);
    }
    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
}

function setInitialState(id) {
    saveHistory();
    initialStateId = id;
    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
}

function changeTransition(fromState, symbol, destState) {
    saveHistory();
    if (!transitions[fromState]) transitions[fromState] = {};
    if (destState === "") {
        delete transitions[fromState][symbol];
    } else {
        transitions[fromState][symbol] = destState;
    }
    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
}

function clearAutomaton() {
    if (states.length === 0) return;
    saveHistory();
    states = [];
    initialStateId = "";
    acceptingStateIds = [];
    transitions = {};
    selectedStateIds = [];
    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
}

function updateAlphabet() {
    const raw = document.getElementById('alphabet-input').value;
    const parts = raw.split(',').map(s => s.trim()).filter(s => s.length > 0);
    const clean = Array.from(new Set(parts));
    if (clean.length === 0) {
        showAlert("Alfabeto Inválido", "O alfabeto precisa ter ao menos um símbolo.");
        document.getElementById('alphabet-input').value = alphabet.join(', ');
        return;
    }
    saveHistory();
    alphabet = clean;
    for (let from in transitions) {
        for (let sym in transitions[from]) {
            if (!alphabet.includes(sym)) {
                delete transitions[from][sym];
            }
        }
    }
    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
}

function buildStateTable() {
    const tbody = document.getElementById('state-table-body');
    tbody.innerHTML = '';
    document.getElementById('state-count').textContent = states.length;

    states.forEach(node => {
        const tr = document.createElement('tr');
        tr.className = "hover:bg-slate-50 dark:hover:bg-slate-800/40 transition";

        const tdName = document.createElement('td');
        tdName.className = "py-1.5 font-mono font-bold text-slate-700 dark:text-slate-200";
        tdName.textContent = node.id;
        tr.appendChild(tdName);

        const tdInit = document.createElement('td');
        tdInit.className = "py-1.5 text-center";
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'initial-state-radio';
        radio.checked = (node.id === initialStateId);
        radio.className = "accent-cyan-500 cursor-pointer";
        radio.onchange = () => setInitialState(node.id);
        tdInit.appendChild(radio);
        tr.appendChild(tdInit);

        const tdFinal = document.createElement('td');
        tdFinal.className = "py-1.5 text-center";
        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.checked = acceptingStateIds.includes(node.id);
        chk.className = "accent-cyan-500 rounded cursor-pointer";
        chk.onchange = () => toggleAcceptance(node.id);
        tdFinal.appendChild(chk);
        tr.appendChild(tdFinal);

        const tdTrans = document.createElement('td');
        tdTrans.className = "py-1.5 pl-2";
        const transBox = document.createElement('div');
        transBox.className = "flex flex-wrap gap-1 items-center";

        alphabet.forEach(sym => {
            const wrap = document.createElement('div');
            wrap.className = "flex items-center gap-1 bg-slate-100 dark:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800 text-[10px]";
            
            const lbl = document.createElement('span');
            lbl.className = "font-mono font-bold text-cyan-600 dark:text-cyan-400";
            lbl.textContent = sym + '→';
            wrap.appendChild(lbl);

            const select = document.createElement('select');
            select.className = "bg-transparent font-mono font-semibold text-slate-800 dark:text-slate-100 outline-none cursor-pointer text-[10px]";
            
            const optEmpty = document.createElement('option');
            optEmpty.value = "";
            optEmpty.textContent = "—";
            select.appendChild(optEmpty);

            states.forEach(target => {
                const opt = document.createElement('option');
                opt.value = target.id;
                opt.textContent = target.id;
                select.appendChild(opt);
            });

            select.value = transitions[node.id]?.[sym] || "";
            select.onchange = (e) => changeTransition(node.id, sym, e.target.value);
            wrap.appendChild(select);
            transBox.appendChild(wrap);
        });
        tdTrans.appendChild(transBox);
        tr.appendChild(tdTrans);

        const tdActions = document.createElement('td');
        tdActions.className = "py-1.5 text-center";
        const delBtn = document.createElement('button');
        delBtn.className = "text-rose-500 hover:text-rose-600 font-bold px-1";
        delBtn.innerHTML = "&times;";
        delBtn.onclick = () => removeState(node.id);
        tdActions.appendChild(delBtn);
        tr.appendChild(tdActions);

        tbody.appendChild(tr);
    });

    runDiagnostics();
}

function getReachableStatesList() {
    const reachable = new Set();
    if (!initialStateId || !states.some(s => s.id === initialStateId)) return reachable;
    const queue = [initialStateId];
    reachable.add(initialStateId);

    while (queue.length > 0) {
        const curr = queue.shift();
        const trans = transitions[curr] || {};
        alphabet.forEach(sym => {
            const dest = trans[sym];
            if (dest && states.some(s => s.id === dest) && !reachable.has(dest)) {
                reachable.add(dest);
                queue.push(dest);
            }
        });
    }
    return reachable;
}

function runDiagnostics() {
    const container = document.getElementById('validator-status');
    const btnRemoveUnreachable = document.getElementById('btn-remove-unreachable');
    container.innerHTML = '';

    const errors = [];
    const warnings = [];

    if (states.length === 0) {
        container.innerHTML = '<div class="text-slate-400 text-xs italic">Nenhum estado cadastrado.</div>';
        btnRemoveUnreachable?.classList.add('hidden');
        return;
    }

    if (!initialStateId || !states.some(s => s.id === initialStateId)) {
        errors.push("Estado inicial não definido.");
    }

    if (acceptingStateIds.length === 0) {
        warnings.push("Nenhum estado final definido.");
    }

    const reachable = getReachableStatesList();
    const unreachables = states.filter(s => !reachable.has(s.id));
    if (unreachables.length > 0) {
        warnings.push(`${unreachables.length} inalcançável(is): { ${unreachables.map(u => u.id).join(', ')} }`);
        btnRemoveUnreachable?.classList.remove('hidden');
    } else {
        btnRemoveUnreachable?.classList.add('hidden');
    }

    if (errors.length === 0 && warnings.length === 0) {
        container.innerHTML = `<div class="text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded-lg text-xs font-bold">✓ AFD Conexo e Pronto!</div>`;
    } else {
        errors.forEach(e => {
            const el = document.createElement('div');
            el.className = "text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-1 rounded text-xs";
            el.textContent = "✕ " + e;
            container.appendChild(el);
        });
        warnings.forEach(w => {
            const el = document.createElement('div');
            el.className = "text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-1 rounded text-xs";
            el.textContent = "⚠ " + w;
            container.appendChild(el);
        });
    }
}

function removeUnreachableStates() {
    const reachable = getReachableStatesList();
    const unreachables = states.filter(s => !reachable.has(s.id));
    if (unreachables.length === 0) return;

    saveHistory();
    states = states.filter(s => reachable.has(s.id));
    acceptingStateIds = acceptingStateIds.filter(id => reachable.has(id));
    for (let from in transitions) {
        if (!reachable.has(from)) {
            delete transitions[from];
        } else {
            for (let sym in transitions[from]) {
                if (!reachable.has(transitions[from][sym])) {
                    delete transitions[from][sym];
                }
            }
        }
    }
    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
    showAlert("Limpeza Concluída", `${unreachables.length} estado(s) inalcançáveis foram removidos.`);
}
