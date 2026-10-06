/* Inicialização geral */
// ----------------- INICIALIZAÇÃO GERAL -----------------
window.addEventListener('load', () => {
    initTheme();
    setupCanvasSize();
    if (!loadFromLocalStorage()) {
        loadExample('classic6');
    }
    window.addEventListener('resize', () => {
        setupCanvasSize();
        redrawGraph();
        if (currentMinTab === 'compare') redrawCompareCanvases();
    });
});

// Atalhos de teclado: Ctrl+Z desfaz; Ctrl+Y (ou Ctrl+Shift+Z) refaz
window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName ? e.target.tagName : '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
});
