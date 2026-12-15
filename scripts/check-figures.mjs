import assert from 'node:assert/strict'
import {platePlot,displacementPlot} from '../client/reviewFigures.js'
const plate=platePlot({item:{w:200,h:100,d:8,p:{windowCut:[[-10,-10],[10,-10],[10,10]]},holes:[[20,20,12],[80,80,12]]},flags:[],state:'LIMIT / H1 Z1'},{zones:[[10,10,30,30]],margin:3})
assert(plate.includes('90,40 110,40 110,60'))
assert(plate.includes('r="6" fill="#bb2735"'))
assert(plate.includes('r="6" fill="#176781"'))
for(const peak of [0,4])assert(!/NaN|Infinity/.test(displacementPlot([[1,50,2,0,peak],[2,100,3,0,peak]],0)))
