"""Run python tools/time-atlas/tests/solar.py . from the repository root."""
import json
from urllib.parse import quote
from playwright.sync_api import sync_playwright
import bench as h

storage = "localStorage.getItem('dwk-time-atlas-v1')"
geometry = """[...document.querySelectorAll('.atlas-card')].map(c=>
 [c.offsetHeight,c.querySelector('.atlas-phase-slot').getBoundingClientRect().top-c.getBoundingClientRect().top])"""
layout = """() => {
 const errors=[];
 for(const card of document.querySelectorAll('.atlas-card')){
  const slot=card.querySelector('.atlas-solar');
  if(!slot.dataset.ready)continue;
  const box=e=>e.getBoundingClientRect(), [rise,set]=[...slot.children].map(box);
  const compact=!!card.closest('.atlas-compact');
  const time=box(card.querySelector('.atlas-clock-line'));
  if(Math.abs(rise.left-time.left)>1||rise.top<time.bottom-1||set.right>box(card).right||
    (compact?rise.right>=set.left||rise.top!==set.top:rise.bottom>=set.top||rise.left!==set.left))
   errors.push([card.dataset.cityId,compact,rise,set,time]);
  for(const el of card.querySelectorAll('.atlas-home,.atlas-work-status,.atlas-city,.atlas-home-time-offset span,.atlas-meeting-end,.atlas-phase-slot,.atlas-landmark,.atlas-action-group')){
   const b=box(el);
   if(b.width&&b.height&&[rise,set].some(a=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top))
    errors.push([card.dataset.cityId,el.className]);
  }
 }
 return errors;
}"""

