import { defineConfig } from "vite";
const aislar = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
// el motor de cálculo se sirve comprimido desde modelo/ (ver modelos/partir.py), así que no va en assets/
const sinMotor = { name: "motor-aparte", generateBundle(_, b) { for (const k in b) if (k.endsWith(".wasm") && k.includes("ort-wasm")) delete b[k]; } };
export default defineConfig({ base: "./", plugins: [sinMotor], worker: { format: "es", plugins: () => [sinMotor] }, server: { headers: aislar, port: 5180 }, preview: { headers: aislar, port: 5181 }, optimizeDeps: { exclude: ["onnxruntime-web"] }, build: { target: "es2022", chunkSizeWarningLimit: 1500 } });
