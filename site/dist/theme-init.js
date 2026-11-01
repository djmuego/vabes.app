/* Apply visitor preferences before styles without an inline executable script. */
(() => {
  try {
    const theme = localStorage.getItem('vabes.site.theme');
    document.documentElement.dataset.theme = theme === 'light' || theme === 'dark' ? theme : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    if (location.pathname === '/' && localStorage.getItem('vabes.site.language') === 'ru') location.replace('/ru/' + location.search + location.hash);
  } catch {
    document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
})();