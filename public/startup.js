// Runs before the app. A file of its own, because the security policy forbids inline scripts.

// Show an error that stops the app from starting; without this the window stays blank. Once
// the app has rendered, it reports errors itself (src/app/use-global-error.ts).
window.addEventListener('error', function (event) {
  var root = document.getElementById('root');
  if (root && root.childElementCount > 0) return;
  var box = document.createElement('div');
  box.style.cssText = 'color: red; padding: 20px; font-family: sans-serif';
  [
    ['h1', 'Graal RC could not start'],
    ['p', event.message],
    ['p', event.filename + ':' + event.lineno],
  ].forEach(function (line) {
    var element = document.createElement(line[0]);
    element.textContent = line[1];
    box.appendChild(element);
  });
  document.body.replaceChildren(box);
});

// Apply the stored theme before the first paint, so the window does not flash another one.
(function () {
  var theme = localStorage.getItem('theme');
  if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark');
  }
  var settings = {};
  try {
    settings = JSON.parse(localStorage.getItem('graal-rc-settings')) || {};
  } catch {
    // Unreadable settings: the app falls back to its defaults and reports it.
  }
  var variables = {
    '--bg': settings.themeBackground,
    '--surface': settings.themeSurface,
    '--console-bg': settings.themeConsoleBg,
    '--text-primary': settings.themeTextPrimary,
    '--border': settings.themeBorder,
    '--scrollbar-thumb': settings.themeScrollbarThumb,
    '--accent': settings.accentColor,
  };
  Object.keys(variables).forEach(function (name) {
    if (variables[name]) document.documentElement.style.setProperty(name, variables[name]);
  });
})();
