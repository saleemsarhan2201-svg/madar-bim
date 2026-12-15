# Build the English and Hebrew editions from the Arabic sources.
# client/app.js and client/index.html are the only sources to edit. Every Arabic phrase is
# looked up in i18n/en.json and i18n/he.json; the result is written to app-en.js / app-he.js and
# en.html / he.html. Run with --check to verify the committed files are up to date.
import json,pathlib,re,sys
root=pathlib.Path(__file__).resolve().parent.parent
rx=re.compile(r'[؀-ۿ]+(?: +[؀-ۿ]+)*')
def phrases():
    seen={}
    for name in ['index.html','app.js']:
        for w in rx.findall((root/'client'/name).read_text()):seen.setdefault(w,None)
    return list(seen)
def build(lang):
    d=json.loads((root/'i18n'/(lang+'.json')).read_text())
    missing=[w for w in phrases() if w not in d]
    if missing:raise SystemExit(lang+': missing translations for '+str(len(missing))+' phrases, e.g. '+' | '.join(missing[:5]))
    sub=lambda s:rx.sub(lambda m:d[m.group()],s)
    js=sub((root/'client'/'app.js').read_text())
    html=sub((root/'client'/'index.html').read_text())
    html=html.replace('lang="ar"',f'lang="{lang}"').replace('dir="rtl"','dir="ltr"' if lang=='en' else 'dir="rtl"')
    html=html.replace('./app.js',f'./app-{lang}.js')
    html=re.sub(r'<script>try.*?</script>','',html,count=1,flags=re.S)
    return {f'app-{lang}.js':js,f'{lang}.html':html}
check='--check' in sys.argv
stale=[]
for lang in ['en','he']:
    for name,text in build(lang).items():
        path=root/'client'/name
        if check:
            if path.read_text()!=text:stale.append(name)
        else:path.write_text(text)
if check:
    if stale:raise SystemExit('Out of date: '+', '.join(stale)+' — run python3 scripts/build-lang.py')
    print('Language editions are up to date')
else:print('Built app-en.js, app-he.js, en.html, he.html')
