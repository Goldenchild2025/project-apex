const ts=require('typescript'),fs=require('fs'),assert=require('node:assert/strict');
function compile(src,fileName){const res=ts.transpileModule(src,{fileName,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX},reportDiagnostics:true});assert.deepEqual(res.diagnostics.map(d=>d.messageText),[]);return res.outputText}
function run(p,mocks={}){const obj={};new Function('exports','require',compile(fs.readFileSync(p,'utf8'),p))(obj,n=>mocks[n]);return obj}
async function test(){
const lib=run('lib/checkout.ts');
Object.assign(process.env,{STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_WEBHOOK_SECRET:'fixture',NEXT_PUBLIC_SUPABASE_URL:'https://yixieujxjygnphefhtzm.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'fixture',NEXT_PUBLIC_SUPABASE_ANON_KEY:'fixture'});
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
session={status:'complete',metadata,customer:'c',id:'s',currency:'usd',payment_status:'paid',amount_total:amount,mode:tier==='pro'?'subscription':'payment',line_items:{data:[{price,quantity:1}]},subscription:tier==='pro'?{metadata,status:'active',customer:'c',id:'sub',items:{data:[{price}]}}:null};
event={type:'checkout.session.completed',data:{object:session}};
settled=[];
for(const patch of [{payment_status:'unpaid'},{amount_total:1},{currency:'eur'},{livemode:true},{metadata:{...metadata,tier:'unknown'}},{status:'open'},...(tier==='pro'?[{subscription:null}]:[])]){
const original=session;session={...session,...patch};await fire();assert.equal(settled.length,0);session=original;
}
assert.equal((await fire()).status,200);assert.equal(settled[0].p_tier,tier);
console.log(tier,'verified');
}
const checkout=run('app/api/create-checkout-session/route.ts',mocks).POST;
assert.equal((await checkout(new Request('https://example.invalid'))).status,401);
}
test().catch(e=>{console.error(e);process.exitCode=1});
