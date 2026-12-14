// Set both preferences before the first paint.
(() => {
    const root = document.documentElement;
    root.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    try {
        const theme = localStorage.getItem('vt.theme');
        if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
        if (localStorage.getItem('vt.language') === 'id') root.lang = 'id';
    } catch { /* Use browser defaults when storage is disabled. */ }
})();
