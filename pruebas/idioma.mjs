// Revisa que cada texto de la interfaz tenga su versión en inglés: node pruebas/idioma.mjs
import { readFileSync } from "node:fs";
const lee = f => readFileSync(new URL("../web/" + f, import.meta.url), "utf8"), src = lee("src/idioma.js"), EN = new Function("return " + src.match(/export const EN = (\{[\s\S]*?\n\});/)[1])();
const usa = new Set(), app = lee("src/app.js"), js = app + lee("src/medios.js");
for (const m of js.matchAll(/\bt\("((?:[^"\\]|\\.)*)"/g)) usa.add(m[1]);
for (const n of ["TEXTO", "LEYENDA", "ERRORES"]) for (const s of Object.values(new Function("return " + app.match(new RegExp(`const ${n} = (\\{[\\s\\S]*?\\});`))[1])()).flat()) usa.add(s);
usa.add("Blanco: lo que se agrega"); const html = lee("index.html").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<(\w+)[^>]*data-fijo[^>]*>[\s\S]*?<\/\1>/g, "");
for (const m of html.matchAll(/>([^<]*\p{L}[^<]*)</gu)) usa.add(m[1].trim()); for (const m of html.matchAll(/aria-label="([^"]+)"/g)) usa.add(m[1]);
const falta = [...usa].filter(s => !(s in EN)), sobra = Object.keys(EN).filter(s => !usa.has(s)), huecos = Object.entries(EN).filter(([a, b]) => (a.match(/\{\w+\}/g) || []).sort().join() !== (b.match(/\{\w+\}/g) || []).sort().join());
const sueltos = [...js.replace(/\/\/ .*/g, "").matchAll(/(?<!t\()(?:textContent = |setAttribute\("aria-label", )"([^"]*\p{L}[^"]*)"/gu)].map(m => m[1]);
console.log(`${usa.size} textos. Falta traducir: ${JSON.stringify(falta)}. Sin uso: ${JSON.stringify(sobra)}. Huecos distintos: ${JSON.stringify(huecos)}. Fuera de t(): ${JSON.stringify(sueltos)}`); process.exit(falta.length || sobra.length || huecos.length || sueltos.length ? 1 : 0);
