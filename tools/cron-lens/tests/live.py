"""Read-only smoke test on the Pages site after a main push."""
import os
from pathlib import Path
import re
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

BASE = "https://doc-weave-kit.github.io/tools/cron-lens/"
ROOT = Path(__file__).resolve().parent.parent
VERSION = re.search(r"app.js\?v=([\d-]+)", (ROOT/"index.html").read_text()).group(1)
url = BASE + "?check=" + os.environ["GITHUB_SHA"]
deadline = time.monotonic() + 300
while True:
    try:
        with urlopen(url, timeout=15) as response:
            html = response.read().decode()
        if f"app.js?v={VERSION}" in html:
            break
    except OSError as error:
        print(error)
    if time.monotonic() > deadline:
        raise TimeoutError("Pages did not serve CronLens " + VERSION)
    time.sleep(10)

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(timezone_id="UTC")
    page.goto(url)
    expect(page.locator(".cl-metric-value")).to_have_count(4, timeout=20000)
    result = page.evaluate("""version => new Promise((resolve,reject) => {
      const worker=new Worker('./worker.js?v='+version);
      worker.onerror=e=>reject(Error(e.message));
      worker.onmessage=e=>{
        const r=e.data;
        resolve([r.status,r.carryInCount,r.triggerCount,r.peakConcurrency,r.rules?.[0]?.episodes]);
        worker.terminate();
      };
      const from=Date.UTC(2026,11,29);
      worker.postMessage({type:'range',id:1,from,to:from+1000,zone:'UTC',
        jobs:[{id:'a',expr:'* * * * * *',mode:'spring',duration:3600000,reentrant:false}]});
    })""",VERSION)
    assert result == ["exact",3599,1,3600,1], result
    print("Verified",BASE,VERSION,result)
    browser.close()
