/* Desenho do grafo (com destaque de pares) e eventos de mouse */
// ----------------- CANVAS E RENDERIZADOR -----------------
const canvas = document.getElementById('automaton-canvas');
const ctx = canvas.getContext('2d');
const nodeRadius = 24;

let isDrawingTransition = false;
let transitionStartNode = null;
let mouseCurrentPos = { x: 0, y: 0 };
let isDraggingNode = false;
let isBoxSelecting = false;
let boxSelectStart = { x: 0, y: 0 };
let boxSelectCurrent = { x: 0, y: 0 };
let drawModeActive = false;

function toggleDrawMode() {
    drawModeActive = !drawModeActive;
    const btn = document.getElementById('btn-draw-mode');
    const ind = document.getElementById('draw-mode-indicator');
    if (drawModeActive) {
        btn.classList.add('bg-cyan-500/20', 'border-cyan-500/40', 'text-cyan-600', 'dark:text-cyan-400');
        ind.classList.replace('bg-slate-400', 'bg-cyan-500');
        ind.classList.replace('dark:bg-slate-500', 'bg-cyan-500');
        btn.querySelector('.btn-text').textContent = "Ligar";
    } else {
        btn.classList.remove('bg-cyan-500/20', 'border-cyan-500/40', 'text-cyan-600', 'dark:text-cyan-400');
        ind.classList.replace('bg-cyan-500', 'bg-slate-400');
        btn.querySelector('.btn-text').textContent = "Mover";
    }
}

function getNodeFontSize(c, text, baseSize = 13, maxRadius = 24) {
    let size = baseSize;
    c.font = `bold ${size}px 'Fira Code', monospace`;
    let metrics = c.measureText(text);
    const targetWidth = maxRadius * 1.5;
    while (metrics.width > targetWidth && size > 7) {
        size -= 1;
        c.font = `bold ${size}px 'Fira Code', monospace`;
        metrics = c.measureText(text);
    }
    return size;
}