def run(pw, mobile):
    b=h.launch(pw,mobile)
    ctx=h.context(b,mobile,6)
    if not mobile:
        ctx.grant_permissions(["geolocation"])
        ctx.set_geolocation(dict(latitude=69.65,longitude=18.96))
    ctx.add_init_script("""if(!localStorage.getItem('dwk-time-atlas-v1'))
     localStorage.setItem('dwk-time-atlas-v1',JSON.stringify({home:'shanghai',
      others:['new-york','kiritimati','pago-pago','zone-et','port-moresby'],
      instant:Date.UTC(2026,5,21,4,30),live:false}));
     addEventListener('atlas-astronomy',()=>{
      const fn=AtlasAstro.solar;window.calls=[];
      AtlasAstro.solar=(day,site)=>{calls.push([day,site.id]);return fn(day,site)};
     },{once:true})""")
    p=h.page(ctx)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.emulate_media(reduced_motion="reduce")
    p.set_viewport_size(dict(width=390,height=1350))
    def click(sel):p.eval_on_selector(sel,'e=>e.click()')
    def frame():p.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))')
    def ready():
        h.poll(p,'!!document.querySelector(".atlas-solar[data-ready]")')
    def check():
        frame()
        failures=p.evaluate(layout)
        assert not failures,failures
    def events(city='shanghai'):
        return p.locator('[data-city-id='+city+'] .atlas-solar span').all_text_contents()
    def details(city='shanghai'):
        p.locator('[data-city-id='+city+'] .atlas-phase-slot').press('Enter')
        data=p.locator('#sky-events dd').all_text_contents()
        assert [data[1],data[3]]==events(city),(data,events(city))
    h.fail='astronomy.js'
    h.load(p,h.url)
    h.poll(p,'document.querySelector("#atlas-offline-status").dataset.state==="incomplete"')
    before=p.evaluate(geometry)
    assert p.locator('.atlas-time span').first.inner_text() and not p.locator('.atlas-solar svg').count()
    h.fail=''
    p.evaluate("window.dispatchEvent(new Event('online'))")
    ready()
    h.ready(p)
    assert before==p.evaluate(geometry)
    assert not events('zone-et')
    assert p.get_by_role('img',name='Sunrise',exact=False).count()
    details()
    if not mobile:
        click('#sky-locate')
        h.poll(p,"document.querySelector('.atlas-solar span').title.includes('Polar day')")
        assert events()==['—','—']
        click('#sky-locate')
        h.poll(p,"!document.querySelector('.atlas-solar span').title.includes('Polar day')")
    click('#sky-dialog button[data-dialog-close]')
    click('#settings')
    assert not p.eval_on_selector('#astronomy-section','e=>e.open||e.contains(document.activeElement)')
    p.locator('#astronomy-section summary').press('Enter')
    assert p.get_by_role('checkbox',name='Show Sunrise & Sunset').is_checked()
    p.locator('#show-solar').press('Space')
    click('#settings-close')
    assert not p.locator('.atlas-solar').first.is_visible()
    assert p.locator('[data-solar] .atlas-phase-slot').first.is_visible()
    details()
    click('#sky-dialog button[data-dialog-close]')
    p.evaluate('calls.length=0')
    click('#next-day')
    frame()
    assert not p.evaluate('calls')
    click('#settings')
    assert not p.eval_on_selector('#astronomy-section','e=>e.open')
    if not mobile:
        with p.expect_download() as download:click('#backup-export')
        data=json.loads(download.value.path().read_text())
        cfg=data['groups'][0]['config']
        assert cfg['showSolar'] is False
        def restore():
            p.set_input_files('#backup-file',dict(name='copy.json',mimeType='application/json',buffer=json.dumps(data).encode()))
            p.wait_for_selector('#backup-dialog[open]')
            click('#backup-confirm')
        del cfg['showSolar']
        restore()
        assert p.is_checked('#show-solar')
        cfg['showSolar']=False
        restore()
        assert not p.is_checked('#show-solar')
    click('#show-solar')
    click('#show-work')
    click('#dst')
    click('#settings-close')
    frame()
    assert p.locator('.atlas-solar').first.is_visible()
    assert p.evaluate("calls.some(([day,id])=>day==='2026-06-22'&&id==='new-york')")
    assert p.evaluate("calls.some(([day,id])=>day==='2026-06-21'&&id==='pago-pago')")
    assert 'DST off' in p.locator('.atlas-solar span').first.get_attribute('aria-label')
    details('new-york')
    click('#sky-dialog button[data-dialog-close]')
    p.evaluate('calls.length=0')
    click('#next-step')
    frame()
    assert not p.evaluate('calls')
    for zh in [False,True]:
        if zh:click('#lang')
        for fmt in [12,24]:
            click('#settings')
            p.select_option('#hour-format',str(fmt))
            click('#settings-close')
            # Language changes rebuild the cards. IntersectionObserver may
            # report their visibility later than the next animation frame.
            p.eval_on_selector('.atlas-card','e=>e.scrollIntoView()')
            h.poll(p,'!!document.querySelector(".atlas-card:first-child .atlas-solar[data-ready]")')
            for width in [320,390,720,1280]:
                p.set_viewport_size(dict(width=width,height=1350))
                for _ in range(2):
                    click('#compact')
                    check()
                    first=events()[0]
                    if fmt==24:assert len(first)==5
                    elif zh:assert first.startswith('上午 ')
                    else:assert first.endswith(' AM')
        details()
        click('#sky-dialog button[data-dialog-close]')
    print('readiness, observer, date line, settings, formats and layout OK',b.version)
    p.set_viewport_size(dict(width=390,height=920))
    box=p.locator('#ruler').bounding_box()
    p.mouse.move(box['x']+240,box['y']+20)
    p.mouse.down()
    for x in [125,210,65,175]:
        p.mouse.move(box['x']+x,box['y']+20,steps=4)
        check()
    p.mouse.up()
    click('#settings')
    click('#show-solar')
    click('#settings-close')
    saved=p.evaluate(storage)
    payload=dict(home='kiritimati',others=['new-york','pago-pago','zone-et'],format=12,dst=True,
                 instant=1710052200000,duration=720)
    if mobile:h.fail='tools'
    else:ctx.set_offline(True)
    h.load(p,h.url+'?atlas='+quote(json.dumps(payload)))
    ready()
    assert p.locator('.atlas-meeting-end').first.is_visible()
    assert not events('zone-et')
    for _ in range(2):
        check()
        click('#compact')
    details('new-york')
    assert p.evaluate(storage)==saved
    assert not errors,errors
    print('ruler, offline shared meeting and isolation OK',b.version)
    h.fail=''
    b.close()

with sync_playwright() as pw:
    for mobile in [False,True]:
        run(pw,mobile)
