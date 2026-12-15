"""Run with Python, NumPy and SciPy. Place the matching frame.json alongside this file."""
import json
from pathlib import Path
import numpy as np
from scipy import sparse,linalg
from scipy.sparse.linalg import splu
folder=Path(__file__).resolve().parent
data=json.loads((folder/'frame.json').read_text())
n=data['n']
ij=np.array([r[:2] for r in data['entries']])
dofs=(ij[:,:,None]*6+np.arange(6)).reshape(-1,12)
values=np.array([r[2:] for r in data['entries']])
K=sparse.coo_matrix((values.ravel(),(np.repeat(dofs,12,axis=1).ravel(),np.tile(dofs,(1,12)).ravel())),shape=(6*n,6*n)).tocsc()
K.eliminate_zeros()
ids=np.concatenate([nodes for h,nodes in data['floors']])
tr=(ids[:,None]*6+np.arange(3)).ravel()
rot=tr+3
mass=np.concatenate([np.full(3*len(nodes),weight/9.80665/len(nodes)) for weight,(h,nodes) in zip(data["weights"],data["floors"])])
N=len(tr)
print('nodes',n,'members',len(ij),'DOF',N)
B=K[rot,:][:,tr].tocsc()
R=splu(K[rot,:][:,rot].tocsc())
A=K[tr,:][:,tr].toarray(order='F')
for j in range(0,N,64):
 A[:,j:j+64]-=B.T@R.solve(B[:,j:j+64].toarray())
root=np.sqrt(mass)
A/=root[:,None];A/=root
print('Solving',N,'modes')
w,V=linalg.eigh(A,driver='evd',overwrite_a=True,check_finite=False)
del A
assert w.min()>0 and np.isfinite(w).all()

target=folder/'modes.bin'
with target.open('xb') as out:
 np.asarray(w,dtype='<f8').tofile(out)
 for j in range(0,N,64):
  U=V[:,j:j+64]/root[:,None]
  block=np.empty((U.shape[1],len(ids),6),dtype='<f8')
  block[:,:,:3]=U.T.reshape(-1,len(ids),3)
  block[:,:,3:]=(-R.solve(B@U)).T.reshape(-1,len(ids),3)
  block.tofile(out)
print(target)
