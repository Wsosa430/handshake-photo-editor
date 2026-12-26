import { START, MIN_ZOOM, MAX_ZOOM, move, zoomTo, rotate, placement, sourcePixels } from './crop.js';

const $ = (id) => document.getElementById(id);
const editor = $('editor'), stage = $('stage'), hint = $('hint');
const MAX_BYTES = 20 * 1024 * 1024;
const SHARP_ENOUGH = 200; // photo pixels across the circle before we warn
const SAMPLE = 'sample-photo.svg';

// saved = what the page shows. draft = what the open editor shows.
// Each is { photo, crop }, and photo is null when there isn't one.
// Saving stores the crop beside the untouched original, so reopening the
// editor picks up where you left off and never re-crops a crop.
let saved = { photo: null, crop: START };
let draft = saved;

// ---------- drawing ----------

function place(img, { photo, crop }, size) {
  const p = placement(photo, crop, size);
  if (img.getAttribute('src') !== photo.src) img.src = photo.src;
  img.style.width = `${photo.width}px`;
  img.style.height = `${photo.height}px`;
  img.style.transform = `translate(-50%, -50%) translate(${p.dx}px, ${p.dy}px) rotate(${p.degrees}deg) scale(${p.scale})`;
}

function drawAvatars(selector, entry) {
  for (const el of document.querySelectorAll(selector)) {
    const size = Number(el.dataset.size);
    el.style.width = el.style.height = `${size}px`;
    if (!entry.photo) {
      el.innerHTML = '<svg><use href="#i-person"/></svg>';
      continue;
    }
    let img = el.querySelector('img');
    if (!img) {
      img = new Image();
      img.alt = '';
      el.replaceChildren(img);
    }
    place(img, entry, size);
  }
}

const circleSize = () => parseFloat(getComputedStyle(stage).getPropertyValue('--d'));
const same = (a, b) => a.photo === b.photo && ['x', 'y', 'zoom', 'turns'].every((k) => a.crop[k] === b.crop[k]);

function drawEditor() {
  $('remove').hidden = $('replace').hidden = !draft.photo;
  $('save').disabled = same(saved, draft);
  drawAvatars('[data-draft]', draft);
  if (!draft.photo) return;
  place($('photo'), draft, circleSize());
  $('zoom').value = draft.crop.zoom;
  $('zoom').setAttribute('aria-valuetext', `${Math.round(draft.crop.zoom * 100)}%`);
  for (const b of document.querySelectorAll('[data-step]')) {
    b.disabled = Number(b.dataset.step) < 0 ? draft.crop.zoom <= MIN_ZOOM : draft.crop.zoom >= MAX_ZOOM;
  }
  $('blurry').hidden = sourcePixels(draft.photo, draft.crop) >= SHARP_ENOUGH;
}

function setCrop(crop) {
  draft = { ...draft, crop };
  drawEditor();
}

const show = (view) => { editor.dataset.view = view; };

// ---------- loading a photo ----------

function loadPhoto(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ src, width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = reject;
    img.src = src;
  });
}

function fail(message) {
  $('error').textContent = message;
  $('error').hidden = false;
}

async function useFile(file) {
  $('error').hidden = true;
  if (!file) return;
  if (!file.type.startsWith('image/')) return fail('That file isn’t an image. Try a JPG, PNG or WebP.');
  if (file.size > MAX_BYTES) return fail('That photo is over 20MB. Try a smaller one.');
  await useSource(URL.createObjectURL(file));
}

async function useSource(src) {
  show('loading');
  try {
    draft = { photo: await loadPhoto(src), crop: START };
    hint.classList.remove('gone');
  } catch {
    fail('We couldn’t open that photo. Try saving it as a JPG or PNG.');
  }
  show(draft.photo ? 'edit' : 'empty');
  drawEditor();
}

// ---------- open, save, remove ----------

function openEditor(mode) {
  editor.dataset.mode = mode;
  for (const b of document.querySelectorAll('.proto [data-mode]')) b.classList.toggle('on', b.dataset.mode === mode);
  draft = saved;
  $('error').hidden = true;
  hint.classList.remove('gone');
  show(draft.photo ? 'edit' : 'empty');
  editor.showModal();
  drawEditor();
  if (draft.photo && mode === 'after') stage.focus({ focusVisible: false });
}

function commit(next, message) {
  const previous = saved;
  saved = next;
  drawAvatars('[data-saved]', saved);
  editor.close();
  toast(message, () => {
    saved = previous;
    drawAvatars('[data-saved]', saved);
    toast('Change undone');
  });
}

