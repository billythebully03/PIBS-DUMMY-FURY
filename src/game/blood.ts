// @ts-nocheck
/*
 * Blood on the floor is a small, connected pixel field rather than a stack of
 * translucent stamps. Neighboring drops join into one shape, so a growing
 * puddle has one outline and a mostly uniform interior. Coordinates are world
 * coordinates; the same field is used for both rendering and foot contacts.
 */
const Q = 3;
const STRIDE = 1024, ROW_ORIGIN = 512;
const MAX_GROUPS = 260;
const MAX_CELLS = 12000;
// Small, irregular pixel masks remove local patches of dried blood. Rotation
// and reflection are chosen separately for every stamp, so drying does not
// sweep uniformly along the outline or erase the pool in a fixed order.
const DRY_SPRITES = [
  [[0,0],[1,0],[0,1],[1,1],[-1,1]],
  [[0,0],[-1,0],[1,0],[2,0],[0,1]],
  [[0,0],[0,1],[1,1],[1,2],[-1,0]],
  [[0,0],[1,0],[2,0],[1,-1],[2,1],[3,1]],
  [[0,0],[-1,0],[0,-1],[1,-1],[1,0],[0,1]],
  [[0,0],[1,0],[0,1],[-1,1],[0,2],[1,2]],
];
// The upper deck has negative world y; reserve half the row space for it.
const key = (x, y) => x * STRIDE + y + ROW_ORIGIN;
const column = k => Math.floor(k / STRIDE);
const row = k => k - column(k) * STRIDE - ROW_ORIGIN;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const seedNow = () => {
  if (globalThis.crypto?.getRandomValues) {
    const value = new Uint32Array(1); globalThis.crypto.getRandomValues(value); return value[0];
  }
  return (Date.now() ^ Math.floor((globalThis.performance?.now?.() || 0) * 1000)) >>> 0;
};

