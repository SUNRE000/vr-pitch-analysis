// 球員：投手（投球動作，與重播出手時間同步）、打者（打擊預備／揮棒／短打）、捕手（蹲捕）
// 兩隊共用 Blender 製作的寫實球員（tpe/），依隊伍換身體、球衣、褲子、頭盔與配色；背號與名字依目前投手／打者即時繪製
// 寫實球員載入失敗時，退回 Mixamo 假人（依骨骼分區上色）
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// 2026 WBC 名單（MLB 球員 ID → [背號, 背後名字]）
export const TPE_ROSTER = {
  830717: ['00', 'J.H.HSU'], 806844: ['96', 'Y.L.SUN'], 696040: ['44', 'P.Y.CHEN'], 838359: ['19', 'Y.CHANG'], 838361: ['12', 'S.H.LIN'],
  624407: ['15', 'T.W.LIN'], 644374: ['18', 'Y.C.CHANG'], 644375: ['4', 'GILJEGILJAW'], 656413: ['17', 'FAIRCHILD'], 670076: ['27', 'C.C.LIN'],
  691907: ['1', 'T.C.CHENG'], 808992: ['98', 'C.W.CHEN'], 808993: ['24', 'C.H.CHEN'], 808997: ['90', 'K.Y.CHIANG'], 809006: ['39', 'N.T.WU'],
  830723: ['88', 'C.H.SUNG'], 830725: ['63', 'S.H.CHIANG'], 838360: ['77', 'A.K.LIN'], 839138: ['', 'C.Y.CHANG'],
};
export const AUS_ROSTER = {
  649144: ['8', 'A.WELLS'], 672552: ['37', "O'LOUGHLIN"], 626943: ['55', 'KENNEDY'],
  470491: ['23', 'KENNELLY'], 564434: ['9', 'PERKINS'], 664334: ['2', 'WHITEFIELD'], 673062: ['43', 'DALE'], 673064: ['10', 'A.HALL'],
  678521: ['34', 'BURKE'], 678534: ['52', 'WINGROVE'], 678554: ['16', 'MEAD'], 683953: ['64', 'BAZZANA'],
};
// 資料未記錄守備位置，預設捕手（可改）
export const TPE_CATCHER = 670076, AUS_CATCHER = 564434;

const DIR = 'tpe/';
const TEAMS = {
  TPE: { roster: TPE_ROSTER, catcher: TPE_CATCHER, fallback: 'TAIWAN', layout: 'jersey_layout.json',
    img: { jersey: 'jersey_base.jpg', helmet: 'helmet_base.jpg', cap: 'cap_base.jpg' }, pants: 'pants.jpg',
    num: '#C8202F', edge: '#FAFAF8', name: '#FAFAF8', nameEdge: null, body: 'TPE', piping: true, colors: {} },
  AUS: { roster: AUS_ROSTER, catcher: AUS_CATCHER, fallback: 'AUSTRALIA', layout: 'aus_layout.json',
    img: { jersey: 'aus_jersey_base.jpg', jerseyM: 'aus_jersey_base_m.jpg', helmet: 'aus_helmet_base.jpg', cap: 'aus_cap_base.jpg' }, pants: 'aus_pants.jpg',
    num: '#E4C880', edge: '#0E241E', name: '#E4C880', nameEdge: '#0E241E', body: 'AUS', piping: false,
    colors: { M_Undershirt: '#173E35', M_Belt: '#141414', M_Gloves: '#D9B43C', M_Gear: '#1F5A43' } },
};
const b64 = (s) => { const x = atob(s), u = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) u[i] = x.charCodeAt(i); return u.buffer; };
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/* ---------------- 寫實球員資產（兩隊共用一份模型） ---------------- */
async function loadAssets() {
  const draco = new DRACOLoader().setDecoderPath('dome/draco/').setDecoderConfig({ type: 'wasm' });
  const tl = new THREE.TextureLoader();
  const tex = async (f, srgb = true) => { const t = await tl.loadAsync(DIR + f); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; };
  const team = async (T) => {
    const [L, ...im] = await Promise.all([fetch(DIR + T.layout).then((r) => r.json()), ...Object.values(T.img).map((f) => loadImg(DIR + f))]);
    return { L, img: Object.fromEntries(Object.keys(T.img).map((k, i) => [k, im[i]])), pants: await tex(T.pants) };
  };
  const [j, font, logo, piping, jn, pn, tpe, aus] = await Promise.all([
    fetch(DIR + 'tpe_player.json').then((r) => r.json()), fetch(DIR + 'font.json').then((r) => r.json()), loadImg(DIR + 'logo_placeholder.png'),
    tex('piping.png'), tex('jersey_n.jpg', false), tex('pants_n.jpg', false), team(TEAMS.TPE), team(TEAMS.AUS)]);
  const ff = new FontFace('TPEJersey', `url(data:font/woff2;base64,${font.woff2})`); await ff.load(); document.fonts.add(ff);
  const gltf = await new GLTFLoader().setDRACOLoader(draco).parseAsync(b64(j.glb), '');
  return { gltf, logo, piping, jn, pn, team: { TPE: tpe, AUS: aus } };
}

