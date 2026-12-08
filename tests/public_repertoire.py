"""Validate bundled scores, all four loop projections and the live add-without-switching path."""
import os
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
hook="""
window.libraryTest={
  check(){
    const catalog=repertoire.filter(tune=>tune.id.startsWith('mutopia-'));
    let notes=0,bars=0;
    for(const tune of catalog){
      const score=readScore(tune.xml),size=METERS[score.meter].steps;
      if(!score.inferred||score.chords.length!==score.bars)throw Error(tune.name+' harmony');
      if(score.notes.some(n=>n.at<0||n.at+n.len>size*score.bars))throw Error(tune.name+' timing');
      notes+=score.notes.length;bars+=score.bars;
      const spec=generatedLeadCount+repertoire.indexOf(tune);
      const original=song.score;
      try{
        for(const meter of Object.keys(METERS)){
          song.score={...score,meter};
          const loop=makeLoop(7,12000,spec);
          if(loop.L!==2*METERS[meter].steps||!loop.steps.some(Boolean))throw Error(tune.name+' motif');
          for(const [step,e] of loop.steps.entries()){
            if(!e)continue;
            if(step%METERS[meter].pulse===0&&!([0,2,4].includes((e.rel%7+7)%7)))
              throw Error(tune.name+' accented pitch');
            if(!Number.isInteger(e.rel)||!Number.isFinite(leadPitch(scoreChord(0),e.rel))||e.len<1)
              throw Error(tune.name+' pitch');
          }
        }
      }finally{song.score=original}
    }
    return {count:catalog.length,notes,bars};
  },
  get title(){return song.score.title},get layers(){return layers},get instrument(){return song.instrument}
};
"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                               args=['--disable-webgl'])
    page=browser.new_page(viewport={'width':390,'height':844})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    html=(root/'index.html').read_text().replace('})();\n</script></body>',hook+'})();\n</script></body>')
    page.route('http://localhost:3057/',lambda r:r.fulfill(body=html,content_type='text/html'))
    page.goto('http://localhost:3057/')
    assert page.evaluate('libraryTest.check()')=={'count':17,'notes':869,'bars':258}
    page.click('#startJingle')
    page.click('#openScore')
    page.select_option('#shelfAction','motif')
    page.fill('#findTune','绿袖')
    assert page.locator('#songShelf button:visible').count()==1
    page.click('#mutopia-greensleeves')
    page.wait_for_function("libraryTest.layers.some(l=>l.live && l.name.startsWith('绿袖子'))")
    assert 'Jingle' in page.evaluate('libraryTest.title')
    state=page.evaluate('libraryTest.layers.map(l=>[l.id,l.fi,l.seed,l.vi])')
    page.click('#openScore')
    page.click('#mutopia-new_britain')
    page.wait_for_function("libraryTest.title==='奇异恩典'")
    assert page.evaluate('libraryTest.instrument')=='strings'
    assert page.evaluate('libraryTest.layers.map(l=>[l.id,l.fi,l.seed,l.vi])')==state
    assert page.evaluate("libraryTest.layers.find(l=>l.name.startsWith('绿袖子')).L")==24
    assert not errors,errors
    browser.close()
print('17 full scores, 869 notes, 68 meter projections and live motif insertion passed.')
