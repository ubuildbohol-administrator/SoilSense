import { get, put, report } from './readings.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
let image = null;
let previous = null; // the saved reading being scanned again

const showError = (message) => { $('error').textContent = message; $('error').hidden = !message; };

function setImage(dataUrl) {
  image = dataUrl;
  $('preview').src = dataUrl ?? '';
  $('preview').hidden = $('ready').hidden = !dataUrl;
  $('prompt').hidden = !!dataUrl;
  $('drop').classList.toggle('has-photo', !!dataUrl);
  $('status').textContent = '';
}

// Shrinks the photo for upload; redrawing it also strips location data.
async function load(source) {
  showError('');
  try {
    const bitmap = await createImageBitmap(source);
    const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    previous = null;
    setImage(canvas.toDataURL('image/jpeg', 0.85));
    $('run').focus();
  } catch {
    showError("This browser can't open that file. Try a JPG or PNG photo.");
  }
}

function show(reading, warning = '') {
  $('pick').hidden = true;
  $('result').hidden = false;
  $('result').innerHTML = (warning && `<p class="note" role="alert">${warning}</p>`) + report(reading);
  scrollTo(0, 0);
  $('again')?.addEventListener('click', () => { scanAgain(reading); });
  $('notes')?.addEventListener('change', async (e) => {
    reading.notes = e.target.value;
    $('saved').textContent = await put(reading).then(() => 'Notes saved.', () => 'Notes could not be saved.');
  });
}

function scanAgain(reading) {
  $('result').hidden = true;
  $('pick').hidden = false;
  showError('');
  previous = reading;
  setImage(reading.image);
  analyze();
}

async function analyze() {
  showError('');
  $('scan').hidden = false;
  $('run').disabled = $('change').disabled = true;
  $('status').textContent = 'Reading the soil. This can take up to a minute.';
  try {
    const res = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? 'The analyzer is not responding. Try again in a minute.');
    if (!data.soilDetected) throw new Error("That doesn't look like soil. Try a closer photo of bare ground.");
    const { soilDetected, ...values } = data;
    const reading = { ...previous, ...values, image, created: Date.now() };
    let warning = '';
    try {
      reading.id = await put(reading);
      history.replaceState(null, '', `?id=${reading.id}`);
    } catch {
      delete reading.id;
      warning = 'This reading could not be saved in your browser. It will be gone when you leave the page.';
    }
    show(reading, warning);
  } catch (err) {
    showError(err instanceof TypeError ? 'No connection to the analyzer. Check your internet and try again.' : err.message);
  } finally {
    $('scan').hidden = true;
    $('run').disabled = $('change').disabled = false;
    $('status').textContent = '';
  }
}

$('choose').onclick = $('change').onclick = () => $('file').click();
$('run').onclick = analyze;
for (const input of [$('file'), $('capture')]) input.onchange = () => { if (input.files[0]) load(input.files[0]); input.value = ''; };

$('drop').ondragover = (e) => { e.preventDefault(); $('drop').classList.add('is-over'); };
$('drop').ondragleave = () => $('drop').classList.remove('is-over');
$('drop').ondrop = (e) => {
  e.preventDefault();
  $('drop').classList.remove('is-over');
  if (e.dataTransfer.files[0] && !$('run').disabled) load(e.dataTransfer.files[0]);
};

$('camera').onclick = async () => {
  if (matchMedia('(pointer: coarse)').matches) return $('capture').click(); // phones: the native camera is better
  try {
    $('video').srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    $('webcam').showModal();
  } catch {
    showError('The camera is not available. Allow camera access or choose a photo instead.');
  }
};
$('webcam').onclose = () => $('video').srcObject?.getTracks().forEach((t) => t.stop());
$('webcam-close').onclick = () => $('webcam').close();
$('snap').onclick = async () => { if (!$('video').videoWidth) return; await load($('video')); $('webcam').close(); };

if (params.has('id')) {
  const saved = await get(Number(params.get('id'))).catch(() => null);
  if (saved) show(saved);
  else showError('That reading is not saved in this browser.');
}
