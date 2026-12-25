const ts=require('typescript'),fs=require('fs'),assert=require('node:assert/strict');
function compile(src,fileName){const res=ts.transpileModule(src,{fileName,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX},reportDiagnostics:true});assert.deepEqual(res.diagnostics.map(d=>d.messageText),[]);return res.outputText}
function run(p,mocks={}){const obj={};new Function('exports','require',compile(fs.readFileSync(p,'utf8'),p))(obj,n=>mocks[n]);return obj}
async function test(live){
const lib=run('lib/checkout.ts');
Object.assign(process.env,{VERCEL_ENV:live?'production':'preview',STRIPE_SECRET_KEY:live?'sk_live_fixture':'sk_test_fixture',STRIPE_WEBHOOK_SECRET:'fixture',NEXT_PUBLIC_SUPABASE_URL:live?lib.liveDatabase:lib.testDatabase,SUPABASE_SERVICE_ROLE_KEY:'fixture',NEXT_PUBLIC_SUPABASE_ANON_KEY:'fixture'});
assert(!lib.checkoutEnvironment(process.env.STRIPE_SECRET_KEY,live?lib.testDatabase:lib.liveDatabase));
assert(!lib.checkoutEnvironment(live?'sk_test_fixture':'sk_live_fixture',process.env.NEXT_PUBLIC_SUPABASE_URL));
assert(!lib.checkoutEnvironment(live?'sk_test_fixture':'sk_live_fixture',live?lib.testDatabase:lib.liveDatabase));
let session,event,settled=[];
const mocks={'@/lib/checkout':lib,'next/server':{NextResponse:Response},stripe:{default:class{
webhooks={constructEvent:(_,sig)=>{if(sig!=='fixture')throw Error('invalid');return event}};
checkout={sessions:{retrieve:async()=>session}};
}},'@supabase/supabase-js':{createClient:()=>({rpc:async(n,args)=>{settled.push(args);return {error:null}}})}};
const hook=run('app/api/webhook/stripe/route.ts',mocks).POST;
const fire=async(sig='fixture')=>hook(new Request('https://example.invalid',{method:'POST',headers:{'stripe-signature':sig}}));
assert.equal((await fire('bad')).status,400);
for(const [tier,amount] of Object.entries(lib.prices)){
const price={unit_amount:amount,currency:'usd',id:'p',recurring:tier==='pro'?{interval:'month',interval_count:1}:null};
const metadata={userId:'u',filmId:'f',orderId:'o',tier};
session={livemode:live,status:'complete',metadata,customer:'c',id:'s',currency:'usd',payment_status:'paid',amount_total:amount,mode:tier==='pro'?'subscription':'payment',line_items:{data:[{price,quantity:1}]},subscription:tier==='pro'?{metadata,status:'active',customer:'c',id:'sub',items:{data:[{price}]}}:null};
event={livemode:live,type:'checkout.session.completed',data:{object:session}};
settled=[];
for(const patch of [{payment_status:'unpaid'},{amount_total:1},{currency:'eur'},{livemode:!live},{metadata:{...metadata,tier:'unknown'}},{status:'open'},...(tier==='pro'?[{subscription:null}]:[])]){
const original=session;session={...session,...patch};await fire();assert.equal(settled.length,0);session=original;
}
assert.equal((await fire()).status,200);assert.equal(settled[0].p_tier,tier);
console.log(tier,'verified');
}
// Simulate a full authenticated checkout without contacting Stripe or Supabase.
let stripeParams, updates=[];
const client={auth:{getUser:async()=>({data:{user:{id:'u'}}})},from(table){
  let reserved; const chain={
    select(){return chain},eq(){return chain},insert(values){reserved=values;return chain},
    update(patch){updates.push({table,patch});return chain},
    single:async()=>({data:{id:'o',...reserved}}),
    maybeSingle:async()=>({data:table==='films'?{id:'f',user_id:'u',tier:'free'}:{}}),
    limit:async()=>({data:[]})
  };
  return chain;
}};
mocks['@supabase/supabase-js'].createClient=()=>client;
mocks.stripe.default=class {
  checkout={sessions:{create:async params=>{
    stripeParams=params;
    return {id:'cs_fixture',status:'open',url:'https://checkout.stripe.com/fixture'};
  },retrieve:async()=>session}};
  webhooks={constructEvent:()=>event};
};
const checkout=run('app/api/create-checkout-session/route.ts',mocks).POST;
assert.equal((await checkout(new Request('https://example.invalid'))).status,401);
for(const tier of Object.keys(lib.prices)){
 const result=await checkout(new Request('https://example.invalid',{method:'POST',
   headers:{authorization:'Bearer fixture'},body:JSON.stringify({filmId:'f',tier})}));
 assert.equal(result.status,200);
 assert.equal(stripeParams.metadata.orderId,'o');
 assert.equal(stripeParams.mode,tier==='pro'?'subscription':'payment');
 for(const url of [stripeParams.success_url,stripeParams.cancel_url])
   assert.equal(new URL(url).hostname,live?'projectapexlive.com':'apex-platform-live-git-staging-infernocomputerspecialist-5250.vercel.app');
}
if(live){
 const legacy=run('app/api/webhook/stripe/route.ts',mocks).POST;
 session={...session,metadata:{filmId:'f',userId:'u',tier:'boost'},subscription:null,mode:'payment',
  amount_total:1500,line_items:{data:[{quantity:1,price:{currency:'usd',unit_amount:1500}}]}};
 event={type:'checkout.session.completed',livemode:true,data:{object:session}};
 updates=[];
 assert.equal((await legacy(new Request('https://example.invalid',{method:'POST',headers:{'stripe-signature':'fixture'}}))).status,200);
 assert.equal(updates[0].patch.tier,'boost');
}
console.log(live?'production fixtures passed':'staging fixtures passed');
}
test(false).then(()=>test(true)).catch(e=>{console.error(e);process.exitCode=1});
