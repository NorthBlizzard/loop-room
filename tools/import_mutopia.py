"""Build the bundled public-domain Mutopia repertoire from pinned LilyPond scores (stdlib only)."""
import argparse
import hashlib
import json
import re
from fractions import Fraction
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
REV = '2144afd6f52d56c5b6995b8b589ef1268b3139f0'
# Some source files omit the partial directive while engraving a recognisable upbeat.
# Overrides are sixteenths from the start of the written soprano to its first downbeat.
WORKS = [
    ('Anonymous/new_britain', '奇异恩典', 'strings', None, 'c83835c5f8ebb0dda73bf6cf9ed2eba7355b4ac0'),
    ('HandelGF/antioch', '普世欢腾', 'marimba', None, 'aeaf171c493b13b7a794afc6b5201ca7092dc024'),
    ('Traditional/greensleeves', '绿袖子', 'guitar', None, '596b533e03456ead787ec41415af7b46c7422023'),
    ('Traditional/first_noel', '第一支圣诞歌', 'bell', 4, '9d39ae8f4fdd7c37815021a3d9e4bfe0caaf0fa2'),
    ('WadeJF/adeste_fideles', '齐来崇拜', 'reed', None, '2cbf9549fb9039b2147c17eb14361fd4ab219bc2'),
    ('MonkWH/eventide', '与我同住', 'strings', None, '1b79d65f4b082ba3914717bf1a6535119ad9c389'),
    ('KocherC/dix', 'Dix', 'flute', None, '60e55496a9e02acdc163d7cc164a4d89ce6894a5'),
    ('LutherM/ein_feste_burg', '坚固保障', 'reed', None, 'dca76c15ab6122742c48077d2d23380096704454'),
    ('WyethJ/nettleton', 'Nettleton', 'guitar', None, 'c2e0515ea0acb3ad46500f1877243c1be88e5f5d'),
    ('DykesJB/nicaea', 'Nicaea', 'piano', None, 'a41a2d58a09ac64e849f1de18fc5fddf935e919b'),
    ('SmartHT/regent_square', 'Regent Square', 'bell', None, 'c48dc8c02aabb9d9361301878e79a1c935296859'),
    ('Traditional/terra_beata', 'Terra Beata', 'flute', None, 'dda27f6f3b2acc1a43b52b1d29a4013785d8ad80'),
    ('Traditional/st_denio', 'St. Denio', 'marimba', None, '478f386a9a26a78cacf5001eb63a4ea6e372736a'),
    ('Traditional/tryggare_kan_ingen_vara', 'Tryggare kan ingen vara', 'guitar', None, '5e97c0049e4441a40db789a904845d51427f5ff5'),
    ('MessiterAH/marion', 'Marion', 'piano', None, 'e981d880c31414caa026e012489d2ade330c2e83'),
    ('MasonL/olivet_mason', 'Olivet', 'strings', None, '8c1da69a18498659dbb52cb0b2591739fbc3c0d5'),
    ('GiardiniFd/italian_hymn', 'Italian Hymn', 'flute', None, '99b629cdc453365ac06c181e7870805d668fa545'),
]
PITCH = {'c':0,'d':2,'e':4,'f':5,'g':7,'a':9,'b':11}
PITCH_RE = r"([a-g])(is|es)?([',]*)"
NOTE_RE = re.compile(r"([a-g](?:is|es)?[',]*|[rs])(\d+)?(\.*)")
FIFTHS = {0:0,1:-5,2:2,3:-3,4:4,5:-1,6:6,7:1,8:-4,9:3,10:-2,11:5}


def pitch(token):
    step, accidental, octaves = re.fullmatch(PITCH_RE, token).groups()
    return 48+PITCH[step]+{'is':1,'es':-1,None:0}[accidental]+12*(octaves.count("'")-octaves.count(','))


def duration(base, dots=''):
    value = Fraction(16,int(base))*(2-Fraction(1,2**len(dots)))
    if value.denominator != 1:
        raise ValueError(f'Off-grid duration {base}{dots}')
    return int(value)


