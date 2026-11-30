import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';

// Decode the non-interlaced, 8-bit RGBA car sprite without introducing an
// image library dependency, so a baked-in checkerboard cannot silently return.
function rgbaPixels(png) {
  assert.equal(png.readUInt8(24), 8);
  assert.equal(png.readUInt8(25), 6);
  assert.equal(png.readUInt8(28), 0);
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), chunks = [];
  for (let p = 8; p < png.length;) {
    const n = png.readUInt32BE(p), type = png.toString('ascii', p+4, p+8);
    if (type === 'IDAT') chunks.push(png.subarray(p+8, p+8+n));
    p += n+12;
  }
  const data = inflateSync(Buffer.concat(chunks)), stride = w*4, out = Buffer.alloc(stride*h);
  let pos = 0;
  for (let y = 0; y < h; y++) {
    const filter = data[pos++];
    for (let x = 0; x < stride; x++) {
      const i = y*stride+x, a = x >= 4 ? out[i-4] : 0, b = y ? out[i-stride] : 0;
      const c = y && x >= 4 ? out[i-stride-4] : 0;
      const p = a+b-c, pa = Math.abs(p-a), pb = Math.abs(p-b), pc = Math.abs(p-c);
      const predictor = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b :
        filter === 3 ? Math.floor((a+b)/2) : filter === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : NaN;
      assert.ok(Number.isFinite(predictor), `unsupported PNG filter ${filter}`);
      out[i] = (data[pos++] + predictor) & 255;
    }
  }
  return { w, h, alpha: (x, y) => out[(y*w+x)*4+3],
    rgba: (x, y) => [...out.subarray((y*w+x)*4,(y*w+x)*4+4)] };
}

test('local pixel scene assets include a transparent car rather than a baked checkerboard', async () => {
  const car = await readFile(new URL('../public/scene/salamanca-car.png', import.meta.url));
  const desert = await readFile(new URL('../public/scene/salamanca-desert.png', import.meta.url));
  for (const png of [car, desert]) assert.equal(png.subarray(1, 4).toString(), 'PNG');
  const { w, h, alpha } = rgbaPixels(car);
  assert.deepEqual([w,h], [384,118]);
  for (const [x,y] of [[0,0], [w-1,0], [0,h-1], [w-1,h-1], [50,5]]) {
    assert.equal(alpha(x,y), 0, `outside ${x},${y} is transparent`);
  }
  for (const [x,y] of [[190,30], [190,60], [80,85]]) {
    assert.equal(alpha(x,y), 255, `car detail ${x},${y} is opaque`);
  }
  assert.deepEqual([desert.readUInt32BE(16),desert.readUInt32BE(20)], [344,192]);
});

test('the reference microphone has real transparency around its stand and boom', async () => {
  const png = await readFile(new URL('../public/scene/props/microphone.png', import.meta.url));
  const { w, h, alpha } = rgbaPixels(png);
  assert.deepEqual([w,h], [126,329]);
  for (const [x,y] of [[0,0],[125,0],[0,328],[125,328],[40,80],[90,160]]) {
    assert.equal(alpha(x,y),0,`background ${x},${y} must be transparent, not a checkerboard`);
  }
  for (const [x,y] of [[110,10],[70,80],[63,160],[63,240],[40,300]]) {
    assert.ok(alpha(x,y)>200,`microphone detail ${x},${y} is present`);
  }
});

test('the detailed ceramic vase has clean transparency with no green-screen fringe', async () => {
  const png=await readFile(new URL('../public/scene/props/vase.png',import.meta.url));
  const {w,h,alpha,rgba}=rgbaPixels(png);assert.deepEqual([w,h],[96,144]);
  for(const [x,y] of [[0,0],[95,0],[0,143],[95,143]])assert.equal(alpha(x,y),0);
  for(const [x,y] of [[48,2],[48,20],[48,70],[48,130]])assert.equal(alpha(x,y),255);
  let solid=0,green=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const [r,g,b,a]=rgba(x,y);if(a>64){solid++;if(g>r*1.2&&g>b*1.2&&g>90)green++;}
  }
  assert.ok(solid>5000,'the actual ceramic artwork is present');
  assert.equal(green,0,'the removed background cannot tint the edge green');
});
