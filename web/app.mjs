import {pack,parseCsv} from '../core.mjs';
const $=id=>document.getElementById(id);
function act(f){return async()=>{try{await f()}catch(e){$('status').textContent=e.message}}}
function read(){return JSON.parse($('input').value)}
function save(s){const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0)),u=URL.createObjectURL(new Blob([b],{type:'application/zip'}));const a=document.createElement('a');a.href=u;a.download='podcast-cue-evidence.zip';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
$('sample').onclick=()=>{const a={episode:'ep-1',slot:'mid-1',campaign:'demo',creative:'spot-a',start:300,duration:30};$('input').value=JSON.stringify({booked:[a],observed:[{...a,start:305}],tolerance:2,format:'pngspeak'},null,2)};
for(const id of ['booked','observed'])$(id).onchange=act(async()=>{const f=$(id).files[0];if(!f||f.size>131072)throw Error('CSV exceeds limit');const v=read();v[id]=parseCsv(await f.text());$('input').value=JSON.stringify(v,null,2)});
$('local').onclick=act(async()=>{const r=await pack(read(),100,false);$('status').textContent=JSON.stringify(r.report,null,2);save(r.zipBase64)});
async function post(path,session){const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json',...(session?{'stripe-checkout-session':session}:{})},body:JSON.stringify(read())});const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j}
$('checkout').onclick=act(async()=>{const r=await post('/v1/checkout');$('pay').href=r.checkoutUrl;$('pay').hidden=false;$('session').value=r.sessionId});
$('verify').onclick=act(async()=>{const r=await post('/v1/stripe-report',$('session').value);save(r.zipBase64)});
$('sample').click();