def read_soprano(source, upbeat, slug):
    if not re.search(r'(?:copyright|license)\s*=\s*"Public Domain"',source):
        raise ValueError('Missing public domain declaration')
    voice = re.search(r'^Soprano\s*=\s*(.+)$',source,re.M)[1]
    meter = re.search(r'\\time\s+([\d/]+)',voice)[1]
    size = {'4/4':16,'3/4':12,'2/4':8,'6/8':12}[meter]
    key = re.search(r"\\key\s+([a-z]+)\s+\\(major|minor)\s+",voice)
    header=voice[:key.start()].strip()
    if not re.fullmatch(r"\{\s*\\time\s+[0-9/]+\s*(?:\\partial\s+\d+\.*\s*)?(?:\\transpose\s+[a-z]+\s+[a-z]+\s*)?\{",header):
        raise ValueError('Expected absolute-pitch Soprano with one meter and key')
    transpose = re.search(r"\\transpose\s+([a-z]+)\s+([a-z]+)",voice)
    shift = pitch(transpose[2])-pitch(transpose[1]) if transpose else 0
    tonic, mode = (pitch(key[1])+shift)%12,key[2]
    if slug=='greensleeves':
        tonic,mode=4,'minor'  # The printed G signature serves an E-minor melody and bass cadence.
    partial = re.search(r'\\partial\s+(\d+)(\.*)',voice)
    pickup = upbeat if upbeat is not None else duration(*partial.groups()) if partial else 0
    body,ending=voice[key.end():].split(r'\bar')
    if ending.split()!=['"|."','}','}']:
        raise ValueError('Expected one final barline')
    body=body.translate(str.maketrans('()','  '))
    events=[]
    length=4
    for token in body.split():
        match=NOTE_RE.fullmatch(token)
        if not match:
            raise ValueError(f'Unsupported soprano syntax: {token}')
        note,base,dots=match.groups()
        if base:
            length=duration(base,dots)
        events.append((None if note in ('r','s') else pitch(note)+shift,length))
    # In these editions a final skip fills the printed last bar. Rotate the pickup into that space.
    if pickup:
        if body.strip().split()[-1].startswith('s') and events[-1]==(None,pickup):
            events.pop()
        cut=0
        elapsed=0
        while elapsed<pickup:
            elapsed+=events[cut][1]
            cut+=1
        if elapsed!=pickup:
            raise ValueError('Pickup splits a sounding note')
        events=events[cut:]+events[:cut]
    total=sum(n for _,n in events)
    if total%size:
        raise ValueError(f'Unbalanced loop: {total} steps in {meter}')
    return events,meter,size,FIFTHS[(tonic+(3 if mode=='minor' else 0))%12],mode,pickup


def text(parent,tag,value):
    child=ET.SubElement(parent,tag)
    child.text=str(value)


