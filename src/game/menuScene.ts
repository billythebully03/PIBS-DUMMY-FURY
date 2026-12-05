// @ts-nocheck
// menuScene — живая сцена за главным меню.
//
// Это не картинка: движок уже поднят и смоделирован. Мы только ставим в арене
// собственную сцену (стол, радио, стул) и своего NPC, а затем каждый кадр
// подкручиваем камеру и анимацию. Игровая симуляция при этом не запускается:
// update() продолжает вызываться, но без обычных бойцов и без автопаузы.
import { spawnProp } from './props';
import { setRadio, updateRadioNotes } from './radio';

// Кадрирование «крупным планом»: правый край арены, где стоит стол и NPC.
// zoom держим ниже предела, при котором сцена перестаёт читаться.
export const MENU_ZOOM = 1.62;

const DANCE_BEATS = 8, DANCE_BPM = 96;
// Один и тот же штрих на каждое действие, чтобы танец не дёргался от
// случайных чисел и совпадал с ритмом радио.
const beatStep = (t) => Math.floor((t * DANCE_BPM) / 60) % DANCE_BEATS;

export function createMenuScene(Game, { skin = 'jane', seated = false } = {}) {
  Game.init({ sandbox: true, social: true });
  const W = Game.W;
  // Арена остаётся пустой: только наш NPC и мебель. Никаких случайных бойцов,
  // которые могли бы устроить драку за спиной меню.
  Game.fighters = [];
  Game.autoSpawn = false;

  const props = [];
  // Table on the left of the frame, the playing radio on it, the NPC to the
  // right of the table so the wide menu layout leaves the actor visible.
  const table = spawnProp(Game, 'table', W - 195, Game.gy);
  if (table) props.push(table);
  if (table) {
    // The radio sits on the table top rather than on the floor.
    const radio = spawnProp(Game, 'radio', table.x, table.y - table.h / 2 - 24);
    if (radio) { props.push(radio); radio.facing = 1; setRadio(Game, radio, true); }
  }
  const chair = spawnProp(Game, 'chair', W - 300, Game.gy);
  if (chair) { props.push(chair); chair.facing = 1; }

  // A pre-existing NPC: already standing in the arena, not spawned by a
  // player. Its state is driven by the scene so it can dance with the radio.
  const npc = Game.spawnFighter(W - 70, -1, 0, skin, { behavior: 'passive', onBridge: false });
  if (npc) {
    npc.reset(W - 70, -1);
    npc.buildRig(0);
    npc.autopilot.update = () => {};
    npc.socialDecision = 1e9;
    const weaponSkins = ['negan', 'chester', 'homelander'];
    if (weaponSkins.includes(skin)) {
      npc.batLost = true; npc.carriedProp = null;
    }
    npc.armedForMenu = false;
  }

  let t = 0, dance = !seated;
  const scene = {
    npc, radio: props.find(p => p.kind === 'radio'), props,
    get dancing() { return dance; },
    // Кнопка/жест на сцене переключает вариант: стоит или танцует.
    toggleDance() { dance = !dance; if (npc) npc.st = 0; return dance; },
    setDance(on) { dance = !!on; },
    update(dt) {
      t += dt;
      // Камера: фиксированный крупный план на сцену справа. Камера движка
      // зажата по краям, поэтому правый край арены и есть «стена за спиной».
      const c = Game.camera;
      if (c) {
        c.zoom = MENU_ZOOM;
        c.targetY = Game.gy - 150;
        c.y = c.targetY;
        c.focusSpeed = 0;
        c.x = Game.W - 300;
      }
      if (npc && npc.hp > 0) {
        // Танцующий NPC: покачивание корпуса, шаги и взмахи руками на бит.
        if (dance) {
          const beat = beatStep(t), phase = ((t * DANCE_BPM) / 60) % 1;
          npc.dir = -1;
          npc.x = W * .845 + Math.sin(t * 1.7) * 10;
          npc.y = 0;
          npc.vy = 0;
          npc.vx = 0;
          npc.state = 'dance';
          npc.walkPh = t * 6.2;
          npc.danceBeat = beat;
          npc.dancePhase = phase;
          npc.dizzyPh = t;
        } else {
          npc.state = 'idle';
          npc.walkPh = 0;
          npc.danceBeat = 0;
          npc.dancePhase = 0;
        }
        npc.t += dt;
        npc.buildRig(0);
        // Полная физика из движка, а не облегчённая статичная версия из
        // прототипа: галстук Сола и плащ Хоумлендера (Verlet-цепь) живут
        // своей жизнью, пока NPC танцует за меню.
        if (npc.updateTie) npc.updateTie(dt);
        if (npc.updateCape) npc.updateCape(dt);
      }
      updateRadioNotes(Game, dt);
      for (const r of Game.props) if (r.kind === 'radio' && dance) {
        // The radio keeps playing while the menu is up; pausing the game must
        // not silence the scene the menu is built around.
        r.pausedByGame = false;
        if (r.radioTime === undefined) r.radioTime = 0;
        r.radioTime += dt;
      }
      for (const n of Game.radioNotes) n.age += dt;
      if (Game.radioNotes.length > 40) Game.radioNotes.splice(0, Game.radioNotes.length - 40);
    },
  };
  return scene;
}
