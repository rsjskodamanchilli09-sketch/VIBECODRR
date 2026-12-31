// Apply display choices before paint. No project data is persisted here.
(function () {
  var html = document.documentElement;
  try {
    if (localStorage.getItem('vibecodrr.theme') === 'light') html.dataset.theme = 'light';
    if (localStorage.getItem('vibecodrr.motion') === 'off') html.dataset.motion = 'off';
  } catch (_) {}
  try {
    if (sessionStorage.getItem('vibecodrr.intro')) html.dataset.visited = 'yes';
    sessionStorage.setItem('vibecodrr.intro', '1');
  } catch (_) {}
})();
