"""Regression check for score import, playback and reharmonization. Requires Playwright and Chromium."""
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
    page.on('pageerror', lambda error: errors.append(str(error)))
    # Inspect the same functions used by the transport without shipping a debug API.
    source = (ROOT/'index.html').read_text().replace(
        '})();\n</script></body>', 'window.audit={song,readScore,scoreChord,ct,T};})();\n</script></body>')
    page.route('http://localhost:3057/', lambda r: r.fulfill(body=source,content_type='text/html'))
    page.goto('http://localhost:3057/')
    page.click('#startJingle')
    page.wait_for_selector('#intro',state='detached')
    notes = page.evaluate('audit.song.score.notes')
    assert [(n['at'],n['len'],n['pitch']) for n in notes[:3]] == [(0,4,64),(4,4,64),(8,8,64)]
    assert page.evaluate('audit.song.score.bars') == 16
    page.click('#openScore')
    assert page.locator('#scoreInstrument').input_value()=='bell'
    page.select_option('#scoreInstrument','reed')
    assert page.evaluate('audit.song.instrument')=='reed'
    page.select_option('#editBar','0')
    page.select_option('#editRoot','9')
    page.select_option('#editKind','minor')
    page.click('#applyChord')
    page.wait_for_function("audit.scoreChord(audit.song.anchor).name==='Am'")
    assert page.evaluate('audit.ct(audit.scoreChord(audit.song.anchor),1,3)') == 60
    page.select_option('#scoreShift','2')
    page.wait_for_function("audit.scoreChord(audit.song.anchor).name==='Bm'")
    assert page.evaluate('audit.song.score.notes') == notes
    page.set_input_files('#scoreFile',str(ROOT/'examples/old-folks-at-home.musicxml'))
    page.wait_for_function("audit.song.score.tonic===9")
    assert page.evaluate('audit.song.score.inferred && audit.song.score.notes.length===13')
    page.click('#openScore')
    page.set_input_files('#scoreFile',{'name':'test.mid','mimeType':'audio/midi',
        'buffer':bytes.fromhex('4d546864000000060000000100604d54726b0000001400ff58040402180800903c6460803c0000ff2f00')})
    page.click('#midiLoad')
    page.wait_for_function("audit.song.score.bars===1")
    assert page.evaluate('audit.song.score.notes') == [{'at':0,'len':4,'pitch':60}]
    page.click('#openScore')
    page.set_input_files('#scoreFile',{'name':'broken.xml','mimeType':'text/xml','buffer':b'<bad>'})
    assert page.locator('#scoreMessage').inner_text()
    assert page.evaluate('audit.song.score.bars') == 1
    assert not errors, errors
    browser.close()
print('Score import, melody invariance, chord editing, transposition and mobile controls passed.')