function setupCanvasSize() {
    if (!canvas.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = `${rect.width}` + 'px';
    canvas.style.height = `${rect.height}` + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function showAlert(title, msg) {
    document.getElementById('alert-title').textContent = title;
    document.getElementById('alert-message').textContent = msg;
    document.getElementById('custom-alert').classList.remove('hidden');
}

function closeAlert() {
    document.getElementById('custom-alert').classList.add('hidden');
}

function saveToLocalStorage() {
    const data = { alphabet, states, initialStateId, acceptingStateIds, transitions };
    localStorage.setItem('modelador_min_afd_data', JSON.stringify(data));
}

function loadFromLocalStorage() {
    const saved = localStorage.getItem('modelador_min_afd_data');
    if (saved) {
        try {
            const data = JSON.parse(saved);
            alphabet = data.alphabet || ['0', '1'];
            states = data.states || [];
            initialStateId = data.initialStateId || "";
            acceptingStateIds = data.acceptingStateIds || [];
            transitions = data.transitions || {};
            document.getElementById('alphabet-input').value = alphabet.join(', ');
            buildStateTable();
            saveHistory();
            recalculateMinimization();
            return true;
        } catch (e) {
            console.error("Erro ao carregar dados salvos:", e);
        }
    }
    return false;
}

function exportToJSON() {
    const data = {
        tipo: 'AFD_MINIMIZACAO',
        alfabeto: alphabet,
        estados: states,
        estadoInicial: initialStateId,
        estadosFinais: acceptingStateIds,
        transicoes: transitions,
        dataExportacao: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afd-minimizacao-${new Date().getTime()}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

function importFromJSON(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if (!data.estados || !Array.isArray(data.estados)) {
                throw new Error("Formato inválido: propriedade 'estados' ausente.");
            }
            saveHistory();
            alphabet = data.alfabeto || ['0', '1'];
            document.getElementById('alphabet-input').value = alphabet.join(', ');
            states = data.estados;
            initialStateId = data.estadoInicial || (states[0] ? states[0].id : "");
            acceptingStateIds = data.estadosFinais || [];
            transitions = data.transicoes || {};
            buildStateTable();
            centerGraphCoordinates();
            redrawGraph();
            recalculateMinimization();
            saveToLocalStorage();
            showAlert("Sucesso", "Autômato importado com sucesso!");
        } catch (err) {
            showAlert("Erro", "Falha ao importar JSON: " + err.message);
        }
    };
    reader.readAsText(file);
    event.target.value = "";
}

// ----------------- RENDERIZAÇÃO DO GRAFO (CANVAS) COM HIGHLIGHT DE PARES -----------------
function redrawGraph(simActiveState = null) {
    setupCanvasSize();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid(ctx);
    drawTransitions(ctx, simActiveState);
    drawStates(ctx, simActiveState);
    if (isBoxSelecting) drawSelectionBox(ctx);
}

function drawGrid(c) {
    const isDark = isDarkTheme();
    c.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.03)';
    c.lineWidth = 1;
    const step = 20;
    c.beginPath();
    for (let x = 0; x < canvas.width; x += step) { c.moveTo(x, 0); c.lineTo(x, canvas.height); }
    for (let y = 0; y < canvas.height; y += step) { c.moveTo(0, y); c.lineTo(canvas.width, y); }
    c.stroke();
}

function drawTransitions(c, simActiveState) {
    const edgeGroups = {};
    states.forEach(fromNode => {
        const trans = transitions[fromNode.id] || {};
        alphabet.forEach(sym => {
            const destId = trans[sym];
            if (destId) {
                const toNode = states.find(s => s.id === destId);
                if (toNode) {
                    const key = `${fromNode.id}->${toNode.id}`;
                    if (!edgeGroups[key]) edgeGroups[key] = [];
                    edgeGroups[key].push(sym);
                }
            }
        });
    });

    for (let key in edgeGroups) {
        const [fromId, toId] = key.split("->");
        const fromNode = states.find(s => s.id === fromId);
        const toNode = states.find(s => s.id === toId);
        const label = edgeGroups[key].join(", ");
        const isActive = (simActiveState && simActiveState === fromId);

        if (fromId === toId) {
            drawSelfLoop(c, fromNode, label, isActive);
        } else {
            const reverseKey = `${toId}->${fromId}`;
            const hasReverse = !!edgeGroups[reverseKey];
            drawEdge(c, fromNode, toNode, label, hasReverse, isActive);
        }
    }

    if (isDrawingTransition && transitionStartNode) {
        c.strokeStyle = '#06b6d4';
        c.lineWidth = 2;
        c.setLineDash([4, 4]);
        c.beginPath();
        c.moveTo(transitionStartNode.x, transitionStartNode.y);
        c.lineTo(mouseCurrentPos.x, mouseCurrentPos.y);
        c.stroke();
        c.setLineDash([]);
    }
}

function drawSelfLoop(c, node, label, isActive) {
    const isDark = isDarkTheme();
    const r = nodeRadius;
    const loopR = 16;
    const cx = node.x;
    const cy = node.y - r - loopR + 5;

    c.strokeStyle = isActive ? '#06b6d4' : (isDark ? '#94a3b8' : '#475569');
    c.lineWidth = isActive ? 2.5 : 1.6;
    c.beginPath();
    c.arc(cx, cy, loopR, 0.4, Math.PI * 2 - 0.4);
    c.stroke();

    const arrowAngle = 0.4;
    drawArrowHead(c, cx + loopR * Math.cos(arrowAngle), cy + loopR * Math.sin(arrowAngle), arrowAngle + Math.PI / 2);

    c.fillStyle = isDark ? '#38bdf8' : '#0284c7';
    c.font = "bold 10px 'Fira Code', monospace";
    c.textAlign = 'center';
    c.fillText(label, cx, cy - loopR - 3);
}

function drawEdge(c, from, to, label, curved, isActive) {
    const isDark = isDarkTheme();
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;

    const angle = Math.atan2(dy, dx);
    c.strokeStyle = isActive ? '#06b6d4' : (isDark ? '#94a3b8' : '#475569');
    c.lineWidth = isActive ? 2.5 : 1.6;

    if (curved) {
        const curveOffset = 22;
        const midX = (from.x + to.x) / 2 - Math.sin(angle) * curveOffset;
        const midY = (from.y + to.y) / 2 + Math.cos(angle) * curveOffset;

        c.beginPath();
        c.moveTo(from.x, from.y);
        c.quadraticCurveTo(midX, midY, to.x, to.y);
        c.stroke();

        const t = 0.85;
        const arrowX = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * midX + t * t * to.x;
        const arrowY = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * midY + t * t * to.y;
        drawArrowHead(c, arrowX, arrowY, Math.atan2(to.y - midY, to.x - midX));

        c.fillStyle = isDark ? '#38bdf8' : '#0284c7';
        c.font = "bold 10px 'Fira Code', monospace";
        c.textAlign = 'center';
        c.fillText(label, midX, midY);
    } else {
        const startX = from.x + nodeRadius * Math.cos(angle);
        const startY = from.y + nodeRadius * Math.sin(angle);
        const endX = to.x - nodeRadius * Math.cos(angle);
        const endY = to.y - nodeRadius * Math.sin(angle);

        c.beginPath();
        c.moveTo(startX, startY);
        c.lineTo(endX, endY);
        c.stroke();
        drawArrowHead(c, endX, endY, angle);

        c.fillStyle = isDark ? '#38bdf8' : '#0284c7';
        c.font = "bold 10px 'Fira Code', monospace";
        c.textAlign = 'center';
        c.fillText(label, (startX + endX) / 2 - Math.sin(angle) * 8, (startY + endY) / 2 + Math.cos(angle) * 8);
    }
}

function drawArrowHead(c, x, y, angle) {
    const headlen = 9;
    c.fillStyle = c.strokeStyle;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - headlen * Math.cos(angle - Math.PI / 7), y - headlen * Math.sin(angle - Math.PI / 7));
    c.lineTo(x - headlen * Math.cos(angle + Math.PI / 7), y - headlen * Math.sin(angle + Math.PI / 7));
    c.closePath();
    c.fill();
}

