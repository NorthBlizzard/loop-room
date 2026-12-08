"""Compare scheduled note attacks and score durations to two independent lead sheets."""
import math
import os
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

# Quarter-note beats. Source links and edition choices are in SCORE-REMIX.md.
twinkle_a = 'C1 C1 G1 G1 A1 A1 G2 F1 F1 E1 E1 D1 D1 C2'
twinkle_b = 'G1 G1 F1 F1 E1 E1 D2'
jingle_a = 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D0.5 E4 F1 F1 F1.5 F0.5 F1 E1 E1 E0.5 E0.5'
cases = {
    'twinkleScore': (f'{twinkle_a} {twinkle_b} {twinkle_b} {twinkle_a}', 2),
    'demoScore': (jingle_a+' E1 D1 D1 E1 D2 G2 '+jingle_a+' G1 G1 F1 D1 C4', 0),
}
probe = """
window.renderMelody=async id=>{
  const tune=repertoire.find(t=>t.id===id), score=readScore(tune.xml);
  Object.assign(song,{score,anchor:0,releaseStep:null,events:new Map(score.notes.map(n=>[n.at,n]))});
  const size=roomMeter().steps,bpm=112,sx=60/bpm/4,attacks=[];
  const buffer=await Tone.Offline(()=>{
    Tone.Transport.bpm.value=bpm; A.bus=new Tone.Gain(1).toDestination();
    A.songVoice=makeScoreVoice(tune.instrument);
    const attack=A.songVoice.triggerAttack.bind(A.songVoice);
    A.songVoice.triggerAttack=(hz,time,velocity)=>{
      attacks.push([T.step,Math.round(69+12*Math.log2(hz/440))]);return attack(hz,time,velocity);
    };
    for(let step=0;step<score.bars*size;step++){
      T.step=step;T.bar=Math.floor(step/size);T.barStart=T.bar*size;soundSong(step,.1+step*sx);
    }
    A.songVoice.triggerRelease(.1+score.bars*size*sx);
  },.4+score.bars*size*sx,1,24000);
  const pcm=buffer.getChannelData(0),second=.1+4*sx;
  function rms(start,end){
    const samples=pcm.subarray(Math.round(start*24000),Math.round(end*24000));
    return Math.sqrt(samples.reduce((sum,n)=>sum+n*n,0)/samples.length);
  }
  return {attacks,durations:score.notes.map(n=>n.len),
    gapRatio:rms(second-.012,second-.002)/rms(second-.11,second-.09)};
};
"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                               args=['--disable-webgl'])
    page=browser.new_page()
    src=(Path(__file__).resolve().parents[1]/'index.html').read_text()
    src=src.replace('})();\n</script></body>',probe+'})();\n</script></body>')
    page.route('http://localhost:3057/',lambda r:r.fulfill(body=src,content_type='text/html'))
    page.goto('http://localhost:3057/')
    for tune,(line,transpose) in cases.items():
        notes=[]; durations=[]; step=0
        for token in line.split():
            midi={'C':60,'D':62,'E':64,'F':65,'G':67,'A':69}[token[0]]+transpose
            length=int(float(token[1:])*4)
            notes.append([step,midi]); durations.append(length); step+=length
        result=page.evaluate('id=>renderMelody(id)',tune)
        assert result['attacks']==notes and result['durations']==durations,tune
        assert math.isfinite(result['gapRatio']) and result['gapRatio']<.25,tune
        print(tune,len(notes),'attacks matched, repeat articulation passed')
    browser.close()