// 一位球員：自己的球衣／頭盔／球帽畫布（背號、名字、鏡像各自不同）
function makePlayer(A, code, role) {
  const T = TEAMS[code], K = A.team[code], L = K.L;
  const o = SkeletonUtils.clone(A.gltf.scene);
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, g: c.getContext('2d'), t }; };
  const J = canvas(L.size[0], L.size[1]), Hm = canvas(1024, 512), Cp = canvas(1024, 512);
  const std = (o2) => new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...o2 });
  const M = {
    M_Jersey: std({ map: J.t, normalMap: A.jn, roughness: 0.8, side: THREE.DoubleSide }), M_Piping: std({ map: A.piping, side: THREE.DoubleSide }),
    M_Pants: std({ map: K.pants, normalMap: A.pn, roughness: 0.82, side: THREE.DoubleSide }), M_Helmet: std({ map: Hm.t, roughness: 0.22, metalness: 0.05 }),
    M_Cap: std({ map: Cp.t, roughness: 0.85 }), M_Skin: std({ vertexColors: true, roughness: 0.55 }), M_Eyes: std({ vertexColors: true, roughness: 0.1 }),
  };
  const mats = new Set();
  o.traverse((m) => {
    if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false;
    const n = m.material.name;
    if (!M[n]) { M[n] = std({ color: m.material.color.clone(), roughness: m.material.roughness ?? 0.6, side: THREE.DoubleSide }); if (T.colors[n]) M[n].color.set(T.colors[n]); }
    m.material = M[n]; mats.add(M[n]);
  });
  const other = code === 'TPE' ? 'AUS' : 'TPE';
  const show = new Set({ P: ['TPE_Cap', 'TPE_Glove'], B: ['TPE_Helmet', 'TPE_BatGloves'], C: ['TPE_Helmet', 'TPE_CatcherChest', 'TPE_CatcherShins', 'TPE_Mitt'] }[role]);
  const opt = ['TPE_Cap', 'TPE_Glove', 'TPE_Helmet', 'TPE_BatGloves', 'TPE_CatcherChest', 'TPE_CatcherShins', 'TPE_Mitt'];
  o.traverse((m) => {
    if (opt.includes(m.name)) m.visible = show.has(m.name);
    if ([`${other}_Body`, `${other}_Eyes`, `${other}_Collar`].includes(m.name)) m.visible = false;
    if (m.name === 'TPE_Piping' && !T.piping) m.visible = false;
  });

  let key = '', logo = A.logo;
  const text = (g, E, str, fill, stroke, sx, capR, mir) => {
    if (!str || !E) return; const fpx = E.h / capR;
    g.save(); g.translate(E.x, E.y); g.scale((mir ? -1 : 1) * (L.pxm[0] / L.pxm[1]) * sx * (E.sx || 1), 1);
    g.font = `${fpx}px TPEJersey`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const m = g.measureText(str), yb = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    if (stroke) { g.lineJoin = 'round'; g.lineWidth = 2 * 0.04 * fpx; g.strokeStyle = stroke; g.strokeText(str, 0, yb); }
    g.fillStyle = fill; g.fillText(str, 0, yb); g.restore();
  };
  const img = (g, E, im, mir) => { if (!E) return; g.save(); g.translate(E.x, E.y); g.scale(mir ? -1 : 1, 1); g.drawImage(im, -E.w / 2, -E.h / 2, E.w, E.h); g.restore(); };
  const dome = (D, base, E, mir) => { const { g, c } = D; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0, c.width, c.height);
    const s = E.size * c.width; img(g, { x: E.u * c.width, y: (1 - E.v) * c.height, w: s, h: s }, logo, mir); D.t.needsUpdate = true; };
  return {
    root: o, mats: [...mats], code,
    // 依球員 ID 與左右鏡像重畫球衣（只有內容改變才重畫）
    dress(id, mir) {
      const [num, name] = T.roster[id] || ['', T.fallback]; const k = `${num}|${name}|${mir}|${logo.src}`; if (k === key) return; key = k;
      const g = J.g; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(mir && K.img.jerseyM ? K.img.jerseyM : K.img.jersey, 0, 0, J.c.width, J.c.height);
      text(g, L.back_name, name, T.name, T.nameEdge, L.name_sx || 1.05, 0.81, mir);
      text(g, L.back_num, num, T.num, T.edge, 1, 0.837, mir);
      text(g, mir ? L.front_num_m : L.front_num, num, T.num, T.edge, 1, 0.837, mir);
      img(g, mir ? L.chest_logo_m : L.chest_logo, logo, mir); img(g, mir ? L.sleeve_logo_m : L.sleeve_logo, logo, mir);
      J.t.needsUpdate = true;
      dome(Hm, K.img.helmet, L.helmet_logo, mir); dome(Cp, K.img.cap, L.cap_logo, mir);
    },
    setLogo(im) { logo = im; key = ''; },
  };
}

