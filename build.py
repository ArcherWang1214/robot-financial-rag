"""Download reports and rebuild page-local evidence chunks."""
import json,re,subprocess
from pathlib import Path
import pymupdf as fitz

def clean(s):
    return re.sub(r'\s+', '',s or '')
def extract(name,code,url):
    file=Path('pdf',name+'.pdf')
    if not file.exists():
        subprocess.run(['curl','-fL','--retry','3',url,'-o',str(file)],check=True)
    doc=fitz.open(file)
    section='封面与重要提示'
    toc=re.findall(r'(第.节[^.]{1,20})\.+(\d+)',clean(''.join(doc[i].get_text() for i in range(5))))
    for page in doc:
        p=page.number+1
        lines=page.get_text('dict',flags=fitz.TEXTFLAGS_TEXT)['blocks']
        rows=[]
        for b in lines:
            for line in b['lines']:
                t=clean(''.join(s['text'] for s in line['spans']))
                x,y,r,z=line['bbox']
                if not t or y<30 or z>page.rect.height-31:continue
                if re.match(r'^第[一二三四五六七八九十]+节[\u4e00-\u9fff、]{2,24}$',t) and y<240:section=t
                rows.append(((y+z)/2,x,t))
        # Reconstruct physical rows by baseline, preserving left-to-right order.
        groups=[]
        for y,x,t in sorted(rows):
            if not groups or y-groups[-1][0]>3:groups.append((y,[]))
            groups[-1][1].append((x,t))
        for title,start in toc:
            if p>=int(start):section=title
        if name=='宇树科技' and p>=55:section='附件及签章页'
        buf=[]
        for _,g in groups:
            t=' | '.join(s for _,s in sorted(g))
            if sum(map(len,buf))+len(t)>420 and buf:
                yield p,section,'\n'.join(buf)
                buf=[]
            buf.append(t)
        if buf:yield p,section,'\n'.join(buf)
        if p<=9 and name!='宇树科技':
            s=clean(page.get_text())
            for field in ['营业收入','归属于上市公司股东的净利润','经营活动产生的现金流量净额','基本每股收益']:
                m=re.search(field+r'(?:[（(]元(?:[／/]股)?[)）])?((?:-?[\d,]+\.\d{2}){2,4})(-?[\d,]+\.\d{2})%?',s)
                if not m or (field=='基本每股收益'):continue
                nums=re.findall(r'-?[\d,]+\.\d{2}',m[1])
                if not all(',' in n for n in nums[:2]):continue
                yield p,'第二节 公司简介和主要财务指标',f'{field}（元） | 本期 {nums[0]} | 上年同期 {nums[-1]} | 同比 {m[2]}%'
if __name__=='__main__':
    Path('pdf').mkdir(exist_ok=True)
    data=[]
    for line in Path('sources.txt').read_text(encoding='utf8').splitlines():
        name,code,url=line.split()
        for p,sec,t in extract(name,code,url):
            data.append(dict(id=f'{code}-{p:03}-{len(data):04}',name=name,page=p,section=sec,text=t,url=url+f'#page={p}'))
            if '（元） | 本期 ' in t:print(name,p,t)
    Path('chunks.json').write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
Path('data.js').write_text('const data='+Path('chunks.json').read_text(encoding='utf8')+';',encoding='utf8')
