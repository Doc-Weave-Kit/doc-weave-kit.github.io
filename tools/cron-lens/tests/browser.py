"""Run from the repository root. No external server or production dependencies."""
import re
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

KEY = "dwk-cron-lens-v1"
OUTPUT = Path("browser-artifacts")


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def load(page, config=None):
    page.goto(URL)
    if config is not None:
        page.evaluate("([k,v]) => localStorage.setItem(k, JSON.stringify(v))", [KEY, config])
        page.reload()
    expect(page.locator(".cl-metric-value")).to_have_count(4, timeout=15000)


def saved(page):
    return page.evaluate("k=>JSON.parse(localStorage.getItem(k))", KEY)


def edit(page):
    load(page)
    page.locator("#add-one").click()
    card = page.locator("#jobs .cl-row").last
    field = card.locator(".cl-expression")
    expect(card.locator('select[id$="-dialect"]')).to_have_value("spring")
    card.locator(".cl-name").fill("Reports")
    field.fill("0 0 * * *")
    expect(field).to_have_attribute("aria-invalid", "true")
    field.fill("0 0 8 * * *")
    for action in ["Cancel", "Apply"]:
        card.locator(".cb-launch").click()
        expect(page.locator("#cb-title")).to_be_focused()
        page.get_by_role("button", name="Edit Raw Expression").click()
        page.locator(".cb-raw textarea").fill("0 0 9 * * *")
        page.locator("#cb-footer").get_by_role("button", name=action).click()
        expect(field).to_have_value("0 0 8 * * *" if action == "Cancel" else "0 0 9 * * *")
    card.get_by_role("button", name="Schedule", exact=True).click()
    expect(page.locator("#schedule-list li")).to_have_count(10)
    expect(page.locator("#schedule-list li").first).to_contain_text("09:00:00")
    page.locator("#schedule-next").click()
    expect(page.locator("#schedule-page")).to_contain_text("2")
    page.locator("#schedule-close").click()
    page.locator("#mutex-panel > summary").click()
    page.locator("#add-mutex").click()
    group = page.locator(".cl-mutex-card").last
    group.locator('input[type="text"]').fill("Shared")
    group.locator('input[type="checkbox"]').last.check()
    page.locator("#add-many").click()
    page.locator("#bulk-input").fill("Audit | @daily | linux | 2m | false | [Shared]")
    page.locator("#bulk-apply").click()
    page.locator("#export-jobs").click()
    assert "Audit | @daily | linux | 2m | false | [Shared]" in page.locator("#export-text").input_value()
    page.locator("#export-close").click()
    page.locator("#zone-edit").click()
    expect(page.locator("#zone-title")).to_be_focused()
    page.locator("#zone").select_option("UTC+05:45")
    page.locator("#zone-apply").click()
    before = saved(page)
    assert len(before["mutexGroups"][-1]["members"]) == 2
    page.reload()
    expect(page.locator("#zone-current")).to_contain_text("05:45")
    assert saved(page) == before
    page.locator("#reset-jobs").click()
    page.locator("#reset-confirm").click()
    expect(page.locator("#jobs .cl-row")).to_have_count(3)
    assert saved(page)["zone"] == "UTC+05:45"


def dialogs(page):
    load(page)
    page.set_viewport_size({"width": 375, "height": 480})
    page.evaluate("window.scrollTo({top:350,behavior:'instant'})")
    pos = page.evaluate("scrollY")
    page.locator("#add-many").evaluate("b=>b.click()")
    expect(page.locator("#bulk-title")).to_be_focused()
    page.locator("#bulk-example").click()
    dialog = page.locator("#bulk-dialog")
    header, footer = [dialog.locator(".cl-dialog-" + part) for part in ["header", "footer"]]
    coords = lambda: [x.bounding_box()["y"] for x in [header, footer]]
    before = coords()
    body = dialog.locator(".cl-dialog-body")
    assert body.evaluate("b=>{b.scrollTop=b.scrollHeight;return b.scrollTop}") > 0
    assert before == coords()
    assert page.evaluate("document.documentElement.classList.contains('cl-dialog-scroll-lock')")
    assert page.evaluate("!document.body.dispatchEvent(new WheelEvent('wheel',{deltaY:200,cancelable:true,bubbles:true}))")
    dialog.locator("[data-dialog-close]").click()
    expect(page.locator("html")).not_to_have_class(re.compile("cl-dialog-scroll-lock"))
    assert abs(page.evaluate("scrollY") - pos) < 2, (pos, page.evaluate("scrollY"))
    page.locator("#timeline-fullscreen").click()
    expect(page.locator("#timeline-panel")).to_have_class(re.compile("cl-fullscreen"))
    page.locator("#timeline-settings").click()
    page.locator("#show-grid").uncheck()
    page.locator("#timeline-settings-close").click()
    page.locator("#timeline-fullscreen").click()
    assert not saved(page)["timeline"]["grid"]


