const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.TEST_BROWSER_PATH||'/usr/bin/chromium'});
 try{
  const p=await b.newPage();
  await p.route('http://localhost/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync('answer-sheet-maker.html')}));
  await p.goto('http://localhost/');
  for(const [first,second] of [['問一','問二'],['①','②'],['（１）','（２）'],['問一（１）①','問一（１）②']]){
   const result=await p.evaluate(first=>{
    let saved;openAnswerInputTable([],{numStyle:'digit',subject:'国語'},rows=>saved=rows);
    const q=s=>document.querySelector(s),cell=(i,c)=>q('[data-input-cell="'+i+','+c+'"]');
    const fill=(i,c,v)=>{cell(i,c).value=v;cell(i,c).dispatchEvent(new Event('input',{bubbles:true}));};
    fill(0,1,first);
    for(let i=0;i<6;i++){
     if(i)q('#answer-input-add').click();
     if(i===2 || i===4)fill(i,0,i===2?'二':'三');
     fill(i,2,'答え');
    }
    const labels=Array.from({length:6},(_,i)=>cell(i,1).value);
    q('#answer-input-save').click();
    if(!saved)throw Error(q('#answer-input-status').textContent);
    return [labels,saved.map(r=>r.label),parseAutoAnswers(autoRowsSource(saved),{subject:'国語'}).map(r=>r.label)];
   },first);
   console.log(first,result);for(const labels of result)assert.deepEqual(labels,[first,second,first,second,first,second]);
  }
  for(const [first,second] of [['問一','問二'],['①','②']]){
   const labels=await p.evaluate(([first,second])=>{
    openAnswerGenerator('番号確認');
    const q=s=>document.querySelector(s);
    q('#auto-input-bulk').click();
    q('#auto-source').value='1\n'+first+'￥太陽\n'+second+'￥月';
    q('#auto-parse').click();
    const group=q('[data-row="1"] [data-k="group"]');
    group.value='二';group.dispatchEvent(new Event('input',{bubbles:true}));
    q('#auto-default-group').value='二';q('#auto-add').click();
    return parseAutoAnswers(q('#auto-source').value).map(r=>r.label);
   },[first,second]);
   assert.deepEqual(labels,[first,first,second]);
   await p.reload();
  }
  console.log('PASS: group reset in the table, source round trip, review and add');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
