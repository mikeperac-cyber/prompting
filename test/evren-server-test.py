import json, os, socket, subprocess, sys, time, urllib.error, urllib.request
from pathlib import Path
root=Path(__file__).resolve().parent.parent

def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1',0)); return s.getsockname()[1]

def request(base, action, origin, key='fake-key'):
    req=urllib.request.Request(base+'/api/evren',data=json.dumps(action).encode(),method='POST',headers={'Content-Type':'application/json','Origin':origin,'X-Prompt-Forge-Key':key})
    try:
        with urllib.request.urlopen(req, timeout=4) as res: return res.status,json.loads(res.read())
    except urllib.error.HTTPError as e: return e.code,json.loads(e.read())

python_wrapper = '''
import json, urllib.request, server
class Response:
 def __init__(self,req): self.req=req
 def __enter__(self): return self
 def __exit__(self,*args): return False
 def read(self,*args):
  assert self.req.full_url.startswith("https://evren-llmapi.ssyz.org.tr/v1/")
  assert self.req.get_header("Authorization") == "Bearer fake-key"
  data={"data":[{"id":"test-model"}]} if self.req.full_url.endswith("/models") else {"choices":[{"message":{"content":"OK"}}]}
  return json.dumps(data).encode()
class Opener:
 def open(self,req,timeout): return Response(req)
urllib.request.build_opener=lambda *args:Opener()
server.main()
'''
for which in ('python','node'):
    port=free_port(); base='http://127.0.0.1:'+str(port)
    env=dict(os.environ, PROMPT_FORGE_PORT=str(port), PROMPT_FORGE_HOST='127.0.0.1')
    cmd=([sys.executable,'-c',python_wrapper] if which=='python' else ['node','--require',str(root/'test/fixtures/evren-fetch-mock.js'),str(root/'server.js')])
    process=subprocess.Popen(cmd,cwd=root,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=0x08000000 if os.name=='nt' else 0)
    try:
        for _ in range(50):
            try:
                with urllib.request.urlopen(base+'/api/health',timeout=0.5): break
            except Exception: time.sleep(.1)
        status,_=request(base,{'action':'models'},'http://evil.example')
        assert status==403,(which,'cross-origin',status)
        status,_=request(base,{'action':'models'},base,key='')
        assert status==400,(which,'empty key',status)
        status,data=request(base,{'action':'models'},base)
        assert status==200 and data=={'data':[{'id':'test-model'}]},(which,status,data)
        status,data=request(base,{'action':'chat','model':'test-model','user':'hello'},base)
        assert status==200 and data['choices'][0]['message']['content']=='OK',(which,status,data)
        print('PASS',which,'local proxy and origin protections')
    finally:
        process.terminate(); process.wait(timeout=5)
