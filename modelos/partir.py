"""Parte los modelos adaptados en trozos de menos de 25 MB y anota sus huellas. Correr desde voz/."""
import hashlib,json,os,glob
D="web/public/modelo/"; os.makedirs(D,exist_ok=True); M={}
for q in("fp16","int8"):
    b=open(f"modelos/{q}-web.onnx","rb").read(); T=24*10**6; L=[]
    for i in range(0,len(b),T):
        p=b[i:i+T]; s=hashlib.sha256(p).hexdigest(); n=f"{q}.{i//T}.{s[:8]}.bin"; open(D+n,"wb").write(p); L.append({"archivo":n,"bytes":len(p),"sha256":s})
    M[q]={"bytes":len(b),"partes":L}
# el motor de cálculo supera los 25 MB por archivo de Cloudflare: va comprimido junto a los modelos
import gzip
for f in glob.glob(D+"motor.*"): os.remove(f)
b=gzip.compress(open("web/node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm","rb").read(),9,mtime=0); s=hashlib.sha256(b).hexdigest(); n=f"motor.0.{s[:8]}.bin"; open(D+n,"wb").write(b)
M["motor"]={"bytes":len(b),"partes":[{"archivo":n,"bytes":len(b),"sha256":s}]}
json.dump(M,open("web/src/motor/modelos.json","w"),indent=1)
