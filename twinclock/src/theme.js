// Apply the saved mode before the first paint. In the APK, Configuration.uiMode
// gives the real OS preference even if the WebView host uses a fixed theme.
const Appearance = (() => {
  const choices = ['dark','light','system'];
  const labels = {dark:'深色模式', light:'浅色模式', system:'跟随系统'};
  const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const hash = window.location.hash;
  const android = hash === '#android-dark' || hash === '#android-light';
  let systemDark = android ? hash === '#android-dark' : !!(media && media.matches);
  let mode = 'dark';
  try {
    const saved = localStorage.getItem('clock.theme');
    if (choices.includes(saved)) mode = saved;
  } catch (e) { /* A browser may disallow storage for offline files. */ }
  function paint() {
    const dark = mode === 'system' ? systemDark : mode === 'dark';
    const root = document.documentElement;
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.colorScheme = root.dataset.theme;
    document.getElementById('barColor').content = dark ? '#090d14' : '#f6f7f9';
    if (android) document.title = dark ? 'TwinClock Dark' : 'TwinClock Light';
  }
  function osChange(dark) {
    systemDark = !!dark;
    if (mode === 'system') paint();
  }
  if (android) {
    window.syncDeviceDark = osChange;
  } else if (media) {
    const update = e => osChange(e.matches);
    if (media.addEventListener) media.addEventListener('change', update);
    else if (media.addListener) media.addListener(update);
  }
  paint();
  function select(next) {
    if (!choices.includes(next)) return false;
    mode = next;
    paint();
    try { localStorage.setItem('clock.theme', mode); return true; }
    catch (e) { return false; }
  }
  return {choices, labels, select, current:()=>mode};
})();
