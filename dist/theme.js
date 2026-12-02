(() => {
  const root = document.documentElement;
  const chromeColor = document.querySelector('meta[name="theme-color"]');
  const preference = matchMedia('(prefers-color-scheme: dark)');
  const storageKey = 'review-theme';
  let toggle;
  let savedTheme = readTheme();

  function readTheme() {
    try {
      const value = localStorage.getItem(storageKey);
      if (value === 'light' || value === 'dark') return value;
    } catch {
      // The page can still switch themes when storage is unavailable.
    }
    return null;
  }

  function updateTooltip() {
    const dark = root.dataset.theme === 'dark';
    toggle.title = root.lang === 'en'
      ? (dark ? 'Switch to light mode' : 'Switch to dark mode')
      : (dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối');
  }

  function applyTheme() {
    const theme = savedTheme ?? (preference.matches ? 'dark' : 'light');
    root.dataset.theme = theme;
    chromeColor.content = theme === 'dark' ? '#121316' : '#ffffff';
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(theme === 'dark'));
      updateTooltip();
    }
  }

  applyTheme();
  preference.addEventListener('change', applyTheme);
  window.addEventListener('storage', event => {
    if (event.key !== storageKey && event.key !== null) return;
    savedTheme = readTheme();
    applyTheme();
  });

  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.querySelector('.theme-toggle');
    toggle.addEventListener('click', () => {
      savedTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(storageKey, savedTheme);
      } catch {
        // Keep the current choice for this page visit.
      }
      applyTheme();
    });
    document.addEventListener('reviewlanguagechange', updateTooltip);
    applyTheme();
    toggle.hidden = false;
  });
})();
