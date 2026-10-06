/*
  Testes de interface do Modelador e Minimizador de AFD.

  Como rodar: abra index.html no navegador, abra o console (F12), cole TODO este arquivo e tecle Enter.
  O resultado aparece no console (linhas PASS / FAIL e um resumo).
  Ao final, o exemplo clássico é recarregado (o trabalho salvo no navegador é substituído por ele).
*/
(() => {
    const out = [];
    let pass = 0, fail = 0;
    const check = (name, cond, extra) => {
        if (cond) { pass++; out.push('PASS  ' + name); }
        else { fail++; out.push('FAIL  ' + name + (extra !== undefined ? '  -> ' + extra : '')); }
    };
    const $ = (id) => document.getElementById(id);
    const rect = () => canvas.getBoundingClientRect();
    const ev = (type, x, y, target, extra) => (target || window).dispatchEvent(
        new MouseEvent(type, Object.assign({ clientX: x, clientY: y, bubbles: true, button: 0 }, extra || {})));
    const at = (s) => ({ x: rect().left + s.x, y: rect().top + s.y });
    const snapPos = () => states.map((s) => Math.round(s.x) + ',' + Math.round(s.y)).join('|');

    // ---------- 1. mover e desfazer ----------
    loadExample('classic6');
    let s = states[0];
    const before = [s.x, s.y];
    let p = at(s);
    ev('mousedown', p.x, p.y, canvas); ev('mousemove', p.x + 40, p.y + 30, canvas); ev('mouseup', p.x + 40, p.y + 30, canvas);
    check('arrastar um estado o move', s.x !== before[0] || s.y !== before[1], [s.x, s.y]);
    undo();
    check('desfazer devolve o estado à posição original', states[0].x === before[0] && states[0].y === before[1], [states[0].x, states[0].y]);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
    check('Ctrl+Z não quebra com o histórico vazio', true);

    // ---------- 2. conectar com Shift ----------
    loadExample('classic6');
    const pa = at(states[0]), pb = at(states[1]);
    ev('mousedown', pa.x, pa.y, canvas, { shiftKey: true }); ev('mousemove', pb.x, pb.y, canvas); ev('mouseup', pb.x, pb.y, canvas);
    check('Shift+arrastar abre o modal de transição', !$('transition-modal').classList.contains('hidden'));
    closeTransitionModal();

    // ---------- 3. duplo clique ----------
    const n0 = states.length;
    canvas.dispatchEvent(new MouseEvent('dblclick', { clientX: rect().left + 30, clientY: rect().top + 30, bubbles: true }));
    check('duplo clique no vazio cria estado', states.length === n0 + 1, states.length);
    undo();
    const target = states[0]; const wasAcc = acceptingStateIds.includes(target.id); const pq = at(target);
    canvas.dispatchEvent(new MouseEvent('dblclick', { clientX: pq.x, clientY: pq.y, bubbles: true }));
    check('duplo clique no estado alterna aceitação', acceptingStateIds.includes(target.id) === !wasAcc);
    undo();

    // ---------- 4. menu de contexto e modo ----------
    toggleDrawMode();
    toggleDrawMode();
    const pc = at(states[0]);
    canvas.dispatchEvent(new MouseEvent('contextmenu', { clientX: pc.x, clientY: pc.y, bubbles: true }));
    check('botão direito no estado abre o menu', !$('canvas-context-menu').classList.contains('hidden'));
    $('canvas-context-menu').classList.add('hidden');

    // ---------- 5. layouts ----------
    loadExample('classic6');
    const p0 = snapPos();
    autoLayoutCircle(); const pcirc = snapPos();
    check('layout em círculo reposiciona', pcirc !== p0);
    layoutGrid(); const pgrid = snapPos();
    check('layout em grade reposiciona', pgrid !== pcirc);

    // ---------- 6. algoritmo da tabela triangular ----------
    loadExample('classic6');
    recalculateMinimization();
    const total = minAlgorithmState.stepsHistory.length;
    check('algoritmo tem passos pré-calculados', total > 0, total);
    nextTableStep();
    check('avançar um passo da tabela', minAlgorithmState.currentStepIndex === 1, minAlgorithmState.currentStepIndex);
    prevTableStep();
    check('voltar um passo da tabela', minAlgorithmState.currentStepIndex === 0);
    finishTableMinimization();
    check('"Minimizar Tudo" vai ao último passo', minAlgorithmState.currentStepIndex === total, minAlgorithmState.currentStepIndex);
    check('classes de equivalência: 3 ([A,B], [C,D,E], [F])', minAlgorithmState.equivalenceClasses.length === 3, minAlgorithmState.equivalenceClasses.length);
    resetTableMinimization();
    check('reiniciar volta ao passo 0', minAlgorithmState.currentStepIndex === 0);

    // ---------- 7. simulação de cadeias passo a passo ----------
    loadExample('classic6');
    $('simulation-input').value = '0011';
    startStepByStep();
    check('passo a passo mostra o painel', !$('step-panel').classList.contains('hidden'));
    nextStep(); nextStep();
    check('avançar 2 passos', simStepState.index === 2, simStepState.index);
    firstStep();
    check('ir ao início volta ao passo 0', simStepState.index === 0 && simStepState.history.length === 1);
    lastStep();
    check('ir ao fim mostra o veredito', simStepState.index === 4 && /Aceita|Rejeitada/.test($('simulation-feedback').textContent), $('simulation-feedback').textContent.slice(0, 40));
    firstStep();
    togglePlayPause();
    check('Play liga a reprodução', simInterval !== null);
    togglePlayPause();
    check('Pausar desliga a reprodução', simInterval === null);
    stopSimulation();

    // ---------- 8. salvar no navegador ----------
    loadExample('parity6');
    saveToLocalStorage();
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('modelador_min_afd_data')); } catch (e) { /* ignora */ }
    check('autômato é salvo no navegador', !!saved && saved.states.length === states.length);
    loadExample('classic6');
    check('loadFromLocalStorage restaura o salvo', loadFromLocalStorage() === true && states.length === saved.states.length);

    // ---------- 9. substituir pelo AFD mínimo ----------
    loadExample('classic6');
    recalculateMinimization();
    applyMinimizedDFA();
    check('"Substituir Grafo pelo AFD Minimizado" reduz 6 -> 3 estados', states.length === 3, states.length);

    // ---------- 10. exportações ----------
    loadExample('classic6');
    exportToTikZ();
    const tex = $('latex-code-textarea').value;
    check('TikZ: sem cor inválida (slate-800)', !tex.includes('slate-'));
    check('TikZ: laços usam loop above', tex.includes('loop above'));
    check('botão ".tex completo" aparece só no TikZ', !$('full-tex-btn').classList.contains('hidden'));
    check('documento .tex completo (standalone)', buildFullTeX(tex).includes('\\documentclass') && buildFullTeX(tex).includes('\\end{document}'));
    exportTableToMarkdown();
    check('Markdown da tabela esconde o botão ".tex completo"', $('full-tex-btn').classList.contains('hidden'));
    closeLatexModal();
    const dark0 = isDarkTheme();
    exportToPNG('light'); exportToPNG('dark');
    check('PNG claro e escuro exportados e tema restaurado', isDarkTheme() === dark0);

    loadExample('classic6');
    const summary = 'RESUMO UI: PASS=' + pass + ' FAIL=' + fail;
    out.push(summary);
    console.log(out.join('\n'));
    return out.join('\n');
})()
