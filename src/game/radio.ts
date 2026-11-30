// @ts-nocheck
// Each radio owns its playback. The files can be replaced without changing the
// game; a missing file or a browser autoplay rejection never pretends to play.
export const RADIO_TRACKS = ['/sounds/radio-1.mp3', '/sounds/radio-2.mp3'] as const;
const NOTE_COLORS = ['#e7a0a0', '#a8c4df', '#a6d3b0', '#d3b0dc', '#e6c789'];

// An inaudible 25 ms WAV unlocks this specific media element during a real
// placement/command gesture. Reusing the same element lets an NPC start music
// later, when mobile browsers may no longer consider their action a tap.
const SILENCE = 'data:audio/wav;base64,UklGRuwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YcgAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
function radioAudio(game, radio) {
  if (radio.audio) return radio.audio;
  const makeAudio = game.audioFactory || (() => typeof Audio === 'undefined' ? null : new Audio());
  try {
    const audio = radio.audio = makeAudio();
    if (audio) audio.muted = game.soundEnabled === false;
    return audio;
  } catch { return null; }
}
export function primeRadio(game, radio) {
  if (!radio || radio.kind !== 'radio' || radio.broken || !game.props.includes(radio) ||
      radio.playing || radio.pending || radio.primed) return;
  const audio = radioAudio(game, radio); if (!audio) return;
  radio.primed = true;
  const version = radio.audioVersion || 0;
  try {
    audio.src = SILENCE; audio.loop = false; audio.volume = .65;
    Promise.resolve(audio.play()).then(() => {
      // A track might have started while the silent play request was pending.
      if (radio.audio === audio && (radio.audioVersion || 0) === version && !radio.playing && !radio.pending) {
        audio.pause(); audio.currentTime = 0;
      }
    }).catch(() => { if ((radio.audioVersion || 0) === version) radio.primed = false; });
  } catch { radio.primed = false; /* A later direct tap can still start the track. */ }
}
function playRadio(game, radio, audio, version) {
  const attempt = radio.playAttempt = (radio.playAttempt || 0) + 1;
  // A carried radio may cross a doorway while play() is still pending. The
  // active simulation context can also be the other location when it resolves.
  const valid = () => radio.audioVersion === version && radio.playAttempt === attempt &&
    (game.hasProp ? game.hasProp(radio) : game.props.includes(radio));
  const fail = () => {
    if (!valid()) return;
    radio.pending = false; radio.playing = false; radio.pausedByGame = false; radio.audioError = true;
    try { audio.pause(); } catch { /* already disposed */ }
  };
  try {
    Promise.resolve(audio.play()).then(() => {
      if (!valid()) return;
      radio.pending = false; radio.playing = true; radio.hasPlayed = true;
      if (game.paused) { audio.pause(); radio.pausedByGame = true; }
    }).catch(fail);
  } catch { fail(); }
}
export function setRadio(game, radio, on) {
  if (!radio || radio.kind !== 'radio' || radio.broken || !game.props.includes(radio)) return false;
  if (!on) {
    radio.audioVersion = (radio.audioVersion || 0) + 1;
    radio.playAttempt = (radio.playAttempt || 0) + 1;
    radio.pending = false; radio.playing = false; radio.pausedByGame = false;
    if (radio.audio) {
      try { radio.audio.pause(); radio.audio.currentTime = 0; } catch { /* already disposed */ }
    }
    return true;
  }
  if (radio.playing || radio.pending) return true;
  const audio = radioAudio(game, radio);
  if (!audio) { radio.audioError = true; return false; }
  const version = radio.audioVersion = (radio.audioVersion || 0) + 1;
  radio.track = RADIO_TRACKS[Math.floor(Math.random() * RADIO_TRACKS.length)];
  radio.audioError = false; radio.pending = true;
  audio.onerror = () => {
    if (radio.audioVersion !== version) return;
    radio.playAttempt = (radio.playAttempt || 0) + 1;
    radio.pending = false; radio.playing = false; radio.pausedByGame = false; radio.audioError = true;
    try { audio.pause(); } catch { /* already disposed */ }
  };
  audio.src = radio.track; audio.loop = true; audio.volume = .65; audio.muted = game.soundEnabled === false; audio.preload = 'auto';
  if (game.paused) radio.pausedByGame = true;
  else playRadio(game, radio, audio, version);
  return true;
}
export function toggleRadio(game, radio) {
  return setRadio(game, radio, !(radio?.playing || radio?.pending));
}
export function pauseRadios(game, paused) {
  for (const radio of game.props) {
    if (radio.kind !== 'radio' || !radio.audio || (!radio.playing && !radio.pending)) continue;
    if (paused) {
      radio.pausedByGame = true;
      // A pending play() may reject because pause interrupted loading. That is
      // not an audio failure and must not cancel the desired on-state.
      radio.playAttempt = (radio.playAttempt || 0) + 1;
      try { radio.audio.pause(); } catch { /* no-op */ }
    } else if (radio.pausedByGame) {
      radio.pausedByGame = false;
      playRadio(game, radio, radio.audio, radio.audioVersion);
    }
  }
}
export function stopRadios(game) {
  for (const radio of game.props) if (radio.kind === 'radio') setRadio(game, radio, false);
  game.radioNotes = [];
}
export function updateRadioNotes(game, dt) {
  game.radioNotes ||= [];
  for (const p of game.props) {
    if (p.kind !== 'radio' || !p.playing || p.broken || p.pausedByGame) continue;
    p.noteTimer = (p.noteTimer || 0) - dt;
    if (p.noteTimer <= 0) {
      // Offset lanes and lifetimes are deliberately uneven. Notes travel
      // smoothly, but are removed whole rather than fading out together.
      p.noteTimer += .22 + Math.random() * .24;
      const lane = Math.floor(Math.random() * 7) - 3;
      game.radioNotes.push({ x:p.x + lane * 8, y:p.y - p.h*.43, age:0,
        life:1.4 + Math.random()*.8, speed:31 + Math.random()*17,
        color:NOTE_COLORS[Math.floor(Math.random()*NOTE_COLORS.length)],
        shape:Math.random()<.5?0:1, sway:Math.random()*6.28, seed:Math.floor(Math.random()*4096) });
    }
  }
  for (const n of game.radioNotes) { n.age += dt; n.y -= n.speed * dt; }
  game.radioNotes = game.radioNotes.filter(n => n.age < n.life).slice(-120);
}
export function drawRadioNotes(g, game) {
  for (const n of game.radioNotes || []) {
    const x = Math.round((n.x + Math.sin(n.age*2+n.sway)*3)/2)*2, y = Math.round(n.y/2)*2;
    const parts=n.shape===0?[[0,0,3,12],[-4,9,6,4],[2,0,5,3]]:
      [[0,0,3,12],[8,-2,3,12],[0,-2,11,3],[-4,9,6,4],[4,7,6,4]];
    const dissolve=Math.max(0,1-(n.life-n.age)/.24);
    g.fillStyle=n.color;
    for(const [px,py,w,h] of parts){
      if(!dissolve){g.fillRect(x+px,y+py,w,h);continue;}
      // Crisp pixels disappear in a seeded checkerboard order, rather than
      // fading the whole note. Every note follows its own random pattern.
      for(let a=0;a<w;a+=2)for(let b=0;b<h;b+=2){
        const ix=Math.floor((px+a)/2),iy=Math.floor((py+b)/2);
        const parity=((ix+iy+(n.seed||0))&1),random=Math.sin(ix*37.17+iy*81.13+(n.seed||0))*43758.5453;
        const order=parity*.5+(random-Math.floor(random))*.5;
        if(order>=dissolve)g.fillRect(x+px+a,y+py+b,Math.min(2,w-a),Math.min(2,h-b));
      }
    }
  }
}