def summary_layout(page):
    load(page)
    for labels in [["Triggers", "Overlaps", "Peak Runs", "Conflicts"],
                   ["触发次数", "重叠次数", "并发峰值", "冲突次数"]]:
        expect(page.locator(".cl-metric-label")).to_have_text(labels)
        for width in [320, 375, 402, 430]:
            page.set_viewport_size({"width": width, "height": 844})
            for values in [["48", "6", "2", "3"], ["1576800000", "31536000", "180000", "157680000000"]]:
                result = page.locator("#summary").evaluate("""(row, values) => {
                  const digits=Math.max(...values.map(v=>v.length));
                  row.style.setProperty('--cl-digits',digits);
                  row.classList.toggle('cl-wide-counts',digits>5);
                  const cells=Array.from(row.children);
                  cells.forEach((cell,i)=>cell.querySelector('strong').textContent=values[i]);
                  return cells.map(cell=>{
                    const bounds=cell.getBoundingClientRect();
                    const inside=Array.from(cell.children).every(node=>{
                      const range=document.createRange();
                      range.selectNodeContents(node);
                      const rects=Array.from(range.getClientRects());
                      return rects.length>0 && rects.length<=(node.tagName==='STRONG'?1:2) &&
                        rects.every(r=>r.left>=bounds.left-1 && r.right<=bounds.right+1);
                    });
                    return [bounds.y,inside];
                  });
                }""", values)
                assert all(ok for y,ok in result), (width, labels, values, result)
                assert len({y for y,ok in result}) == (1 if values[0]=="48" else 2)
        page.locator("#lang").click()


def analysis(page):
    # Legacy records have no zoneMode, unit or reentrancy.
    jobs = [{"id": "jA", "name": "First", "expr": "* * * * * *", "mode": "spring", "duration": 60},
            {"id": "jB", "name": "Second", "expr": "* * * * * *", "mode": "spring"}]
    load(page, {"jobs": jobs, "mutexGroups": [{"id": "g1", "name": "Pair", "members": ["jA", "jB"]}]})
    page.locator("#zoom").select_option("86400000")
    expect(page.locator(".cl-metric-value").nth(0)).to_have_text("172800")
    expect(page.locator(".cl-metric-value").nth(2)).to_have_text("3601")
    expect(page.locator("#analysis-note")).to_contain_text("Grouped display")
    # Confirm rendered chart ink and the unpaginated summary agree with
    # the exact peak and carry-in multiplicity, including in aggregate mode.
    assert page.locator("#concurrency-chart").evaluate("""c=>{
      const ctx=c.getContext('2d');
      const row=ctx.getImageData(0,Math.round(c.height*12/108),c.width,1).data;
      return row.some((v,i)=>i%4===3 && v>0);
    }""")
    page.locator("#mutex-conflict-details summary").click()
    expect(page.locator("#mutex-conflicts tbody tr").first).to_contain_text("First × 3600")
    page.locator("#mutex-conflicts .cl-page-controls button").last.click()
    expect(page.locator("#mutex-conflicts .cl-page-controls")).to_contain_text("51–100")
    page.locator("#mutex-conflicts .cl-overlap-link").first.click()
    expect(page.locator("#zoom")).not_to_have_value("86400000")
    page.locator("#zoom").select_option("31622400000")
    page.locator("#zoom").select_option("10000")
    expect(page.locator(".cl-metric-value").first).to_have_text("20")
    page.locator("#lang").click()
    expect(page.locator("#analysis-note")).to_contain_text("次跨入")
    page.locator("#lang").click()
    field = page.locator(".cl-expression").first
    field.fill("bad")
    expect(page.locator("#analysis-note")).to_contain_text("invalid jobs excluded")
    field.fill("0 0 0 * * *")
    field.fill("* * * * * *")
    expect(page.locator(".cl-metric-value").nth(2)).to_have_text("3601")
    config = saved(page)
    assert config["zoneMode"] == "auto" and config["jobs"][0]["reentrant"]
    assert config["mutexGroups"][0]["members"] == ["jA", "jB"]
    page.evaluate("""() => {
      const post = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function(m){
        if(m.type==='range') m.budget={operations:0};
        return post.call(this,m);
      };
    }""")
    # Leave the cached 40-second overview so both lanes request new work.
    page.locator("#zoom").select_option("86400000")
    expect(page.locator("#analysis-note")).to_contain_text("Metrics unknown")
    expect(page.locator(".cl-metric-value")).to_have_count(0)
    expect(page.locator("#overview-status")).to_contain_text("unknown")
    page.locator("#lang").click()
    expect(page.locator("#analysis-note")).to_contain_text("指标未知")
    expect(page.locator("#overview-status")).to_contain_text("导航范围结果未知")


