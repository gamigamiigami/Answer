const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TEST_BROWSER_PATH||'/usr/bin/chromium'});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('http://localhost/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync('answer-sheet-maker.html')}));
  await p.goto('http://localhost/');
  await p.click('#btn-from-answers');
  assert.equal(await p.isVisible('#creation-stock'),false);
  await p.selectOption('#creation-subject','数学');
  assert.equal(await p.inputValue('#creation-stock'),'A4');
  await p.selectOption('#creation-stock','A3');
  await p.fill('#creation-title','テスト');
  await p.click('#creation-next');
  assert.equal(await p.inputValue('#auto-stock'),'A3');
  await p.click('#auto-input-bulk');
  await p.fill('#auto-source','1\n1￥1/2\n2￥12\n2\n1￥3/5\n2￥5');
  await p.click('#auto-parse');await p.click('#auto-apply');
  assert.deepEqual(await p.evaluate(()=>{loadWork(docJson(false));return [doc.paper.stock,doc.fields.length,doc.grid.cols]}),['A3',4,39]);
  await p.click('#btn-answer-editor');await p.selectOption('#auto-stock','A4');
  await p.click('#auto-add');
  assert.equal(await p.inputValue('#auto-update-mode'),'rebuild');
  await p.click('#auto-apply');
  assert.deepEqual(await p.evaluate(()=>[doc.paper.stock,doc.fields.length]),['A4',5]);
  assert.deepEqual(errors,[]);
  console.log('PASS: mobile selection, override, reload, add and rebuild');
  const count=await p.evaluate(()=>{
   let count=0;
   for(const subject of Object.keys(SUBJECT_LAYOUTS))for(const stock of ['A4','A3'])for(const n of [20,50,80]){
    const paper=chooseStock({...newDoc(subject).paper,groupHeading:'above'},stock);
    const text=Array.from({length:n},(_,i)=>(i%10?'':(i/10+1)+'\n')+(1+i%10)+'￥'+['ア','1/2','水','3x^2','between','あたたかく浅い海であったため。'][i%6]).join('\n');
    const rows=parseAutoAnswers(text,{subject}),pages=layoutForStock(rows,paper,'');
    const answers=pages.flatMap(d=>d.fields.map(f=>d.answers[f.id]));
    if(answers.length!==n || rows.some((r,i)=>r.answer!==answers[i]))throw Error('answers changed');
    for(const d of pages){
     const used=new Set(headerLayout(d).reserved);
     if(countOutside(d,d.grid) || d.paper.stock!==stock)throw Error('page');
     for(const f of d.fields)for(const [x,y] of fieldFootprint(d,f)){
      if(used.has(x+','+y))throw Error('overlap');
      used.add(x+','+y);
     }
    }
    count++;
   }
   return count;
  });
  assert.equal(count,24);console.log('PASS: 24 combinations of stock, subject and count');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
