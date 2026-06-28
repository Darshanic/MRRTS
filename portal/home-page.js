export function initHomePage() {
  const themeToggle = document.getElementById('themeToggle');
  const htmlEl = document.documentElement;

  themeToggle?.addEventListener('click', () => {
    const current = htmlEl.getAttribute('data-bs-theme') || 'light';
    htmlEl.setAttribute('data-bs-theme', current === 'light' ? 'dark' : 'light');
    themeToggle.textContent = current === 'light' ? '☀️' : '🌙';
  });
}