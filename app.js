// Character bigrams; independent TF-IDF cosine and BM25 weights.
const names=[...new Set(data.map(x=>x.name))], N=data.length, inv=new Map(),lens=[],norm=new Float64Array(N);
function terms(s){
 const a=s.replace(/[^一-龥A-Za-z0-9]/g,''),m=new Map();
 for(let i=1;i<a.length;i++){let t=a.slice(i-1,i+1);m.set(t,(m.get(t)||0)+1)}
 return m
}
data.forEach(({text},i)=>{
 lens.push(text.length);
 for(const [t,f] of terms(text)){
  if(!inv.has(t))inv.set(t,[]);
  inv.get(t).push([i,f])
 }
});
const avg=lens.reduce((a,b)=>a+b)/N;
for(const post of inv.values()){
 const idf=Math.log((N+1)/(post.length+1))+1;
 for(const [i,f] of post)norm[i]+=(f*idf)**2
}
function rank(q){
 const cos=new Float64Array(N),bm=new Float64Array(N);let len=0;
 for(const [t,w] of terms(q)){
  const post=inv.get(t);if(!post)continue;
  const idf=Math.log((N+1)/(post.length+1))+1;len+=(w*idf)**2;
  for(const [i,f] of post){
   cos[i]+=w*f*idf**2;
   bm[i]+=Math.log((N+1)/(post.length+.5))*f*2.2/(f+1.2*(.25+.75*lens[i]/avg))
  }
 }
 const max=Math.max(1,...bm);
 return data.map((x,i)=>({...x,score:cos[i]/Math.sqrt((norm[i]*len)||1)*.5+.5*bm[i]/max})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score)
}
function ask(q){
 const selected=names.filter(n=>q.includes(n)),group=selected.length?selected:names.filter(n=>n!='宇树科技');
 let s=q;for(const n of selected)s=s.replaceAll(n,'');
 s=s.replace(/2026年|上半年|报告期|多少|哪些|公司|请问|什么|是多少|如何/g,'').replace(/营收/g,'营业收入').replace(/归母净利润/g,'归属于上市公司股东的净利润').replace(/经营现金流/g,'经营活动产生的现金流量净额');
 let field=['营业收入','归属于上市公司股东的净利润','经营活动产生的现金流量净额'].find(f=>s.includes(f));
 const rows=rank(s).filter(x=>group.includes(x.name));
 if(field && !/原因|为什么|业务|占比|毛利|研发|差额|合计|之和|增收|增利|分别为多少倍/.test(s)){
  const refs=group.map(n=>rows.find(x=>x.name===n&&x.text.startsWith(field+'（元） | 本期 '))).filter(Boolean);
  if(refs.length===group.length){
   const growth=/增速|增长率|同比|增幅/.test(s);
   const value=x=>x.text.split(' | ')[growth?3:1].split(' ')[1];
   const num=x=>parseFloat(value(x).replaceAll(',',''));
   refs.sort((a,b)=>(num(b)-num(a))*(/最低|最少/.test(s)?-1:1));
   const title=growth?field+'同比变化':field,unit=growth?'':' 元';
   const a=refs.map((x,i)=>x.name+' '+value(x)+unit+' ['+(i+1)+']');
   return {answer:title+'　'+(/最高|最大|最多|最低|最少|最快/.test(s)?a[0]:a.join('，')),refs}
  }
 }
 const refs=rows.slice(0,3);
 if(!refs.length)return {answer:'没有匹配证据，请补充公司和指标。',refs};
 const lines=refs.flatMap((x,i)=>x.text.split('\n').map(t=>({t,i,hit:[...terms(t).keys()].filter(k=>terms(s).has(k)).length}))).sort((a,b)=>b.hit-a.hit||Number(/“[^”]*$/.test(a.t))-Number(/“[^”]*$/.test(b.t)));
 const l=lines[0];
 return {answer:'原文摘录　'+l.t+' ['+(l.i+1)+']',refs}
}
const qs=['十家公司中，营业收入同比增速最高的是哪家？','上纬新材推出了哪两款消费级具身智能机器人？','宇树科技营业总收入是多少？','绿的谐波的归母净利润是多少？','埃斯顿经营现金流是多少？','上纬新材和绿的谐波的归母净利润分别是多少？','兆威机电营业收入是多少？','十家公司中，营业收入最高的是哪家？','上纬新材和绿的谐波的营业收入合计是多少？','上纬新材为什么亏损？'];
function el(tag,parent,t){const e=document.createElement(tag);e.textContent=t;parent.append(e);return e}
function show(s){
 document.querySelector('input').value=s;
 const {answer,refs}=ask(s),o=document.querySelector('#output');o.replaceChildren();
 const a=el('article',o,'');el('small',a,'检索结果　/　2026 年上半年');a.append(answer);
 el('h3',o,'引用证据 · '+refs.length+' 个片段');
 refs.forEach((x,i)=>{
  const b=el('section',o,''),link=el('a',b,'查看原文 ↗');link.href=x.url;link.target='_blank';
  el('b',b,'['+(i+1)+'] '+x.name+'　'+(x.name==='宇树科技'?'上市公告书':'半年报')+' · 第 '+x.page+' 页');
  el('small',b,x.section+'　 /　'+x.id);
  el('pre',b,x.text)
 })
}
document.querySelector('form').onsubmit=e=>{e.preventDefault();show(document.querySelector('input').value)};
['营收增速排行','上纬新材产品','宇树科技收入','两家公司对比'].forEach((t,i)=>el('button',document.querySelector('nav'),t).onclick=()=>show(qs[[0,1,2,5][i]]));
document.querySelector('footer').textContent='TF-IDF 余弦相似度 + BM25　·　'+N+' 个片段　·　默认比较十家半年报，摘录请核对原文。';
show(qs[5])
