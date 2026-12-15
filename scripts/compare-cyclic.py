"""Compare full XYZ browser CSV reports with reference-modes.py period output for ring.mjs."""
import csv,sys,math
with open(sys.argv[1]) as f:
    periods=list(map(float,f))
assert len(periods)==10500
for axis,V in zip('XYZ',[234.66920664563327,243.125430843313,234.66920664563028]):
    with open(sys.argv[2]+axis+'.csv',encoding='utf-8-sig') as f:
        rows=list(csv.reader(f))
    assert rows[3][0]==axis and math.isclose(float(rows[3][-1]),V,rel_tol=5e-7)
    start=next(i for i,r in enumerate(rows) if r[-1]=='Harmonic')+1
    modes=rows[start:start+len(periods)]
    assert len(modes)==len(periods) and float(modes[-1][4])==100
    err=max(abs(float(row[1])/T-1) for row,T in zip(modes,periods))
    assert err<5e-7
    print(axis,len(modes),'max relative CSV error',err,'base kN',rows[3][-1])
