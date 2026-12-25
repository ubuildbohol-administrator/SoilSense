const db = new Promise((resolve, reject) => {
  const req = indexedDB.open('soil-analyzer', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('readings', { keyPath: 'id', autoIncrement: true });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
db.catch(() => {}); // callers see the rejection through run()

const run = async (mode, fn) => {
  const tx = (await db).transaction('readings', mode);
  const req = fn(tx.objectStore('readings'));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
};
export const all = () => run('readonly', (s) => s.getAll());
export const get = (id) => run('readonly', (s) => s.get(id));
export const put = (reading) => run('readwrite', (s) => s.put(reading));
export const remove = (id) => run('readwrite', (s) => s.delete(id));

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const date = (ms) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const phLabel = (ph) => (ph < 6 ? 'Acidic' : ph > 7.5 ? 'Alkaline' : 'Neutral');
export const level = (p) => (p < 20 ? 'Very low' : p < 40 ? 'Low' : p < 75 ? 'Optimal' : 'High');

const nutrient = (name, p) => `<div class="cell"><dt>${name}</dt><dd><span class="num">${p}%</span> ${level(p)}</dd><div class="scale${p < 40 ? ' scale--low' : ''}" style="--v:${p}"><i></i></div></div>`;

export const report = (r) => `
  <div class="screen__head">
    <div><h1>Soil reading</h1><p>${date(r.created)}. An estimate from your photo.</p></div>
    <div class="actions">
      ${r.id ? '<button class="btn" id="again" type="button">Scan again</button>' : ''}
      <a class="btn btn--primary" href="/scan">New scan</a>
    </div>
  </div>
  <div class="report">
    <div>
      <section class="entry">
        <div class="entry__head">
          <div class="meta"><span>Soil type</span><span>Health score</span></div>
          <div class="entry__type">${esc(r.soilType)}</div>
          <div class="entry__score num">${r.healthScore} / 100</div>
        </div>
        <dl class="cells">
          <div class="cell"><dt>pH</dt><dd><span class="num">${r.ph.toFixed(1)}</span> ${phLabel(r.ph)}</dd><div class="scale scale--ph" style="--v:${Math.max(0, Math.min(99, (r.ph - 4) / 6 * 100))}"><i></i></div></div>
          ${nutrient('Nitrogen', r.nitrogen)}${nutrient('Phosphorus', r.phosphorus)}${nutrient('Potassium', r.potassium)}
        </dl>
      </section>
      <section><h2>What to do next</h2><ol class="ruled">${r.tips.map((t) => `<li><h3>${esc(t.title)}</h3><p>${esc(t.detail)}</p></li>`).join('')}</ol></section>
    </div>
    <div>
      <section><img class="report__photo" src="${esc(r.image)}" alt="The soil photo you scanned"></section>
      <section><h2>Condition</h2><p>${esc(r.summary)}</p><p>${esc(r.composition)}</p></section>
      <section><h2>Crops to try</h2><ul class="ruled">${r.crops.map((c) => `<li class="crop"><span>${esc(c.name)}</span><span><span class="num">${c.compatibility}%</span> match</span></li>`).join('')}</ul></section>
      ${r.id ? `<section><div class="field"><label for="notes">Field notes</label><textarea id="notes">${esc(r.notes)}</textarea></div><p class="quiet" id="saved" role="status">Saved when you click away.</p></section>` : ''}
    </div>
  </div>`;
