const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(process.argv[2],'utf8');
async function run(href,oauth){
  const els=[];const mk=()=>{const e={style:{},h:{},setAttribute(){},addEventListener(n,f){this.h[n]=f},insertAdjacentElement(_,x){els.push(x)}};return e};
  let replaced=false,call=null;
  const window={location:{href,origin:'https://wafi-wallet.vercel.app',pathname:'/'},document:{getElementById:()=>null,createElement:mk},history:{replaceState(){replaced=true}},addEventListener(){}};
  vm.runInNewContext(src,{window,URL,URLSearchParams});
  window.WafiGoogleAuth.init({auth:{signInWithOAuth:async a=>{call=a;return oauth()}}},{after:mk()});
  const [btn,msg]=els; return {btn,msg,replaced,get call(){return call}};
}
(async()=>{
  const o='https://wafi-wallet.vercel.app/';
  let r=await run(o,()=>({error:null}));
  await r.btn.h.click(); assert.equal(r.call.provider,'google'); assert.equal(r.call.options.redirectTo,o.slice(0,-1)); assert(!r.msg.textContent); console.log('PASS click calls Google with redirectTo');
  r=await run(o+'?error=access_denied&error_description=x',()=>({}));
  assert(r.msg.textContent.includes('إلغاء')&&r.replaced); console.log('PASS cancel (query)');
  r=await run(o+'#error=server_error&error_code=unexpected_failure',()=>({}));
  assert(r.msg.textContent.includes('تعذّر')); console.log('PASS error (hash)');
  r=await run(o,()=>({error:{message:'x'}})); await r.btn.h.click(); assert(r.msg.textContent&&!r.btn.disabled); console.log('PASS returned error');
  r=await run(o,()=>{throw new Error('net')}); await r.btn.h.click(); assert(r.msg.textContent&&!r.btn.disabled); console.log('PASS network failure');
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
