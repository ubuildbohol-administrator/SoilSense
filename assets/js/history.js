import { all, remove, esc, date, phLabel } from './readings.js';

const $ = (id) => document.getElementById(id);
let shown = 10;

const row = (r) => `<li class="row">
  <img src="${esc(r.image)}" alt="">
  <div>
    <h2><a href="/scan?id=${r.id}">${esc(r.soilType)}, ${date(r.created)}</a></h2>
    <p>Score <span class="num">${r.healthScore}</span>, pH <span class="num">${r.ph.toFixed(1)}</span> ${phLabel(r.ph).toLowerCase()}, N-P-K <span class="num">${r.nitrogen}/${r.phosphorus}/${r.potassium}</span></p>
    ${r.notes ? `<p class="quiet">${esc(r.notes.slice(0, 140))}</p>` : ''}
  </div>
  <div class="actions">
    <a class="btn" href="/scan?id=${r.id}">Open</a>
    <button class="btn" type="button" data-delete="${r.id}" aria-label="Delete reading from ${date(r.created)}">Delete</button>
  </div>
</li>`;

async function render() {
  try {
    const readings = (await all()).sort((a, b) => b.created - a.created);
    const scores = readings.map((r) => r.healthScore);
    $('empty').hidden = readings.length > 0;
    $('rows').hidden = !readings.length;
    $('trend').hidden = readings.length < 2;
    $('more').hidden = readings.length <= shown;
    $('summary').textContent = readings.length
      ? `${readings.length} saved in this browser. Average score ${Math.round(scores.reduce((a, b) => a + b) / scores.length)}, best ${Math.max(...scores)}.`
      : 'Readings are saved in this browser only.';
    $('rows').innerHTML = readings.slice(0, shown).map(row).join('');
    $('trend').innerHTML = readings.slice(0, 10).reverse().map((r) => `<li><a href="/scan?id=${r.id}" aria-label="Score ${r.healthScore}, ${date(r.created)}"><span class="num">${r.healthScore}</span><i style="--v:${r.healthScore}"></i></a></li>`).join('');
  } catch {
    $('summary').textContent = '';
    $('error').textContent = 'Your browser is blocking saved data, so history is not available here.';
    $('error').hidden = false;
  }
}

$('more').onclick = () => { shown += 10; render(); };
$('rows').onclick = (e) => {
  const id = e.target.dataset.delete;
  if (!id) return;
  $('confirm').returnValue = '';
  $('confirm').onclose = async () => { if ($('confirm').returnValue === 'delete') { await remove(Number(id)); render(); } };
  $('confirm').showModal();
};
render();
