// 程式繪製的室內巨蛋（造型參考東京巨蛋：白色膜屋頂、環狀雙層看台、外野牆）。不含任何商標或廣告。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export function buildDome({ stadium, ground, scene, renderer, dl, BG, camera, homeDirt, mound, plate, score }) {
  while (stadium.children.length) stadium.remove(stadium.children[0]);
  const CZ = -58; // 巨蛋中心（本壘在原點，中外野朝 -z）
  const se = (th, a, n = 4) => a / Math.pow(Math.pow(Math.abs(Math.cos(th)), n) + Math.pow(Math.abs(Math.sin(th)), n), 1 / n);
  const ring = (th, a) => { const r = se(th, a); return [Math.cos(th) * r, CZ + Math.sin(th) * r]; };
  const S = 240;

  // 地面：人工草皮，範圍蓋到外野看台
  ground.scale.set(2, 2, 1); ground.position.z = -60; ground.material.color.set('#2b6e3d'); ground.receiveShadow = true;
  for (const m of [homeDirt, mound, plate]) if (m) m.receiveShadow = true;

  const canvasTex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const seatTex = canvasTex(256, 256, (g) => { g.fillStyle = '#2a5ba6'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) { g.fillStyle = '#173a73'; g.fillRect(0, y + 11, 256, 5); }
    g.fillStyle = '#9aa3b2'; g.fillRect(0, 0, 8, 256); }, true);
  const seatMat = new THREE.MeshLambertMaterial({ map: seatTex, side: THREE.DoubleSide });
  const grey = new THREE.MeshLambertMaterial({ color: '#59606b', side: THREE.DoubleSide });

  function strip(build, mat) { const pos = [], uv = [], idx = []; build(pos, uv);
    for (let i = 0; i < S; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); stadium.add(m); return m; }
  const tier = (a0, a1, h0, h1, rows, cols, mat = seatMat) => { strip((pos, uv) => { for (let i = 0; i <= S; i++) { const th = i / S * Math.PI * 2;
    const [x0, z0] = ring(th, a0), [x1, z1] = ring(th, a1); pos.push(x0, h0, z0, x1, h1, z1); uv.push(i / S * cols, 0, i / S * cols, rows); } }, mat);
    return { a0, a1, h0, h1 }; };
  const band = (a, h0, h1, mat, rep = 40) => strip((pos, uv) => { for (let i = 0; i <= S; i++) { const th = i / S * Math.PI * 2, [x, z] = ring(th, a);
    pos.push(x, h0, z, x, h1, z); uv.push(i / S * rep, 0, i / S * rep, 1); } }, mat);

  // 看台：下層 76→106 m、上層 110→128 m
  const T1 = tier(76, 106, 1.6, 16, 26, 180), T2 = tier(110, 128, 19, 34, 16, 200);
  tier(106, 110, 16, 16, 1, 1, grey); tier(108, 110, 19, 19, 1, 1, grey);
  band(76, 0, 1.6, new THREE.MeshLambertMaterial({ color: '#123a66', side: THREE.DoubleSide }));
  const panel = canvasTex(512, 32, (g) => { const cols = ['#16324f', '#1f4d7a', '#e9eef5', '#24539a', '#2a3442', '#3d6fb5']; for (let x = 0; x < 512; x += 64) { g.fillStyle = cols[(x / 64) % cols.length]; g.fillRect(x, 0, 62, 32); } }, true);
  band(108, 16, 19, new THREE.MeshLambertMaterial({ map: panel, emissive: '#ffffff', emissiveMap: panel, emissiveIntensity: 0.4, side: THREE.DoubleSide }));
  band(128, 34, 38, new THREE.MeshLambertMaterial({ color: '#141c29', side: THREE.DoubleSide }));

  // 屋頂：白色膜結構，邊緣接在 128 m、38 m 高，中央約 58 m
  const A = 128, BASE = 38, RISE = 20, roofH = (s) => BASE + RISE * Math.sqrt(Math.max(0, 1 - s * s));
  const sOf = (x, z) => Math.pow(Math.pow(Math.abs(x) / A, 4) + Math.pow(Math.abs(z) / A, 4), 1 / 4);
  {
    const N = 96, pos = [], uv = [], idx = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      let x = (i / N * 2 - 1) * A * 1.05, z = (j / N * 2 - 1) * A * 1.05, s = sOf(x, z);
      if (s > 1) { x /= s; z /= s; s = 1; }
      pos.push(x, roofH(s), CZ + z); uv.push(x / A * 6, z / A * 6);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const tex = canvasTex(256, 256, (c) => { c.fillStyle = '#efece4'; c.fillRect(0, 0, 256, 256); c.strokeStyle = 'rgba(120,112,98,.35)'; c.lineWidth = 2;
      for (let k = 0; k <= 256; k += 64) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 256); c.moveTo(0, k); c.lineTo(256, k); c.stroke(); } }, true);
    stadium.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, emissive: '#5a564c', side: THREE.DoubleSide })));
    // 斜向鋼索（菱形格紋）
    const L = [];
    for (const dir of [1, -1]) for (let o = -1.5 * A; o <= 1.5 * A; o += 16) {
      let prev = null;
      for (let t = -1.6 * A; t <= 1.6 * A; t += 3) {
        const x = t, z = dir * (o - t), s = sOf(x, z);
        const p = s <= 1 ? [x, roofH(s) - 0.15, CZ + z] : null;
        if (p && prev) L.push(...prev, ...p); prev = p;
      }
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
    stadium.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#a8a294' })));
    // 屋頂燈
    const lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 0.9, 0.4, 12), new THREE.MeshBasicMaterial({ color: '#fffaf0' }), 72);
    const m4 = new THREE.Matrix4(); let n = 0;
    for (const [s, cnt] of [[0.55, 24], [0.82, 48]]) for (let k = 0; k < cnt; k++) {
      const th = k / cnt * Math.PI * 2, [x, z] = ring(th, A * s); m4.makeTranslation(x, roofH(s) - 0.4, z); lamps.setMatrixAt(n++, m4);
    }
    stadium.add(lamps);
  }

  // 外野牆（全壘打距離：兩側 100 m、中外野 122 m）與界外標竿
  {
    const pts = []; for (let i = 0; i <= S; i++) { const f = -Math.PI / 4 + i / S * Math.PI / 2, r = 100 + 22 * Math.cos(2 * f); pts.push([r * Math.sin(f), -r * Math.cos(f)]); }
    const mk = (h0, h1, color) => strip((pos, uv) => { for (const [x, z] of pts) { pos.push(x, h0, z, x, h1, z); uv.push(0, 0, 0, 1); } }, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
    mk(0, 4, '#1d4e89'); mk(4, 4.25, '#ffd23c');
    for (const s of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 26, 8), new THREE.MeshLambertMaterial({ color: '#ffd23c' })); pole.position.set(s * 70.7, 13, -70.7); stadium.add(pole); }
  }
  // 本壘後方擋球網
  { const net = new THREE.Mesh(new THREE.PlaneGeometry(36, 7), new THREE.MeshBasicMaterial({ color: '#c8d3df', transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
    net.position.set(0, 5.1, 17.4); net.userData.keep = true; stadium.add(net); }

  // 中外野大螢幕（比分）
  {
    const tex = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#05080d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2b3a52'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#ffd23c'; g.font = 'bold 120px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(score || '', w / 2, h / 2 + 6); });
    const sb = new THREE.Mesh(new THREE.PlaneGeometry(44, 11), new THREE.MeshBasicMaterial({ map: tex }));
    sb.position.set(0, 22.6, -162.85); sb.userData.keep = true; stadium.add(sb);
    const back = new THREE.Mesh(new THREE.BoxGeometry(46, 12.5, 1.2), new THREE.MeshLambertMaterial({ color: '#141c29' })); back.position.set(0, 22.6, -163.7); stadium.add(back);
  }

  // 觀眾：約 8000 人，坐在看台上、面向球場
  {
    const spots = [];
    for (const [T, n, rows] of [[T1, 5600, 28], [T2, 2600, 16]]) for (let k = 0; k < n; k++) {
      const th = Math.random() * Math.PI * 2, i = Math.floor(Math.random() * rows), a = T.a0 + (i + 0.55) * (T.a1 - T.a0) / rows, [x, z] = ring(th, a);
      if (Math.abs(x) < 24 && z < -150) continue; // 大螢幕前不放人
      if ((th * 180 / Math.PI) % 9 < 0.9) continue; // 走道不放人
      spots.push([x, T.h0 + i * (T.h1 - T.h0) / rows, z]);
    }
    const PAL = ['#f2f2ec', '#0f5a36', '#ffcd00', '#0b3d91', '#e03a3e', '#1d1d1d', '#8a96a8', '#c9d3df', '#3b5bdb', '#ff8a3d'];
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.7, 0.34), new THREE.MeshLambertMaterial(), spots.length);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 6, 5), new THREE.MeshLambertMaterial({ color: '#c99a76' }), spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    spots.forEach(([x, y, z], i) => { q.setFromAxisAngle(up, Math.atan2(0 - x, -45 - z)); const s = 0.9 + Math.random() * 0.2; sc.setScalar(s);
      m.compose(p.set(x, y + 0.35 * s, z), q, sc); body.setMatrixAt(i, m); body.setColorAt(i, col.set(PAL[(Math.random() * PAL.length) | 0]));
      m.compose(p.set(x, y + 0.84 * s, z), q, sc); head.setMatrixAt(i, m); });
    body.instanceColor.needsUpdate = true; body.userData.keep = head.userData.keep = true; stadium.add(body, head);
  }

  // 室內照明：屋頂主光（產生陰影）＋補光
  scene.add(new THREE.HemisphereLight('#fff8ee', '#3c4a3e', 0.7));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  dl.position.set(3, 34, 2); dl.target.position.set(0, 0, -9); scene.add(dl.target); dl.intensity = 1.5;
  dl.castShadow = true; dl.shadow.mapSize.set(2048, 2048); dl.shadow.bias = -0.0004;
  Object.assign(dl.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 5, far: 70 }); dl.shadow.camera.updateProjectionMatrix();
  BG.set('#1b1e24'); scene.background = BG; scene.fog = new THREE.Fog('#1b1e24', 170, 520);
  camera.far = 700; camera.updateProjectionMatrix();
}