def musicxml(title,events,meter,size,fifths,mode,source_url,credit):
    root=ET.Element('score-partwise',version='4.0')
    text(ET.SubElement(root,'work'),'work-title',title)
    ident=ET.SubElement(root,'identification')
    text(ident,'rights','Public Domain · '+credit+' · Mutopia Project')
    text(ident,'source',source_url)
    text(ET.SubElement(ET.SubElement(root,'part-list'),'score-part',id='P1'),'part-name','Soprano')
    part=ET.SubElement(root,'part',id='P1')
    cursor=0
    sharp='C C# D D# E F F# G G# A A# B'.split()
    flat='C Db D Eb E F Gb G Ab A Bb B'.split()
    for midi,length in events:
        remaining=length
        while remaining:
            if cursor%size==0:
                bar=ET.SubElement(part,'measure',number=str(cursor//size+1))
                if cursor==0:
                    attr=ET.SubElement(bar,'attributes')
                    text(attr,'divisions',4)
                    key=ET.SubElement(attr,'key')
                    text(key,'fifths',fifths)
                    text(key,'mode',mode)
                    time=ET.SubElement(attr,'time')
                    beats,unit=meter.split('/')
                    text(time,'beats',beats)
                    text(time,'beat-type',unit)
            count=min(remaining,size-cursor%size)
            note=ET.SubElement(bar,'note')
            if midi is None:
                ET.SubElement(note,'rest')
            else:
                name=(flat if fifths<0 else sharp)[midi%12]
                p=ET.SubElement(note,'pitch')
                text(p,'step',name[0])
                if len(name)>1:
                    text(p,'alter',1 if name[1]=='#' else -1)
                text(p,'octave',midi//12-1)
            text(note,'duration',count)
            if midi is not None:
                if remaining<length: ET.SubElement(note,'tie',type='stop')
                if remaining>count: ET.SubElement(note,'tie',type='start')
            cursor+=count
            remaining-=count
    return ET.tostring(root,encoding='unicode')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,help='Reuse downloaded LilyPond files')
    cache=parser.parse_args().cache
    folder=ROOT/'examples/mutopia'
    outputs={}
    catalog=[]
    credits=['# 新增公版曲谱','',
             '制谱来源为 Mutopia Project。下列固定版本源文件均标记 Public Domain。取完整 Soprano 声部，保留移调和附点。弱起移至循环末尾，首次进入从第一个强拍起奏。和弦由 Loop Room 按小节建议，可在曲谱面板改写。','',
             '| 曲目 | 拍号 | 小节 | 弱起（十六分格） | 制谱 | 来源 |','|---|---|---:|---:|---|---|']
    for path,title,instrument,upbeat,blob in WORKS:
        slug=path.split('/')[-1]
        url=f'https://raw.githubusercontent.com/MutopiaProject/MutopiaProject/{REV}/ftp/{path}/{slug}.ly'
        local=cache/(slug+'.ly') if cache else None
        if local and local.exists():
            data=local.read_bytes()
        else:
            with urlopen(url,timeout=25) as response: data=response.read()
            if local:
                cache.mkdir(exist_ok=True,parents=True)
                local.write_bytes(data)
        actual=hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()
        if actual!=blob:
            raise ValueError(f'{slug}: source differs from pinned Git blob')
        source=data.decode()
        events,meter,size,fifths,mode,pickup=read_soprano(source,upbeat,slug)
        credit=re.search(r'maintainer\s*=\s*"([^"]+)"',source)[1]
        xml=musicxml(title,events,meter,size,fifths,mode,url,credit)
        outputs[folder/(slug+'.musicxml')]=xml.replace('</measure>','</measure>\n')+'\n'
        catalog.append(dict(id='mutopia-'+slug,name=title,instrument=instrument,meter=meter,xml=xml))
        bars=sum(n for _,n in events)//size
        credits.append(f'| [{title}]({slug}.musicxml) | {meter} | {bars} | {pickup} | {credit} | [源谱]({url}) |')
        print(slug,meter,bars,sum(n is not None for n,_ in events),hashlib.sha256(data).hexdigest()[:12])
    outputs[folder/'SOURCES.md']='\n'.join(credits)+'\n'
    page=ROOT/'index.html'
    html=page.read_text()
    start='// BEGIN MUTOPIA CATALOG\n'
    end='// END MUTOPIA CATALOG'
    before,block=html.split(start)
    _,after=block.split(end)
    encoded=',\n'.join(json.dumps(tune,ensure_ascii=False,separators=(',',':')) for tune in catalog)
    outputs[page]=before+start+'repertoire.push(\n'+encoded+'\n);\n'+end+after
    # Validate all scores and page markers before replacing any generated asset.
    folder.mkdir(exist_ok=True)
    for target,content in outputs.items():
        if target.exists() and target.read_text()==content:
            continue
        temp=target.with_suffix(target.suffix+'.tmp')
        temp.write_text(content)
        temp.replace(target)


if __name__=='__main__':
    main()
