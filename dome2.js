// 東京巨蛋 v2（Blender 建模＋烘焙光影）：場館、計分大螢幕、觀眾
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const B = 'dome2/';
const tl = new THREE.TextureLoader();
const SRGB = THREE.SRGBColorSpace;
function tex(u, o = {}) {
  return tl.loadAsync(B + u).then((t) => { t.flipY = false; t.colorSpace = o.linear ? THREE.NoColorSpace : SRGB; t.anisotropy = 8; delete o.linear; Object.assign(t, o); return t; });
}
const b64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };

/* ---------------- 計分大螢幕（畫布貼圖） ---------------- */
const SW = 6144, SH = 412;
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif';
const MONO = '"Consolas","DejaVu Sans Mono","Menlo",monospace';
function makeScreen() {
  const c = document.createElement('canvas'); c.width = SW; c.height = SH;
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = SRGB; t.anisotropy = 16;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  const g = c.getContext('2d');
  const txt = (s, x, y, size, col, align = 'center', font = FONT, w = 'bold') => {
    g.font = `${w} ${size}px ${font}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const dots = (x, y, n, on, col, r, gap) => { for (let j = 0; j < n; j++) { g.beginPath(); g.arc(x + j * gap, y, r, 0, Math.PI * 2); g.fillStyle = j < on ? col : '#2d323a'; g.fill(); } };
  const ad = (x0, x1, bg, fg, zh, en) => { g.fillStyle = bg; g.fillRect(x0, 0, x1 - x0, SH); txt(zh, (x0 + x1) / 2, 160, 96, fg, 'center', FONT, '900'); txt(en, (x0 + x1) / 2, 300, 52, fg); };
  function full(s) {   // 桌面版：廣告｜逐局比分｜球數｜投球資訊｜廣告
    g.fillStyle = '#06080c'; g.fillRect(0, 0, SW, SH);
    ad(0, 920, '#1640aa', '#ffffff', '嵐山運動', 'ARASHI SPORTS'); ad(SW - 920, SW, '#ebeef2', '#c81e2d', '喵點便利商店', 'MEOW POINT 24H');
    const x0 = 980, x1 = 3900, cw = (x1 - x0 - 300) / 12;
    g.strokeStyle = '#46505f'; g.lineWidth = 4; g.strokeRect(x0, 12, x1 - x0, SH - 24);
    txt(`${s.inning}${s.top ? '回表' : '回裏'}`, x0 + 150, 60, 48, '#ffffff');
    const cols = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'R', 'H', 'E'];
    cols.forEach((k, i) => txt(k, x0 + 300 + cw * (i + 0.5), 60, 50, i >= 9 ? '#ffd63c' : '#c8c8c8', 'center', MONO));
    [[s.away, s.line.away, s.R.away, s.H.away, s.E.away, '#5aa0ff'], [s.home, s.line.home, s.R.home, s.H.home, s.E.home, '#50dc8c']].forEach(([t, line, r, h, e, col], row) => {
      const y = 165 + row * 95; txt(t, x0 + 150, y, 64, col, 'center', MONO);
      for (let i = 0; i < 9; i++) txt(line[i] ?? '', x0 + 300 + cw * (i + 0.5), y, 64, '#ffffff', 'center', MONO);
      [r, h, e].forEach((v, k) => txt(String(v), x0 + 300 + cw * (9 + k + 0.5), y, 64, '#ffffff', 'center', MONO));
    });
    txt(`${s.batting}進攻`, x0 + 300, 350, 40, '#b9cbe6', 'left');
    // 球數
    const bx = 4000; g.strokeRect(bx, 12, 1180, SH - 24);
    [['B', 3, s.b, '#3cdc5a'], ['S', 2, s.s, '#fac828'], ['O', 2, s.o, '#f03c3c']].forEach(([l, n, on, col], k) => {
      const y = 85 + k * 120; txt(l, bx + 80, y, 90, '#e6e6e6', 'center', MONO); dots(bx + 220, y, n, on, col, 42, 120); });
    txt(s.pitcher, bx + 790, 90, 56, '#ffffff'); txt(`${s.speed} km/h`, bx + 790, 215, 96, '#ffffff', 'center', MONO);
    txt(`${s.typeName}`, bx + 790, 335, 60, s.typeColor);
  }
  function big(s) {    // VR 版：只放頭盔裡讀得到的大字
    g.fillStyle = '#06080c'; g.fillRect(0, 0, SW, SH);
    g.strokeStyle = '#3c424e'; g.lineWidth = 6; [1000, 2900, 4200, 5300].forEach((x) => { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, SH - 30); g.stroke(); });
    txt(`${s.inning}${s.top ? '表' : '裏'}`, 500, SH / 2, 300, '#ffffff', 'center', FONT, '900');
    [[s.away, s.R.away, '#5aa0ff'], [s.home, s.R.home, '#50dc8c']].forEach(([t, r, col], i) => {
      const x = 1000 + 950 * i; txt(t, x + 250, SH / 2, 170, col, 'center', MONO); txt(String(r), x + 720, SH / 2, 330, '#ffffff', 'center', MONO); });
    [['B', 3, s.b, '#3cdc5a'], ['S', 2, s.s, '#fac828'], ['O', 2, s.o, '#f03c3c']].forEach(([l, n, on, col], k) => {
      const y = 75 + k * 130; txt(l, 3030, y, 120, '#e6e6e6', 'center', MONO); dots(3245, y, n, on, col, 55, 175); });
    txt(String(s.speed), 4750, 185, 300, '#ffffff', 'center', MONO); txt('km/h', 4750, 360, 90, '#b4bed0', 'center', MONO);
    txt(s.type, 5720, 170, 260, s.typeColor, 'center', MONO); txt(s.typeShort, 5720, 355, 100, '#c8d2e1');
  }
  let last = '';
  return {
    texture: t,
    update(state, mode) {   // mode：'full' 或 'big'
      const key = mode + JSON.stringify(state); if (key === last) return; last = key;
      (mode === 'big' ? big : full)(state); t.needsUpdate = true;
    },
  };
}

/* ---------------- 觀眾 ---------------- */
async function makeCrowd(eye) {
  const [seat, fig, cShirt, cRest] = await Promise.all([fetch(B + 'crowd_seats.json').then((r) => r.json()), fetch(B + 'crowd_fig.json').then((r) => r.json()),
    tex('card_shirt.png', { flipY: true }), tex('card_rest.png', { flipY: true })]);
  const N = seat.count;
  const pos = new Float32Array(b64(seat.pos_f32)), yaw = new Float32Array(b64(seat.yaw_f32));
  const order = new Uint16Array(b64(seat.order_u16)), shirt = new Uint8Array(b64(seat.shirt_u8)), light = new Uint8Array(b64(seat.light_u8));
  const pal = seat.palette.map((h) => new THREE.Color(h));
  // 依離主視角的距離分近／遠，各自依入座順序排序（setFill 只要改 count）
  const ids = [...Array(N).keys()], d2 = (i) => (pos[3 * i] - eye.x) ** 2 + (pos[3 * i + 2] - eye.y) ** 2 + (-pos[3 * i + 1] - eye.z) ** 2;
  ids.sort((a, b) => d2(a) - d2(b));
  const NEAR = Math.min(2000, N), near = ids.slice(0, NEAR).sort((a, b) => order[a] - order[b]), far = ids.slice(NEAR).sort((a, b) => order[a] - order[b]);
  const geom = (p, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const c = new Float32Array(col.length); const tmp = new THREE.Color(); for (let i = 0; i < col.length; i += 3) { tmp.setRGB(col[i], col[i + 1], col[i + 2], SRGB); c[i] = tmp.r; c[i + 1] = tmp.g; c[i + 2] = tmp.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const card = new THREE.PlaneGeometry(0.7, 1.4).translate(0, 0.68, 0).rotateY(Math.PI);
  const mk = (g, mat, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.matrixAutoUpdate = false; return m; };
  const nearShirt = mk(geom(fig.shirt.pos, fig.shirt.col), new THREE.MeshBasicMaterial({ vertexColors: true }), NEAR);
  const nearRest = mk(geom(fig.rest.pos, fig.rest.col), new THREE.MeshBasicMaterial({ vertexColors: true }), NEAR);
  const farShirt = mk(card, new THREE.MeshBasicMaterial({ map: cShirt, alphaTest: 0.5 }), far.length);
  const farRest = mk(card, new THREE.MeshBasicMaterial({ map: cRest, alphaTest: 0.5 }), far.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), c = new THREE.Color();
  const put = (list, a, b) => list.forEach((i, k) => {
    const sc = 0.94 + ((i * 2654435761) % 1000) / 1000 * 0.12; s3.set(sc, sc, sc);
    q.setFromAxisAngle(up, yaw[i] - Math.PI / 2); m4.compose(p3.set(pos[3 * i], pos[3 * i + 2], -pos[3 * i + 1]), q, s3);
    a.setMatrixAt(k, m4); b.setMatrixAt(k, m4);
    const L = light[i] / 100; c.copy(pal[shirt[i]]).multiplyScalar(L); a.setColorAt(k, c); c.setRGB(L, L, L); b.setColorAt(k, c); });
  put(near, nearShirt, nearRest); put(far, farShirt, farRest);
  const group = new THREE.Group(); group.name = 'crowd'; group.add(nearShirt, nearRest, farShirt, farRest);
  const nOrd = near.map((i) => order[i] / 65535), fOrd = far.map((i) => order[i] / 65535);
  const upper = (arr, f) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < f) lo = m + 1; else hi = m; } return lo; };
  return {
    group, count: N,
    setFill(f) { const a = upper(nOrd, f), b = upper(fOrd, f); nearShirt.count = nearRest.count = a; farShirt.count = farRest.count = b; group.visible = a + b > 0; return a + b; },
  };
}

/* ---------------- 場館 ---------------- */
export async function loadDomeV2({ scene, stadium, envGroup, ground, homeDirt, mound, camera }) {
  const draco = new DRACOLoader().setDecoderPath('dome/draco/').setDecoderConfig({ type: 'wasm' });
  const j = await (await fetch(B + 'dome2.json')).json();
  const groups = ['LM_Field', 'LM_Stands', 'LM_Roof', 'LM_Rim', 'LM_Props'];
  const [gltf, ...lms] = await Promise.all([new GLTFLoader().setDRACOLoader(draco).parseAsync(b64(j.glb), ''), ...groups.map((g) => tex(g + '.jpg', { channel: 1 }))]);
  const LM = Object.fromEntries(groups.map((g, i) => [g, new THREE.MeshBasicMaterial({ map: lms[i] })]));
  LM.LM_Roof.side = THREE.DoubleSide;
  const ads = {}; const adMat = (f, o = {}) => (ads[f] ??= tex(f).then((t) => new THREE.MeshBasicMaterial({ map: t, ...o })));
  const white = new THREE.MeshBasicMaterial({ color: '#f4f6ff' }), dark = new THREE.MeshBasicMaterial({ color: '#25272b' });
  const green = new THREE.MeshBasicMaterial({ color: '#4cf08a' });
  const screen = makeScreen(); const screenMat = new THREE.MeshBasicMaterial({ map: screen.texture });
  const netA = await tex('net_op.jpg', { linear: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); netA.repeat.set(1 / 0.6, 1 / 0.6);
  const net = new THREE.MeshBasicMaterial({ color: '#101010', alphaMap: netA, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  const led = await tex('ads_led.jpg', { wrapS: THREE.RepeatWrapping });
  const jobs = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((m) => {
    if (!m.isMesh) return;
    const node = m.userData.lightmap_group !== undefined || !m.parent || m.parent === gltf.scene ? m : m.parent;
    const name = node.name || m.name, grp = node.userData.lightmap_group || m.userData.lightmap_group, mat = m.material && m.material.name;
    let r = null;
    if (name.startsWith('SM_AdDecal_Turf')) jobs.push(adMat(name.endsWith('1B') ? 'turf_1B.png' : 'turf_3B.png', { transparent: true, depthWrite: false, color: '#d8dcd8', polygonOffset: true, polygonOffsetFactor: -2 }).then((x) => { m.material = x; m.renderOrder = 2; }));
    else if (name.startsWith('SM_AdDecal_Rim')) jobs.push(adMat(`rim_${String(+name.slice(-2) % 10).padStart(2, '0')}.jpg`).then((x) => { m.material = x; }));
    else if (name.startsWith('SM_AdDecal_Side')) jobs.push(adMat(name.endsWith('L') ? 'side_L.jpg' : 'side_R.jpg').then((x) => { m.material = x; }));
    else if (name.startsWith('SM_AdDecal_Booth')) jobs.push(adMat('booth.jpg').then((x) => { m.material = x; }));
    else if (name === 'SM_BigScreen') r = screenMat;
    else if (name === 'SM_LEDBand') r = new THREE.MeshBasicMaterial({ map: led });
    else if (name === 'SM_Sign_TokyoDome') r = green;
    else if (name === 'SM_Roof_Fixtures') r = white;
    else if (name.startsWith('SM_LightBank')) r = mat === 'MAT_FloodLight' ? white : dark;
    else if (name === 'SM_Backstop_Net') { r = net; m.renderOrder = 3; }
    else if (grp && LM[grp]) r = LM[grp];
    else m.visible = false;
    if (r) m.material = r;
  });
  await Promise.all(jobs);
  // 合併同材質的靜態網格，減少繪製次數（VR 每幀要畫兩次）
  const byMat = new Map();   // 依「材質＋頂點屬性組合」分組，屬性不同的不能合併
  gltf.scene.traverse((m) => { if (m.isMesh && m.visible && m.material !== screenMat && m.material !== net && m.renderOrder === 0) {
    const k = m.material.uuid + '|' + Object.keys(m.geometry.attributes).sort().join() + '|' + !!m.geometry.index;
    (byMat.get(k) || byMat.set(k, []).get(k)).push(m); } });
  const merged = new THREE.Group(); merged.name = 'dome2';
  for (const [, list] of byMat) {
    const mat = list[0].material;
    if (list.length > 1) {
      const g = mergeGeometries(list.map((m) => m.geometry.clone().applyMatrix4(m.matrixWorld)), false);
      if (g) { const mm = new THREE.Mesh(g, mat); mm.matrixAutoUpdate = false; merged.add(mm); list.forEach((m) => { m.visible = false; m.geometry.dispose(); }); continue; }
    }
    list.forEach((m) => { m.matrixAutoUpdate = false; });
  }
  gltf.scene.add(merged);
  // 換掉舊的程式繪製巨蛋
  stadium.children.forEach((o) => { o.visible = false; });
  envGroup.children.forEach((o) => { if (o.isLineSegments || o === ground || o === homeDirt) o.visible = false; });
  if (mound) mound.material = new THREE.MeshLambertMaterial({ color: '#a8714f' });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.3 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, 0.02, -9); shadow.receiveShadow = true;
  stadium.add(gltf.scene, shadow);
  scene.fog = null; if (camera) { camera.far = Math.max(camera.far, 800); camera.updateProjectionMatrix(); }
  // 觀眾（主視角＝捕手後方）
  const crowd = await makeCrowd(new THREE.Vector3(0, 1.5, 1.6));
  stadium.add(crowd.group); crowd.setFill(1);
  return { root: gltf.scene, screen, crowd };
}

/* 計分板狀態：由逐球資料算出逐局得分、安打、失誤與目前球數 */
export function boardState(all, p, { TEAM, GAME, PITCHERS, ALLTYPES }) {
  const G = GAME.game, list = [...all].sort((a, b) => a.id - b.id);
  const half = (x) => x.inn * 2 + (x.top ? 0 : 1);
  const firstOf = new Map(); list.forEach((x) => { if (!firstOf.has(half(x))) firstOf.set(half(x), x); });
  const halves = [...firstOf.keys()].sort((a, b) => a - b);
  const cur = half(p), line = { away: [], home: [] }, R = { away: 0, home: 0 }, H = { away: 0, home: 0 }, E = { away: 0, home: 0 };
  const sc = (x, side) => (side === 'home' ? x.hs : x.as);
  halves.forEach((h, i) => {
    if (h > cur) return;
    const side = h % 2 === 0 ? 'away' : 'home', f = firstOf.get(h), inn = Math.floor(h / 2);
    const end = h === cur ? sc(p, side) : (i + 1 < halves.length ? sc(firstOf.get(halves[i + 1]), side) : Math.max(...list.map((x) => sc(x, side))));
    line[side][inn - 1] = String(Math.max(0, end - sc(f, side)));
  });
  R.away = p.as; R.home = p.hs;
  list.filter((x) => x.id < p.id).forEach((x) => {
    const side = x.top ? 'away' : 'home';
    if (['single', 'double', 'triple', 'home_run'].includes(x.ev)) H[side]++;
    if (x.ev === 'field_error') E[side === 'away' ? 'home' : 'away']++;
  });
  const t = ALLTYPES[p.type] || { name: p.type, color: '#ffffff' };
  return { inning: p.inn, top: !!p.top, away: G.away, home: G.home, batting: TEAM[p.top ? G.away : G.home], line, R, H, E,
    b: Math.min(3, p.b), s: Math.min(2, p.s), o: Math.min(2, p.o), speed: Math.round(p.speed), type: p.type, typeName: t.name,
    typeShort: t.name.length > 4 ? t.name.slice(0, 3) : t.name, typeColor: t.color, pitcher: PITCHERS[p.pitcher] || `#${p.pitcher}` };
}