let toastTimer;
function toast(message, undo) {
  const box = $('toast'), button = box.querySelector('button');
  box.querySelector('span').textContent = message;
  button.hidden = !undo;
  button.onclick = undo ?? null;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, undo ? 6000 : 2500);
}

$('open').onclick = () => openEditor('after');
for (const b of document.querySelectorAll('.proto [data-mode]')) b.onclick = () => openEditor(b.dataset.mode);
$('close').onclick = () => editor.close();
$('save').onclick = () => commit(draft, 'Photo updated');
$('remove').onclick = () => {
  if (saved.photo) return commit({ photo: null, crop: START }, 'Photo removed');
  draft = saved;
  show('empty');
  drawEditor();
};
$('choose').onclick = $('replace').onclick = () => $('file').click();
$('sample').onclick = () => useSource(SAMPLE);
$('file').onchange = (e) => { useFile(e.target.files[0]); e.target.value = ''; };

editor.addEventListener('dragover', (e) => { e.preventDefault(); editor.classList.add('over'); });
editor.addEventListener('dragleave', () => editor.classList.remove('over'));
editor.addEventListener('drop', (e) => {
  e.preventDefault();
  editor.classList.remove('over');
  useFile(e.dataTransfer.files[0]);
});

// ---------- drag, pinch, scroll, keyboard ----------

const pointers = new Map();

// A pointer's position in circle widths, measured from the circle's centre.
function locate(e) {
  const r = stage.getBoundingClientRect(), d = circleSize();
  return { x: (e.clientX - r.left - r.width / 2) / d, y: (e.clientY - r.top - r.height / 2) / d };
}

stage.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  stage.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, locate(e));
});

stage.addEventListener('pointermove', (e) => {
  const before = pointers.get(e.pointerId);
  if (!before) return;
  const now = locate(e);
  hint.classList.add('gone');
  const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
  // With two fingers each one moves the photo by half, and the gap sets the zoom.
  const share = other ? 0.5 : 1;
  let crop = move(draft.photo, draft.crop, (now.x - before.x) * share, (now.y - before.y) * share);
  if (other) {
    const gap = (p) => Math.hypot(p.x - other.x, p.y - other.y) || 0.01;
    crop = zoomTo(draft.photo, crop, (crop.zoom * gap(now)) / gap(before), (now.x + other.x) / 2, (now.y + other.y) / 2);
  }
  pointers.set(e.pointerId, now);
  setCrop(crop);
});

for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, (e) => pointers.delete(e.pointerId));

stage.addEventListener('wheel', (e) => {
  if (editor.dataset.mode === 'before') return;
  e.preventDefault();
  const at = locate(e);
  setCrop(zoomTo(draft.photo, draft.crop, draft.crop.zoom * Math.exp(-e.deltaY * 0.0015), at.x, at.y));
}, { passive: false });

stage.addEventListener('keydown', (e) => {
  if (editor.dataset.mode === 'before') return;
  const step = e.shiftKey ? 0.1 : 0.02;
  const arrows = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (arrows[e.key]) setCrop(move(draft.photo, draft.crop, ...arrows[e.key]));
  else if (e.key === '+' || e.key === '=') setCrop(zoomTo(draft.photo, draft.crop, draft.crop.zoom + 0.1));
  else if (e.key === '-') setCrop(zoomTo(draft.photo, draft.crop, draft.crop.zoom - 0.1));
  else return;
  e.preventDefault();
  hint.classList.add('gone');
});

$('zoom').oninput = (e) => setCrop(zoomTo(draft.photo, draft.crop, Number(e.target.value)));
for (const b of document.querySelectorAll('[data-step]')) {
  b.onclick = () => setCrop(zoomTo(draft.photo, draft.crop, draft.crop.zoom + Number(b.dataset.step)));
}
$('rotate').onclick = () => setCrop(rotate(draft.photo, draft.crop));
$('reset').onclick = () => setCrop(START);

// ---------- start ----------

// Everything outside the photo editor is scenery.
document.addEventListener('click', (e) => {
  const el = e.target.closest('a, [data-inert]');
  if (!el) return;
  e.preventDefault();
  toast('Only the photo editor works in this prototype');
});

drawAvatars('[data-saved]', saved);
saved = { photo: await loadPhoto(SAMPLE), crop: START };
drawAvatars('[data-saved]', saved);