def benchmark(page):
    load(page)
    results = page.evaluate("""async () => {
      const results=[];
      for(const [n,days] of [[50,30],[1,365],[50,365]]) {
        const worker=new Worker('./worker.js');
        const from=Date.UTC(2026,11,29);
        const jobs=Array.from({length:n},(_,i)=>({
          id:'j'+i, mode:'spring',reentrant:false,
          expr:days===365?'* * * * * *':['0 0 2 * * *','0 */5 * * * *','0 0 * * * MON','0 0 */2 * * *'][i%4],
          duration:days===365?3600000:(i+1)*3600000
        }));
        const mutexGroups=jobs.map((j,i)=>({id:'g'+i,members:[j.id,jobs[(i+1)%n].id]}));
        const times=[];
        for(let i=0;i<6;i++){
          const t=performance.now();
          const result=await new Promise((resolve,reject)=>{
            worker.onmessage=e=>resolve(e.data);
            worker.onerror=e=>reject(Error(e.message));
            worker.postMessage({id:i,type:'range',from,to:from+days*86400000,jobs,mutexGroups,zone:'UTC',bins:1024});
          });
          times.push(Math.round(performance.now()-t));
          if(result.status!=='exact'||(days===365&&result.peakConcurrency!==n*3600))throw Error('unexpected result');
        }
        worker.terminate();
        results.push({n,days,cold:times.shift(),warm:times,p95:Math.max(...times)});
      }
      return results;
    }""")
    print("Benchmark", results, flush=True)
    page.evaluate("""() => {
        window.longTasks=[];
        new PerformanceObserver(l=>longTasks.push(...l.getEntries().map(e=>e.duration))).observe({type:'longtask'});
    }""")
    page.locator("#zoom").select_option("31622400000")
    page.locator("#next-window").click()
    page.locator("#prev-window").click()
    expect(page.locator(".cl-metric-value")).to_have_count(4)
    page.locator("#add-one").click()
    page.locator(".cl-expression").last.fill("* * * * * *")
    expect(page.locator("#analysis-note")).to_contain_text("executions including")
    print("longtasks during navigation/edit", page.evaluate("window.longTasks"), flush=True)


failures = []

def run(engine, width, height):
    name = f"{engine.name}-{width}"
    browser = engine.launch(**({"executable_path": os.environ["CHROME"]} if engine.name=="chromium" and os.getenv("CHROME") else {}))
    for fn in ([benchmark] if name=="chromium-1440" else []) + [edit, dialogs, analysis, summary_layout]:
        print(name, browser.version, fn.__name__, flush=True)
        ctx = browser.new_context(viewport={"width":width,"height":height}, is_mobile=width<500, has_touch=width<500, timezone_id="UTC")
        ctx.tracing.start(screenshots=True, snapshots=True, sources=True)
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(8000)
        try:
            fn(page)
            assert not errors, errors
        except Exception as error:
            import traceback
            traceback.print_exc()
            failures.append((name,fn.__name__,str(error)[:400]))
            OUTPUT.mkdir(exist_ok=True)
            print(errors, page.locator("body").inner_text()[:1600], flush=True)
            page.screenshot(path=OUTPUT/f"{name}-{fn.__name__}.png")
            ctx.tracing.stop(path=OUTPUT/f"{name}-{fn.__name__}.zip")
        finally:
            ctx.close()
    browser.close()


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    URL = f"http://127.0.0.1:{server.server_port}/tools/cron-lens/"
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        for engine in [p.chromium, p.webkit]:
            for w,h in [(1440,900),(390,844)]:
                run(engine,w,h)
    server.shutdown()
    assert not failures, failures
