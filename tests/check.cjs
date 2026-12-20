const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8129/', tag=process.argv[3]||'local';
const out=path.join(__dirname,'out');fs.mkdirSync(out,{recursive:true});
const report=[], date='2027-03-02';
async function main(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
 for(const [width,height] of [[390,844],[1280,800]]){
  const ctx=await browser.newContext({viewport:{width,height},acceptDownloads:true});
  const page=await ctx.newPage(), errors=[],external=[];page.setDefaultTimeout(3000);page.setDefaultNavigationTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)external.push(r.url())});
  page.on('dialog',d=>d.accept());
  const click=id=>page.locator('#'+id).click();
  const fill=(id,v)=>page.locator('#'+id).fill(String(v));
  const read=()=>page.locator('body').innerText();
  const get=()=>page.evaluate(()=>JSON.parse(JSON.stringify(state)));
  const go=async(name,scenario='')=>{
   const response=await page.goto(base+name+(base.startsWith('file:')?'index.html':'')+'?today='+date+(scenario?'&scenario='+scenario:''));
   if(!base.startsWith('file:'))assert.equal(response.status(),200);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  };
  const fresh=async(name)=>{await go(name);await page.evaluate(()=>{localStorage.clear();sessionStorage.clear()});await page.reload()};
  async function test(id,fn){try{await fn();report.push({width,id,pass:true})}catch(e){report.push({width,id,pass:false,error:String(e).slice(0,500)});console.log(width,id,String(e).slice(0,400))}}
  async function first(answer,denom='alarm'){await page.locator('input[name=denom][value='+denom+']').check();await fill('answer',answer);await fill('reason','계산 근거');await click('first')}
  async function hintLevel(n){for(let i=0;i<n;i++){await click('hint');if(i<2){const expected=await page.evaluate(i=>state.bank.questions[state.idx].hints[i].answer,i);await fill('ha'+i,expected);await page.locator('[data-check="'+i+'"]').click()}}}
  async function retry(n){await fill('retry',n);await click('final')}
  async function selectQ(i){await page.locator('[data-idx="'+i+'"]').click()}
  async function restore(){const before=await get();await page.locator('details').last().evaluate(e=>e.open=true);if(!await page.locator('#export').isVisible())await page.locator('#export').scrollIntoViewIfNeeded();
   const d=page.waitForEvent('download');await click('export');const f=await d;const file=path.join(out,tag+'-'+width+'-'+await page.evaluate(()=>TYPE)+'.json');await f.saveAs(file);await click('reset');await page.locator('#importFile').setInputFiles(file);await page.waitForFunction(()=>document.querySelector('#msg').textContent.includes('복원'));assert.deepEqual(await get(),before)}
  await test('gallery',async()=>{await go('');assert.equal(await page.locator('.worklinks a:first-child').count(),3);assert.equal(await page.locator('.worklinks a:last-child').count(),3)});
  await test('A-1',async()=>{await fresh('hint/');await click('first');assert.equal(Object.keys((await get()).units['조건부확률']).length,0);assert.equal(await page.getByRole('button',{name:'힌트 1 열기'}).isDisabled(),true)});
  await test('A-2',async()=>{await first(30,'total');await hintLevel(2);await retry(8.33);let r=(await get()).units['조건부확률'].q1;assert.equal(r.first.answer,30);assert.equal(r.correctFinal,true)});
  await test('A-3',async()=>{await fresh('hint/');for(let [i,a] of [8.33,50,27.94].entries()){await selectQ(i);await first(a);assert.equal((await get()).units['조건부확률']['q'+(i+1)].correctFirst,true)}});
  await test('A-4',async()=>{await fresh('hint/');await first(8.3);await selectQ(2);await first(28);let r=(await get()).units['조건부확률'];assert(r.q1.correctFirst&&r.q3.correctFirst);await fresh('hint/');await first(8);assert.equal((await get()).units['조건부확률'].q1.correctFirst,false)});
  await test('A-5',async()=>{await hintLevel(3);await retry(8.33);let s=await get();await page.reload();assert.deepEqual(await get(),s)});
  await test('A-6',restore);
  await test('A-7',async()=>{await fresh('hint/');await first(8.33);await selectQ(1);await first(30);await hintLevel(2);await retry(50);await selectQ(2);await first(30);await hintLevel(3);await retry(27.94);let r=(await get()).units['조건부확률'];assert.deepEqual([r.q1.reviewDate,r.q2.reviewDate,r.q3.reviewDate],['2027-03-05','2027-03-04','2027-03-03'])});
  await test('A-8',async()=>{let before=await get();await page.locator('#bankFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.waitForFunction(()=>document.querySelector('#msg').textContent.includes('실패'));assert.deepEqual(await get(),before)});
  await test('B-1',async()=>{await fresh('deadline/');const e=await page.evaluate(()=>calc().events);assert.deepEqual(e.filter(x=>x.id==='t1').map(x=>x.date),['2027-03-11','2027-03-12','2027-03-13','2027-03-14','2027-03-15']);assert.deepEqual(e.filter(x=>x.id==='t2').map(x=>x.date),['2027-03-12','2027-03-13','2027-03-14','2027-03-15']);assert.deepEqual(e.filter(x=>x.id==='t3').map(x=>x.date),['2027-04-15','2027-04-16','2027-04-24','2027-04-25','2027-04-26'])});
  await test('B-2',async()=>{let n=(await read());assert(n.includes('작업일 겹침')&&n.includes('03-12')&&n.includes('03-13'))});
  await test('B-3',async()=>{let n=(await read());assert(n.includes('중간고사')&&n.includes('04-15·04-16·04-24'))});
  await test('B-4',async()=>{await page.evaluate(()=>Object.defineProperty(window,'Notification',{value:{requestPermission:async()=> 'denied'},configurable:true}));await click('notify');assert((await read()).includes('알림 권한이 없어도 일정은'));assert((await read()).includes('역산 일정'))});
  await test('B-5',async()=>{let d=page.waitForEvent('download');await click('ics');let f=await d;let p=path.join(out,tag+'-'+width+'-deadline.ics');await f.saveAs(p);let b=fs.readFileSync(p,'utf8');assert.equal((b.match(/BEGIN:VEVENT/g)||[]).length,14);assert.equal((b.match(/BEGIN:VALARM/g)||[]).length,17);assert(b.split('\r\n').every(l=>Buffer.byteLength(l)<=75));assert(b.includes('TRIGGER:-P1D'));assert(!b.replaceAll('\r\n','').includes('\n'))});
  await test('B-6',async()=>{await page.locator('[data-del=t1]').click();await fill('name','새 과제');await fill('course','수업');await fill('due','2027-03-20');await fill('days',2);await click('add');let s=await get();await page.reload();assert.deepEqual(await get(),s)});
  await test('B-7',restore);
  async function reviewAnswer(choice,confidence,reason='근거'){await page.locator('input[name=choice][value='+choice+']').check();await fill('reason',reason);await fill('confidence',confidence);await click('submit')}
  async function revQ(id){await page.locator('[data-q="'+id+'"]').click()}
  await test('C-1',async()=>{await fresh('review/');await reviewAnswer('A',80,'');assert.equal(Object.keys((await get()).records).length,0);assert(!(await read()).includes('최종 답'))});
  await test('C-2',async()=>{await reviewAnswer('A',80);await page.evaluate(()=>document.querySelector('#submit')?.click());assert.equal((await get()).records.pvalue.attempts.length,1)});
  await test('C-3',async()=>{await click('hint');await click('hint');await reviewAnswer('C',60);let r=(await get()).records.pvalue;assert.equal(r.attempts[0].choice,'A');assert.equal(r.attempts[0].confidence,80);assert.equal(r.attempts[1].choice,'C');assert.equal(r.reviewDate,'2027-03-03')});
  await test('C-4',async()=>{await revQ('packing');await reviewAnswer('B',70);await revQ('sensor');await reviewAnswer('D',90);let r=(await get()).records;assert.equal(r.packing.reviewDate,'2027-03-05');assert.equal(r.sensor.reviewDate,'2027-03-05')});
  await test('C-5',async()=>{let s=await get();await page.reload();assert.deepEqual(await get(),s)});
  await test('C-6',async()=>{await page.locator('details').last().evaluate(e=>e.open=true);await page.locator('#shuffle').check();await revQ('pvalue');assert((await read()).includes('A · 80%'));assert((await read()).includes('C · 60%'))});
  await test('C-7',async()=>{await fresh('review/');await reviewAnswer('A',80);await revQ('packing');await reviewAnswer('A',60);await click('schedule');assert.deepEqual(await page.locator('[data-review]').evaluateAll(a=>a.map(e=>e.dataset.review)),['pvalue','packing'])});
  await test('C-8',restore);
  await test('scenario-isolation',async()=>{await fresh('review/');await reviewAnswer('A',40);let s=await get();await go('review/','corrected');assert.equal((await get()).records.pvalue.attempts[0].confidence,80);await go('review/');assert.deepEqual(await get(),s)});
  report.push({width,id:'network-console',pass:errors.length===0&&external.length===0,errors,external});
  await ctx.close()
 }
 await browser.close();fs.writeFileSync(path.join(out,tag+'-test.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({total:report.length,passed:report.filter(x=>x.pass).length,failed:report.filter(x=>!x.pass)}));if(report.some(x=>!x.pass))process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exit(1)});