// 室內環境光（HDRI），只影響 PBR 材質（屋頂、球員）
export async function loadEnv(renderer, scene, url) {
  const tex = await new THREE.TextureLoader().loadAsync(url); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(tex).texture; tex.dispose(); pm.dispose();
}

// Blender 建模並烘焙光影的巨蛋（dome/ 資料夾）：載入成功後取代程式繪製的結構與地面
export async function loadBakedDome({ stadium, ground, homeDirt, mound, envGroup, scene }) {
  const j = await (await fetch('dome/dome.json')).json();
  const s = atob(j.glb), buf = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) buf[i] = s.charCodeAt(i);
  const tl = new THREE.TextureLoader();
  const tex = (u) => tl.loadAsync(u).then((t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
  const draco = new DRACOLoader().setDecoderPath('dome/draco/').setDecoderConfig({ type: 'wasm' });
  const [gltf, lmS, lmO, lmI, alO, alI, lmR, alR] = await Promise.all([new GLTFLoader().setDRACOLoader(draco).parseAsync(buf.buffer, ''),
    tex('dome/lm_struct.jpg'), tex('dome/lm_fout.jpg'), tex('dome/lm_fin.jpg'), tex('dome/field_out.jpg'), tex('dome/field_in.jpg'), tex('dome/lm_roof.jpg'), tex('dome/roof.jpg')]);
  const K = 1.6 * Math.PI; // 光照貼圖存的是「內野亮度 × 1.6」為 1 的值
  gltf.scene.traverse((m) => {
    if (!m.isMesh) return;
    const n = (m.name + ' ' + (m.parent && m.parent.name)).toLowerCase();
    if (n.includes('field_in')) { m.material = new THREE.MeshBasicMaterial({ map: alI, lightMap: lmI, lightMapIntensity: K, polygonOffset: true, polygonOffsetFactor: -1 }); m.renderOrder = 1; }
    else if (n.includes('roof')) m.material = new THREE.MeshBasicMaterial({ map: alR, lightMap: lmR, lightMapIntensity: K, side: THREE.DoubleSide });
    else if (n.includes('field_out')) m.material = new THREE.MeshBasicMaterial({ map: alO, lightMap: lmO, lightMapIntensity: K });
    else m.material = new THREE.MeshBasicMaterial({ vertexColors: true, lightMap: lmS, lightMapIntensity: K, side: THREE.DoubleSide });
  });
  stadium.children.forEach((o) => { if (!o.userData.keep) o.visible = false; });
  envGroup.children.forEach((o) => { if (o.isLineSegments || o === ground || o === homeDirt) o.visible = false; });
  if (mound) mound.material = new THREE.MeshLambertMaterial({ color: '#9a5a3a' });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.35 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, 0.008, -9); shadow.receiveShadow = true; stadium.add(shadow); shadow.userData.keep = true;
  gltf.scene.userData.baked = true; stadium.add(gltf.scene); gltf.scene.userData.keep = true;
  return gltf.scene;
}
