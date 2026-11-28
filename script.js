// ---------- Données ----------
const TEAMS = ["Shadow_404","Team MIATeX","Taureau Noir","Nexora","AGATHE","Girls in Tech","NexMind","The Winners","Les Phénix","Agriplus_team"];
const COLORS = ["#e4572e","#17bebb","#ffc914","#76b041","#9b5de5","#f15bb5","#00a6fb","#ff8c42","#2ec4b6","#c1121f"];
const colorOf = t => COLORS[TEAMS.indexOf(t) % COLORS.length];

let remaining = [...TEAMS];   // équipes encore dans la roulette
let passed = [];              // équipes déjà passées (ordre de passage)
let current = null;           // équipe tirée en dernier (encore visible sur la roue)
let rotation = 0, spinning = false, soundOn = true;

const $ = id => document.getElementById(id);
const canvas = $('wheel'), ctx = canvas.getContext('2d');
const TAU = Math.PI * 2;

// ---------- Sons (WebAudio, aucun fichier) ----------
let audio;
function beep(freq, dur, type = 'square', vol = 0.06) {
  if (!soundOn) return;
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
  o.connect(g).connect(audio.destination);
  o.start(); o.stop(audio.currentTime + dur);
}
const tick = () => beep(900, 0.04);
function fanfare() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.25, 'triangle', 0.12), i * 120)); }

// ---------- Dessin de la roue ----------
function resize() {
  const r = canvas.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  canvas.width = r.width * d; canvas.height = r.height * d;
  draw();
}

function draw() {
  const W = canvas.width, c = W / 2, R = c - 8, n = remaining.length;
  ctx.clearRect(0, 0, W, W);
  if (!n) {
    ctx.fillStyle = '#17403f'; ctx.beginPath(); ctx.arc(c, c, R, 0, TAU); ctx.fill();
    ctx.fillStyle = '#9fc2bb'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `800 ${W * 0.05}px 'Bricolage Grotesque', sans-serif`;
    ctx.fillText('Terminé !', c, c);
    return;
  }
  const step = TAU / n;
  for (let i = 0; i < n; i++) {
    const a0 = rotation + i * step;
    ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, R, a0, a0 + step); ctx.closePath();
    ctx.fillStyle = colorOf(remaining[i]); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#0e2a2b'; ctx.stroke();
    ctx.save(); ctx.translate(c, c); ctx.rotate(a0 + step / 2);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#0e2a2b';
    ctx.font = `800 ${Math.max(14, W * (n > 6 ? 0.04 : 0.05))}px 'Bricolage Grotesque', sans-serif`;
    ctx.fillText(remaining[i], R - W * 0.04, 0, R * 0.7);
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(c, c, W * 0.05, 0, TAU); ctx.fillStyle = '#0e2a2b'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
}

// ---------- Listes ----------
function renderLists() {
  $('remainList').innerHTML = remaining.map(t => `<li class="chip" data-team="${t}" style="background:${colorOf(t)}">${t}</li>`).join('');
  $('remainCount').textContent = `${remaining.length} / ${TEAMS.length}`;
  $('doneList').innerHTML = passed.map(t => `<li>${t}</li>`).join('');
  $('doneEmpty').classList.toggle('hidden', passed.length > 0);
  $('doneCount').textContent = `${passed.length} / ${TEAMS.length}`;
}

function updateButton() {
  const btn = $('play'), label = $('playLabel');
  const hasNext = current ? remaining.length > 1 : remaining.length > 0;
  btn.disabled = spinning || !hasNext;
  label.textContent = spinning ? 'Tirage…' : (hasNext ? 'Play' : 'Terminé');
}

// ---------- Logique ----------
// Retire l'équipe précédente (avec une petite animation) avant de relancer.
function removePrevious() {
  return new Promise(resolve => {
    if (!current) return resolve();
    const prev = current;
    passed.push(prev);
    const chip = document.querySelector(`#remainList [data-team="${CSS.escape(prev)}"]`);
    if (chip) chip.classList.add('leaving');
    setTimeout(() => {
      remaining = remaining.filter(t => t !== prev);
      current = null;
      renderLists(); draw();
      resolve();
    }, chip ? 450 : 0);
  });
}

async function play() {
  if (spinning) return;
  spinning = true; updateButton();
  await removePrevious();
  if (!remaining.length) { spinning = false; updateButton(); return; }

  $('winner').textContent = '…';
  const n = remaining.length, step = TAU / n;
  const idx = Math.floor(Math.random() * n);
  const jitter = (Math.random() - 0.5) * step * 0.7;
  const target = -Math.PI / 2 - (idx + 0.5) * step + jitter;
  const delta = (((target - rotation) % TAU) + TAU) % TAU + TAU * (5 + Math.floor(Math.random() * 3));
  const start = rotation, dur = 5200, t0 = performance.now();
  let lastSector = -1;

  (function frame(t) {
    const p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 4);
    rotation = start + delta * e; draw();
    // un "tic" à chaque passage d'une frontière devant la flèche
    const sector = Math.floor((((-Math.PI / 2 - rotation) % TAU) + TAU) % TAU / step);
    if (sector !== lastSector) { if (lastSector !== -1) tick(); lastSector = sector; }
    if (p < 1) return requestAnimationFrame(frame);

    spinning = false; current = remaining[idx];
    $('winner').textContent = current;
    $('winner').style.color = colorOf(current);
    $('result').classList.remove('pop'); void $('result').offsetWidth; $('result').classList.add('pop');
    fanfare(); updateButton();
  })(t0);
}

function reset() {
  if (spinning) return;
  if (passed.length && !confirm('Remettre toutes les équipes dans la roulette ?')) return;
  remaining = [...TEAMS]; passed = []; current = null;
  $('winner').textContent = '—'; $('winner').style.color = '';
  renderLists(); updateButton(); draw();
}

// ---------- Événements ----------
$('play').onclick = play;
$('reset').onclick = reset;
$('sound').onclick = () => {
  soundOn = !soundOn;
  $('sound').textContent = `Son : ${soundOn ? 'activé' : 'coupé'}`;
  $('sound').setAttribute('aria-pressed', soundOn);
};
window.addEventListener('resize', resize);

renderLists(); updateButton(); resize();
if (document.fonts) document.fonts.ready.then(draw);
