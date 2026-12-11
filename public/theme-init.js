// Applies the saved or system color theme before the app renders, so there is no light flash.
(function () {
  var theme = 'light';
  try {
    theme = localStorage.getItem('rjm-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  } catch (e) {}
  document.documentElement.setAttribute('data-theme', theme);
})();