function drawStates(c, simActiveState) {
    const isDark = isDarkTheme();
    const reachable = getReachableStatesList();
    const highlightPair = minAlgorithmState.activeHighlightPair || [];

    states.forEach(node => {
        const isSelected = selectedStateIds.includes(node.id);
        const isInitial = (node.id === initialStateId);
        const isFinal = acceptingStateIds.includes(node.id);
        const isActive = (simActiveState === node.id);
        const isUnreachable = !reachable.has(node.id);
        const isPairHighlighted = highlightPair.includes(node.id);

        // Destaque de par da tabela de distinguibilidade
        if (isPairHighlighted) {
            c.beginPath();
            c.arc(node.x, node.y, nodeRadius + 8, 0, Math.PI * 2);
            c.fillStyle = 'rgba(245, 158, 11, 0.35)';
            c.fill();
        } else if (isActive) {
            c.beginPath();
            c.arc(node.x, node.y, nodeRadius + 6, 0, Math.PI * 2);
            c.fillStyle = 'rgba(6, 182, 212, 0.3)';
            c.fill();
        } else if (isSelected) {
            c.beginPath();
            c.arc(node.x, node.y, nodeRadius + 5, 0, Math.PI * 2);
            c.fillStyle = 'rgba(99, 102, 241, 0.25)';
            c.fill();
        }

        // Círculo
        c.beginPath();
        c.arc(node.x, node.y, nodeRadius, 0, Math.PI * 2);
        c.fillStyle = isDark ? '#0f172a' : '#ffffff';
        c.fill();

        // Borda
        c.lineWidth = (isPairHighlighted || isSelected) ? 2.5 : 1.8;
        if (isPairHighlighted) {
            c.strokeStyle = '#f59e0b';
        } else if (isUnreachable) {
            c.strokeStyle = '#f59e0b';
            c.setLineDash([4, 3]);
        } else {
            c.strokeStyle = isSelected ? '#6366f1' : (isDark ? '#e2e8f0' : '#1e293b');
        }
        c.stroke();
        c.setLineDash([]);

        if (isFinal) {
            c.beginPath();
            c.arc(node.x, node.y, nodeRadius - 5, 0, Math.PI * 2);
            c.stroke();
        }

        if (isInitial) {
            const arrowStartX = node.x - nodeRadius - 22;
            const arrowEndX = node.x - nodeRadius;
            c.strokeStyle = '#06b6d4';
            c.fillStyle = '#06b6d4';
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(arrowStartX, node.y);
            c.lineTo(arrowEndX, node.y);
            c.stroke();
            drawArrowHead(c, arrowEndX, node.y, 0);
        }

        c.fillStyle = isDark ? '#f8fafc' : '#0f172a';
        const fontSize = getNodeFontSize(c, node.id, 13, nodeRadius);
        c.font = `bold ${fontSize}px 'Fira Code', monospace`;
        c.textAlign = 'center';
        c.fillText(node.id, node.x, node.y + (fontSize / 3));
    });
}

