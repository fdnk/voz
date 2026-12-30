// Reproducción con ajustes en vivo y procesado final. La misma cadena de filtros se usa para escuchar y para guardar.
import * as Voz from "./voz.js";
const { SR } = Voz, IDS = Object.keys(Voz.AJUSTES), SIGNO = { caja: -1, retumbe: -1, brillo: -1, s: -1 }, TONO = ["retumbe", "caja", "cuerpo", "claridad", "brillo"], NIVEL = -18;
export class Sonido {
  constructor() { this.E = this.neutro(); this.original = false; this.suena = false; this.off = 0; this.volver = null; this.sin = this.tramo = null; this.gS = [0, 0]; this.gP = 1; }
  neutro() { return Object.fromEntries(IDS.map(k => [k, { on: false, v: 0 }])); }
  val(k) { return this.E[k].on && this.sin !== k ? this.E[k].v : 0; }
  dB(k) { return (SIGNO[k] || 1) * this.val(k); }
  // Se llama dentro del toque del usuario, porque el navegador sólo deja sonar desde ahí.
  despertar() {
    if (!this.ac) { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { } this.ac = new AudioContext({ sampleRate: SR, latencyHint: "interactive" }); }
    return this.ac.resume();
  }
  cargar(crudo, limpio) {
    this.fm = null;
    this.parar(); this.off = 0; this.E = this.neutro(); this.original = false; this.sin = null; if (!this.ac) this.ac = new AudioContext({ sampleRate: SR }); const ac = this.ac;
    const buf = x => { const b = ac.createBuffer(1, x.length, SR); b.copyToChannel(x, 0); return b; };
    const A = this.A = Voz.analizar(limpio, crudo), cv = Voz.curvas(A); A.cs = cv.s; A.ndb = cv.nivel; A.nv = cv.nivel.map(v => 10 ** (v / 20) - 1); this.dur = A.segundos;
    A.cs2 = cv.s.map(v => Math.min(1, v / .3)); const n = Voz.FC.length; A.espS = new Float64Array(n); for (const i of A.marco.V) if (A.cs[i] > .5) for (let b = 0; b < n; b++) if (Voz.FC[b] >= 5000) A.espS[b] += A.marco.E[i * n + b];
    // Pausas: 0 donde hay voz, 1 donde no. Con margen de 60 ms y bordes suaves para no tocar los finales de palabra.
    const { F, niv, techo } = A.marco, q = Float32Array.from(niv, v => Voz.clamp((techo - 25 - v) / 5, 0, 1)), m = q.map((_, i) => Math.min(...q.subarray(Math.max(0, i - 3), i + 4)));
    A.cp = m.map((_, i) => { const z = m.subarray(Math.max(0, i - 1), i + 2); return z.reduce((a, v) => a + v, 0) / z.length; }); A.P = [...Array(F).keys()].filter(i => A.cp[i] > .9);
    this.B = { limpio: buf(limpio), crudo: buf(crudo), s: this.curva(A.cs), s2: this.curva(A.cs2), n: this.curva(A.nv), p: this.curva(A.cp) };
    this.gLimpio = 10 ** (Math.min(30, NIVEL - A.M.lufs) / 20); this.gCrudo = 10 ** (Math.min(30, NIVEL - Voz.lufs(crudo)) / 20);
    this.sal?.disconnect(); this.sal = ac.createDynamicsCompressor(); Object.entries({ threshold: -4, knee: 3, ratio: 20, attack: .002, release: .08 }).forEach(([k, v]) => this.sal[k].value = v); this.sal.connect(ac.destination);
    this.w = this.cadena(ac, this.sal); this.seco = ac.createGain(); this.seco.connect(this.sal); this.aplicar(true); return A;
  }
  curva(a) { const r = 8000, b = this.ac.createBuffer(1, Math.ceil(this.dur * r), r), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const q = Math.max(0, (i / r - .0213) / .02), j = Math.min(a.length - 1, Math.floor(q)), n = Math.min(a.length - 1, j + 1); d[i] = a[j] + (a[n] - a[j]) * (q - Math.floor(q)); } return b; }
  filtros(x) { const f = (t, fr, q) => { const b = x.createBiquadFilter(); b.type = t; b.frequency.value = fr; if (q) b.Q.value = q; b.gain.value = 0; return b; }, M = this.A.M; return { hp: f("highpass", 70, .7), caja: f("peaking", M.fCaja, 1), retumbe: f("lowshelf", 150), cuerpo: f("peaking", 190, .7), claridad: f("peaking", 3000, .8), brillo: f("highshelf", 5500), s: f("peaking", M.fS, .9) }; }
  // Las S van al final: corrigen también lo que les suben los demás ajustes (ver ganS).
  cadena(x, dest) { const f = this.filtros(x), lev = x.createGain(), kS = x.createGain(), kE = x.createGain(), kN = x.createGain(), pau = x.createGain(), kP = x.createGain(), sal = x.createGain(); let p = f.hp; for (const k of TONO) { p.connect(f[k]); p = f[k]; } p.connect(lev); lev.connect(f.s); f.s.connect(pau); pau.connect(sal); sal.connect(dest); kS.connect(f.s.gain); kE.connect(f.s.gain); kN.connect(lev.gain); kP.connect(pau.gain); return { f, kS, kE, kN, kP, sal }; }
  poner(c, ya) { const t = this.ac.currentTime, s = (p, v) => ya ? p.value = v : p.setTargetAtTime(v, t, .02); for (const k of TONO) s(c.f[k].gain, this.dB(k)); s(c.kS.gain, -this.gS[0]); s(c.kE.gain, -this.gS[1]); s(c.kN.gain, this.val("nivel")); s(c.kP.gain, this.gP - 1); }
  lanzar(x, c, seco, o, tramo) { const { limpio, crudo, s: cs, s2, n, p } = this.B, t = x.currentTime + (x === this.ac ? .03 : 0), L = [[limpio, c.f.hp], [cs, c.kS], [s2, c.kE], [n, c.kN], [p, c.kP], ...seco ? [[crudo, seco]] : []].map(([b, d]) => { const s = x.createBufferSource(); s.buffer = b; s.connect(d); if (tramo) { s.loop = true; [s.loopStart, s.loopEnd] = tramo; } s.start(t, o); return s; }); return { L, t }; }
  // Potencia que deja pasar un filtro en cada banda, con g dB.
  respuesta(k, g) { const n = Voz.FC.length, f = (this.fm ||= this.filtros(this.ac))[k], m = new Float32Array(n); f.gain.value = g; f.getFrequencyResponse(Float32Array.from(Voz.FC), m, new Float32Array(n)); return Float64Array.from(m, v => v * v); }
  // Quitar caja o aclarar la voz sube las S frente al resto. Busca cuánto bajarlas para que queden igual que si los otros ajustes no estuvieran.
  ganS(W, p) {
    const v = this.val("s"), e = this.A.espS, suma = (g, w) => { const r = this.respuesta("s", -g); let s = 0; for (let b = 0; b < e.length; b++) s += e[b] * r[b] * (w ? w[b] * p : 1); return s; }, meta = suma(v);
    if (!meta) return [v, 0]; let a = 0, z = 30; if (suma(0, W) <= meta) return [0, 0]; for (let i = 0; i < 12; i++) { const g = (a + z) / 2; if (suma(g, W) > meta) a = g; else z = g; } return z < v ? [z, 0] : [v, z - v];
  }
  // Compensa el cambio de volumen de los ajustes, para comparar sólo el sonido.
  parejo() {
    const n = Voz.FC.length, W = new Float64Array(n).fill(1), { V, E: B } = this.A.marco, { cs, cs2, nv } = this.A, kw = Voz.FC.map(f => (1 + 1.5 / (1 + (1500 / f) ** 2)) / (1 + (38 / f) ** 2) ** 2), v = this.val("nivel");
    for (const k of TONO) { const r = this.respuesta(k, this.dB(k)); for (let b = 0; b < n; b++) W[b] *= r[b]; }
    const T = new Float64Array(n); for (const i of V) for (let b = 0; b < n; b++) T[b] += B[i * n + b] * kw[b]; let a = 0, t = 0; for (let b = 0; b < n; b++) { a += T[b]; t += T[b] * W[b]; }
    const [g1, g2] = this.gS = TONO.some(k => this.val(k)) && t ? this.ganS(W, a / t) : [this.val("s"), 0], ds = this.respuesta("s", -(g1 + g2)).map(Math.log), G = g1 + g2;
    let d = 0; for (const i of V) { const g = (1 + v * nv[i]) ** 2, q = G ? (g1 * cs[i] + g2 * cs2[i]) / G : 0; for (let b = 0; b < n; b++) d += B[i * n + b] * kw[b] * W[b] * g * (q ? Math.exp(ds[b] * q) : 1); } const p = d ? Math.sqrt(a / d) : 1; this.gP = this.ganP(W, kw, v, p); return p;
  }
  // Al compensar el volumen también sube el ruido que quedó en las pausas. Busca cuánto bajarlas para que no superen a la voz limpia sin ajustes.
  ganP(W, kw, v, p) {
    const n = W.length, { P, nv, marco: { E } } = this.A; let antes = 0, luego = 0; for (const i of P) { const g = (p * (1 + v * nv[i])) ** 2; for (let b = 0; b < n; b++) { const q = E[i * n + b] * kw[b]; antes += q; luego += q * W[b] * g; } }
    return luego > antes ? Math.max(.25, Math.sqrt(antes / luego)) : 1;
  }
  aplicar(ya) { if (!this.w) return; const g = this.parejo(); this.poner(this.w, ya); const t = this.ac.currentTime, o = this.original, p = (n, v) => ya ? n.gain.value = v : n.gain.setTargetAtTime(v, t, .015); p(this.w.sal, o ? 0 : g * this.gLimpio); p(this.seco, o ? this.gCrudo : 0); }
  pos() { if (this.suena && this.tramo) { const [a, b] = this.tramo; return a + (Math.max(0, this.off - a + this.ac.currentTime - this.t0) % (b - a)); } return this.suena ? Math.min(this.dur, Math.max(0, this.off + this.ac.currentTime - this.t0)) : this.off; }
  parar() { if (!this.suena) return; this.off = this.pos(); this.suena = false; this.tramo = null; const f = this.fuente; this.fuente = null; f.L.forEach(s => { s.stop(); s.disconnect(); }); }
  // Con "tramo" repite ese pedazo hasta que se pause o se toque otra cosa.
  async tocar(o, tramo) { await this.despertar(); this.parar(); if (o != null) this.off = Voz.clamp(o, 0, this.dur); if (tramo) this.off = tramo[0]; else if (this.off >= this.dur - .1) this.off = 0; this.tramo = tramo || null; const f = this.fuente = this.lanzar(this.ac, this.w, this.seco, this.off, tramo); this.t0 = f.t; this.suena = true; f.L[0].onended = () => { if (this.fuente === f) { this.suena = false; this.off = 0; this.fuente = null; this.volver?.(); } }; }
  async final() { this.sin = null; this.aplicar(); const x = new OfflineAudioContext(1, this.B.limpio.length, SR), w = this.cadena(x, x.destination); this.poner(w, true); w.sal.gain.value = 1; this.lanzar(x, w, null, 0); return Voz.masterizar((await x.startRendering()).getChannelData(0), -14 - 3.01); /* se guarda en dos canales iguales, que suman 3 dB */ }
}
export { Voz, IDS };
