const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true}),base=process.argv[2]||'http://127.0.0.1:8134/';
 const errs=[];let total=0;
 try{
 for(const [width,height] of [[360,740],[390,844],[768,1024],[1280,800],[844,390]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(3500);p.on('pageerror',e=>errs.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)errs.push(r.url())});
  const fits=async()=>{assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),p.url()+' overflow');total++};
  const value=async(sel)=>p.locator(sel).innerText();
  await p.goto(base+(base.startsWith('file:')?'index.html':''));await p.click('[data-v="1"]');assert.match(await value('#vres'),/다음 날/);await fits();
  for(const slug of ['review','deadline','hint']){
   await p.goto(base+slug+'/'+(base.startsWith('file:')?'index.html?build=1':''));await fits();assert.ok(await p.locator('#pane .labtip').isVisible());
   if(slug==='review')await p.locator('#tryConf').fill('90');
   if(slug==='deadline')await p.click('[data-len="3"]');
   await p.click('#nextLab');await fits();
   if(slug==='review'){assert.match(await value('#promptText'),/90%/);await p.click('#switchTry');assert.match(await value('#pane .marked'),/90%/);await p.click('#switchTry')}
   if(slug==='hint'){await p.click('[data-units="100"]');assert.match(await value('#observed'),/8.33%/)}
   if(slug==='deadline')assert.equal(await value('#clashCount'),'3일');
   await p.click('#nextLab');await fits();let after=await value('#pane .marked');
   if(slug==='hint')assert.match(after,/50.00%/);
   if(slug==='review')assert.match(after,/90%/);
   if(slug==='deadline')assert.match(after,/겹침 0일/);
   await p.click('#basicPrompt');assert.notEqual(await value('#pane .marked'),after);await p.click('#exactPrompt');assert.equal(await value('#pane .marked'),after);
   await p.click('.brief summary');assert.ok((await value('pre')).length>16);await fits();await p.click('.brief summary');
   await p.click('#nextLab');await fits();
   if(slug==='deadline'){await p.click('#hour3');assert.ok(await p.locator('#calendar').isDisabled());await p.click('#hour1');assert.ok(await p.locator('#calendar').isEnabled())}
   if(slug==='hint'){await p.click('[data-units="200"]');assert.match(await value('#observed'),/69.23%/)}
   if(slug==='review'){await p.click('#verifyNow');assert.match(await value('#pane'),/전력 사용량/);await p.check('[name=trialAnswer][value=B]');await p.click('#testDone');assert.match(await value('#testScore'),/정답입니다/)}
   await p.click('#labnav a');await p.waitForSelector('#nextTour');
   for(let k=0;k<3;k++){
    let sz=await p.evaluate(()=>{let q=x=>document.querySelector(x).getBoundingClientRect().toJSON();return [q('.pinTarget'),q('.walkCard')]});
    let [a,b]=sz;
    if(!(a.bottom<=b.top||b.bottom<=a.top||a.right<=b.left||b.right<=a.left)||a.top<0||a.bottom>height+1||b.left<0||b.right>width+1||b.top<0||b.bottom>height+1)errs.push([slug,k,width,[a.top,a.bottom,a.left,a.right],[b.top,b.bottom,b.left,b.right]]);
    await fits();await p.click('#nextTour')
   }
   await p.waitForSelector('#explain');await p.click('#explain');await p.waitForSelector('#exitTour');await p.keyboard.press('Escape');await p.waitForSelector('#explain');await fits()
  }
  console.log('checked',width,height);await p.close()
 }
 console.log('checks',total,'errors',JSON.stringify(errs));assert.equal(errs.length,0)
 }finally{await browser.close()}
})()