export function initPlayers(ctx) {
  const { scene, FT, ZP, groundY, clamp } = ctx;
  const MX = { ready: false, rel: 2.05, lead: () => (MX.ready ? 1.6 : 0),
    place() {}, setPitch() {}, colors() {}, batter() {}, sync() {}, tick() {}, setLogo() {}, batAt() {} };
  const SWING = new Set(['swinging_strike', 'swinging_strike_blocked', 'foul', 'foul_tip', 'hit_into_play', 'foul_bunt', 'missed_bunt', 'bunt_foul_tip']);
  const swingKind = (p) => !p || !SWING.has(p.desc) ? null : (/bunt/.test(p.desc) || /bunt/i.test(p.des || '') ? 'bunt' : 'swing');
  const CONTACT = { swing: 1.20, bunt: 1.35 }; // 擊球瞬間在動作檔中的時間（秒；由揮棒時雙手速度與球棒方向量得）
  const loader = new FBXLoader();
  const bone = (o, re) => { let b; o.traverse((x) => { if (!b && x.isBone && re.test(x.name)) b = x; }); return b; };
  const load = (u) => fetch(u).then((r) => r.json()).then((j) => (j.glb ? new GLTFLoader().parseAsync(b64(j.glb), '') : loader.parse(b64(j.fbx), '')));

  // 握棒：在靜止姿勢（T-pose，掌心朝下）測出每個手指關節「往掌心彎」的旋轉軸，算出固定的握拳姿勢；
  // 每次動作更新後直接把手指設成這個姿勢（不疊加動作檔裡的手指動作，手指就不會亂動）
  const GRIP_ANG = { Thumb: [0.35, 0.55, 0.45], Index: [1.2, 1.35, 0.8], Middle: [1.25, 1.4, 0.85], Ring: [1.3, 1.4, 0.85], Pinky: [1.35, 1.4, 0.85] };
  let GRIP_AXES = null;
  function gripAxes(root) {
    const out = {}, p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), q = new THREE.Quaternion();
    const C = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];
    root.updateMatrixWorld(true);
    for (const side of ['Left', 'Right']) for (const f of Object.keys(GRIP_ANG)) for (let j = 1; j <= 3; j++) {
      const b = bone(root, new RegExp(`${side}Hand${f}${j}$`)), c = bone(root, new RegExp(`${side}Hand${f}${j + 1}$`)); if (!b || !c) continue;
      c.getWorldPosition(p0); let best = null;
      for (const a of C) { const q0 = b.quaternion.clone(); b.quaternion.multiply(q.setFromAxisAngle(a, 0.8)); b.updateMatrixWorld(true);
        c.getWorldPosition(p1); const dy = p1.y - p0.y; b.quaternion.copy(q0); b.updateMatrixWorld(true); if (!best || dy < best.dy) best = { a, dy }; }
      out[b.name] = b.quaternion.clone().multiply(q.setFromAxisAngle(best.a, GRIP_ANG[f][j - 1]));   // 靜止姿勢＋彎曲＝固定握拳
    }
    return out;
  }
  // 拳心：握拳時中指四節（指根到指尖）繞成一圈，四個關節的平均位置就是握把穿過的洞
  const _fp = new THREE.Vector3(), fistPt = (ring, out) => { out.set(0, 0, 0); for (const b of ring) out.add(b.getWorldPosition(_fp)); return out.multiplyScalar(1 / ring.length); };
  // 上手（右手）貼回球棒：用 CCD 反向運動學微調右上臂與前臂，讓右手拳心落在球棒握把上、緊貼左手（目標點固定，重複計算也不會漂移）
  // 計算在球員自己的座標系中進行（扣除左打的左右鏡像）
  const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _ps = new THREE.Vector3(), _sc = new THREE.Vector3();
  const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
  const _e = new THREE.Vector3(), _t = new THREE.Vector3(), _pv = new THREE.Vector3(), _a0 = new THREE.Vector3(), _ad = new THREE.Vector3();
  const loc = (v) => v.applyMatrix4(_inv);
  const qLoc = (b, out) => { _m.multiplyMatrices(_inv, b.matrixWorld).decompose(_ps, out, _sc); return out; };
  function snapTopHand(s, a0w, adw) {                 // a0w：右手拳心應在的位置、adw：棒軸方向（世界座標）
    if (!s.arm) return;
    s.B.updateMatrixWorld(true); _inv.copy(s.B.matrixWorld).invert();
    _a0.copy(a0w); loc(_a0); _ad.copy(a0w).add(adw); loc(_ad); _ad.sub(_a0).normalize();
    for (let it = 0; it < 4; it++) for (const bn of s.arm) {
      fistPt(s.ringR, _e); loc(_e);
      _t.copy(_a0);
      if (_e.distanceTo(_t) < 0.002) return;
      _pv.setFromMatrixPosition(bn.matrixWorld); loc(_pv);
      const v1 = _e.sub(_pv).normalize(), v2 = _t.sub(_pv).normalize();
      _q1.setFromUnitVectors(v1, v2); qLoc(bn, _q2); qLoc(bn.parent, _q3);
      bn.quaternion.copy(_q3.invert().multiply(_q1.multiply(_q2)));
      bn.updateMatrixWorld(true);
    }
  }
  const applyGrip = (s) => { for (const [b, qf] of s.grip) b.quaternion.copy(qf); };

  // 一組球員（投手、打者、捕手）與動作
  function rigSet({ P, B, C, clips, k, kit, paint }) {
    for (const o of [P, B, C]) { o.scale.setScalar(k); if (!o.parent) scene.add(o); }
    const mP = new THREE.AnimationMixer(P), aP = mP.clipAction(clips.pitch); aP.play();
    const mB = new THREE.AnimationMixer(B), aI = mB.clipAction(clips.idle), aS = mB.clipAction(clips.strike), aBu = mB.clipAction(clips.bunt);
    for (const a of [aI, aS, aBu]) a.play(); aS.enabled = aBu.enabled = false;
    const grip = []; if (GRIP_AXES) B.traverse((b) => { if (b.isBone && GRIP_AXES[b.name]) grip.push([b, GRIP_AXES[b.name]]); });
    mB.update(0);
    const mC = new THREE.AnimationMixer(C); mC.clipAction(clips.catch).play(); mC.setTime(0.4);
    const hand = bone(P, /RightHand$/), hL = bone(B, /LeftHandMiddle1$/) || bone(B, /LeftHand$/), hR = bone(B, /RightHandMiddle1$/) || bone(B, /RightHand$/);
    const ringOf = (side) => [1, 2, 3, 4].map((j) => bone(B, new RegExp(`${side}HandMiddle${j}$`))).filter(Boolean);
    const ringL = ringOf('Left').length ? ringOf('Left') : [hL], ringR = ringOf('Right').length ? ringOf('Right') : [hR];
    mP.setTime(MX.rel); P.position.set(0, 0, 0); P.updateMatrixWorld(true);
    const H = hand.getWorldPosition(new THREE.Vector3()); // 出手瞬間右手相對腳底（公尺）
    C.rotation.y = Math.PI; C.position.set(0, 0.012, 0.8);
    const st = { P, B, C, k, kit, paint, mP, mB, mC, aI, aS, aBu, hL, hR, ringL, ringR, arm: [bone(B, /RightForeArm$/), bone(B, /RightArm$/)].filter(Boolean), grip, H, dur: clips.pitch.duration, L: false, stand: 'R' };
    // 球棒固定在下手（左手）上：在打擊預備姿勢量一次「球棒相對左手」的位置與角度，之後球棒只跟著左手動
    // （量測顯示整段揮棒中，右手拳心離這條棒軸只有 1–6 公分，兩手都會落在握把上）
    st.HL = bone(B, /LeftHand$/);
    aI.time = 0.5; mB.update(0); applyGrip(st); B.updateMatrixWorld(true);
    const L0 = fistPt(ringL, new THREE.Vector3()), dir = fistPt(ringR, new THREE.Vector3()).sub(L0).normalize();
    const Mb = new THREE.Matrix4().compose(L0.clone().addScaledVector(dir, -0.07), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir), new THREE.Vector3(0.042, 0.042, 0.042));
    st.REL = new THREE.Matrix4().copy(st.HL.matrixWorld).invert().multiply(Mb);
    return st;
  }

  // 退回方案：Mixamo 假人（依骨骼分區上色）
  async function mannequins() {
    const KIT = {
      away: { chest: '#1f6fd6', jersey: '#1f6fd6', pants: '#f1f1ee', cap: '#1b4fae', shoes: '#f2f2f2', forearm: '#c99a76', hands: '#c99a76', gloves: '#d62a2a' },
      home: { chest: '#0f5a3b', jersey: '#0f5a3b', pants: '#d6d8da', cap: '#0f5a3b', shoes: '#1b1b1b', forearm: '#0b4630', hands: '#c99a76', gloves: '#1c1c1c' },
    };
    const regionOf = (name) => { const n = name.replace('mixamorig', '');
      if (/Head|Neck/.test(n)) return 'cap'; if (/Foot|Toe/.test(n)) return 'shoes'; if (/Hand/.test(n)) return 'hands';
      if (/UpLeg|Leg|Hips/.test(n)) return 'pants'; if (/ForeArm/.test(n)) return 'forearm'; if (/^Spine/.test(n)) return 'chest'; return 'jersey'; };
    const _c = new THREE.Color();
    const paint = (o, kit) => { for (const { g, reg, joint } of o.userData.meshes) { const a = g.attributes.color;
      for (let i = 0; i < reg.length; i++) { _c.set(kit[reg[i]]); if (joint) _c.multiplyScalar(0.7); a.setXYZ(i, _c.r, _c.g, _c.b); } a.needsUpdate = true; } };
    const prep = (o) => { const mats = {}, meshes = [];
      o.traverse((m) => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false;
        const joint = /Joints/.test(m.name), g = m.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = si.count, reg = new Array(n);
        for (let i = 0; i < n; i++) { let best = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, best)) best = k;
          reg[i] = regionOf(m.skeleton.bones[si.getComponent(i, best)].name); }
        g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
        const mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: joint ? 0.4 : 0.6, metalness: 0.05, transparent: true });
        m.material = mt; mats[joint ? 'j' : 's'] = mt; meshes.push({ g, reg, joint }); });
      o.userData.mats = Object.values(mats); o.userData.meshes = meshes; return o; };
    const [P, B, C, S, BU] = await Promise.all(['mx/pitch.json', 'mx/idle.json', 'mx/catch.json', 'mx/strike.json', 'mx/bunt.json'].map(load));
    [P, B, C].forEach(prep);
    const s = rigSet({ P, B, C, k: 0.01, clips: { pitch: P.animations[0], idle: B.animations[0], strike: S.animations[0], bunt: BU.animations[0], catch: C.animations[0] },
      paint: (p) => { const pit = KIT[p && p.top ? 'home' : 'away'], bk = KIT[p && p.top ? 'away' : 'home'];
        paint(P, pit); paint(C, { ...pit, chest: '#24272e', cap: '#24272e', forearm: pit.jersey }); paint(B, { ...bk, hands: bk.gloves }); } });
    s.mats = (o) => o.userData.mats;
    return s;
  }

  Promise.all([load('mx/bat.json'), loadAssets().catch((e) => { console.warn('寫實球員載入失敗，改用假人', e); return null; })])
    .then(async ([BAT, A]) => {
      const SETS = {};
      if (A) {
        const clip = (n) => A.gltf.animations.find((a) => a.name === n);
        GRIP_AXES = gripAxes(A.gltf.scene);   // 原始場景未播放動作＝靜止姿勢
        const clips = { pitch: clip('MX_Pitch'), idle: clip('MX_Idle'), strike: clip('MX_Strike'), bunt: clip('MX_Bunt'), catch: clip('MX_Catch') };
        for (const code of ['TPE', 'AUS']) {
          const kit = { P: makePlayer(A, code, 'P'), B: makePlayer(A, code, 'B'), C: makePlayer(A, code, 'C') };
          SETS[code] = rigSet({ P: kit.P.root, B: kit.B.root, C: kit.C.root, k: 1, clips, kit });
          SETS[code].mats = (o) => (o === SETS[code].P ? kit.P : o === SETS[code].B ? kit.B : kit.C).mats;
          kit.C.dress(TEAMS[code].catcher, false);
        }
      } else SETS.ALL = await mannequins();
      const LIST = Object.values(SETS);
      const setOf = (code) => SETS[code] || SETS.ALL || SETS.TPE;
      // 球棒：固定在打者左手（下手）上，位置與角度不變，看起來就是一直握著（長 0.84 m）
      let batGeo, batMat; BAT.scene.traverse((m) => { if (m.isMesh && !batGeo) { batGeo = m.geometry; batMat = m.material; } });
      const bat = new THREE.Mesh(batGeo, batMat); bat.castShadow = true; bat.matrixAutoUpdate = false; scene.add(bat);
      let act = { pit: LIST[0], bat: LIST[0] }, batMode = null, cur = null;
      const _o = new THREE.Vector3(), _z = new THREE.Vector3();
      const placeBat = () => { const s = act.bat; s.B.updateMatrixWorld(true); bat.matrix.multiplyMatrices(s.HL.matrixWorld, s.REL); bat.matrixWorldNeedsUpdate = true;
        _z.setFromMatrixColumn(bat.matrix, 2).normalize(); _o.setFromMatrixPosition(bat.matrix).addScaledVector(_z, 0.07 + 0.085); snapTopHand(s, _o, _z); };   // 右手在左手上方 8.5 公分
      // 換掉簡易人形
      ctx.pitcher.root.traverse((o) => { if (o.isMesh) o.visible = false; });
      ctx.bH.root.traverse((o) => { if (o.isMesh) o.visible = false; });
      for (const s of LIST) for (const o of [s.P, s.B, s.C]) ctx.FIGS.push([o, s.mats(o)]);
      ctx.FIGS.push([bat, [bat.material]]); bat.material.transparent = true;
      const dress = () => { if (!cur) return;
        if (act.pit.kit) act.pit.kit.P.dress(cur.pitcher, act.pit.L);
        if (act.bat.kit) act.bat.kit.B.dress(cur.bat, act.bat.stand === 'L'); };
      Object.assign(MX, { ready: true, sets: SETS,
        place(p) {
          const R = p ? new THREE.Vector3(p.rx * FT, p.rz * FT, -p.ry * FT) : new THREE.Vector3(-0.52, 1.8, -16.5), L = !!(p && p.rx > 0);
          for (const s of LIST) { s.L = L;
            const sc = clamp((R.y - 0.2) / s.H.y, 0.85, 1.2);
            s.P.scale.set((L ? -1 : 1) * s.k * sc, s.k * sc, s.k * sc);
            const x = R.x - (L ? -s.H.x : s.H.x) * sc, z = R.z - s.H.z * sc;
            s.P.position.set(x, groundY(x, z), z); }
          dress();
        },
        setPitch(t) { for (const s of LIST) s.mP.setTime(clamp(t, 0, s.dur - 0.01)); },
        colors(p) {
          cur = p; const G = ctx.game ? ctx.game() : null;
          const pitSide = p ? (p.top ? 'home' : 'away') : 'away', batSide = pitSide === 'home' ? 'away' : 'home';
          const code = (side) => (G ? G.game[side] : side === 'away' ? 'TPE' : 'AUS');
          act = { pit: setOf(code(pitSide)), bat: setOf(code(batSide)) };
          for (const s of LIST) if (s.paint) s.paint(p);
          dress(); MX.sync(); MX.batAt(null);
        },
        // 打者動作：g＝相對球到達本壘的比賽時間（秒）；揮棒或短打時，擊球瞬間對齊球到達
        batAt(p, g) { const kind = swingKind(p); batMode = kind;
          for (const s of LIST) { s.aI.enabled = !kind; s.aS.enabled = kind === 'swing'; s.aBu.enabled = kind === 'bunt';
            if (kind) { const a = kind === 'swing' ? s.aS : s.aBu; a.time = clamp(CONTACT[kind] + g, 0, a.getClip().duration - 0.01); s.mB.update(0); applyGrip(s); } }
          if (kind) placeBat(); },
        // Mixamo 打擊動作是右打；轉 180° 站三壘側＝右打，再左右鏡像站一壘側＝左打
        batter(stand) { const L = stand === 'L';
          for (const s of LIST) { s.stand = stand; s.B.position.set(L ? 0.85 : -0.85, 0.012, ZP + 0.22); s.B.rotation.y = Math.PI; s.B.scale.set((L ? -1 : 1) * s.k, s.k, s.k); }
          dress(); placeBat(); },
        sync() { const st = ctx.state(), v = ctx.view(), on = st.layers.batter;
          for (const s of LIST) { s.P.visible = on && act.pit === s; s.C.visible = on && v !== 'catcher' && act.pit === s; s.B.visible = on && v !== 'batter' && act.bat === s; }
          bat.visible = on && v !== 'batter'; },
        // rate：慢動作倍率（暫停時為 0），打擊預備的晃動也跟著變慢
        tick(now, rate = 1) { const dt = Math.min(0.1, (now - (MX.t || now)) / 1000) * rate; MX.t = now; if (!batMode) { act.bat.mB.update(dt); applyGrip(act.bat); placeBat(); } },
        // 隊徽圖檔（code：'TPE' 或 'AUS'）
        setLogo(code, im) { const s = SETS[code]; if (!s || !s.kit) return;
          for (const r of ['P', 'B', 'C']) s.kit[r].setLogo(im); s.kit.C.dress(TEAMS[code].catcher, false); dress(); },
      });
      const s = ctx.sel(); MX.place(s); MX.colors(s); MX.batter(s ? s.stand : 'R'); MX.sync(); MX.setPitch(0);
    }).catch((e) => console.warn('球員載入失敗，改用簡易人形', e));
  return MX;
}
