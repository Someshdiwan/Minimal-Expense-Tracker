import pathlib, sys, json
root = pathlib.Path('/workspace/Minimal-Expense-Tracker')
app = (root/'apps-script/App.html').read_text()
mock = (root/'local-dev/preview-mock.js').read_text()
END = '</' + 'script>'
def build(view='add', mode='bills', theme='light', sheet='', day='2026-12-25', extra=''):
    html = app.replace('<?!= boot ?>', 'null').replace('<?!= key ?>', '"PREVIEW"')
    pre = ('<script>' + mock + '\ntry{localStorage.clear();localStorage.setItem("et_theme","%s");'
           'localStorage.setItem("et_cal_mode_v8","%s");}catch(e){}' + END) % (theme, mode)
    html = html.replace('<head>', '<head>' + pre, 1)
    act = 'try{STATE.today="2026-12-24";STATE.iso="2026-12-24";applyData_(window.MOCK_DATA);switchTab(%s);renderAddMeta();' % json.dumps(view)
    if sheet == 'bill': act += 'openAddBill();'
    if sheet == 'day': act += 'openDaySheet(%s);' % json.dumps(day)
    act += extra
    act += '}catch(err){document.title="ERR "+err.message;console.error(err);}'
    post = '<script>window.addEventListener("load",function(){setTimeout(function(){' + act + '},300);});' + END
    return html.replace('</body>', post + '</body>')
if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1])
    kw = dict(a.split('=', 1) for a in sys.argv[2:])
    out.write_text(build(**kw))
