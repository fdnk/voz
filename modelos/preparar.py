"""Adapta MossFormer2 al navegador: sin Einsum, tamaño fijo (496 cuadros) y cuentas auxiliares precalculadas.
Los pesos no se tocan. Uso: python preparar.py fp16|int8"""
import sys,collections,os,onnx,numpy as np,onnxruntime as ort
from onnx import helper as h,numpy_helper as nh,TensorProto as TP
q=sys.argv[1]; m=onnx.load(q+".onnx"); g=m.graph; N=[]; k=0
for v,a in(("ax_m1",-1),("ax_m2",-2),("ax_1",1)): g.initializer.append(nh.from_array(np.array([a],dtype=np.int64),v))
for n in g.node:
    if n.op_type!="Einsum": N.append(n); continue
    k+=1; e=n.attribute[0].s.decode().replace(" ",""); a,b=n.input; o=n.output[0]; t=f"ein{k}"
    A=lambda op,i,out,**kw: N.append(h.make_node(op,i,[out],name=out+"_"+op,**kw))
    if e in("i,j->ij","...,f->...f"): A("Unsqueeze",[a,"ax_m1"],t); A("Mul",[t,b],o)
    elif e=="...d,hd->...hd": A("Unsqueeze",[a,"ax_m2"],t); A("Mul",[t,b],o)
    elif e=="...id,...jd->...ij": A("Transpose",[b],t,perm=[0,1,3,2]); A("MatMul",[a,t],o)
    elif e=="...ij,...jd->...id": A("MatMul",[a,b],o)
    elif e=="bgnd,bgne->bde": A("Transpose",[a],t,perm=[0,1,3,2]); A("MatMul",[t,b],t+"m"); A("ReduceSum",[t+"m","ax_1"],o,keepdims=0)
    elif e=="bgnd,bde->bgne": A("Unsqueeze",[b,"ax_1"],t); A("MatMul",[a,t],o)
    else: raise SystemExit("Einsum desconocido "+e)
del g.node[:]; g.node.extend(N)
for io in g.input:
    for d,v in zip(io.type.tensor_type.shape.dim,(1,496,180)): d.ClearField("dim_param"); d.dim_value=v
del g.value_info[:]
# los pesos grandes pasan a ser entradas mientras se optimiza, para que no se conviertan a 32 bits
P=[i for i in g.initializer if i.data_type in(TP.FLOAT16,) and np.prod(i.dims)>64]
if q=="fp16":
    L=[i for i in g.initializer if not any(i is p for p in P)]; P=[onnx.TensorProto.FromString(p.SerializeToString()) for p in P]; L=[onnx.TensorProto.FromString(p.SerializeToString()) for p in L]
    del g.initializer[:]; g.initializer.extend(L); g.input.extend(h.make_tensor_value_info(p.name,p.data_type,list(p.dims)) for p in P)
else: P=[]
onnx.save(m,"tmp.onnx"); so=ort.SessionOptions(); so.graph_optimization_level=ort.GraphOptimizationLevel.ORT_ENABLE_BASIC; so.optimized_model_filepath="tmp2.onnx"; so.log_severity_level=3
ort.InferenceSession("tmp.onnx",so,providers=["CPUExecutionProvider"])
m=onnx.load("tmp2.onnx"); g=m.graph; W={p.name for p in P}; I=[i for i in g.input if i.name not in W]; del g.input[:]; g.input.extend(I); g.initializer.extend(P)
onnx.save(m,q+"-web.onnx"); os.remove("tmp.onnx"); os.remove("tmp2.onnx")
print(q,os.path.getsize(q+"-web.onnx"),{(o.domain,o.version) for o in m.opset_import},collections.Counter(n.op_type for n in g.node).most_common(40))
