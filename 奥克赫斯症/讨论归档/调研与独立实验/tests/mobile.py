from pathlib import Path as P
from playwright.sync_api import sync_playwright
import json,shutil
page=P('窗边的空椅子.html')
page.write_text(P('lab/preview.tpl').read_text().replace('/*CORE*/',P('lab/guide.js').read_text()))
out=[]
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=shutil.which('chromium') if shutil.which('chromium') and not P(w.chromium.executable_path).is_file() else None)
 for width in (320,390,768,1280):
  p=b.new_page(viewport={'width':width,'height':860})
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(page.resolve().as_uri())
  def click(k):p.locator('#'+k).click(timeout=2500)
  def val(k):return p.locator('#'+k).inner_text()
  def size():assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
  size();click('fill');assert p.locator('#draft').input_value();assert '还没有' in val('last')
  p.fill('#draft','<b>改写</b>');p.select_option('#evidence','经历中');click('commit');assert '<b>' in val('last') and '家人' in val('note')
  click('save');p.select_option('#evidence','婉拒');click('commit');assert p.is_disabled('#fill') and '暂时' in val('note')
  click('undo');assert '家人' in val('note');click('reset');click('restore');assert '家人' in val('note')
  p.locator('details').last.locator('summary').click();click('focus');assert p.is_disabled('#fill');click('cancel');size()
  assert not errors;out.append(dict(width=width,browser=b.version,flow='ok',overflow=False,errors=errors));p.close()
 b.close()
P('report/mobile.json').write_text(json.dumps(out,indent=2));print(out)