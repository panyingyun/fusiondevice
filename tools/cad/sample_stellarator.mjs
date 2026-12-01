/** Sample the production geometry, so CAD does not duplicate the coil formulas. */
import {mkdir,writeFile} from 'node:fs/promises';
import {coilPoint,planarPoint,TAU} from '../../src/devices/stellarator/physics.js';
const out=new URL('../../source-assets/stellarator/',import.meta.url);await mkdir(out,{recursive:true});
const samples={schemaVersion:1,referenceIota:1,samples:96,
 modular:Array.from({length:50},(_,k)=>Array.from({length:96},(_,j)=>coilPoint(k,j/96*TAU,1))),
 planar:Array.from({length:20},(_,k)=>Array.from({length:96},(_,j)=>planarPoint(k,j/96*TAU)))};
await writeFile(new URL('geometry-reference.json',out),JSON.stringify(samples));
console.log('Sampled production stellarator: 50 nonplanar / 20 planar closed paths, iota = 1');
