import sys,time,numpy as np,onnxruntime as o
q=sys.argv[1]; x=np.random.default_rng(1).normal(8,3,(1,496,180)).astype("f4"); so=o.SessionOptions(); so.intra_op_num_threads=4; so.log_severity_level=3; R=[]
for f in(q+".onnx",q+"-web.onnx"):
    s=o.InferenceSession(f,so,providers=["CPUExecutionProvider"]); t=time.time(); R.append(s.run(None,{"fbanks":x})[0]); print(f,round(time.time()-t,2),"s"); del s
print("dif max",abs(R[0]-R[1]).max(),"media",abs(R[0]-R[1]).mean(),"valor medio",abs(R[0]).mean())
