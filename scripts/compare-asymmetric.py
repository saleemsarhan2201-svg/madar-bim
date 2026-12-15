"""Compare every CSV nodal peak, period and base shear against independent reference-modes.py output."""
import csv,sys,numpy as np
for axis in 'XYZ':
 ref=np.load(sys.argv[1]+axis+'.npz')
 with open(sys.argv[2]+axis+'.csv',encoding='utf-8-sig') as f:
  rows=list(csv.reader(f))
 assert rows[1]==['Independent blocks','1'] and rows[3][0]==axis
 np.testing.assert_allclose(float(rows[3][4]),ref['base'],rtol=5e-7)
 idx=next(i for i,r in enumerate(rows) if r[:2]==['#','T s'])
 T=np.array([float(r[1]) for r in rows[idx+1:idx+1+len(ref['T'])]])
 np.testing.assert_allclose(T,ref['T'],rtol=5e-7)
 idx=next(i for i,r in enumerate(rows) if r[:2]==['#','X m'])
 u=np.array([[float(v) for v in r[4:7]] for r in rows[idx+1:idx+1+len(ref['peaks'])]])
 np.testing.assert_allclose(u,ref['peaks'],rtol=5e-7,atol=1e-11)
 print(axis,len(T),'periods',len(u),'nodes','base kN',rows[3][4],'max abs Δ mm',abs(u-ref['peaks']).max())
