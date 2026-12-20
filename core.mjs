import {zipSync,strToU8} from 'fflate';
import {buildVerifiedMediaCapsule} from './media-capsule.mjs';
import {bytesToBase64,decodeLoafText,decodeLoafVisualShards} from './binary-formats.mjs';
const str=v=>typeof v==='string'&&v.trim()&&v.length<=100?v.trim():null;
const seconds=v=>Number.isFinite(v)&&v>=0&&v<=86400;
const key=x=>JSON.stringify([x.episode,x.slot,x.campaign]);
function item(x){
 if(!x||!str(x.episode)||!str(x.slot)||!str(x.campaign))throw Error('Each cue needs episode, slot and campaign');
 return {...x,episode:str(x.episode),slot:str(x.slot),campaign:str(x.campaign)};
}
export function parseCsv(s){
 if(typeof s!=='string'||s.length>131072)throw Error('CSV exceeds limit');
 const rows=[];let row=[],f='',q=false,closed=false;
 for(let i=0;i<s.length;i++){let c=s[i];
  if(q){if(c==='"'){if(s[i+1]==='"'){f+='"';i++}else{q=false;closed=true}}else f+=c;continue}
  if(c==='"'&&!f&&!closed){q=true;continue}
  if(c===','||c==='\n'||c==='\r'){row.push(f);f='';closed=false;if(c!==','){if(c==='\r'&&s[i+1]==='\n')i++;rows.push(row);row=[]}continue}
  if(closed||c==='"')throw Error('Invalid CSV');f+=c;
 }
 if(q)throw Error('Unclosed CSV quote');if(f||row.length||closed){row.push(f);rows.push(row)}
 const h=rows.shift();if(!h||new Set(h).size!==h.length||h.some(x=>!x))throw Error('Invalid CSV header');
 return rows.map(r=>{if(r.length!==h.length)throw Error('CSV column mismatch');const o=Object.fromEntries(h.map((k,i)=>[k,r[i]]));for(const k of ['start','duration'])if(k in o)o[k]=o[k]===''?null:Number(o[k]);return o});
}
export function audit(input,limit=1000){
 if(!Array.isArray(input?.booked)||!Array.isArray(input?.observed)||!input.booked.length||input.booked.length+input.observed.length>limit)throw Error('Invalid booking or observation count');
 if(new TextEncoder().encode(JSON.stringify(input)).length>262144)throw Error('Input exceeds 256 KiB');
 const tol=input.tolerance??2;if(!seconds(tol)||tol>300)throw Error('Tolerance must be 0 to 300 seconds');
 const bookings=input.booked.map(item),observed=input.observed.map(item),expected=new Map(),actual=new Map(),issues=[];
 const flag=(code,x,detail)=>issues.push({code,episode:x.episode,slot:x.slot,campaign:x.campaign,detail});
 for(const b of bookings){if(!seconds(b.start)||!seconds(b.duration)||b.duration===0)throw Error('Invalid booked timing');if(expected.has(key(b)))throw Error('Duplicate booking key');expected.set(key(b),b)}
 for(const o of observed){
  if(!seconds(o.start)||!seconds(o.duration)||o.duration===0)throw Error('Invalid observed timing');
  const k=key(o),b=expected.get(k);if(actual.has(k))flag('duplicate',o,'Multiple observations for this booking');actual.set(k,o);
  if(!b){flag('unbooked',o,'No matching booking');continue}
  if(Math.abs(o.start-b.start)>tol)flag('start-shift',o,'Start delta '+(o.start-b.start)+'s');
  if(Math.abs(o.duration-b.duration)>tol)flag('duration-shift',o,'Duration delta '+(o.duration-b.duration)+'s');
  if(b.creative&&o.creative!==b.creative)flag('creative-mismatch',o,'Observed creative differs from booking');
 }
 for(const b of bookings)if(!actual.has(key(b)))flag('missing',b,'No matching observation');
 const episodes=new Map();for(const o of observed){if(!episodes.has(o.episode))episodes.set(o.episode,[]);episodes.get(o.episode).push(o)}
 for(const list of episodes.values()){list.sort((a,b)=>a.start-b.start);let end=-1;for(const o of list){if(o.start<end)flag('overlap',o,'Observed placements overlap');end=Math.max(end,o.start+o.duration)}}
 return {schema:'podcast-ad-cue-review-v1',gate:issues.length?'review':'match',booked:bookings.length,observed:observed.length,toleranceSeconds:tol,issues,limitations:['Compares supplied placement records. A cue match does not establish an impression, download or billable delivery.','Times are seconds from episode start. Verify the audio and campaign terms separately.']};
}
export async function pack(input,limit=1000,carrier=true){
 const report=audit(input,limit),json=JSON.stringify(report,null,2);
 const cell=v=>{let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const csv=[['code','episode','slot','campaign','detail'],...report.issues.map(x=>[x.code,x.episode,x.slot,x.campaign,x.detail])].map(r=>r.map(cell).join(',')).join('\r\n');
 const files={'cue-report.json':strToU8(json),'issues.csv':strToU8(csv)};let capsule=null;
 if(carrier){
  const format=input.format??'pngspeak';
  const r=await buildVerifiedMediaCapsule({format,title:'Podcast cue review',files:[{path:'cue/report.json',dataBase64:bytesToBase64(strToU8(json))},{path:'cue/issues.csv',dataBase64:bytesToBase64(strToU8(csv))}]});
  files['cue.loaf']=strToU8(r.loaf.text);
  for(const s of r.carrier.shards)files['carrier-'+s.index+(format==='pngspeak'?'.png':'.gif')]=Uint8Array.from(atob(s.dataBase64),c=>c.charCodeAt(0));
  capsule={format,verified:r.verified,shards:r.carrier.totalShards};
 }
 return {report,capsule,zipBase64:bytesToBase64(zipSync(files))};
}
export async function verifyCarrier(input){
 if(input?.format==='loaf')return decodeLoafText(input.text);
 if(!['pngspeak','gptgif'].includes(input?.format)||!Array.isArray(input.shards)||input.shards.length>8)throw Error('Invalid carrier input');
 return decodeLoafVisualShards(input.shards.map(dataBase64=>({dataBase64})),input.format);
}
