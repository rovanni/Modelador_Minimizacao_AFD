/* Exemplos pré-carregados */
// ----------------- EXEMPLOS PRÉ-CARREGADOS -----------------
const examples = {
    classic6: {
        alphabet: ['0', '1'],
        states: [
            { id: 'A', x: 80, y: 130 },
            { id: 'B', x: 190, y: 70 },
            { id: 'C', x: 190, y: 220 },
            { id: 'D', x: 300, y: 70 },
            { id: 'E', x: 300, y: 220 },
            { id: 'F', x: 400, y: 140 }
        ],
        initialState: 'A',
        accepting: ['C', 'D', 'E'],
        transitions: {
            'A': { '0': 'B', '1': 'C' },
            'B': { '0': 'A', '1': 'D' },
            'C': { '0': 'E', '1': 'F' },
            'D': { '0': 'E', '1': 'F' },
            'E': { '0': 'E', '1': 'F' },
            'F': { '0': 'F', '1': 'F' }
        }
    },
    parity6: {
        alphabet: ['0', '1'],
        states: [
            { id: 'qPar1', x: 80, y: 90 },
            { id: 'qPar2', x: 210, y: 90 },
            { id: 'qPar3', x: 340, y: 90 },
            { id: 'qImp1', x: 80, y: 220 },
            { id: 'qImp2', x: 210, y: 220 },
            { id: 'qImp3', x: 340, y: 220 }
        ],
        initialState: 'qPar1',
        accepting: ['qPar1', 'qPar2', 'qPar3'],
        transitions: {
            'qPar1': { '0': 'qImp1', '1': 'qPar2' },
            'qPar2': { '0': 'qImp2', '1': 'qPar3' },
            'qPar3': { '0': 'qImp3', '1': 'qPar1' },
            'qImp1': { '0': 'qPar1', '1': 'qImp2' },
            'qImp2': { '0': 'qPar2', '1': 'qImp3' },
            'qImp3': { '0': 'qPar3', '1': 'qImp1' }
        }
    },
    mod3_7: {
        alphabet: ['0', '1'],
        states: [
            { id: 'q0_a', x: 70, y: 140 },
            { id: 'q1_a', x: 170, y: 70 },
            { id: 'q2_a', x: 170, y: 220 },
            { id: 'q0_b', x: 280, y: 140 },
            { id: 'q1_b', x: 380, y: 70 },
            { id: 'q2_b', x: 380, y: 220 },
            { id: 'qLixo', x: 460, y: 140 }
        ],
        initialState: 'q0_a',
        accepting: ['q0_a', 'q0_b'],
        transitions: {
            'q0_a': { '0': 'q0_b', '1': 'q1_a' },
            'q1_a': { '0': 'q2_a', '1': 'q0_a' },
            'q2_a': { '0': 'q1_a', '1': 'q2_b' },
            'q0_b': { '0': 'q0_a', '1': 'q1_b' },
            'q1_b': { '0': 'q2_b', '1': 'q0_b' },
            'q2_b': { '0': 'q1_b', '1': 'q2_a' },
            'qLixo': { '0': 'qLixo', '1': 'qLixo' }
        }
    },
    minimal3: {
        alphabet: ['0', '1'],
        states: [
            { id: 'q0', x: 80, y: 140 },
            { id: 'q1', x: 220, y: 140 },
            { id: 'q2', x: 360, y: 140 }
        ],
        initialState: 'q0',
        accepting: ['q2'],
        transitions: {
            'q0': { '0': 'q0', '1': 'q1' },
            'q1': { '0': 'q0', '1': 'q2' },
            'q2': { '0': 'q2', '1': 'q2' }
        }
    }
};

function loadExample(key) {
    saveHistory();
    stopSimulation();
    const ex = examples[key];
    if (!ex) return;

    alphabet = [...ex.alphabet];
    document.getElementById('alphabet-input').value = alphabet.join(', ');

    states = JSON.parse(JSON.stringify(ex.states));
    initialStateId = ex.initialState;
    acceptingStateIds = [...ex.accepting];
    transitions = JSON.parse(JSON.stringify(ex.transitions));

    centerGraphCoordinates();
    buildStateTable();
    redrawGraph();
    recalculateMinimization();
    saveToLocalStorage();
}
