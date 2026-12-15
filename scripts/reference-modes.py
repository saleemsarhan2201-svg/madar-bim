"""Independent dense eigensolve of the site's connected test frame. Requires NumPy and SciPy."""
import sys,json,time,resource
import numpy as np
from scipy import sparse,linalg
from scipy.sparse.linalg import splu
start=time.monotonic()
def log(*a):print(round(time.monotonic()-start,2),'s',resource.getrusage(resource.RUSAGE_SELF).ru_maxrss//1024,'MiB peak',*a,flush=True)
with open(sys.argv[1]) as f: data=json.load(f)
n=data['n']
ij=np.array([r[:2] for r in data['entries']])
dofs=(ij[:,:,None]*6+np.arange(6)).reshape(-1,12)
values=np.array([r[2:] for r in data['entries']])
K=sparse.coo_matrix((values.ravel(),(np.repeat(dofs,12,axis=1).ravel(),np.tile(dofs,(1,12)).ravel())),shape=(6*n,6*n)).tocsc()
K.eliminate_zeros()
ids=np.concatenate([nodes for h,nodes in data['floors']])
tr=(ids[:,None]*6+np.arange(3)).ravel()
rot=tr+3
mass=np.concatenate([np.full(3*len(nodes),100/9.80665/len(nodes)) for h,nodes in data['floors']])
N=len(tr)
log('nodes',n,'members',len(ij),'DOF',N)
B=K[rot,:][:,tr].tocsc()
R=splu(K[rot,:][:,rot].tocsc())
A=K[tr,:][:,tr].toarray(order='F')
for j in range(0,N,64):
 A[:,j:j+64]-=B.T@R.solve(B[:,j:j+64].toarray())
root=np.sqrt(mass)
A/=root[:,None];A/=root
log('condensed')
w,V=linalg.eigh(A,driver='evd',overwrite_a=True,check_finite=False)
del A
assert w.min()>0 and np.isfinite(w).all()
log('all eigenpairs',len(w))
# Check every vector against the original sparse block equations.
worst=0
H=K[tr,:][:,tr]
for j in range(0,N,64):
 U=V[:,j:j+64]/root[:,None]
 lhs=H@U-B.T@R.solve(B@U)
 rhs=U*mass[:,None]*w[j:j+64]
 worst=max(worst,np.max(np.linalg.norm(lhs-rhs,axis=0)/np.linalg.norm(rhs,axis=0)))
log('max relative residual',worst)
assert worst<1e-4
T=2*np.pi/np.sqrt(w)
if len(sys.argv)>2:np.savetxt(sys.argv[2],T)
for axis in [0,1,2]:
 gamma=root[axis::3]@V[axis::3,:]
 fraction=gamma**2/mass[axis::3].sum()
 assert abs(fraction.sum()-1)<1e-8
 curve=data.get('vertical' if axis==1 else 'horizontal',[[0,.4],[100,.4]])
 sa=np.interp(T,*np.array(curve).T)
 F=gamma**2*sa*9.80665
 z=.05**2
 if axis==0 and len(sys.argv)>3:
  C=np.empty((N,N))
 square=0
 for j in range(0,N,128):
  r=T[j:j+128,None]/T
  rho=8*z*(1+r)*r**1.5/((1-r*r)**2+4*z*r*(1+r)**2)
  if axis==0 and len(sys.argv)>3:C[j:j+128]=rho
  square+=F[j:j+128]@(rho@F)
 log('XYZ'[axis], 'mass',fraction.sum(),'CQC base kN',np.sqrt(square),'period range',T[-1],T[0])
 if len(sys.argv)>3:
  # Bound BLAS temporaries by processing node rows in batches.
  scale=gamma*sa*9.80665/w*1000
  if axis==0:U=np.empty_like(V,order='C')
  peaks=np.zeros(n*3)
  def combine(rows):
   return np.sqrt(np.maximum(0,((rows@C)*rows).sum(axis=1)))
  for j in range(0,N,192):
   sl=slice(j,j+192)
   U[sl]=V[sl]/root[sl,None]*scale
   peaks[tr[sl]//6*3+tr[sl]%6]=combine(U[sl])
  heights=np.array([h for h,_ in data['floors']])
  means=np.stack([group.mean(axis=0) for group in np.split(U[axis::3],np.cumsum([len(row) for _,row in data['floors']])[:-1])])
  delta=np.diff(means,axis=0,prepend=np.zeros_like(means[:1]))
  def combine(rows):
   return np.sqrt(np.maximum(0,((rows@C)*rows).sum(axis=1)))
  levels=np.column_stack([heights,np.full(len(heights),100),combine(means),combine(delta)/np.diff(heights,prepend=0)/10])
  local=[]
  if 'xyz' in data and axis!=1:
   xyz=np.array(data['xyz'])
   pairs=[]
   for i,j in ij:
    if xyz[i,1]>xyz[j,1]:i,j=j,i
    if np.linalg.norm((xyz[j]-xyz[i])[[0,2]])<=1e-7 and xyz[j,1]-xyz[i,1]>1e-6:pairs.append((i,j))
   dof={node:k for k,node in enumerate(ids)}
   for offset in range(0,len(pairs),128):
    group=pairs[offset:offset+128]
    relative=np.stack([U[3*dof[j]+axis]-(U[3*dof[i]+axis] if i in dof else 0) for i,j in group])
    for (i,j),peak in zip(group,combine(relative)):
     height=xyz[j,1]-xyz[i,1]
     local.append([i+1,j+1,height,peak,peak/height/10])
  np.savez(sys.argv[3]+'XYZ'[axis],peaks=peaks.reshape(-1,3),T=T,base=np.sqrt(square),levels=levels,local=local)
