// Mattoni comuni dei modelli 3D: mesh con contorno, unione in poche mesh, materiali lucidi, disegni su tela.
import * as THREE from 'three';

// Contorno cartoon: guscio scuro rovesciato sotto ogni mesh.
export const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1b1420, side: THREE.BackSide });

// opts: outline (contorno, di serie sì), shine (quanto è lucido nelle mesh unite: 0 opaco, 1 lucido, 2 si accende da solo), più quelle del materiale.
export function mesh(geom, color, x = 0, y = 0, z = 0, opts = {}) {
  const { outline = true, shine = 0, ...mopts } = opts;
  const m = new THREE.Mesh(geom, new THREE.MeshToonMaterial({ color, ...mopts }));
  m.position.set(x, y, z);
  if (shine) m.userData.shine = shine;
  if (outline) {
    const o = new THREE.Mesh(geom, OUTLINE);
    o.scale.setScalar(1.045);
    m.add(o);
  }
  return m;
}

// ---------- unione ----------
// Una sola geometria da tante mesh, vista da 'inv' (inversa della matrice di chi la conterrà).
// color: 3 = colori, 4 = colori e lucidità. bone: a quale osso appartiene ogni mesh, per i personaggi.
export function merge(list, inv, { color = 0, bone = null } = {}) {
  const geos = list.map((o) => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry));
  const n = geos.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = color && new Float32Array(n * color);
  const si = bone && new Uint16Array(n * 4), sw = bone && new Float32Array(n * 4);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), mx = new THREE.Matrix4();
  let k = 0;
  list.forEach((o, i) => {
    const p = geos[i].attributes.position, q = geos[i].attributes.normal, c = o.material.color, b = bone ? bone(o) : 0;
    mx.multiplyMatrices(inv, o.matrixWorld);
    nm.getNormalMatrix(mx);
    for (let j = 0; j < p.count; j++, k++) {
      v.fromBufferAttribute(p, j).applyMatrix4(mx).toArray(pos, k * 3);
      v.fromBufferAttribute(q, j).applyMatrix3(nm).normalize().toArray(nor, k * 3);
      if (color) { col[k * color] = c.r; col[k * color + 1] = c.g; col[k * color + 2] = c.b; }
      if (color === 4) col[k * 4 + 3] = o.userData.shine || 0;
      if (bone) { si[k * 4] = b; sw[k * 4] = 1; }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (color) g.setAttribute('color', new THREE.BufferAttribute(col, color));
  if (bone) { g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
  return g;
}

// Mesh di un gruppo che si possono unire: colori e contorni. Le altre (disegni, trasparenti, luminose) restano com'erano.
export function sorted(root) {
  const solid = [], lines = [], rest = [];
  root.traverseVisible((o) => {
    const m = o.material;
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(m)) return;
    if (m === OUTLINE) lines.push(o);
    else if (m.map || m.transparent || (m.emissive && m.emissive.getHex() !== 0)) rest.push(o);
    else solid.push(o);
  });
  return { solid, lines, rest };
}

// Unisce le mesh ferme di un gruppo in due sole (colori e contorni): il cortile pieno di oggetti resta fluido.
export function bake(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), { solid, lines } = sorted(root);
  const a = solid.length && new THREE.Mesh(merge(solid, inv, { color: 3 }), new THREE.MeshToonMaterial({ vertexColors: true }));
  const b = lines.length && new THREE.Mesh(merge(lines, inv), OUTLINE);
  for (const o of [...lines, ...solid]) o.removeFromParent();
  if (a) root.add(a);
  if (b) root.add(b);
  return root;
}

// ---------- materiali ----------
// Cinque toni invece di due: sulle forme curve le ombre sono più morbide.
const TONES = new THREE.DataTexture(new Uint8Array([120, 150, 195, 232, 255]), 5, 1, THREE.RedFormat);
TONES.minFilter = TONES.magFilter = THREE.NearestFilter;
TONES.needsUpdate = true;
export const soft = (opts) => new THREE.MeshToonMaterial({ gradientMap: TONES, ...opts });

// Vernice e cromature da cartone animato: riflettono una fascia di cielo e un colpo di sole netto.
// Con i colori nei vertici, la quarta componente dice quanto: 0 opaco, 1 lucido, 2 acceso anche al buio (fari).
export function glossy(opts) {
  const m = soft(opts);
  m.userData.gloss = true;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      #ifdef USE_COLOR_ALPHA
        float shine = vColor.a;
      #else
        float shine = 1.0;
      #endif
      if (shine > 0.0) {
        vec3 eye = normalize(vViewPosition), back = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
        float edge = 0.05 + 0.65 * pow(1.0 - saturate(dot(eye, normal)), 3.0);
        vec3 sky = vec3(0.8);
        #if NUM_HEMI_LIGHTS > 0
          sky = min(vec3(1.0), hemisphereLights[0].skyColor * vec3(0.82, 0.93, 1.0));
        #endif
        float band = smoothstep(0.02, 0.07, back.y) * (1.0 - 0.45 * smoothstep(0.34, 0.40, back.y));
        vec3 wet = mix(outgoingLight * 0.9, sky, edge * band);
        #if NUM_DIR_LIGHTS > 0
          float sun = smoothstep(0.984, 0.990, dot(normal, normalize(directionalLights[0].direction + eye)));
          wet += directionalLights[0].color * 0.16 * sun;
        #endif
        outgoingLight = mix(wet * 1.1, diffuseColor.rgb * 1.15, step(1.5, shine));
      }
      #include <opaque_fragment>`);
  };
  return m;
}
export const TRIM = glossy({ vertexColors: true });   // tutto quello che non cambia colore, unito in una mesh sola

// ---------- forme ----------
// Scatola con gli spigoli arrotondati.
export function rbox(w, h, d, r = 0.05, seg = 2) {
  const s = seg * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, s, s, s), p = g.attributes.position, q = g.attributes.normal, v = new THREE.Vector3();
  r = Math.min(r, w / 2, h / 2, d / 2);
  const half = 0.5 / s, cut = (a) => a - Math.sign(a) * half;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    v.set(cut(x), cut(y), cut(z)).normalize();
    q.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, Math.sign(x) * (w / 2 - r) + v.x * r, Math.sign(y) * (h / 2 - r) + v.y * r, Math.sign(z) * (d / 2 - r) + v.z * r);
  }
  return g;
}
// Contorno di una forma qualsiasi: la stessa, gonfiata lungo le normali.
export function swell(geom, t = 0.022) {
  const g = geom.clone(), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * t, p.getY(i) + n.getY(i) * t, p.getZ(i) + n.getZ(i) * t);
  return g;
}

// Ombra tonda a terra.
export function blob(r) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(r, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  return m;
}

// ---------- disegni ----------
export function canvasTex(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (draw) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

// Cartello con una scritta, da appoggiare davanti a un mobile.
export function label(text, w, h, bg, fg, size) {
  const { tex } = canvasTex(Math.round(w * 200), Math.round(h * 200), (c, cw, ch) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = fg;
    c.font = `bold ${size}px "Trebuchet MS", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, cw / 2, ch / 2 + 2);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}
