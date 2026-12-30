// Corre MossFormer2 fuera del hilo de la interfaz.
import * as ort from "onnxruntime-web/webgpu";
import { obtenerModelo } from "./modelo.js"; import { limpiar } from "./limpiar.js"; import { Senal } from "./senal.js";
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;
ort.env.logLevel = "error";
// sin placa gráfica, los teléfonos usan el modelo que ocupa menos memoria
const LIVIANO = /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) ? "int8" : "fp16";
let sesion = null, info = null, cancelar = false, abriendo = null;
const abrir = m => sesion ? null : abriendo ||= abrirSesion(m).finally(() => { abriendo = null; });
async function abrirSesion({ modelo, medio }) {
  const di = p => postMessage({ tipo: "modelo", p });
  if (!ort.env.wasm.wasmBinary) { const gz = await obtenerModelo("motor", p => di(p * .06)); ort.env.wasm.wasmBinary = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); }
  let gpu = medio !== "wasm" && await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" }).catch(() => null);
  const prueba = async (q, ep) => { const b = await obtenerModelo(q, p => di(.06 + .94 * p)); postMessage({ tipo: "preparando" }); const s = await ort.InferenceSession.create(b, { executionProviders: [ep], graphOptimizationLevel: "all" }); return s; };
  if (gpu) try { sesion = await prueba(modelo || "fp16", "webgpu"); info = { medio: "webgpu", modelo: modelo || "fp16" }; } catch (e) { if (medio === "webgpu") throw e; console.warn("Sin placa gráfica:", e.message); }
  if (!sesion) { sesion = await prueba(modelo || LIVIANO, "wasm"); info = { medio: "wasm", modelo: modelo || LIVIANO, hilos: ort.env.wasm.numThreads }; }
}
// Empaquetado, los hilos auxiliares del motor cargan este mismo archivo: ahí no hay que atender mensajes propios.
if (!self.name?.startsWith("em-pthread")) onmessage = async ({ data: m }) => {
  if (m.tipo === "cancelar") { cancelar = true; return; }
  try {
    cancelar = false; await abrir(m); if (m.tipo === "abrir") { postMessage({ tipo: "listo", info }); return; }
    const t0 = performance.now(), inferir = async (d, T) => { const e = new ort.Tensor("float32", d, [1, T, 180]), o = await sesion.run({ fbanks: e }), r = await o.mask.getData(); o.mask.dispose(); return r; };
    const correr = () => limpiar(m.audio, async (d, T) => { const r = await inferir(d, T); if (!Number.isFinite(r[0] + r[r.length >> 1] + r[r.length - 1])) throw new Error("resultado inválido"); return r; }, { senal: new Senal(), cancelado: () => cancelar, alAvanzar: (p, trozo, en) => postMessage({ tipo: "avance", p, seg: (performance.now() - t0) / 1000, trozo: trozo.slice(), en }) });
    let y; try { y = await correr(); } catch (e) { // la placa gráfica falló a mitad de camino: sigue sin ella
      if (info.medio !== "webgpu" || m.medio === "webgpu") throw e; console.warn("Sigo sin placa gráfica:", e.message); try { await sesion.release(); } catch { } sesion = null; await abrir({ ...m, medio: "wasm" }); y = await correr(); }
    if (y) postMessage({ tipo: "hecho", audio: y, info: { ...info, seg: (performance.now() - t0) / 1000 } }, [y.buffer]); else postMessage({ tipo: "cancelado" });
  } catch (e) { postMessage({ tipo: "error", mensaje: String(e?.message || e) }); }
};
