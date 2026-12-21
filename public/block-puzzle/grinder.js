'use strict';

// A station on the same tiled floor as the puzzle. The bin rolls over with
// the camera, and each throw uses the model that actually landed in it.
function createGrinder(engine) {
  const { G, BIN, BINS, PALETTE, SND, V3, scene, camera, canvas, blobMesh, canvasTex,
    fitCamera, camMove, setCam, screenOf, planeHit, clamp, smooth, lerp, rand, spawn,
    setMood, updateFace, poseArms, poseLegs, disposeModel, binPieceFrom, binRestack,
    saveBin, controls, say, updateCount, gameText, displayLevelLabels, $ } = engine;
  const capacity = 10, travel = 1.05;
  const size = () => BINS.items.length + BINS.overflow.length;
  const full = () => size() >= capacity || (BINS.grinding && size() > 0);
  const gauge = $('#binGauge');
  let machine;

  function updateGauge() {
    const visible = !G.rescue && !G.cut && ['play', 'beat', 'dispose'].includes(G.mode);
    gauge.hidden = !visible;
    if (!visible) return;
    const at = BIN.root.position.clone().setY(BIN.H * BIN.scale).project(camera);
    const x = Math.round((1 + at.x)*canvas.clientWidth/2), y = Math.round((1 - at.y)*canvas.clientHeight/2);
    gauge.style.left = x + 'px';
    gauge.style.top = y + 'px';
    const value = size() + ' / ' + capacity;
    if (gauge.textContent !== value) gauge.textContent = value;
    gauge.classList.toggle('next', size() === capacity - 1);
  }

  function buildMachine() {
    const root = new THREE.Group(), rotors = [], arrows = [];
    scene.add(root);
    const paint = (color, metalness = 0) => {
      const mat = new THREE.MeshStandardMaterial({ color, metalness, roughness: metalness ? .33 : .56 });
      if (metalness) {
        mat.envMap = engine.ENV; mat.envMapIntensity = .65; engine.ENV_USERS.push(mat);
      }
      return mat;
    };
    const iron = paint(0x303948, .52), dark = paint(0x141b27), steel = paint(0xd7e3ea, .78);
    const orange = paint(0xf45c29, .12), gold = paint(0xffbb29, .18), rubber = paint(0x24212b);
    const lamp = new THREE.MeshBasicMaterial({ color: 0xffec73 });
    const cube = new THREE.BoxGeometry(1, 1, 1);
    function mesh(parent, geo, mat, x, y, z) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); parent.add(m); return m;
    }
    function box(mat, w, h, d, x, y, z) {
      const m = mesh(root, cube, mat, x, y, z);
      m.scale.set(w, h, d); return m;
    }
    const shadow = blobMesh(7, 4.6, .82); shadow.position.set(.08, .01, .17); root.add(shadow);
    box(iron, 4.08, .32, 2.46, 0, .25, 0);
    box(orange, 4, .84, 2.38, 0, .8, 0);
    box(dark, 3.7, .12, 2.18, 0, 1.18, 0);
    const bolt = new THREE.CylinderGeometry(.066, .066, .055, 6);
    for (const s of [-1, 1]) {
      box(iron, 4.2, .36, .19, 0, 1.31, 1.17*s);
      box(steel, 4.26, .08, .23, 0, 1.52, 1.17*s);
      box(orange, .36, .77, 2.51, 1.98*s, 1.24, 0);
      box(gold, .41, .1, 2.58, 1.98*s, 1.63, 0);
      box(rubber, .22, .04, 1.34, 1.98*s, 1.7, 0);
      box(lamp, .12, .05, 1.21, 1.98*s, 1.72, 0);
      for (const z of [-1, 1]) {
        box(rubber, .54, .24, .48, 1.7*s, .12, z);
        mesh(root, bolt, steel, 1.98*s, 1.7, z);
      }
      for (let i = 0; i < 4; i++) box(dark, .54, .058, .06, 1.46*s, .55+i*.13, 1.195);
    }
    // Alternating cutters interleave along the two shafts. Their upper
    // edges move toward the centre, dragging the block into the nip.
    const profile = new THREE.Shape();
    for (let i = 0; i < 9; i++) {
      for (const [f, r] of [[0,.43],[.3,.59],[.58,.59],[.7,.43]]) {
        const a = (i+f)*Math.PI*2/9;
        profile[i || f ? 'lineTo' : 'moveTo'](Math.cos(a)*r, Math.sin(a)*r);
      }
    }
    profile.closePath();
    const tooth = new THREE.ExtrudeGeometry(profile, { depth: .158, bevelSegments: 1, bevelSize: .016, bevelThickness: .014 });
    tooth.translate(0, 0, -.079); tooth.rotateY(Math.PI/2);
    const axle = new THREE.CylinderGeometry(.365, .365, 3.64, 32);
    for (const sign of [-1, 1]) {
      const shaft = new THREE.Group(); root.add(shaft); rotors.push(shaft);
      shaft.position.set(0, 1.29, sign*.52);
      mesh(shaft, axle, iron, 0, 0, 0).rotation.z = Math.PI/2;
      for (let i = -4; i <= 4; i++) {
        const blade = mesh(shaft, tooth, steel, i*.4+sign*.1, 0, 0);
        blade.rotation.x = sign*i*.23;
      }
    }
    const stripes = canvasTex(512, 64, c => {
      c.fillStyle = '#ffc331'; c.fillRect(0, 0, 512, 64); c.fillStyle = '#282431';
      c.transform(1, 0, -.6, 1, 0, 0);
      for (let i = 0; i < 10; i++) c.fillRect(i*64, 0, 32, 64);
    });
    const caution = new THREE.MeshBasicMaterial({map: stripes});
    box(iron, 2.13, .61, .11, 0, .78, 1.21);
    box(caution, 1.93, .39, .12, 0, .78, 1.22);
    for (const s of [-1, 1]) box(caution, 3.58, .025, .16, 0, 1.565, s*1.17);
    // A row of chasing chevrons points from the waiting block to the teeth.
    const trail = new THREE.Group(); scene.add(trail);
    for (let i = -1; i <= 1; i++) {
      const mat = new THREE.MeshBasicMaterial({color:0xb75226, transparent:true, depthWrite:false});
      for (const s of [-1, 1]) {
        const m = mesh(trail, cube, mat, i*.4, 0, s*.14);
        m.scale.set(.115, .042, .44); m.rotation.y = -s*.73;
      }
      arrows.push(mat);
    }
    return { root, rotors, lamp, trail, arrows };
  }

  function layout() {
    const r = G.grinder, wide = camera.aspect > 1.14;
    r.wide = wide;
    r.bin = wide ? V3(19.1, 0, .6) : V3(22, 0, 3.1);
    r.mouth = wide ? V3(24.1, 1.78, 0) : V3(22, 1.78, -1.95);
    r.pick = r.bin.clone().add(V3(0, 3.15, .48));
    machine.root.position.copy(r.mouth).setY(0);
    const trail = machine.trail;
    trail.rotation.y = wide ? 0 : Math.PI/2;
    trail.position.lerpVectors(r.pick, r.mouth, wide ? .41 : .32);
    const points = [];
    for (const s of [-1, 1]) for (const z of [-1, 1]) {
      points.push(r.mouth.clone().add(V3(s*2.35, .3, z*1.55)), r.mouth.clone().setY(0).add(V3(s*2.35, 0, z*1.48)),
        r.pick.clone().add(V3(s*1.36, .5, z*1.28)), r.bin.clone().add(V3(s, 0, z*1.05)));
    }
    r.cam = fitCamera(points, (wide ? 47 : 57)*Math.PI/180, 30, camera.aspect, .065);
  }
  function poseBin(k) {
    const r = G.grinder;
    BIN.root.position.lerpVectors(V3(BIN.tgt.x, 0, BIN.tgt.z), r.bin, k);
    BIN.root.scale.setScalar(lerp(BIN.scale, .82, k));
    BIN.root.rotation.y = lerp(-Math.PI*.42, r.wide ? .78 : -1.04, k);
    BIN.lidPivot.rotation.x = lerp(-1.92*r.open, -2.32, k);
    BIN.pile.visible = k > .25 || r.open > .2;
  }
  function resize() {
    const r = G.grinder;
    cancel();
    layout();
    if (r.phase === 'enter') G.camTo = r.cam;
    else if (r.phase === 'exit') G.camTo = r.back();
    else { poseBin(1); setCam(r.cam); }
  }
  function phase(name) {
    const r = G.grinder;
    r.phase = name; r.t = 0;
    canvas.style.cursor = name === 'ready' ? 'grab' : name === 'held' ? 'grabbing' : '';
  }
  function start(resume) {
    if (!machine) machine = buildMachine();
    const previous = G.mode;
    const r = G.grinder = { previous, resume, open: BIN.open, total: size(), hum: 0,
      back: () => previous === 'title' ? G.camIntro : G.camGame };
    G.mode = 'grinder'; G.modeT = 0; BINS.grinding = true;
    document.body.classList.remove('cinema'); document.body.classList.add('grinding');
    gameText.bind($('#levelLabel'), 'grinder.title');
    machine.root.visible = true; machine.trail.visible = false;
    layout(); phase('enter'); camMove(r.cam, travel); SND.motor(true);
    controls(); updateCount(); say(); saveBin();
  }
  function next() {
    const r = G.grinder;
    if (!size()) {
      phase('done'); say('grinder.done'); SND.motor(false); return;
    }
    const p = r.p = BINS.items.length ? BINS.items[BINS.items.length - 1].p
      : binPieceFrom(BINS.overflow[BINS.overflow.length - 1]);
    r.scale = Math.min(.96, 2.04 / Math.max(p.w, p.h));
    p.sc = r.scale; p.look = r.mouth; p.tmpUntil = 0; setMood(p, 'beg');
    const m = p.m;
    scene.add(m.root); m.root.rotation.set(0, 0, 0);
    m.body.position.set(0, 0, 0); m.body.rotation.set(0, 0, 0); m.body.scale.setScalar(1);
    m.root.position.copy(r.bin).setY(2.15); m.root.scale.setScalar(.1);
    phase('rise'); SND.hop(p); say();
  }
  function consume() {
    const r = G.grinder, p = r.p;
    if (BINS.items.length) BINS.items.pop();
    else BINS.overflow.pop();
    disposeModel(p); p.state = 'gone'; r.p = null;
    BINS.grinding = size() > 0;
    binRestack(); saveBin(); updateCount(); next();
  }
  function finish() {
    const r = G.grinder;
    machine.root.visible = machine.trail.visible = false;
    BIN.open = BIN.openV = G.sensorHold = G.lidPrevTarget = 0; BIN.lidPivot.rotation.x = 0; BIN.pile.visible = false;
    document.body.classList.remove('grinding');
    G.grinder = null; G.mode = r.previous; G.modeT = 0;
    displayLevelLabels(G.level);
    controls(); updateCount(); say();
    if (r.resume) r.resume();
  }

  // Aim in screen space so releasing over the teeth works at any camera
  // angle. A short, fast throw may finish its journey after release.
  function aimed(x, y) {
    const { mouth } = G.grinder;
    const point = planeHit(x, y, mouth.y);
    return !!point && Math.abs(point.x - mouth.x) < 2.22 && Math.abs(point.z - mouth.z) < 1.52;
  }
  function down(e) {
    const r = G.grinder;
    if (!r || G.paused || r.phase !== 'ready' || e.button > 0) return;
    const { clientX: x, clientY: y } = e, root = r.p.m.root;
    const on = planeHit(x, y, r.pick.y);
    if (!on || Math.abs(on.x - root.position.x) > Math.max(.55, r.p.w*r.scale*.5+.32) ||
      Math.abs(on.z - root.position.z) > Math.max(.66, r.p.h*r.scale*.5+.5)) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    r.hold = { id: e.pointerId, x, y, t: e.timeStamp, vx: 0, vy: 0, offset: root.position.clone().sub(on) };
    phase('held'); SND.lift(r.p); setMood(r.p, 'scared');
    if (r.p.hasFace) SND.gasp(r.p);
  }
  function move(e) {
    const r = G.grinder, h = r?.hold;
    if (!h || e.pointerId !== h.id) return;
    const { clientX: x, clientY: y } = e;
    const hit = planeHit(x, y, r.pick.y);
    if (!hit) return;
    const dt = Math.max(8, e.timeStamp - h.t);
    if (x !== h.x || y !== h.y || dt > 85) {
      h.vx = (x - h.x)/dt; h.vy = (y - h.y)/dt;
      h.x = x; h.y = y; h.t = e.timeStamp;
    }
    r.p.m.root.position.copy(hit).add(h.offset);
    r.over = aimed(x, y);
  }
  function release(hit, silent) {
    const r = G.grinder, h = r.hold;
    r.hold = null; r.over = false;
    try { canvas.releasePointerCapture(h.id); } catch {}
    r.from = r.p.m.root.position.clone();
    phase(hit ? 'fly' : 'return');
    if (hit) {
      SND.whoosh(); setMood(r.p, 'fall');
      if (r.p.hasFace) SND.yelp(r.p, 1);
    } else if (!silent) { say('grinder.miss', true, 1.6); SND.nope(); }
  }
  function cancel(e) {
    const h = G.grinder?.hold;
    if (h && (!e || e.pointerId === h.id)) release(false, true);
  }
  function up(e) {
    const r = G.grinder, h = r?.hold;
    if (!h || e.pointerId !== h.id) return;
    move(e);
    const goal = screenOf(r.mouth), speed2 = h.vx*h.vx + h.vy*h.vy;
    const ms = speed2 > .16 ? clamp(((goal.x-h.x)*h.vx + (goal.y-h.y)*h.vy)/speed2, 0, 210) : 0;
    release(r.over || aimed(h.x + ms*h.vx, h.y + ms*h.vy), false);
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);

  function chips(r) {
    for (let i = 0; i < 9; i++) {
      const at = r.mouth.clone().add(V3(rand(-.67,.67), .04, rand(-.1,.1)));
      spawn(i ? 'blob' : 'spark', at, V3(rand(-3,3), rand(2,5), rand(-2.6,2.6)),
        rand(.32,.62), rand(.07,.22), {color:i ? PALETTE[r.p.color] : 0xffe99b, g:12, spin:rand(-9,9)});
    }
  }
  function update(dt) {
    const r = G.grinder, p = r.p;
    r.t += dt;
    const t = r.t, grinding = r.phase === 'bite', ending = r.phase === 'done' || r.phase === 'exit';
    const speed = ending ? 0 : grinding ? 6 : 2.7; // radians per second
    machine.rotors[0].rotation.x += dt*speed;
    machine.rotors[1].rotation.x -= dt*speed;
    machine.root.position.x = r.mouth.x + (grinding ? .026*Math.sin(t*98) : 0);
    machine.lamp.color.setHex(ending || r.over ? 0x59ff95 : grinding ? 0xff5431 : 0xffe867);
    machine.trail.visible = r.phase === 'ready' || r.phase === 'held';
    machine.arrows.forEach((mat,i) => mat.opacity = .57+.41*Math.cos(G.time*7-i*1.4));
    if (!ending && (r.hum -= dt) <= 0) { SND.grind(grinding); r.hum = grinding ? .11 : .32; }
    if (r.phase === 'enter') {
      poseBin(smooth(t/travel));
      if (t >= travel) next();
      return;
    }
    if (r.phase === 'done') {
      if (t > .68) { phase('exit'); r.open = 0; camMove(r.back(), travel); }
      return;
    }
    if (r.phase === 'exit') {
      poseBin(1-smooth(t/travel));
      if (t >= travel) finish();
      return;
    }
    const { root, body } = p.m, held = r.phase === 'held';
    const idle = r.phase === 'ready';
    if (r.phase === 'rise') {
      const k = clamp(t/.4);
      root.position.lerpVectors(r.bin.clone().setY(2.12), r.pick, smooth(k));
      root.position.y += .35*Math.sin(k*Math.PI);
      root.scale.setScalar(r.scale*lerp(.25,1,smooth(k)));
      if (k === 1) phase('ready');
    } else if (idle) {
      root.position.copy(r.pick); root.position.y += .07*Math.sin(G.time*4);
    } else if (r.phase === 'fly' || r.phase === 'return') {
      const hit = r.phase === 'fly', k = clamp(t/(hit ? .32 : .36));
      root.position.lerpVectors(r.from, hit ? r.mouth : r.pick, k);
      root.position.y += 4*k*(1-k)*(hit ? .62 : .36);
      root.rotation.y = (hit ? .52 : .24)*Math.sin(k*Math.PI);
      if (k === 1) {
        if (hit) {
          phase('bite'); r.hum = 0; r.burst = 0; setMood(p, 'agony'); SND.crunch(1);
        } else { phase('ready'); setMood(p, 'beg'); }
      }
    } else if (grinding) {
      const k = clamp(t/.58);
      root.position.y = r.mouth.y + .055*Math.sin(t*76) - .62*k;
      root.scale.set(r.scale*(1-k*k), r.scale*(1-.7*k), r.scale*(1-k));
      if (t >= r.burst) { chips(r); r.burst += .1; }
      if (k === 1) { consume(); return; }
    }
    body.rotation.z = Math.sin(G.time*(idle ? 5 : 31))*(idle ? .055 : .1);
    body.rotation.x = idle ? .09 : 0;
    if (p.hasFace) {
      poseArms(p, held || grinding ? 'flail' : 'beg', dt);
      poseLegs(p, 'kick', dt); updateFace(p, dt);
    }
  }
  return { start, update, cancel, resize, updateGauge, full, size };
}
