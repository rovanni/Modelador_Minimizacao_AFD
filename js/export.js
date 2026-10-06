/* Exportações (JSON, PNG, LaTeX/TikZ) */
// ----------------- EXPORTAÇÕES -----------------
/* PNG: 'light' = fundo branco (slides e artigos), 'dark' = fundo escuro. As rotinas de desenho leem o tema da página,
   então o tema é trocado só durante a exportação (senão os rótulos claros sumiriam sobre fundo branco). */
function exportToPNG(theme) {
    if (states.length === 0) return;
    const wantDark = (theme === 'dark');
    const wasDark = isDarkTheme();
    document.documentElement.classList.toggle('dark', wantDark);
    const tempCanvas = document.createElement('canvas');
    try {
        const dpr = 2;
        tempCanvas.width = canvas.width * dpr; tempCanvas.height = canvas.height * dpr;
        const tempCtx = tempCanvas.getContext('2d'); tempCtx.scale(dpr, dpr);
        tempCtx.fillStyle = wantDark ? '#020617' : '#ffffff';
        tempCtx.fillRect(0, 0, canvas.width, canvas.height);
        drawGrid(tempCtx); drawTransitions(tempCtx, null); drawStates(tempCtx, null);
    } finally {
        document.documentElement.classList.toggle('dark', wasDark);
    }
    const link = document.createElement('a'); link.download = `afd-${wantDark ? 'escuro' : 'claro'}.png`; link.href = tempCanvas.toDataURL('image/png'); link.click();
}

