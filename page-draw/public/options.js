const PLACEMENTS = [
  ['right', 'Right (default)'],
  ['left', 'Left'],
  ['top', 'Top'],
  ['bottom', 'Bottom'],
  ['floating', 'Floating (draggable)'],
];
const box = document.getElementById('opts');
const saved = document.getElementById('saved');

chrome.storage.local.get('settings').then(({ settings }) => {
  const current = settings?.placement ?? 'right';
  for (const [value, label] of PLACEMENTS) {
    const l = document.createElement('label');
    const r = document.createElement('input');
    r.type = 'radio';
    r.name = 'placement';
    r.value = value;
    r.checked = value === current;
    r.addEventListener('change', async () => {
      await chrome.storage.local.set({ settings: { placement: value } });
      saved.classList.add('on');
      setTimeout(() => saved.classList.remove('on'), 1200);
    });
    l.append(r, document.createTextNode(label));
    box.appendChild(l);
  }
});

document.getElementById('sc').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
});
