"""Independent Rayleigh-Ritz flat plate limit. No curved-shell certification."""
import numpy as np, subprocess,json
from numpy.polynomial import Polynomial as P
x=P([0,1])
basis=[x**2*(1-x)**2*(2*x-1)**i for i in range(0,10,2)]
def integral(p):
 return p.integ()(1.)
# Gauss quadrature avoids cancellation in expanded high-order products.
z,w=np.polynomial.legendre.leggauss(22)
def inner(i):
 B=np.array([p.deriv(i)((z+1)/2) for p in basis])
 return (B*w/2)@B.T
M,G,H=map(inner,range(3))
K=np.kron(H,M)+np.kron(M,H)+2*np.kron(G,G)
B=np.kron(M,M)
L=np.linalg.inv(np.linalg.cholesky(B))
omega=np.sqrt(np.linalg.eigvalsh(L@K@L.T)[0])
g=np.array(list(map(integral,basis)))
v=np.array([p(.5) for p in basis])
deflection=np.kron(v,v)@np.linalg.solve(K,np.kron(g,g))
res=subprocess.check_output(['node','--input-type=module','-e',"""
import {panel} from './client/shellFE.js'
import assert from 'node:assert/strict'
const s={w:10,l:10,h:.01,x:0,y:0,z:0,mm:100,density:7850,cut:[]}
const r=panel(s,200,.3,1,10),D=2e11*.1**3/(12*.91)
const a=panel({...s,density:1962.5},200,.3,-2,10)
assert(Math.abs(a.freq[0]/r.freq[0]-2)<1e-6)
assert(Math.abs(Math.max(...a.w)/Math.min(...r.w)+2)<1e-6)
assert(panel({...s,cut:[[.1,.1],[.1,.2],[.2,.1]]},200,.3,1,6).freq[0]>0)
console.log(JSON.stringify([-Math.min(...r.w)*.001*D/1e7,r.freq[0]*Math.PI*200*Math.sqrt(785/D)]))
"""])
error=np.abs(np.array(json.loads(res))/[deflection,omega]-1)
print('flat reference',deflection,omega,'relative differences',error)
assert max(error)<.02
