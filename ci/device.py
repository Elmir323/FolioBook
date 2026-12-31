"""Exercise a production install followed by a separate synthetic older client.
Only run on a fresh disposable CI emulator. Never uninstall a user's library."""
import subprocess, re, time, pathlib, xml.etree.ElementTree as ET, os

def adb(*cmd):
    return subprocess.check_output(["adb", *cmd], text=True,timeout=22).strip()
assert os.environ.get('GITHUB_ACTIONS') == 'true'
assert adb('get-serialno').startswith('emulator-')
pkg = 'uz.elmir.shabash.library'
assert pkg not in adb('shell','pm','list','packages')
out=pathlib.Path('device')
out.mkdir(exist_ok=True)
def shot(key):
    (out/(key+'.png')).write_bytes(subprocess.check_output(['adb','exec-out','screencap','-p']))
def find(label,tap=False,timeout=40):
    until=time.monotonic()+timeout
    tree=ET.Element('root')
    while time.monotonic()<until:
        time.sleep(1)
        try:
            adb('shell','uiautomator','dump','/sdcard/window.xml')
            raw=adb('exec-out','cat','/sdcard/window.xml')
            (out/'latest.xml').write_text(raw)
            raw=raw[raw.find('<hierarchy'):raw.rfind('</hierarchy>')+len('</hierarchy>')]
            raw=re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '',raw)
            raw=re.sub(r'&#(?:[0-9]+|x[0-9a-fA-F]+);',' ',raw)
            try:
                tree=ET.fromstring(raw)
            except ET.ParseError as e:
                print('dump', str(e),len(raw),raw[:120],flush=True)
                tree=ET.Element('root')
                for node in re.findall(r'<node [^>]+>',raw):
                    ET.SubElement(tree,'node',dict(re.findall(r'([a-z-]+)="([^"]*)"',node)))
            print('screen', [n.get('text') or n.get('content-desc') for n in tree.iter('node') if n.get('text') or n.get('content-desc')][:12],flush=True)
            for n in tree.iter('node'):
                if any(label in n.get(k,'') for k in ['text','content-desc']):
                    print('PASS', label,flush=True)
                    if tap:
                        l,t,r,b=map(int,re.findall(r'\d+',n.get('bounds')))
                        adb('shell','input','tap',str((l+r)//2),str((t+b)//2))
                    return
        except (subprocess.CalledProcessError,ET.ParseError): pass
    shot('failure')
    print([n.get('text') or n.get('content-desc') for n in tree.iter('node')][:50])
    raise RuntimeError('UI timed out waiting for '+label)
def boot(apk):
    print(adb('install',apk))
    print(adb('shell','am','start','-W','-n',pkg+'/uz.elmir.shabash.MainActivity'))
    time.sleep(5)
    find('Все полки')
try:
    boot('released.apk')
    shot('shelf')
    find('Настройки',True)
    time.sleep(2)
    shot('settings')
    print(adb('uninstall',pkg))
    boot('Shabash-2.apk')
    find('Доступно обновление')
    shot('available')
    find('Обновить',True)
    find('Обновление загружено',timeout=65)
    shot('downloaded')
    find('Перезапустить',True)
    time.sleep(7)
    find('Все полки')
    find('Настройки',True)
    find('Установлена последняя версия')
    shot('updated')
finally:
    if 'emulator-' in adb('devices'):
        (out/'logcat.txt').write_text(adb('logcat','-d','-t','350'))