function drawSelectionBox(c) {
    const x = Math.min(boxSelectStart.x, boxSelectCurrent.x);
    const y = Math.min(boxSelectStart.y, boxSelectCurrent.y);
    const w = Math.abs(boxSelectStart.x - boxSelectCurrent.x);
    const h = Math.abs(boxSelectStart.y - boxSelectCurrent.y);
    c.fillStyle = 'rgba(99, 102, 241, 0.15)';
    c.fillRect(x, y, w, h);
    c.strokeStyle = '#6366f1';
    c.lineWidth = 1;
    c.strokeRect(x, y, w, h);
}

// ----------------- EVENTOS DE MOUSE NO CANVAS -----------------
function getCanvasMousePos(evt) {
    const rect = canvas.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
}

function getNodeAtPos(pos) {
    for (let i = states.length - 1; i >= 0; i--) {
        const s = states[i];
        if (Math.hypot(s.x - pos.x, s.y - pos.y) <= nodeRadius) return s;
    }
    return null;
}

canvas.addEventListener('mousedown', (e) => {
    if (e.button === 2) return;
    const pos = getCanvasMousePos(e);
    const clickedNode = getNodeAtPos(pos);

    if (e.shiftKey || drawModeActive) {
        if (clickedNode) {
            isDrawingTransition = true;
            transitionStartNode = clickedNode;
            mouseCurrentPos = pos;
        }
        return;
    }

    if (clickedNode) {
        isDraggingNode = true;
        dragStartPos = pos;
        if (!selectedStateIds.includes(clickedNode.id)) {
            selectedStateIds = (e.ctrlKey || e.metaKey) ? [...selectedStateIds, clickedNode.id] : [clickedNode.id];
        }
        initialSelectedPositions = selectedStateIds.map(id => {
            const n = states.find(s => s.id === id);
            return { id, x: n.x, y: n.y };
        });
    } else {
        if (!e.ctrlKey && !e.metaKey) selectedStateIds = [];
        isBoxSelecting = true;
        boxSelectStart = pos;
        boxSelectCurrent = pos;
    }
    redrawGraph();
});

canvas.addEventListener('mousemove', (e) => {
    const pos = getCanvasMousePos(e);
    mouseCurrentPos = pos;

    if (isDrawingTransition) {
        redrawGraph();
    } else if (isDraggingNode) {
        const dx = pos.x - dragStartPos.x;
        const dy = pos.y - dragStartPos.y;
        initialSelectedPositions.forEach(item => {
            const node = states.find(s => s.id === item.id);
            if (node) { node.x = item.x + dx; node.y = item.y + dy; }
        });
        redrawGraph();
    } else if (isBoxSelecting) {
        boxSelectCurrent = pos;
        const x1 = Math.min(boxSelectStart.x, boxSelectCurrent.x);
        const y1 = Math.min(boxSelectStart.y, boxSelectCurrent.y);
        const x2 = Math.max(boxSelectStart.x, boxSelectCurrent.x);
        const y2 = Math.max(boxSelectStart.y, boxSelectCurrent.y);
        selectedStateIds = states.filter(s => s.x >= x1 && s.x <= x2 && s.y >= y1 && s.y <= y2).map(s => s.id);
        redrawGraph();
    }
});

canvas.addEventListener('mouseup', (e) => {
    const pos = getCanvasMousePos(e);
    if (isDrawingTransition && transitionStartNode) {
        const targetNode = getNodeAtPos(pos);
        if (targetNode) openTransitionConfigModal(transitionStartNode.id, targetNode.id);
        isDrawingTransition = false;
        transitionStartNode = null;
        redrawGraph();
    } else if (isDraggingNode) {
        isDraggingNode = false;
        saveHistory();
        saveToLocalStorage();
    } else if (isBoxSelecting) {
        isBoxSelecting = false;
        redrawGraph();
    }
});

canvas.addEventListener('dblclick', (e) => {
    const pos = getCanvasMousePos(e);
    const node = getNodeAtPos(pos);
    if (node) {
        toggleAcceptance(node.id);
    } else {
        addNewState(pos.x, pos.y);
    }
});

let contextNodeId = null;
canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const pos = getCanvasMousePos(e);
    const node = getNodeAtPos(pos);
    const menu = document.getElementById('canvas-context-menu');
    if (node) {
        contextNodeId = node.id;
        menu.style.left = `${e.clientX}` + 'px';
        menu.style.top = `${e.clientY}` + 'px';
        menu.classList.remove('hidden');
    } else {
        menu.classList.add('hidden');
    }
});

window.addEventListener('click', () => {
    document.getElementById('canvas-context-menu')?.classList.add('hidden');
});

