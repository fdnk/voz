// Entrada y salida: saca el audio de cualquier video y lo vuelve a poner sin tocar la imagen.
import { t } from "./idioma.js";
import { Input, ALL_FORMATS, BlobSource, AudioBufferSink, EncodedPacketSink, Output, StreamTarget, Mp4OutputFormat, WebMOutputFormat, EncodedVideoPacketSource, AudioSampleSource, AudioSample, canEncodeAudio } from "mediabunny";
const SR = 48000;
export class ErrorMedio extends Error { constructor(motivo) { super(motivo); this.motivo = motivo; } }

export async function leer(archivo, { maxSegundos = 1200, listo = null } = {}) {
  let input = new Input({ source: new BlobSource(archivo), formats: ALL_FORMATS }), video = null, audio = null;
  try { [video, audio] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]); } catch { input = null; }
  if (video && !audio) throw new ErrorMedio("sin-audio");
  if (audio && await audio.computeDuration() > maxSegundos) throw new ErrorMedio("largo");
  let x = listo; // audio que ya se había sacado antes
  if (x) ; else if (audio && await audio.canDecode()) x = await mono(audio);
  else { // formato que mediabunny no abre: lo intenta el navegador
    if (archivo.size > 300e6) throw new ErrorMedio("formato");
    const c = new OfflineAudioContext(1, 1, SR); let b; try { b = await c.decodeAudioData(await archivo.arrayBuffer()); } catch { throw new ErrorMedio("formato"); }
    if (b.duration > maxSegundos) throw new ErrorMedio("largo");
    x = new Float32Array(b.length); for (let q = 0; q < b.numberOfChannels; q++) { const d = b.getChannelData(q); for (let i = 0; i < x.length; i++) x[i] += d[i] / b.numberOfChannels; }
  }
  if (x.length < SR) throw new ErrorMedio("corto");
  return { audio: x, video, archivo, nombre: archivo.name.replace(/\.[^.]+$/, "") };
}
// Cada trozo se ubica según su tiempo real, para no perder la sincronía si la pista empieza tarde o tiene huecos.
async function mono(pista) {
  const r = await pista.getSampleRate(), fin = await pista.computeDuration(); let y = new Float32Array(Math.ceil(fin * r) + r);
  let largo = 0; for await (const { buffer: b, timestamp } of new AudioBufferSink(pista).buffers()) {
    const o = Math.round(timestamp * r), n = b.length, C = b.numberOfChannels; if (o + n > y.length) { const z = new Float32Array(o + n + r * 10); z.set(y); y = z; }
    for (let q = 0; q < C; q++) { const d = b.getChannelData(q); for (let i = Math.max(0, -o); i < n; i++) y[o + i] += d[i] / C; } largo = Math.max(largo, o + n);
  }
  y = y.subarray(0, largo); if (r === SR || !largo) return y.slice();
  const c = new OfflineAudioContext(1, Math.ceil(largo * SR / r), SR), b = c.createBuffer(1, largo, r), s = c.createBufferSource(); b.copyToChannel(y, 0); s.buffer = b; s.connect(c.destination); s.start(); return (await c.startRendering()).getChannelData(0);
}

// Junta lo que se va escribiendo en Blobs, que el navegador puede pasar a disco: un video grande no llena la memoria.
function deposito() {
  const L = []; let fin = 0;
  return {
    flujo: new WritableStream({ write({ data, position: p }) {
      const e = p + data.length; if (p === fin) { L.push({ p, b: new Blob([data]) }); fin = e; return; }
      if (e > fin) throw new Error("escritura fuera de orden");
      for (const s of L) { const a = Math.max(p, s.p), z = Math.min(e, s.p + s.b.size); if (a < z) s.b = new Blob([s.b.slice(0, a - s.p), data.slice(a - p, z - p), s.b.slice(z - s.p)]); }
    } }), blob: tipo => new Blob(L.map(s => s.b), { type: tipo })
  };
}
async function codec(preferido) {
  const o = { numberOfChannels: 2, sampleRate: SR, bitrate: 192000 };
  if (preferido === "aac" && !await canEncodeAudio("aac", o)) { const { registerAacEncoder } = await import("@mediabunny/aac-encoder"); registerAacEncoder(); }
  return { codec: preferido, bitrate: 192000 };
}
// `y`: audio terminado, mono 48 kHz. Devuelve { blob, nombre, tipo }. Con `salida(nombre, tipo)` escribe ahí en vez de armar un blob.
export async function guardar({ video, nombre, archivo }, y, alAvanzar = () => {}, salida = null) {
  let formato = new Mp4OutputFormat({ fastStart: false }), ext = video ? "mp4" : "m4a", tipo = video ? "video/mp4" : "audio/mp4", cual = "aac", vc = null;
  if (video) { vc = await video.getCodec(); if (!vc) throw new ErrorMedio("video"); if (vc === "vp8" || (/webm/.test(archivo.type) && vc !== "avc" && vc !== "hevc")) { formato = new WebMOutputFormat(); ext = "webm"; tipo = "video/webm"; cual = "opus"; } }
  const final = `${nombre} - ${t("voz limpia")}.${ext}`, D = salida ? { flujo: await salida(final, tipo) } : deposito(), out = new Output({ format: formato, target: new StreamTarget(D.flujo, { chunked: true, chunkSize: 4 * 2 ** 20 }) });
  const a = new AudioSampleSource(await codec(cual)); let v = null;
  if (video) { v = new EncodedVideoPacketSource(vc); out.addVideoTrack(v, { rotation: await video.getRotation() }); }
  out.addAudioTrack(a); await out.start();
  const dur = y.length / SR, conVideo = async () => {
    if (!v) return; const meta = { decoderConfig: await video.getDecoderConfig() }; let n = 0;
    for await (const p of new EncodedPacketSink(video).packets()) { await v.add(p, n ? undefined : meta); if (++n % 30 === 0) alAvanzar(Math.min(.99, p.timestamp / dur)); } v.close();
  }, conAudio = async () => {
    for (let o = 0; o < y.length; o += SR) { const d = y.subarray(o, o + SR), n = d.length, e = new Float32Array(2 * n); e.set(d); e.set(d, n); const s = new AudioSample({ data: e, format: "f32-planar", numberOfChannels: 2, sampleRate: SR, timestamp: o / SR }); await a.add(s); s.close(); if (!v) alAvanzar(o / y.length); } a.close();
  };
  try { await Promise.all([conVideo(), conAudio()]); await out.finalize(); } catch (e) { await out.cancel().catch(() => {}); throw e; }
  alAvanzar(1); return { blob: D.blob?.(tipo), nombre: final, tipo };
}
