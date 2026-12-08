"""Check transport boundaries, pattern mapping and state preservation in the running app."""
import os
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                 args=['--disable-webgl'])
    page = browser.new_page(viewport={'width':390,'height':844})
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    html = (ROOT/'index.html').read_text().replace(
        '})();\n</script></body>',
        'window.lab={T,song,roomMeter,GEN,FAM,makeLoop,adaptLoop,get layers(){return layers}};})();\n</script></body>')
    page.route('http://localhost:3057/',lambda r:r.fulfill(body=html,content_type='text/html'))
    page.goto('http://localhost:3057/')
    page.click('#startJingle')
    page.wait_for_selector('#intro',state='detached')
    page.locator('#cards .card').filter(has_text='琶音').click()
    page.wait_for_function("lab.layers.every(l=>l.live)")
    snapshot = 'lab.layers.map(l=>[l.id,l.seed,l.vi,l.vol,l.oct,l.muted,l.solo])'
    page.click('#idn')
    page.locator('#im').click()
    page.click('#closeInsp')
    original = page.evaluate(snapshot)
    patterns = page.evaluate('lab.layers.map(l=>l.steps)')
    for button,meter,pulses in [('minuetScore','3/4',3),('silentScore','6/8',2),('twinkleScore','2/4',2),('demoScore','4/4',4)]:
        page.click('#openScore');page.click('#'+button)
        page.wait_for_function('m=>lab.song.score.meter===m',arg=meter)
        assert page.evaluate(snapshot)==original
        assert page.evaluate('lab.layers.every(l=>l.start===lab.T.barStart && l.L===l.tags.bars*lab.roomMeter().steps)')
        page.wait_for_function("n=>document.querySelectorAll('#beats i:not([style*=\"none\"])').length===n",arg=pulses)
        assert page.evaluate("""()=>lab.FAM.every((f,fi)=>lab.GEN[f.id].every((_,vi)=>{
          const l=lab.makeLoop(fi,917,vi);
          return l.L===l.tags.bars*lab.roomMeter().steps &&
            l.steps.filter(Boolean).every(e=>Number.isFinite(e.v)&&(!('len' in e)||e.len>0));
        }))""")
        if meter=='6/8':
            assert page.evaluate('lab.makeLoop(2,1,0).steps.flatMap((e,i)=>e?[i]:[])')==[0,2,4,6,8,10]
            assert page.evaluate('lab.makeLoop(1,1,0).steps.flatMap((e,i)=>e?[i]:[])')==[6]
    assert page.evaluate('lab.layers.map(l=>l.steps)')==patterns
    # Pause mid-bar, queue two songs and resume. Only the last request plays on the old meter's downbeat.
    page.wait_for_function('lab.T.step-lab.T.barStart>2 && lab.T.step-lab.T.barStart<10')
    page.click('#play')
    page.wait_for_function('!lab.T.playing')
    boundary=page.evaluate('lab.T.barStart+(4-(lab.T.bar-lab.song.anchor)%4)*16')
    for song in ['silentScore','twinkleScore']:
        page.click('#openScore');page.click('#'+song)
    assert page.evaluate('lab.song.score.meter')=='4/4'
    assert '小星星' in page.locator('#switchStatus').inner_text()
    page.click('#play');page.wait_for_function("lab.song.score.meter==='2/4'")
    assert page.evaluate('lab.T.barStart')==boundary
    assert page.locator('#switchStatus').is_hidden()
    # MIDI has no filename-based meter heuristic. Read its 6/8 meta event.
    page.click('#openScore')
    page.set_input_files('#scoreFile',{'name':'meter.mid','mimeType':'audio/midi','buffer':
        bytes.fromhex('4d546864000000060000000100604d54726b0000001400ff58040603180800903c6460803c0000ff2f00')})
    page.click('#midiLoad');page.wait_for_function("lab.song.score.meter==='6/8' && lab.song.score.inferred")
    assert page.evaluate('lab.song.score.bars')==1
    assert not errors,errors
    browser.close()
print('Meter transitions, all loop families, compound accents, queueing and MIDI meter passed.')
