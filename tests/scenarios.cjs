const { chromium }=require('playwright'), assert=require('node:assert/strict'),fs=require('fs');
const base=process.argv[2]||'http://127.0.0.1:8129/';
(async function(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
 let count=0;
 try{for(const width of [360,390,1280]){
 const ctx=await browser.newContext({viewport:{width,height:840},acceptDownloads:true});
 const p=await ctx.newPage(),errors=[],requests=[];
 p.setDefaultTimeout(4200);p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(r.resourceType()!=='document'&&/^https?:/.test(r.url()))requests.push(r.url())});
 const show=async(name,date='2027-03-02',args='')=>p.goto(base+name+(base.startsWith('file:')?'index.html':'')+'?today='+date+args);
 const click=s=>p.locator(s).first().click(),fill=(s,v)=>p.fill(s,String(v)), read=()=>p.locator('body').innerText();
 const check=async title=>{assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,title+' layout');count++};
 const snap=async title=>{if(process.env.CAPTURE&&width===390)await p.screenshot({path:title+'.png'})};
 const answer=async(c,v)=>{await p.check('input[name=choice][value='+c+']');await fill('#reason','검정 조건');await fill('#confidence',v);await click('#submit')};
 await show('');assert.equal(await p.locator('.work').count(),3);await check('workshop');
 await show('review/');await answer('A',80);await click('#hint');await click('#hint');await answer('C',60);
 await show('review/','2027-03-03');assert.equal(await p.locator('[data-review=pvalue]').count(),1);
 await click('[data-test=pvalue]');assert.equal(await p.locator('input[name=choice]').count(),4);
 let t=await read();assert(t.includes('전력 사용량')&&!t.includes('A · 80%')&&!t.includes('C · 60%')&&!t.includes('양측 꼬리확률'));await check('blind retest');
 await answer('B',70);assert((await read()).includes('2027-03-06'));await check('delayed success');
 await click('#stats');assert((await read()).includes('검정 조건'));assert((await read()).includes('1 / 1 · 100%'));await snap('history');await check('separate stats');
 await show('review/','2027-03-06');await click('[data-test=pvalue]');assert((await read()).includes('학습법과 점수'));await answer('A',70);assert((await read()).includes('2027-03-13'));await check('streak');
 await show('review/','2027-03-13');await click('[data-test=pvalue]');await answer('D',90);assert((await read()).includes('2027-03-14'));await check('next-day repeat');
 const b=await p.evaluate(()=>JSON.parse(JSON.stringify(base)));b.unit='새 단원';b.questions=b.questions.slice(0,1);b.questions[0].title='복습 연습';
 const upload=(sel,o)=>p.locator(sel).setInputFiles({name:'bank.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(o))});
 await upload('#pack',b);await p.getByText('복습 연습').waitFor();assert.equal(await p.evaluate(()=>Object.keys(state.records).length),0);await check('bank replacement');
 await upload('#pack',{questions:[]});await p.locator('#msg').filter({hasText:'실패'}).waitFor();await check('broken bank rejected');
 await show('hint/');await click('#lab');await fill('#guess',101);await click('#predict');assert.equal(await p.locator('#graph').count(),0);await fill('#guess',25);await click('#predict');
 assert((await read()).includes('25%p'));let val=()=>p.locator('#graph .big').innerText();assert.equal(await val(),'50.00%');await snap('plot');await check('prediction and posterior');
 await fill('#amount',10);assert.equal(await val(),'8.33%');await fill('#amount',400);assert.equal(await val(),'85.71%');await check('curve bounds');
 await click('#questions');await p.check('[value=alarm]');await fill('#answer','8.33');await fill('#reason','테스트 108개');await click('#first');
 await click('#result');assert.equal(await p.locator('#dayCount').innerText(),'1 / 1개');await show('hint/','2027-03-03');assert.equal(await p.locator('#dayCount').innerText(),'0 / 0개');assert((await read()).includes('1 / 1 · 100%'));await check('daily count reset');
 let q=await p.evaluate(()=>JSON.parse(JSON.stringify(base)));q.unit='공장 2';await upload('#bankFile',q);await p.locator('#msg').filter({hasText:'새 단원'}).waitFor();
 await p.locator('details').last().evaluate(d=>d.open=true);await p.selectOption('#unit','조건부확률');assert((await read()).includes('테스트 108개'));await click('#old button');assert((await read()).includes('테스트 108개'));await check('restore prior unit');
 await show('deadline/');await click('#preview');await snap('compare');assert((await read()).includes('충돌 0일'));await click('#apply');await p.reload();
 let plan=await p.evaluate(()=>calc());assert.deepEqual(plan.issues,[]);assert.deepEqual(plan.events.filter(e=>e.id==='t2'&&e.type==='work').map(e=>e.date),['2027-03-09','2027-03-10']);assert(plan.events.every(e=>e.date<'2027-04-17'||e.date>'2027-04-23'));await check('conflict resolution');
 let d=p.waitForEvent('download');await click('#ics');let data=fs.readFileSync(await (await d).path(),'utf8');assert(data.includes('DTSTART:20270309T190000'));assert.equal((data.match(/BEGIN:VEVENT/g)||[]).length,14);await check('calendar sync');
 await click('#undo');await click('#settingTab');await fill('#limit','0.5');await click('#settings');await click('#preview');assert.equal(await p.locator('#apply').count(),0);assert((await read()).includes('부족'));await check('infeasible schedule');
 await click('#cancel');await fill('#name','기말과제');await fill('#course','시각화');await fill('#hours',1.5);await click('#add');assert.equal(await p.evaluate(()=>state.tasks.at(-1).hours),1.5);await check('time budget');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await check('no external calls');await ctx.close();console.log('OK',width,count);
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