/* Símbolo seguro em texto LaTeX: caracteres especiais são escapados. */
function texSym(sym) {
    return String(sym).replace(/\\/g, '\\textbackslash{}').replace(/([#%&_{}$^~])/g, '\\$1');
}
/* Nome de estado em modo matemático: q0 -> $q_{0}$, qPar -> $\mathit{qPar}$ */
function texStateName(name) {
    const m = String(name).match(/^(.*?)(\d+)$/);
    const base = (m && m[1]) ? m[1] : String(name);
    const sub = (m && m[1]) ? '_{' + m[2] + '}' : '';
    const esc = base.replace(/([#%&_{}$^~])/g, '\\$1');
    return '$' + (esc.length > 1 ? '\\mathit{' + esc + '}' : esc) + sub + '$';
}

function exportToTikZ() {
    if (states.length === 0) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    states.forEach(s => { if (s.x < minX) minX = s.x; if (s.x > maxX) maxX = s.x; if (s.y < minY) minY = s.y; if (s.y > maxY) maxY = s.y; });
    const scale = 100.0;
    let tikz = "% Preâmbulo sugerido: \\usepackage[utf8]{inputenc} \\usepackage[T1]{fontenc} \\usepackage{tikz} \\usetikzlibrary{automata,positioning,arrows.meta}\n";
    tikz += "\\begin{tikzpicture}[shorten >=1pt, node distance=2cm, on grid, auto, >=stealth,\n";
    tikz += "    every state/.style={draw=black, fill=white, minimum size=1cm},\n    initial text={}]\n\n";

    states.forEach(node => {
        const isInitial = (node.id === initialStateId);
        const isFinal = acceptingStateIds.includes(node.id);
        let opts = "state";
        if (isInitial) opts += ", initial";
        if (isFinal) opts += ", accepting";
        const tx = ((node.x - minX) / scale).toFixed(2);
        const ty = (-(node.y - minY) / scale).toFixed(2);
        tikz += `  \\node[${opts}] (${node.id}) at (${tx}, ${ty}) {${texStateName(node.id)}};\n`;
    });
    tikz += "\n  \\path[->]\n";

    const edgeGroups = {};
    states.forEach(node => {
        const trans = transitions[node.id] || {};
        alphabet.forEach(sym => {
            const dest = trans[sym];
            if (dest) {
                const key = `${node.id}->${dest}`;
                if (!edgeGroups[key]) edgeGroups[key] = [];
                edgeGroups[key].push(sym);
            }
        });
    });

    const keys = Object.keys(edgeGroups);
    keys.forEach((key, idx) => {
        const [from, to] = key.split("->");
        const symbols = edgeGroups[key].map(texSym).join(", ");
        const edgeOpts = (from === to) ? "loop above" : "bend left=10";
        const endChar = (idx === keys.length - 1) ? ";" : "";
        tikz += `    (${from}) edge[${edgeOpts}] node {${symbols}} (${to})${endChar}\n`;
    });
    tikz += "\\end{tikzpicture}";
    openExportModal("Código LaTeX (TikZ)", tikz, true);
}

function exportTableToLaTeX() {
    const data = computeMinimizationAlgorithm();
    const sorted = data.reachableStates;
    const n = sorted.length;
    if (n <= 1) return;

    let latex = "\\begin{table}[h!]\n\\centering\n\\begin{tabular}{|c|" + "c|".repeat(n - 1) + "}\n\\hline\n";
    latex += " & " + sorted.slice(0, n - 1).map(s => s.id).join(" & ") + " \\\\\n\\hline\n";

    for (let i = 1; i < n; i++) {
        let row = `${sorted[i].id}`;
        for (let j = 0; j < n - 1; j++) {
            if (j < i) {
                const p = sorted[i].id;
                const q = sorted[j].id;
                const pair = data.pairs.find(pObj => (pObj.p === p && pObj.q === q) || (pObj.p === q && pObj.q === p));
                if (pair && pair.marked) row += ` & $X_{${pair.step}}$`;
                else row += ` & $\\equiv$`;
            } else row += ` & `;
        }
        latex += row + " \\\\\n\\hline\n";
    }
    latex += "\\end{tabular}\n\\caption{Tabela de Distinguibilidade}\n\\end{table}";
    openExportModal("Tabela de Distinguibilidade (LaTeX)", latex);
}

function exportTableToMarkdown() {
    const data = computeMinimizationAlgorithm();
    const sorted = data.reachableStates;
    const n = sorted.length;
    if (n <= 1) return;

    let md = "| | " + sorted.slice(0, n - 1).map(s => `**${s.id}**`).join(" | ") + " |\n";
    md += "|:---:|" + ":---:|".repeat(n - 1) + "\n";

    for (let i = 1; i < n; i++) {
        let row = `| **${sorted[i].id}** | `;
        for (let j = 0; j < n - 1; j++) {
            if (j < i) {
                const p = sorted[i].id;
                const q = sorted[j].id;
                const pair = data.pairs.find(pObj => (pObj.p === p && pObj.q === q) || (pObj.p === q && pObj.q === p));
                if (pair && pair.marked) row += `X_${pair.step} | `;
                else row += `≡ | `;
            } else row += `  | `;
        }
        md += row + "\n";
    }
    openExportModal("Tabela de Distinguibilidade (Markdown)", md);
}

function openExportModal(title, code, isTikz) {
    document.getElementById('export-modal-title').textContent = title;
    document.getElementById('full-tex-btn').classList.toggle('hidden', !isTikz);   // .tex completo só faz sentido para o TikZ
    document.getElementById('latex-code-textarea').value = code;
    document.getElementById('latex-export-modal').classList.remove('hidden');
}

/* Documento completo e compilável (classe standalone), a partir do código TikZ mostrado no modal. */
function buildFullTeX(tikz) {
    return [
        '\\documentclass[border=10pt,varwidth]{standalone}',
        '\\usepackage[utf8]{inputenc}',
        '\\usepackage[T1]{fontenc}',
        '\\usepackage{tikz}',
        '\\usetikzlibrary{automata,positioning,arrows.meta}',
        '\\begin{document}',
        tikz,
        '\\end{document}',
        ''
    ].join('\n');
}

function downloadFullTeX() {
    const tikz = document.getElementById('latex-code-textarea').value;
    const blob = new Blob([buildFullTeX(tikz)], { type: 'text/x-tex' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'afd.tex';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function closeLatexModal() { document.getElementById('latex-export-modal').classList.add('hidden'); }
function copyLatexCode() {
    const textarea = document.getElementById('latex-code-textarea');
    textarea.select();
    document.execCommand('copy');
    const btn = document.getElementById('copy-latex-btn');
    btn.textContent = "✓ Copiado!";
    btn.className = "bg-emerald-500 text-white font-bold py-1.5 px-4 rounded-xl transition text-xs shadow-sm";
    setTimeout(() => {
        btn.textContent = "Copiar Código";
        btn.className = "bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold py-1.5 px-4 rounded-xl transition text-xs shadow-sm";
    }, 2000);
}
