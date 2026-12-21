const assert = require('node:assert/strict');
// Run from the repository root with Node, FFmpeg, and Playwright Chromium installed.
const {chromium} = require('playwright');
const {spawn,execFileSync}=require('node:child_process');
const fs=require('node:fs');
const http=require('node:http');
const os=require('node:os');
const path=require('node:path');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apex-media-'));
const wav=path.join(dir,'song.wav'), mp4=path.join(dir,'film.mp4');
execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=440:duration=20','-c:a','pcm_s16le',wav]);
execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=c=blue:s=320x180:d=20:r=15','-f','lavfi','-i','sine=frequency=550:duration=20','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart','-shortest',mp4]);
let base, server, app, browser;
(async()=>{
 try{
  server=http.createServer((req,res)=>{
   const u=new URL(req.url,base);
   if(req.headers.origin)res.setHeader('Access-Control-Allow-Origin',req.headers.origin);
   res.setHeader('Access-Control-Allow-Headers','*');res.setHeader('Access-Control-Allow-Methods','GET, HEAD, OPTIONS');
   if(req.method==='OPTIONS'){res.writeHead(204).end();return}
   if(u.pathname==='/song.wav'||u.pathname==='/film.mp4'){
    const file=fs.readFileSync(u.pathname.endsWith('.wav')?wav:mp4);
    const type=u.pathname.endsWith('.wav')?'audio/wav':'video/mp4';
    const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if(range){const start=+range[1],end=range[2]?Math.min(+range[2],file.length-1):file.length-1;res.writeHead(206,{'Content-Type':type,'Content-Range':`bytes ${start}-${end}/${file.length}`,'Accept-Ranges':'bytes','Content-Length':end-start+1}).end(file.subarray(start,end+1));}
    else res.writeHead(200,{'Content-Type':type,'Content-Length':file.length,'Accept-Ranges':'bytes'}).end(file);
    return;
   }
   const rows=[
    {id:'song',title:'Fixture Song',creator_name:'Fixture Artist',genre:'Southern Hip-Hop / Southern Rap',upvotes:1,video_url:base+'/song.wav'},
    {id:'film',title:'Fixture Film',creator_name:'Fixture Director',genre:'AI Movies',upvotes:0,video_url:base+'/film.mp4'},
    {id:'still',title:'Fixture Still',creator_name:'Fixture Artist',genre:'AI Movies',upvotes:0,video_url:base+'/image.png'},
    {id:'broken',title:'Fixture Broken',creator_name:'Fixture Artist',genre:'AI Movies',upvotes:0,video_url:base+'/missing.mp4'}
   ];
   if(u.pathname.startsWith('/rest/v1/')){
    const selected=u.pathname==='/rest/v1/films'?rows.filter(row=>!u.searchParams.has('id')||u.searchParams.get('id')==='eq.'+row.id):[];
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(selected));return;
   }
   res.writeHead(404,{'Content-Type':'application/json'}).end(JSON.stringify({message:'Not found'}));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  base='http://127.0.0.1:'+server.address().port;
  const portProbe=http.createServer();
  await new Promise(r=>portProbe.listen(0,'127.0.0.1',r));
  const appPort=String(portProbe.address().port);
  await new Promise(r=>portProbe.close(r));
  app=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--hostname','127.0.0.1','--port',appPort],{cwd:process.cwd(),env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:base,NEXT_PUBLIC_SUPABASE_ANON_KEY:'fixture-key',SUPABASE_SERVICE_ROLE_KEY:'fixture-key',NEXT_TELEMETRY_DISABLED:'1'},stdio:['ignore','ignore','ignore']});
  const url='http://127.0.0.1:'+appPort; let ready=false;
  for(let i=0;i<90;i++){if(app.exitCode!==null)throw new Error('Next.js test server exited');try{const r=await fetch(url);if(r.ok){ready=true;break}}catch{}await delay(1000)}
  assert(ready,'Dev server ready');
  browser=await chromium.launch({executablePath:process.env.APEX_PLAYWRIGHT_EXECUTABLE || undefined,args:JSON.parse(process.env.APEX_PLAYWRIGHT_ARGS || '[]')});
  for(const mobile of [true,false]){
   const page=await browser.newPage({viewport:mobile?{width:393,height:852}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile});
   await page.goto(url);
   const song=page.getByRole('button',{name:'Play Fixture Song',exact:true});
   await song.waitFor({state:'visible',timeout:20000});
   const audio=page.locator('audio[aria-label="Audio player for Fixture Song"]');
   const film=page.getByRole('button',{name:'Play Fixture Film',exact:true});
   const video=page.locator('video[aria-label="Video player for Fixture Film"]');
   assert.equal(await song.evaluate(el=>getComputedStyle(el).opacity),'1');
   assert.equal(await audio.evaluate(el=>el.paused),true);
   await song.click();
   await page.waitForFunction(()=>{let a=document.querySelector('audio[aria-label="Audio player for Fixture Song"]');return a?.currentTime>0.1&&!a.paused;});
   assert.equal(await audio.evaluate(el=>el.controls),false);
   const seekSong=page.getByRole('slider',{name:'Seek Fixture Song',exact:true});
   await seekSong.press('Home'); await page.getByRole('button',{name:'Forward 10 seconds Fixture Song',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('audio[aria-label="Audio player for Fixture Song"]').currentTime>9);
   await page.getByRole('button',{name:'Back 10 seconds Fixture Song',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('audio[aria-label="Audio player for Fixture Song"]').currentTime<15);
   await page.getByRole('button',{name:'Repeat Fixture Song',exact:true}).click();
   assert.equal(await audio.evaluate(el=>el.loop),true);
   await page.getByRole('button',{name:'Repeat Fixture Song',exact:true}).click();
   assert.equal(await audio.evaluate(el=>el.loop),false);
   await page.getByRole('button',{name:'Mute Fixture Song',exact:true}).click();
   assert.equal(await audio.evaluate(el=>el.muted),true);
   await page.getByRole('button',{name:'Unmute Fixture Song',exact:true}).click();
   assert.equal(await audio.evaluate(el=>el.muted),false);
   await page.getByRole('slider',{name:'Volume Fixture Song',exact:true}).press('Home');
   assert.equal(await audio.evaluate(el=>el.volume),0);
   await page.getByRole('slider',{name:'Volume Fixture Song',exact:true}).press('End');
   assert.equal(await audio.evaluate(el=>el.volume),1);
   assert.equal(await page.locator('body').evaluate(el=>el.scrollWidth<=window.innerWidth+1),true);
   await seekSong.press('Home');
   // Outside click collapses the UI, but audio keeps playing.
   await page.getByRole('heading',{name:'Recent Virtual Drops',exact:true}).click();
   await seekSong.waitFor({state:'hidden'});
   assert.equal(await audio.evaluate(el=>el.paused),false);
   await page.getByRole('button',{name:'Show controls for Fixture Song',exact:true}).click();
   await seekSong.waitFor({state:'visible'});
   await page.getByRole('button',{name:'Hide controls for Fixture Song',exact:true}).click();
   await seekSong.waitFor({state:'hidden'});
   assert.equal(await audio.evaluate(el=>el.paused),false);
   await page.getByRole('button',{name:'Show controls for Fixture Song',exact:true}).click();
   assert.equal(await page.getByRole('button',{name:'Close stream player'}).count(),0);
   await page.getByRole('button',{name:'Pause Fixture Song',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('audio[aria-label="Audio player for Fixture Song"]').paused);
   await page.getByRole('button',{name:'Play Fixture Song',exact:true}).click();
   await film.click();
   await page.waitForFunction(()=>{let v=document.querySelector('video[aria-label="Video player for Fixture Film"]');return v?.currentTime>0.1&&!v.paused;});
   assert.equal(await audio.evaluate(el=>el.paused),true);
   await seekSong.waitFor({state:'hidden'});
   const seekFilm=page.getByRole('slider',{name:'Seek Fixture Film',exact:true});
   await seekFilm.waitFor({state:'visible'});
   assert.equal(await video.evaluate(el=>!el.controls&&el.playsInline),true);
   await page.getByRole('heading',{name:'Recent Virtual Drops',exact:true}).click();
   await seekFilm.waitFor({state:'hidden'});
   assert.equal(await video.evaluate(el=>el.paused),false);
   await page.getByRole('button',{name:'Show controls for Fixture Film',exact:true}).click();
   await seekFilm.waitFor({state:'visible'});
   await page.getByRole('combobox',{name:'Playback speed Fixture Film',exact:true}).selectOption('1.5');
   assert.equal(await video.evaluate(el=>el.playbackRate),1.5);
   const fullscreen=page.getByRole('button',{name:'Fullscreen Fixture Film',exact:true});
   await fullscreen.click();
   await page.waitForFunction(()=>Boolean(document.fullscreenElement) && getComputedStyle(document.fullscreenElement).display==='flex');
   assert.ok(await video.evaluate(el=>el.clientHeight>200));
   await page.getByRole('button',{name:'Exit fullscreen Fixture Film',exact:true}).click();
   await page.waitForFunction(()=>!document.fullscreenElement);
   await page.getByRole('button',{name:'Pause Fixture Film',exact:true}).click();
   assert.equal(await video.evaluate(el=>el.paused),true);
   await page.getByRole('button',{name:'Play Fixture Film',exact:true}).click();
   await page.getByRole('button',{name:'Listen Live',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('video[aria-label="Video player for Fixture Film"]').paused);
   await seekFilm.waitFor({state:'hidden'});
   await page.getByRole('button',{name:'Play Fixture Song',exact:true}).click();
   await page.waitForFunction(()=>!document.querySelector('audio[aria-label="Audio player for Fixture Song"]').paused);
   assert.equal(await page.locator('audio:not([aria-label])').evaluateAll(els=>els.every(el=>el.paused)),true);
   await page.getByRole('button',{name:'Play Fixture Broken',exact:true}).click();
   await page.getByRole('alert').filter({hasText:'Unable to play this stream'}).waitFor();
   await page.getByRole('button',{name:'Retry Fixture Broken',exact:true}).waitFor();
   assert.equal(await page.getByRole('button',{name:'Play Fixture Still',exact:true}).count(),0);
   await page.getByRole('button',{name:'1 Upvotes',exact:true}).click();
   await page.getByRole('heading',{name:'Sign In to Apex',exact:true}).waitFor();
   console.log((mobile?'MOBILE':'DESKTOP')+'_INLINE_PLAYBACK_PASS');
   await page.close();
  }
 }finally{
  await browser?.close();
  app?.kill(); server?.closeAllConnections();server?.close();
  fs.rmSync(dir,{recursive:true,force:true});
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
