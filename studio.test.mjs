import test from 'node:test';
import assert from 'node:assert/strict';
import {audit,pack,parseCsv} from './core.mjs';
import worker from './worker.mjs';
const cue={episode:'ep1',slot:'mid1',campaign:'demo',creative:'a',start:60,duration:30};
const input={booked:[cue],observed:[{...cue,start:65}]};
test('identifies shifted, missing and overlapping placements',()=>{
 const r=audit({...input,booked:[cue,{...cue,slot:'mid2',start:100}],observed:[...input.observed,{...cue,slot:'extra',start:70}]});
 assert.deepEqual(r.issues.map(i=>i.code),['start-shift','unbooked','missing','overlap']);
});
test('parses quoted cue CSV and validates bookings',()=>{
 assert.deepEqual(parseCsv('episode,slot,campaign,start,duration\n"ep,1",mid,demo,60,30'),[{episode:'ep,1',slot:'mid',campaign:'demo',start:60,duration:30}]);
 assert.throws(()=>audit({...input,booked:[cue,cue]}));
});
test('exports a verified visual capsule',async()=>{const r=await pack(input,100,true);assert.ok(r.capsule.verified);assert.ok(r.zipBase64)});
test('free preview works',async()=>{const r=await worker.fetch(new Request('https://example.com/v1/preview',{method:'POST',body:JSON.stringify(input)}));assert.equal(r.status,200);assert.ok((await r.json()).zipBase64)});
