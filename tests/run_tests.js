const { loadApp, makeRunner } = require('./_harness.js');
const { test, eq, summary } = makeRunner();

const NAMES = ['loadExample', 'examples', 'computeMinimizationAlgorithm', 'exportToTikZ', 'buildFullTeX', 'saveToLocalStorage',
    'loadFromLocalStorage', 'startStepByStep', 'nextStep', 'prevStep', 'firstStep', 'lastStep', 'simStepState', 'runFastSimulation',
    'exportToPNG', 'states', 'transitions', 'alphabet', 'initialStateId', 'acceptingStateIds', 'undo', 'isDarkTheme'];
const { app, documentStub, storage, fire } = loadApp(NAMES, {});
const el = (id) => documentStub.getElementById(id);
fire('load');

/* Refinamento de partições de Moore, escrito aqui só para conferir o resultado do simulador. */
function mooreClasses(m) {
    const reach = new Set([m.initial]);
    const queue = [m.initial];
    while (queue.length) {
        const q = queue.shift();
        for (const a of m.alphabet) {
            const d = m.transitions[q] && m.transitions[q][a];
            if (d && !reach.has(d)) { reach.add(d); queue.push(d); }
        }
    }
    let cls = {};
    for (const q of reach) cls[q] = m.accepting.includes(q) ? 1 : 0;
    for (;;) {
        const sig = {};
        const next = {};
        let count = 0;
        for (const q of reach) {
            const key = cls[q] + '|' + m.alphabet.map((a) => cls[m.transitions[q][a]]).join(',');
            if (!(key in sig)) sig[key] = count++;
            next[q] = sig[key];
        }
        const changed = new Set(Object.values(next)).size !== new Set(Object.values(cls)).size;
        cls = next;
        if (!changed) break;
    }
    const groups = {};
    for (const q of reach) (groups[cls[q]] = groups[cls[q]] || []).push(q);
    return Object.values(groups).map((g) => g.sort().join('')).sort();
}
const snapshotMachine = () => ({
    alphabet: app.alphabet.slice(), initial: app.initialStateId, accepting: app.acceptingStateIds.slice(),
    transitions: JSON.parse(JSON.stringify(app.transitions))
});
function accepts(m, word) {
    let q = m.initial;
    for (const c of word) { q = m.transitions[q] && m.transitions[q][c]; if (!q) return false; }
    return m.accepting.includes(q);
}
function allWords(alphabet, maxLen) {
    const out = [''];
    let layer = [''];
    for (let i = 0; i < maxLen; i++) {
        const next = [];
        for (const w of layer) for (const a of alphabet) next.push(w + a);
        out.push(...next);
        layer = next;
    }
    return out;
}

for (const key of Object.keys(app.examples)) {
    app.loadExample(key);
    const original = snapshotMachine();
    const data = app.computeMinimizationAlgorithm();
    const mine = data.equivalenceClasses.map((g) => g.map((s) => (typeof s === 'string' ? s : s.id)).sort().join('')).sort();
    test(`${key}: classes de equivalência = Moore (${mine.length} classes)`, () => eq(JSON.stringify(mine), JSON.stringify(mooreClasses(original))));
    test(`${key}: o AFD mínimo reconhece a mesma linguagem (todas as cadeias até tamanho 7)`, () => {
        const mn = data.minimizedAutomaton;
        const min = { alphabet: mn.alphabet, initial: mn.initialState, accepting: mn.accepting, transitions: mn.transitions };
        for (const w of allWords(original.alphabet, 7)) {
            if (accepts(original, w) !== accepts(min, w)) throw new Error('difere em "' + w + '"');
        }
        return true;
    });
    test(`${key}: o AFD mínimo tem tantos estados quanto as classes`, () => eq(data.minimizedAutomaton.states.length, mine.length));
}

test('exemplo clássico: 6 estados -> 3 classes ([A,B], [C,D,E], [F])', () => {
    app.loadExample('classic6');
    const data = app.computeMinimizationAlgorithm();
    const g = data.equivalenceClasses.map((c) => c.map((s) => (typeof s === 'string' ? s : s.id)).sort().join('')).sort();
    return JSON.stringify(g) === JSON.stringify(['AB', 'CDE', 'F']);
});

app.loadExample('classic6');
test('passo a passo: ir ao fim mostra o veredito', () => {
    el('simulation-input').value = '0011';
    app.startStepByStep();
    app.lastStep();
    return app.simStepState.index === 4 && /Aceita|Rejeitada/.test(el('simulation-feedback').innerHTML);
});
test('passo a passo: ir ao início volta ao estado inicial', () => {
    el('simulation-input').value = '0011';
    app.startStepByStep(); app.nextStep(); app.nextStep();
    app.firstStep();
    return app.simStepState.index === 0 && app.simStepState.currentState === app.initialStateId && app.simStepState.history.length === 1;
});
test('passo a passo: voltar 1 passo', () => {
    el('simulation-input').value = '01';
    app.startStepByStep(); app.nextStep();
    const i = app.simStepState.index;
    app.prevStep();
    return i === 1 && app.simStepState.index === 0;
});

test('salvar e restaurar o trabalho', () => {
    app.loadExample('parity6');
    app.saveToLocalStorage();
    const n = app.states.length;
    app.loadExample('classic6');
    return app.loadFromLocalStorage() === true && app.states.length === n;
});

app.loadExample('parity6');
app.exportToTikZ();
const tex = el('latex-code-textarea').value;
test('TikZ: sem cor inválida (slate-800)', () => !tex.includes('slate-'));
test('TikZ: nomes de estado em modo matemático (\\mathit)', () => tex.includes('$\\mathit{qPar}_{1}$') || tex.includes('$\\mathit{qPar'));
test('TikZ: laços usam loop above', () => { app.loadExample('classic6'); app.exportToTikZ(); return el('latex-code-textarea').value.includes('loop above'); });
test('documento .tex completo (standalone)', () => { const t = app.buildFullTeX(tex); return t.includes('\\documentclass') && t.includes('\\begin{tikzpicture}') && t.includes('\\end{document}'); });
test('PNG claro e escuro: exportam sem erro e mantêm o tema', () => { const d = app.isDarkTheme(); app.exportToPNG('light'); app.exportToPNG('dark'); return app.isDarkTheme() === d; });

summary();
