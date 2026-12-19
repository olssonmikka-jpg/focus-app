/* To Do list for the Job Tracker (the "To Do" tab in project.html, and the
   client-only page todo.html).

   The list lives in its OWN document (clientProjects/td_...), not inside the
   project. The client link carries only that id, so it can't open Projects,
   Tasks, Cost or Notes. The project just remembers which list is its own. */
window.ToDo = (function(){
  "use strict";

  const BOX_ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';

  const CLIP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05L12.25 20.24a6 6 0 01-8.49-8.49L12.75 2.56a4 4 0 015.66 5.66L9.5 17.13a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>';

  let o = null;   // supplied by the host page, see init()
  const S = { id:null, data:null, base:null, loaded:true, error:false, dirty:false,
              timer:null, chain:Promise.resolve(), unsub:null, replace:false, drafts:{} };

  const css = `
  .tdhead{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding-bottom:6px;border-bottom:1.5px solid var(--ink)}
  .tdcount{font-size:10px;font-weight:800;letter-spacing:.1em;color:var(--gray);text-transform:uppercase}
  .td{border-bottom:1px solid var(--hair);padding:10px 0 8px}
  .tdrow{display:flex;align-items:flex-start;gap:8px}
  .tdbox{flex:0 0 auto;width:21px;height:21px;margin-top:6px;border:1.6px solid var(--ink);border-radius:3px;background:none;
    color:transparent;font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;font-family:inherit}
  .tdbox.on{background:var(--ink);color:var(--paper)}
  .tdbox.ro{cursor:default}
  button.tdbox{position:relative}
  button.tdbox::after{content:"";position:absolute;inset:-9px}   /* easier to hit with a finger */
  .tdclip{position:relative;flex:0 0 auto;width:26px;height:26px;margin-top:4px;display:flex;align-items:center;justify-content:center;color:var(--gray);cursor:pointer}
  .tdclip svg{width:18px;height:18px}
  .tdclip.has{color:var(--ink)}
  .tdclip input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%}
  .tdname{flex:1;min-width:0;font-size:15px;font-weight:800;line-height:1.35;font-family:inherit;color:var(--ink);border:none;
    border-bottom:1.5px dashed transparent;border-radius:0;padding:6px 0;background:none;resize:none;overflow:hidden;display:block;outline:none}
  textarea.tdname:focus{border-color:var(--gray)}
  div.tdname{overflow-wrap:anywhere;white-space:pre-wrap;overflow:visible}
  .td{--who:84px}
  .tdwho{flex:0 0 var(--who);width:var(--who);min-width:0;font-size:13px;font-family:inherit;color:var(--ink);border:none;border-bottom:1.3px dashed var(--hair);
    border-radius:0;padding:8px 2px;background:none;outline:none}
  div.tdwho{border:none;overflow-wrap:anywhere;color:var(--gray);padding-top:7px}
  .tdwho:focus{border-color:var(--ink)}
  .tdrm{flex:0 0 auto;border:none;background:none;color:var(--gray);font-size:15px;width:20px;height:32px;cursor:pointer;padding:0}
  .tdmsg{margin:2px 28px 2px calc(var(--who) + 37px)}
  textarea.tdmsgtext{display:block;width:100%;font-size:13.5px;line-height:1.4;font-family:inherit;color:var(--ink);background:#fff;
    border:1.3px solid var(--hair);border-radius:5px;padding:7px 9px;resize:none;overflow:hidden;outline:none}
  textarea.tdmsgtext:focus{border-color:var(--ink)}
  div.tdmsgtext{font-size:13.5px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere}
  .tdsubs{margin-left:calc(var(--who) + 37px)}
  .tdsub{margin-top:4px}
  .tdsub .tdbox{width:18px;height:18px;margin-top:6px}
  .tdsubname{flex:1;min-width:0;font-size:14px;line-height:1.35;font-family:inherit;color:var(--ink);border:none;border-bottom:1.5px dashed transparent;
    padding:6px 0;background:none;resize:none;overflow:hidden;display:block;outline:none}
  div.tdsubname{overflow-wrap:anywhere;white-space:pre-wrap;overflow:visible}
  textarea.tdsubname:focus{border-color:var(--gray)}
  .tdrow.done .tdname,.tdrow.done .tdsubname{color:var(--gray);text-decoration:line-through}
  .tdfiles{display:flex;flex-wrap:wrap;gap:6px;margin:5px 0 0 calc(var(--who) + 37px)}
  .tdsub .tdfiles{margin-left:60px}
  .tdfiles.ro{margin-left:calc(var(--who) + 37px)}
  .tdsub .tdfiles.ro{margin-left:26px}
  .tdlinks{display:flex;flex-wrap:wrap;gap:6px;margin-top:5px}
  .tdlinks:empty{display:none}
  .tdsub .tdlinks{margin-left:60px}
  div.tdmsgtext a,div.tdsubname a{color:#B4530F;text-decoration:underline;overflow-wrap:anywhere}
  .tdchip{display:inline-flex;align-items:center;max-width:100%;border:1.2px solid var(--hair);border-radius:14px;background:#fff;font-size:12px}
  .tdchip a{color:var(--ink);text-decoration:none;padding:3px 9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px}
  .tdchip button{border:none;background:none;color:var(--gray);cursor:pointer;padding:3px 8px 3px 0;font-size:13px}
  .tdadd{display:flex;gap:8px;align-items:center;margin-top:8px}
  .tdadd input{min-width:0;font-size:14px;font-family:inherit;color:var(--ink);border:1.3px solid var(--hair);border-radius:5px;padding:8px 9px;background:#fff;outline:none}
  .tdadd input:focus{border-color:var(--ink)}
  .tdadd .grow{flex:1}
  .tdadd .who{flex:0 0 146px;width:146px;font-size:13px}
  .tdadd button{flex:0 0 auto;width:36px;height:36px;border:none;border-radius:5px;background:var(--accent,#E3792F);color:var(--accent-ink,#1D1D1B);font-size:18px;font-weight:700;cursor:pointer}
  .tdadd.sub input{font-size:13px;padding:6px 8px}
  .tdadd.sub button{width:30px;height:30px;font-size:16px;background:none;border:1.3px solid var(--hair);color:var(--gray)}
  .tdadd.top{margin-top:16px}
  @media (max-width:500px){        /* phones: narrower column, shallower indent */
    .td{--who:76px}
    .tdsubs{margin-left:calc(var(--who) + 20px)}
    .tdmsg{margin-left:calc(var(--who) + 8px)}
    .tdfiles.ro{margin-left:calc(var(--who) + 37px)}
    .tdadd .who{flex-basis:96px;width:96px}
  }
  `;

  function init(opts){
    o = opts;
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    // names wrap differently when the width changes (e.g. rotating a phone): re-fit their height
    window.addEventListener("resize", () => document.querySelectorAll("textarea.tdname, textarea.tdsubname, textarea.tdmsgtext").forEach(grow));
  }

  const esc = s => { const d = document.createElement("div"); d.textContent = (s == null ? "" : String(s)); return d.innerHTML.replace(/"/g, "&quot;"); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
  const clone = x => x == null ? x : JSON.parse(JSON.stringify(x));
  const ref = id => firebase.firestore().collection("clientProjects").doc(id);
  // web addresses typed into a message or sub-to-do (http, https or www only)
  const URL_RE = /((?:https?:\/\/|www\.)[^\s<>"]+)/gi;
  function splitUrls(text){
    return String(text || "").split(URL_RE).map((part, i) => {
      if(i % 2 === 0) return { text: part };
      const url = part.replace(/[),.;:!?'\]]+$/, "");
      return { url, href: /^www\./i.test(url) ? "https://" + url : url, tail: part.slice(url.length) };
    });
  }
  const anchor = (p, label) => '<a href="' + esc(p.href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>';
  // read-only text with its addresses made clickable
  const linkify = text => splitUrls(text).map(p => p.url ? anchor(p, p.url) + esc(p.tail) : esc(p.text)).join("");
  // under an editable box (which can't hold links itself): one tag per address
  const linkTags = text => splitUrls(text).filter(p => p.url)
    .map(p => '<span class="tdchip">' + anchor(p, "↗ " + p.url.replace(/^https?:\/\/(www\.)?|^www\./i, "")) + '</span>').join("");

  const emptyList = () => ({ kind:"todo-list", name:"", todos:[] });
  const todos = () => (S.data && S.data.todos) || [];
  function newListId(){
    const a = new Uint8Array(15); crypto.getRandomValues(a);
    return "td_" + Array.from(a, b => b.toString(36).padStart(2,"0")).join("");
  }
  function find(tid, sid){
    const t = todos().find(x => x.id === tid);
    if(!t) return null;
    return sid ? (t.items || []).find(x => x.id === sid) || null : t;
  }
  function normalize(d){ d.todos = d.todos || []; return d; }

  /* ---------- load + live updates ---------- */
  function open(id){
    if(!S.id && S.dirty){ S.id = id; return; }   // a list I'm still creating: merge into theirs on save
    if(S.unsub){ S.unsub(); S.unsub = null; }
    S.id = id || null; S.data = null; S.base = null; S.error = false; S.loaded = !id;
    if(!id) return;
    S.unsub = ref(id).onSnapshot(doc => {
      if(doc.metadata.hasPendingWrites) return;
      if(!doc.exists && doc.metadata.fromCache) return;   // not confirmed yet
      adopt(doc.exists ? doc.data() : emptyList());
    }, () => { S.error = true; o.rerender(); });
  }
  // take a server copy, unless I have unsaved edits (those are merged when they save)
  function adopt(d){
    const first = !S.loaded;
    if(!first){
      if(S.dirty || d.writer === o.clientId) return;
      if(S.data && (d.updatedAt || 0) === (S.data.updatedAt || 0)) return;
    }
    S.data = normalize(clone(d)); S.base = clone(S.data); S.loaded = true; o.rerender();
  }
  async function refresh(){
    if(!S.id || S.dirty) return;
    try{ const s = await ref(S.id).get({source:"server"}); if(s.exists) adopt(s.data()); }catch(e){}
  }

  /* ---------- save (merges, never blindly overwrites) ---------- */
  function edit(change, redraw){
    if(!o.editable || !S.loaded) return;
    if(!S.data) S.data = emptyList();
    change(S.data);
    S.data.updatedAt = Date.now(); S.data.writer = o.clientId; S.dirty = true;
    if(redraw) o.rerender();
    clearTimeout(S.timer); S.timer = setTimeout(save, redraw ? 300 : 800);
  }
  function save(){
    clearTimeout(S.timer);
    S.chain = S.chain.then(saveNow);   // one save at a time
    return S.chain;
  }
  async function ensureId(){
    if(S.id) return S.id;
    const id = await o.linkList(newListId());
    if(!S.id){ S.id = id; }
    return S.id;
  }
  async function saveNow(){
    if(!S.data || !S.dirty) return;
    const replace = S.replace; S.replace = false;
    try{
      if(!(await o.ensure())) throw new Error("offline");
      await ensureId();
      const meta = o.meta(); S.data.name = meta.name; S.data.client = meta.client;
      const savedAt = S.data.updatedAt, mine = clone(S.data);
      const res = await firebase.firestore().runTransaction(async tx => {
        const snap = await tx.get(ref(S.id));
        const server = snap.exists ? snap.data() : null;
        if(replace || !server || (S.base && (server.updatedAt || 0) === (S.base.updatedAt || 0))){
          tx.set(ref(S.id), mine); return { out: mine, merged: false };
        }
        const out = normalize(o.merge(S.base || emptyList(), mine, server));
        out.updatedAt = Math.max(Date.now(), (server.updatedAt || 0) + 1); out.writer = o.clientId;
        tx.set(ref(S.id), out); return { out, merged: true };
      });
      S.base = clone(res.out);
      if(S.data.updatedAt === savedAt){
        S.dirty = false;
        if(res.merged){ S.data = res.out; o.rerender(); o.toast("Merged changes from another device"); }
      } else if(res.merged){
        const m = normalize(o.merge(mine, S.data, res.out));
        m.updatedAt = S.data.updatedAt; m.writer = o.clientId; S.data = m; o.rerender();
      }
      if(!S.unsub) listenAfterCreate();
    }catch(e){
      if(replace) S.replace = true;
      o.toast("Save failed — will retry"); clearTimeout(S.timer); S.timer = setTimeout(save, 3000);
    }
  }
  function listenAfterCreate(){
    S.unsub = ref(S.id).onSnapshot(doc => {
      if(doc.exists && !doc.metadata.hasPendingWrites) adopt(doc.data());
    });
  }

  /* ---------- client check-off: the only thing the client link can change ---------- */
  function setDone(tid, sid, done){
    const x = find(tid, sid);
    if(!x) return;
    x.done = done; o.rerender();               // show it right away
    S.chain = S.chain.then(async () => {
      try{
        const r = ref(S.id);
        const saved = await firebase.firestore().runTransaction(async tx => {
          const snap = await tx.get(r);
          if(!snap.exists) throw new Error("gone");
          const d = normalize(snap.data());
          const t = d.todos.find(i => i.id === tid);
          const item = sid ? t && (t.items || []).find(i => i.id === sid) : t;
          if(!item) return d;                   // deleted in the meantime
          item.done = done;
          d.updatedAt = Math.max(Date.now(), (d.updatedAt || 0) + 1); d.writer = o.clientId;
          tx.update(r, { todos: d.todos, updatedAt: d.updatedAt, writer: d.writer });
          return d;
        });
        S.data = saved; o.rerender();
      }catch(e){
        const y = find(tid, sid); if(y) y.done = !done;
        o.rerender(); o.toast("Couldn't save — check your connection");
      }
    });
  }

  /* ---------- drawing ---------- */
  function filesHtml(x, tid, sid){
    if(!(x.files || []).length) return "";
    return '<div class="tdfiles' + (o.editable ? '' : ' ro') + '">' + x.files.map(f =>
      '<span class="tdchip"><a href="' + esc(f.url) + '" target="_blank" rel="noopener" title="' + esc(f.name) + '">' + esc(f.name) + '</a>' +
      (o.editable ? '<button type="button" data-a="rmfile" data-t="' + tid + '" data-s="' + (sid || "") + '" data-f="' + f.id + '" aria-label="Remove attachment">×</button>' : '') +
      '</span>').join("") + '</div>';
  }
  function rowHtml(x, tid, sid){
    const ids = ' data-t="' + tid + '" data-s="' + (sid || "") + '"';
    const cls = sid ? "tdsubname" : "tdname";
    let h = '<div class="tdrow' + (x.done ? " done" : "") + '">';
    if(o.editable){
      if(!sid) h += '<input class="tdwho" list="tdpeople" placeholder="Who" aria-label="Person responsible" data-k="w:' + tid + '" data-field="who"' + ids + ' value="' + esc(x.who) + '">';
      h += '<button type="button" class="tdbox' + (x.done ? " on" : "") + '" data-a="check"' + ids + ' aria-label="Done" aria-pressed="' + !!x.done + '">✓</button>' +
        (!sid ? '' : '<label class="tdclip' + ((x.files || []).length ? " has" : "") + '" title="' + ((x.files || []).length ? "File attached — tap to add another" : "Attach a file") + '">' + ((x.files || []).length ? CLIP : BOX_ARROW) + '<input type="file" multiple data-a="file"' + ids + ' aria-label="Attach a file"></label>') +
        '<textarea class="' + cls + '" rows="1" data-k="n:' + tid + ':' + (sid || "") + '" data-field="' + (sid ? "text" : "name") + '"' + ids + '>' + esc(sid ? x.text : x.name) + '</textarea>';
      h += '<button type="button" class="tdrm" data-a="rm"' + ids + ' aria-label="Delete">×</button>';
    } else {
      if(!sid) h += '<div class="tdwho">' + esc(x.who) + '</div>';
      h += (o.canCheck
          ? '<button type="button" class="tdbox' + (x.done ? " on" : "") + '" data-a="check"' + ids + ' aria-label="Done" aria-pressed="' + !!x.done + '">✓</button>'
          : '<span class="tdbox ro' + (x.done ? " on" : "") + '" aria-label="' + (x.done ? "Done" : "Not done") + '">✓</span>') +
        '<div class="' + cls + '">' + (sid ? linkify(x.text) : esc(x.name)) + '</div>';
    }
    return h + '</div>' + (sid && o.editable ? '<div class="tdlinks" data-links="' + sid + '">' + linkTags(x.text) + '</div>' : '') + filesHtml(x, tid, sid);
  }
  // a free-text message under the main line (the client can read it, not change it)
  function msgHtml(t){
    if(o.editable) return '<div class="tdmsg"><textarea class="tdmsgtext" rows="1" placeholder="Message" aria-label="Message" data-k="m:' + t.id +
      '" data-field="msg" data-t="' + t.id + '" data-s="">' + esc(t.msg) + '</textarea><div class="tdlinks">' + linkTags(t.msg) + '</div></div>';
    return t.msg ? '<div class="tdmsg"><div class="tdmsgtext">' + linkify(t.msg) + '</div></div>' : '';
  }
  function addRow(cls, key, ph, tid){
    return '<div class="tdadd ' + cls + '" data-addt="' + (tid || "") + '">' +
      (tid ? '' : '<input class="who" list="tdpeople" data-k="aw" placeholder="Person" aria-label="Person responsible" value="' + esc(S.drafts.aw) + '">') +
      '<input class="grow" data-k="' + key + '" placeholder="' + ph + '" value="' + esc(S.drafts[key]) + '">' +
      '<button type="button" data-a="add" aria-label="Add">+</button></div>';
  }
  function html(){
    if(S.error) return '<div class="empty">Couldn\'t load the to-do list. Check your connection and reload.</div>';
    if(!S.loaded) return '<div class="empty">Loading…</div>';
    const list = todos(), open = list.filter(t => !t.done).length;
    let h = '<div class="tdhead"><span class="seclabel">To Do</span><span class="tdcount">' + open + ' open</span></div>';
    if(!list.length) h += '<div class="empty">' + (o.editable ? "No to-dos yet. Add the first one below." : "Nothing on the list yet.") + '</div>';
    list.forEach(t => {
      h += '<div class="td">' + rowHtml(t, t.id) + msgHtml(t) + '<div class="tdsubs">' +
        (t.items || []).map(s => '<div class="tdsub">' + rowHtml(s, t.id, s.id) + '</div>').join("") +
        (o.editable ? addRow("sub", "as:" + t.id, "Add sub-to-do", t.id) : "") +
        '</div></div>';
    });
    if(o.editable){
      h += addRow("top", "an", "Name of to-do");
      const people = Array.from(new Set(list.map(t => t.who).filter(Boolean)));
      h += '<datalist id="tdpeople">' + people.map(p => '<option value="' + esc(p) + '">').join("") + '</datalist>';
    }
    return h;
  }
  function printHtml(){
    const line = x => '[' + (x.done ? "x" : " ") + '] ';
    return todos().map(t => '<div class="psjob"><div class="psjtitle"><span>' + (t.who ? esc(t.who) + ' &nbsp; ' : '') + line(t) + esc(t.name) + '</span></div>' +
      (t.msg ? '<div class="pstasks" style="white-space:pre-wrap">' + esc(t.msg) + '</div>' : '') +
      (t.items || []).map(s => '<div class="pstasks">' + line(s) + esc(s.text) + '</div>').join("") + '</div>').join("");
  }

  /* ---------- focus survives a redraw ---------- */
  function capture(){
    const el = document.activeElement;
    if(!el || !el.dataset || !el.dataset.k) return null;
    return { k: el.dataset.k, start: el.selectionStart, end: el.selectionEnd };
  }
  const grow = t => { t.style.height = "auto"; t.style.height = (t.scrollHeight + 3) + "px"; };

  function wire(root, keep){
    root.querySelectorAll("textarea.tdname, textarea.tdsubname, textarea.tdmsgtext").forEach(grow);
    if(keep){
      const el = root.querySelector('[data-k="' + keep.k + '"]');
      if(el){ el.focus({preventScroll:true}); try{ el.setSelectionRange(keep.start, keep.end); }catch(e){} }
    }
    if(!o.editable){
      if(o.canCheck) root.querySelectorAll('button[data-a="check"]').forEach(b => b.addEventListener("click", () =>
        setDone(b.dataset.t, b.dataset.s, b.getAttribute("aria-pressed") !== "true")));
      return;
    }

    // typing: update the list without redrawing, so the cursor stays put
    root.querySelectorAll("[data-field]").forEach(el => {
      el.addEventListener("input", () => {
        if(el.tagName === "TEXTAREA") grow(el);
        edit(() => { const x = find(el.dataset.t, el.dataset.s); if(x) x[el.dataset.field] = el.value; }, false);
        const tags = el.dataset.field === "msg" ? el.parentNode.querySelector(".tdlinks")
          : el.dataset.field === "text" ? root.querySelector('[data-links="' + el.dataset.s + '"]') : null;
        if(tags) tags.innerHTML = linkTags(el.value);
      });
      el.addEventListener("keydown", e => { if(e.key === "Enter" && el.dataset.field !== "msg"){ e.preventDefault(); el.blur(); } });
    });

    root.querySelectorAll('[data-a="check"]').forEach(b => b.addEventListener("click", () =>
      edit(() => { const x = find(b.dataset.t, b.dataset.s); if(x) x.done = !x.done; }, true)));

    root.querySelectorAll('[data-a="rm"]').forEach(b => b.addEventListener("click", () => {
      const tid = b.dataset.t, sid = b.dataset.s, x = find(tid, sid);
      if(!x) return;
      const hasStuff = (x.items || []).length || (x.files || []).length || x.msg;
      if(hasStuff && !confirm('Delete "' + ((sid ? x.text : x.name) || "this to-do") + '"' + (sid ? "" : " and its sub-to-dos") + "?")) return;
      edit(d => {
        if(sid){ const t = find(tid); t.items = (t.items || []).filter(s => s.id !== sid); }
        else d.todos = d.todos.filter(t => t.id !== tid);
      }, true);
    }));

    root.querySelectorAll('[data-a="rmfile"]').forEach(b => b.addEventListener("click", () => {
      if(!confirm("Remove this attachment?")) return;
      edit(() => { const x = find(b.dataset.t, b.dataset.s); if(x) x.files = (x.files || []).filter(f => f.id !== b.dataset.f); }, true);
    }));

    root.querySelectorAll('[data-a="file"]').forEach(inp => inp.addEventListener("change", async () => {
      const files = Array.from(inp.files || []), tid = inp.dataset.t, sid = inp.dataset.s;
      if(!files.length) return;
      o.toast("Uploading…");
      try{
        if(!(await o.ensure())) throw new Error("offline");
        const listId = await ensureId();
        const up = [];
        for(const file of files){
          const id = uid(), path = "projects/" + listId + "/todo/" + id + "_" + file.name;
          const r = firebase.storage().ref(path);
          await r.put(file);
          up.push({ id, name: file.name, path, url: await r.getDownloadURL() });
        }
        edit(() => { const x = find(tid, sid); if(x) x.files = (x.files || []).concat(up); }, true);
        o.toast("Uploaded");
      }catch(e){ o.toast("Upload failed — check connection"); }
    }));

    root.querySelectorAll(".tdadd").forEach(row => {
      const main = row.querySelector(".grow"), who = row.querySelector(".who"), tid = row.dataset.addt;
      const add = () => {
        const text = main.value.trim();
        if(!text){ main.focus(); return; }
        delete S.drafts[main.dataset.k]; if(who) delete S.drafts.aw;
        const person = who ? who.value.trim() : "";
        main.value = ""; if(who) who.value = "";
        main.focus();   // stay here to type the next one
        edit(d => {
          if(tid){ const t = find(tid); if(t) (t.items = t.items || []).push({ id: uid(), text, done:false, files:[] }); }
          else d.todos.push({ id: uid(), name: text, who: person, done:false, files:[], items:[] });
        }, true);
      };
      row.querySelector('[data-a="add"]').addEventListener("click", add);
      [main, who].filter(Boolean).forEach(el => {
        el.addEventListener("input", () => { S.drafts[el.dataset.k] = el.value; });
        el.addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); add(); } });
      });
    });
  }

  return {
    init, open, refresh, html, wire, capture, printHtml,
    id: () => S.id,
    hasItems: () => todos().length > 0,
    data: () => clone(S.data),
    touch: () => { if(S.id && S.data) edit(() => {}, false); },          // project renamed
    restore: d => { if(!d) return; S.loaded = true; edit(() => { S.data = normalize(clone(d)); S.replace = true; }, true); }
  };
})();