function contextSetInitial() { if (contextNodeId) setInitialState(contextNodeId); }
function contextToggleAcceptance() { if (contextNodeId) toggleAcceptance(contextNodeId); }
function contextRenameState() {
    if (!contextNodeId) return;
    const oldId = contextNodeId;
    openPromptModal("Renomear Estado", `Novo nome para "${oldId}":`, oldId, (newId) => {
        if (!newId || newId === oldId) return;
        if (states.some(s => s.id === newId)) { showAlert("Erro", `O estado "${newId}" já existe.`); return; }
        saveHistory();
        const node = states.find(s => s.id === oldId);
        if (node) node.id = newId;
        if (initialStateId === oldId) initialStateId = newId;
        acceptingStateIds = acceptingStateIds.map(id => id === oldId ? newId : id);
        if (transitions[oldId]) { transitions[newId] = transitions[oldId]; delete transitions[oldId]; }
        for (let f in transitions) {
            for (let sym in transitions[f]) {
                if (transitions[f][sym] === oldId) transitions[f][sym] = newId;
            }
        }
        buildStateTable();
        redrawGraph();
        recalculateMinimization();
        saveToLocalStorage();
    });
}
function contextDeleteState() { if (contextNodeId) removeState(contextNodeId); }

// Modal Transição
let transConfigFrom = null;
let transConfigTo = null;
function openTransitionConfigModal(fromId, toId) {
    transConfigFrom = fromId;
    transConfigTo = toId;
    document.getElementById('transition-modal-desc').textContent = `Transições de ${fromId} para ${toId}:`;
    const container = document.getElementById('transition-symbols-container');
    container.innerHTML = '';
    const currentTrans = transitions[fromId] || {};
    alphabet.forEach(sym => {
        const isSet = (currentTrans[sym] === toId);
        const btn = document.createElement('button');
        btn.className = `px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition border ${isSet ? 'bg-cyan-500 text-slate-950 border-cyan-400' : 'bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'}`;
        btn.textContent = sym;
        btn.onclick = () => {
            btn.classList.toggle('bg-cyan-500');
            btn.classList.toggle('text-slate-950');
            btn.classList.toggle('border-cyan-400');
        };
        container.appendChild(btn);
    });
    document.getElementById('transition-modal').classList.remove('hidden');
}

function closeTransitionModal() { document.getElementById('transition-modal').classList.add('hidden'); }
function confirmTransitionConfig() {
    if (!transConfigFrom || !transConfigTo) return;
    saveHistory();
    if (!transitions[transConfigFrom]) transitions[transConfigFrom] = {};
    const container = document.getElementById('transition-symbols-container');
    const btns = container.querySelectorAll('button');
    btns.forEach(btn => {
        const sym = btn.textContent;
        const isSelected = btn.classList.contains('bg-cyan-500');
        if (isSelected) transitions[transConfigFrom][sym] = transConfigTo;
        else if (transitions[transConfigFrom][sym] === transConfigTo) delete transitions[transConfigFrom][sym];
    });
    closeTransitionModal();
    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
}

function autoLayoutCircle() {
    if (states.length === 0) return;
    saveHistory();
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const radius = Math.min(cx, cy) * 0.65;
    const angleStep = (Math.PI * 2) / states.length;
    states.forEach((s, idx) => {
        s.x = cx + radius * Math.cos(idx * angleStep - Math.PI / 2);
        s.y = cy + radius * Math.sin(idx * angleStep - Math.PI / 2);
    });
    redrawGraph();
    saveToLocalStorage();
}

function layoutGrid() {
    if (states.length === 0) return;
    saveHistory();
    const cols = Math.ceil(Math.sqrt(states.length));
    const spacingX = 100;
    const spacingY = 85;
    states.forEach((s, idx) => {
        s.x = 80 + (idx % cols) * spacingX;
        s.y = 80 + Math.floor(idx / cols) * spacingY;
    });
    centerGraphCoordinates();
    redrawGraph();
    saveToLocalStorage();
}

function manualCenterGraph() { centerGraphCoordinates(); redrawGraph(); }
function centerGraphCoordinates() {
    if (states.length === 0) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    states.forEach(s => {
        if (s.x < minX) minX = s.x; if (s.x > maxX) maxX = s.x;
        if (s.y < minY) minY = s.y; if (s.y > maxY) maxY = s.y;
    });
    const gw = maxX - minX;
    const gh = maxY - minY;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = cx - (minX + gw / 2);
    const dy = cy - (minY + gh / 2);
    states.forEach(s => { s.x += dx; s.y += dy; });
}
