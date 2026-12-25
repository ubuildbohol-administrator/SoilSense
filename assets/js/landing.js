const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Scanner demo
const examples = {
  Loam: { ph: 6.4, n: 58, p: 46, k: 62, crop: 'tomato' },
  Clay: { ph: 6.1, n: 44, p: 38, k: 71, crop: 'rice' },
  Sand: { ph: 5.8, n: 18, p: 24, k: 29, crop: 'cassava' },
  Peat: { ph: 4.7, n: 55, p: 21, k: 31, crop: 'pineapple' },
};
const demo = $('demo'), canvas = demo.querySelector('canvas'), tiles = [...demo.querySelectorAll('.block')];
let timers = [];

// Drawing takes a while, so a worker does it and each soil is drawn once.
const soils = new Worker('/assets/js/soil.js'), drawn = {};
const selected = () => demo.querySelector('input:checked').value;
const show = () => drawn[selected()] && canvas.getContext('2d').drawImage(drawn[selected()], 0, 0);
soils.onmessage = ({ data: { name, bitmap } }) => {
  drawn[name] = bitmap;
  if (name === 'Loam') $('patch').getContext('2d').drawImage(bitmap, 0, 0);
  show();
};
Object.keys(examples).forEach((name) => soils.postMessage(name));

function scan(name) {
  const soil = examples[name];
  timers.forEach(clearTimeout);
  show();
  demo.classList.remove('is-scanning');
  tiles.forEach((t) => t.classList.remove('is-in'));
  void demo.offsetWidth; // restarts the sweep
  demo.classList.add('is-scanning');
  $('demo-name').textContent = name;
  $('demo-crop').textContent = `Try ${soil.crop}`;
  const values = [soil.ph.toFixed(1), `${soil.n}%`, `${soil.p}%`, `${soil.k}%`];
  timers = tiles.map((tile, i) => setTimeout(() => {
    tile.querySelector('dd').textContent = values[i];
    tile.classList.add('is-in');
  }, still ? 0 : 500 + i * 130));
}
demo.addEventListener('change', (e) => {
  scan(e.target.value);
  const s = examples[e.target.value];
  $('demo-live').textContent = `${e.target.value}: pH ${s.ph}, nitrogen ${s.n}%, phosphorus ${s.p}%, potassium ${s.k}%. Try ${s.crop}.`;
});
scan(selected());

// pH slider
const crops = [...$('crops').children];
function showPh() {
  const ph = Number($('ph').value);
  crops.forEach((c) => c.classList.toggle('is-on', ph >= c.dataset.min && ph <= c.dataset.max));
  const count = crops.filter((c) => c.classList.contains('is-on')).length;
  $('ph-value').textContent = ph.toFixed(1);
  $('ph-count').textContent = `${count || 'None'} of these ${crops.length} crops ${count === 1 ? 'suits' : 'suit'} pH ${ph.toFixed(1)}.`;
}
$('ph').addEventListener('input', showPh);
showPh();

new IntersectionObserver(([e], io) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.disconnect(); } }).observe(document.querySelector('.worm'));

// Scan button that follows the visitor down, hidden while another one is on screen
const seen = new Set();
const layers = [...document.querySelectorAll('[data-depth]')];
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
  $('digger').hidden = seen.size > 0;
  dig();
});
[$('hero-cta'), $('end-cta')].forEach((el) => io.observe(el));

function dig() {
  if ($('digger').hidden) return;
  const line = innerHeight * 0.6;
  let depth = 0;
  layers.forEach((layer, i) => {
    const box = layer.getBoundingClientRect(), from = Number(layer.dataset.depth), to = Number(layers[i + 1]?.dataset.depth ?? 100);
    if (box.top <= line) depth = from + (to - from) * Math.min(1, (line - box.top) / box.height);
  });
  $('digger-depth').textContent = Math.round(depth);
}
addEventListener('scroll', dig, { passive: true });