export class BloodField {
  constructor(width, ground, seed = seedNow()) {
    this.width = width; this.ground = ground; this.state = (seed >>> 0) || 1;
    this.cells = new Map(); this.groups = new Set(); this.sources = new Map(); this.version = 0;
  }
  random() {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state / 4294967296;
  }
  range(a, b) { return a + this.random() * (b - a); }
  resize(width, ground) { this.width = width; this.ground = ground; }
  clear() { this.cells.clear(); this.groups.clear(); this.sources.clear(); this.version++; }
  isPuddle(group) {
    // A couple of isolated flecks, even a large impact fleck, cannot splash.
    return !!group && group.drops >= 3 && group.cells.size >= 18;
  }
  hasPuddles(floor = null) {
    for (const group of this.groups) {
      if (!this.isPuddle(group)) continue;
      const first = group.cells.values().next().value;
      if (floor === null || Math.abs(row(first) * Q - floor) < 64) return true;
    }
    return false;
  }
  merge(into, from) {
    if (!from || from === into || !this.groups.has(from)) return;
    for (const k of from.cells) { into.cells.add(k); this.cells.set(k, into); }
    into.drops += from.drops; into.mass += from.mass;
    into.venousMass = (into.venousMass || 0) + (from.venousMass || 0);
    this.groups.delete(from);
  }
  addCell(group, x, y) {
    if (y + ROW_ORIGIN < 0 || y + ROW_ORIGIN >= STRIDE) return;
    const k = key(x, y), existing = this.cells.get(k);
    if (existing && existing !== group) this.merge(group, existing);
    // Adjacent patches also become the same puddle, without an internal seam.
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const other = this.cells.get(key(x + dx, y + dy));
      if (other && other !== group) this.merge(group, other);
    }
    group.cells.add(k); this.cells.set(k, group);
  }
  bridge(group, ax, ay, bx, by) {
    // A one-cell-wide irregular neck makes nearby drops physically contiguous.
    let x = ax, y = ay; this.addCell(group, x, y);
    while (x !== bx || y !== by) {
      if (x !== bx) { x += Math.sign(bx - x); this.addCell(group, x, y); }
      if (y !== by) { y += Math.sign(by - y); this.addCell(group, x, y); }
    }
  }
  add(x, y, kind = 'drip', size = 1, venous = false, floor = this.ground) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const cx = Math.round(clamp(x, 0, this.width) / Q);
    // Most blood reaches the foreground of the floor, not the back wall.
    const cy = Math.round(clamp(y, floor - 3, floor + 33) / Q);
    const small = kind === 'drip' || kind === 'splash' ? [[0,0],[1,0]] : [[-1,0],[0,0],[1,0],[0,1]];
    if (kind === 'hit' && size > 3) small.push([-1,1], [1,1]);

    // Look for near neighbors around the *new* drop, rather than merging all
    // puddles merely because their bounding boxes happen to overlap.
    const nearby = new Map();
    for (const [sx, sy] of small) for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) {
      const owner = this.cells.get(key(cx + sx + dx, cy + sy + dy));
      if (!owner) continue;
      const d = Math.abs(dx) + Math.abs(dy);
      const old = nearby.get(owner);
      if (!old || d < old.d) nearby.set(owner, { d, ax: cx + sx, ay: cy + sy, bx: cx + sx + dx, by: cy + sy + dy });
    }
    const candidates = [...nearby.keys()].sort((a, b) => b.cells.size - a.cells.size);
    const group = candidates[0] || { cells: new Set(), drops: 0, mass: 0, venousMass: 0,
      age:0, dryAfter:this.range(20,30), dryMode:this.random()<.5?'edge':'inside',
      dryClock:0, dryCredit:0, dryHoles:new Set(), dryStartSize:0 };
    if (!candidates.length) this.groups.add(group);
    for (const other of candidates.slice(1)) this.merge(group, other);
    for (const link of nearby.values()) this.bridge(group, link.ax, link.ay, link.bx, link.by);
    for (const [dx, dy] of small) this.addCell(group, cx + dx, cy + dy);
    const amount = kind === 'splash' ? 0 : kind === 'hit' ? clamp(size / 2.5, 1, 1.8) : kind === 'seep' ? 1.15 : 1;
    if (amount) {
      group.drops++;
      // New blood makes the connected puddle wet again; incidental splashes
      // do not postpone drying forever.
      group.age=0;group.dryAfter=this.range(20,30);group.dryClock=0;group.dryCredit=0;
      group.dryStartSize=0;group.dryHoles.clear();
    }
    group.mass += amount;
    if (venous) group.venousMass = (group.venousMass || 0) + amount;

    // Swelling is driven by deposits *near this location*, not by the total
    // mass of an already-connected pool. Otherwise every new fleck on a large
    // pool would expand the whole shoreline and rapidly flood the arena.
    const bx = Math.floor(cx / 4), by = Math.floor(cy / 3);
    if (amount) this.sources.set(key(bx, by), Math.min(100, (this.sources.get(key(bx, by)) || 0) + amount));
    let localMass = 0;
    if (amount) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
      localMass += (this.sources.get(key(bx + dx, by + dy)) || 0) * (dx ? .5 : 1) * (dy ? .6 : 1);
    if (amount && group.drops >= 2 && localMass >= 1.5) {
      // Repeated local deposits spread liquid rather than stacking dark stamps.
      // The taper leaves an irregular, contiguous edge and a solid interior.
      const root = Math.sqrt(localMass);
      const rx = Math.min(12, Math.max(2, Math.round(1 + root * 1.05)));
      const ry = Math.min(4, Math.max(1, Math.floor(.65 + root * .42)));
      const phase = Math.floor(this.random() * 10000);
      for (let dy = -ry; dy <= ry; dy++) {
        const taper = Math.sqrt(Math.max(0, 1 - (dy / (ry + .65)) ** 2));
        const wiggle = (((Math.imul(dy + 19, 1103515245) + phase) >>> 8) % 3) - 1;
        const extent = Math.max(1, Math.round(rx * taper) + wiggle);
        const offset = dy === 0 ? 0 : (((phase + dy * 17) % 3 + 3) % 3) - 1;
        for (let dx = -extent + offset; dx <= extent + offset; dx++) this.addCell(group, cx + dx, cy + dy);
      }
    }
    this.trim();
    this.version++;
    return group;
  }
  update(dt) {
    if (!(dt>0)) return;
    let changed=false;
    for (const group of [...this.groups]) {
      group.age=(group.age||0)+dt;
      if (group.age<group.dryAfter) continue;
      if (!group.dryStartSize) group.dryStartSize=group.cells.size;
      group.dryClock+=dt;
      if (group.dryClock<.15) continue;
      const elapsed=group.dryClock;group.dryClock=0;
      group.dryCredit+=(group.dryStartSize/12)*elapsed;
      let count=Math.floor(group.dryCredit);group.dryCredit-=count;
      if (!count) continue;
      const neighbors=k=>{const x=column(k),y=row(k);return [key(x-1,y),key(x+1,y),key(x,y-1),key(x,y+1)];};
      let candidates=[...group.cells].filter(k=>group.dryMode==='edge'
        ?neighbors(k).some(n=>!group.cells.has(n))
        :neighbors(k).some(n=>group.dryHoles.has(n)));
      if (!candidates.length&&group.dryMode==='inside') {
        // Start a hole at a random interior point, not always at the centre.
        const inside=[...group.cells].filter(k=>neighbors(k).every(n=>group.cells.has(n)));
        const choices=inside.length?inside:[...group.cells];
        if(choices.length)candidates=[choices[Math.floor(this.random()*choices.length)]];
      }
      count=Math.min(count,group.cells.size);
      let removed=0;
      while(removed<count&&candidates.length){
        const index=Math.floor(this.random()*candidates.length),anchor=candidates[index];
        candidates[index]=candidates[candidates.length-1];candidates.pop();
        if(!group.cells.has(anchor))continue;
        const sprite=DRY_SPRITES[Math.floor(this.random()*DRY_SPRITES.length)];
        const turn=Math.floor(this.random()*4),flip=this.random()<.5?-1:1;
        const ax=column(anchor),ay=row(anchor);
        for(const [sx,sy] of sprite){
          let dx=sx*flip,dy=sy;
          for(let t=0;t<turn;t++)[dx,dy]=[-dy,dx];
          const k=key(ax+dx,ay+dy);
          if(removed>=count||!group.cells.has(k))continue;
          group.cells.delete(k);if(this.cells.get(k)===group)this.cells.delete(k);
          if(group.dryMode==='inside')group.dryHoles.add(k);
          removed++;changed=true;
        }
      }
      // Keep unused credit when a small hole has only a few frontier pixels.
      group.dryCredit+=count-removed;
      const previousMass=group.mass;
      group.mass=Math.max(0,group.mass-removed*Math.max(.01,group.mass/(group.cells.size+removed||1)));
      if(previousMass>0)group.venousMass=(group.venousMass||0)*group.mass/previousMass;
      if(!group.cells.size)this.groups.delete(group);
    }
    if(changed){this.version++;if(!this.groups.size)this.sources.clear();}
  }
  trim() {
    // Bound memory and redraw cost in an unattended, indefinitely running game.
    let removed = false;
    while (this.groups.size > MAX_GROUPS || this.cells.size > MAX_CELLS) {
      const oldest = this.groups.values().next().value;
      if (!oldest) break;
      for (const k of oldest.cells) if (this.cells.get(k) === oldest) this.cells.delete(k);
      this.groups.delete(oldest); removed = true;
    }
    // Discard stale local concentrations when old floor blood is evicted.
    if (removed) this.sources.clear();
  }
  puddleAtFoot(x, ground = this.ground) {
    // Floor depth is flattened in this side view: a foot at ground level can
    // contact the nearby visible portion of a puddle a little farther forward.
    const cx = Math.round(x / Q);
    const top = Math.floor((ground - 3) / Q), bottom = Math.ceil((ground + 24) / Q);
    for (let dx = -2; dx <= 2; dx++) for (let y = top; y <= bottom; y++) {
      const group = this.cells.get(key(cx + dx, y));
      if (this.isPuddle(group)) return group;
    }
    return null;
  }
  contactAtFoot(x, ground = this.ground) {
    // A visible single drop can leave a faint trace, but cannot produce a
    // splash. Measure deposits around the contact, not the total mass of a
    // giant connected pool: its distant edge can still be quite dry.
    const cx = Math.round(x / Q);
    const top = Math.floor((ground - 3) / Q), bottom = Math.ceil((ground + 24) / Q);
    let group = null;
    for (let dx = -2; dx <= 2; dx++) for (let y = top; y <= bottom; y++) {
      const candidate = this.cells.get(key(cx + dx, y));
      if (candidate && candidate.mass > 0 && (!group || candidate.mass > group.mass)) group = candidate;
    }
    if (!group) return null;
    const bx = Math.floor(cx / 4), by = Math.floor(Math.round((ground + 9) / Q) / 3);
    let local = 0;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -2; dy <= 2; dy++)
      local += (this.sources.get(key(bx + dx, by + dy)) || 0) * (dx ? .5 : 1) * (dy ? .6 : 1);
    const intensity = clamp(.1 + .9 * Math.sqrt(Math.min(1, local / 18)), .1, 1);
    return { group, intensity, splashable: this.isPuddle(group) };
  }
  isInterior(k) {
    const x = column(k), y = row(k);
    return this.cells.has(key(x - 1, y)) && this.cells.has(key(x + 1, y)) &&
      this.cells.has(key(x, y - 1)) && this.cells.has(key(x, y + 1));
  }
  drawBase(g) {
    // Batch by liquid type, preserving one seamless boundary for each joined
    // pool. Mixed deposits blend by volume instead of acquiring stamp edges.
    const dark = group => (group.venousMass || 0) > group.mass * .5;
    for (const venous of [false, true]) {
      const groups=[...this.groups].filter(group=>dark(group)===venous);
      if (!groups.length) continue;
      g.fillStyle = venous ? '#350510' : '#5e0916'; g.beginPath();
      for (const group of groups) for (const k of group.cells)
        g.rect(column(k) * Q, row(k) * Q, Q, Q);
      g.fill();
      g.fillStyle = venous ? '#4a0816' : '#790e1b'; g.beginPath();
      for (const group of groups) for (const k of group.cells) if (this.isInterior(k))
        g.rect(column(k) * Q, row(k) * Q, Q, Q);
      g.fill();
      g.fillStyle = venous ? '#570c1b' : '#83121e'; g.beginPath();
      for (const group of groups) for (const k of group.cells) {
        if (!this.isInterior(k)) continue;
        const x = column(k), y = row(k);
        const hash = (Math.imul(Math.floor(x / 3), 73856093) ^ Math.imul(Math.floor(y / 2), 19349663)) >>> 0;
        if (hash % 7 < 2) g.rect(x * Q, y * Q, Q, Q);
      }
      g.fill();
    }
  }
  drawReflectionMask(g, scale, offsetY = 0) {
    // Only actual puddle interiors reflect. Align each cell to whole layer
    // pixels so the cached mask cannot introduce translucent colour bands.
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#fff'; g.beginPath();
    for (const group of this.groups) if (this.isPuddle(group)) for (const k of group.cells) {
      if (!this.isInterior(k)) continue;
      const x = column(k) * Q, y = row(k) * Q - offsetY;
      const left = Math.round(x * scale), top = Math.round(y * scale);
      g.rect(left, top, Math.round((x + Q) * scale) - left, Math.round((y + Q) * scale) - top);
    }
    g.fill(); g.restore();
  }
  drawReflections(g, fighters, time, mask, paintFighter, floor = this.ground) {
    if (!mask || !this.hasPuddles(floor)) return;
    g.save();
    // Mirror the real animated artwork on the fighter's own floor.
    for (const f of fighters) {
      if (!f.rig || !f.visible || Math.abs((f.gy ?? floor) - floor) >= 30 || (f.state === 'spawn' && f.sp === 0)) continue;
      const ripple = Math.sin(time * 2.1 + f.x * .025) * 1.1;
      const depth = .11 + Math.sin(time * 1.7 + f.x * .018) * .004;
      g.save();
      g.translate(ripple, floor + 2 + floor * depth);
      g.scale(1, -depth);
      paintFighter(g, f);
      g.restore();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'lighter';
    // Doubling the alpha eight times saturates even faint art pixels to an
    // opaque silhouette, without a costly synchronous canvas readback.
    for (let i = 0; i < 8; i++) g.drawImage(g.canvas, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#f1b7a0';
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0);
    g.restore();
  }
}
