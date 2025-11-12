(function (root, factory) {
  if (typeof define === 'function' && define.amd) { define([], factory); }
  else if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.martha = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  let g_tts = { todo: [], i: 0, audio: [], a: 0, du: 0 };
  let rate = 1.0;

  function formatTime(t) {
    let m = Math.floor(t/60);
    t -= m*60;
    t = Math.ceil(t);
    if (t.toString().length < 2) t = '0'+t.toString();
    return m+':'+t;
  }

  // Udvid markering til hele ord
  function expandToWord(range) {
    if (range.collapsed) return;
    while (range.startOffset > 0 && /\w/.test(range.toString()[0])) {
      range.setStart(range.startContainer, range.startOffset - 1);
    }
    if (/\s/.test(range.toString()[0])) {
      range.setStart(range.startContainer, range.startOffset + 1);
    }
    while (range.endOffset < range.endContainer.length && /\w/.test(range.toString()[range.toString().length - 1])) {
      range.setEnd(range.endContainer, range.endOffset + 1);
    }
    if (/\s/.test(range.toString()[range.toString().length - 1])) {
      range.setEnd(range.endContainer, range.endOffset - 1);
    }
  }

  // Find synlige text nodes i en Range
  function findVisibleTextNodesInRange(range, except) {
    let tns = [], foundStart = false, foundEnd = false;
    function _walk(node) {
      if (node == range.startContainer) foundStart = true;
      if (node.nodeType === Node.TEXT_NODE) {
        let nv = node.nodeValue.replace(/\u200b/g, '').replace(/[●○■❖➢❏➔◆★]+/g, '');
        if (/\w/.test(nv) && foundStart) tns.push(node);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (typeof except === 'string' && node.matches(except)) return;
        if (node.nodeName === 'STYLE' || node.nodeName === 'SCRIPT') return;
        let sts = window.getComputedStyle(node);
        if (sts.display === 'none' || sts.visibility === 'hidden' || sts.visibility === 'collapse') return;
        for (let i=0; !foundEnd && i<node.childNodes.length; ++i) _walk(node.childNodes[i]);
      }
      if (node == range.endContainer) foundEnd = true;
    }
    _walk(range.commonAncestorContainer);
    return tns;
  }

  // Ryd fremhævning og UI
  function clearTTS() {
    let ns = document.querySelectorAll('.martha-tts');
    for (let i=0; i<ns.length; ++i) {
      if (ns[i].previousSibling && ns[i].previousSibling.nodeType === Node.TEXT_NODE) {
        ns[i].previousSibling.textContent += ns[i].textContent;
        ns[i].parentNode.removeChild(ns[i]);
      } else if (ns[i].nextSibling && ns[i].nextSibling.nodeType === Node.TEXT_NODE) {
        ns[i].nextSibling.textContent = ns[i].textContent + ns[i].nextSibling.textContent;
        ns[i].parentNode.removeChild(ns[i]);
      } else {
        ns[i].parentNode.replaceChild(document.createTextNode(ns[i].textContent), ns[i]);
      }
    }
    const c = document.getElementById('martha-controls');
    if (c) c.setAttribute('style', 'display: none');
  }

  function playNext() {
    ++g_tts.a;
    if (g_tts.a < g_tts.audio.length) {
      g_tts.audio[g_tts.a].p.play();
    } else {
      clearTTS();
    }
  }

  function updatePlayback() {
    if (!g_tts.audio.length || g_tts.a >= g_tts.audio.length) return;
    let w = 0;
    for (let i=0; i<g_tts.audio[g_tts.a].ts.length; ++i) {
      if (g_tts.audio[g_tts.a].ts[i][0] >= g_tts.audio[g_tts.a].p.currentTime) break;
      w = i;
    }
    let ns = document.querySelectorAll('.martha-current');
    for (let i=0; i<ns.length; ++i) ns[i].classList.remove('martha-current');
    const cur = document.getElementById('martha-'+g_tts.a+'-'+w);
    if (cur) cur.classList.add('martha-current');

    let du = g_tts.audio[g_tts.a].td + g_tts.audio[g_tts.a].p.currentTime;
    const ct = document.getElementById('martha-ctime');
    const sk = document.getElementById('martha-seeker');
    const tt = document.getElementById('martha-ttime');
    if (ct) ct.textContent = formatTime(du);
    if (sk) sk.value = du;
    if (tt) tt.textContent = formatTime(g_tts.du);
  }

  function loadedRemote() {
    let rv = JSON.parse(this.responseText);
    let p = new Audio('https://oqaasileriffik.gl/martha/data/'+rv.fn.substr(0, 2)+'/'+rv.fn.substr(2, 2)+'/'+rv.fn);
    p.playbackRate = rate;
    p.addEventListener('ended', playNext);
    p.addEventListener('timeupdate', updatePlayback);

    g_tts.audio.push({ p: p, td: g_tts.du, du: rv.du, ts: rv.ts });
    g_tts.du += rv.du;

    const sk = document.getElementById('martha-seeker');
    const ct = document.getElementById('martha-ctime');
    const tt = document.getElementById('martha-ttime');
    const controls = document.getElementById('martha-controls');
    if (sk) sk.max = g_tts.du;
    if (tt) tt.textContent = formatTime(g_tts.du);
    if (controls) controls.removeAttribute('style');

    // Split kildetekst til spans
    let html = document.createDocumentFragment();
    let txt = g_tts.todo[g_tts.i].textContent;
    for (let i=0; i<rv.ts.length; ++i) {
      let pos = txt.indexOf(rv.ts[i][1]);
      if (pos === -1) continue;
      if (pos > 0) {
        let prefix = txt.substr(0, pos);
        html.appendChild(document.createTextNode(prefix));
        txt = txt.substr(pos);
      }
      let span = document.createElement('span');
      span.setAttribute('id', 'martha-'+g_tts.i+'-'+i);
      span.setAttribute('class', 'martha-tts');
      span.textContent = txt.substr(0, rv.ts[i][1].length);
      html.appendChild(span);
      txt = txt.substr(rv.ts[i][1].length);
    }
    if (txt.length) html.appendChild(document.createTextNode(txt));
    g_tts.todo[g_tts.i].parentNode.replaceChild(html, g_tts.todo[g_tts.i]);

    // Start første chunk
    if (g_tts.i === 0) {
      // Bemærk: kan kræve brugerklik pga. autoplay-politik
      g_tts.audio[0].p.play().catch(()=>{ /* bruger trykker ▶ i bjælken */ });
    }

    ++g_tts.i;
    loadRemote();
  }

  function loadRemote() {
    if (g_tts.i < g_tts.todo.length) {
      let rq = new XMLHttpRequest();
      rq.addEventListener('load', loadedRemote);
      rq.open('GET', 'https://oqaasileriffik.gl/martha/tts/?n=json&t='+encodeURIComponent(g_tts.todo[g_tts.i].textContent.trim()));
      rq.send();
    }
  }

  function speakRanges(rngs) {
    // Stop eksisterende
    if (g_tts.audio.length && g_tts.a < g_tts.audio.length) {
      g_tts.audio[g_tts.a].p.pause();
    }

    // Gør gamle spans harmløse
    let olds = document.querySelectorAll('.martha-tts');
    for (let i=0; i<olds.length; ++i) {
      olds[i].removeAttribute('id');
      olds[i].classList.add('martha-tts-old');
    }

    // Reset state
    g_tts = { todo: [], i: 0, audio: [], a: 0, du: 0 };

    for (let i=0; i<rngs.length; ++i) {
      let rng = rngs[i];
      let tns = findVisibleTextNodesInRange(rng, '.martha-skip');

      // Håndter delvist dækkede tekstnoder
      if (tns.length && rng.startContainer === tns[0]) {
        if (rng.startContainer !== rng.endContainer) {
          let prefix = rng.cloneRange(); prefix.setStart(rng.startContainer, 0); prefix.setEnd(rng.startContainer, rng.startOffset);
          let suffix = rng.cloneRange(); suffix.setEndAfter(rng.startContainer);

          let html = document.createDocumentFragment();
          if (prefix.toString().length) html.appendChild(document.createTextNode(prefix.toString()));
          let span = document.createElement('span'); span.setAttribute('id', 'martha-'+g_tts.todo.length); span.setAttribute('class','martha-tts'); span.textContent = suffix.toString();
          html.appendChild(span); g_tts.todo.push(span);
          rng.startContainer.parentNode.replaceChild(html, rng.startContainer);
        } else {
          let prefix = rng.cloneRange(); prefix.setStart(rng.startContainer, 0); prefix.setEnd(rng.startContainer, rng.startOffset);
          let middle = rng.cloneRange();
          let suffix = rng.cloneRange(); suffix.setStart(rng.endContainer, rng.endOffset); suffix.setEndAfter(rng.endContainer);

          let html = document.createDocumentFragment();
          if (prefix.toString().length) html.appendChild(document.createTextNode(prefix.toString()));
          let span = document.createElement('span'); span.setAttribute('id', 'martha-'+g_tts.todo.length); span.setAttribute('class','martha-tts'); span.textContent = middle.toString();
          html.appendChild(span);
          if (suffix.toString().length) html.appendChild(document.createTextNode(suffix.toString()));
          g_tts.todo.push(span);
          rng.startContainer.parentNode.replaceChild(html, rng.startContainer);
        }
        tns.shift();
      }

      // Wrap alle hele tekstnoder
      let last = null;
      if (tns.length && rng.endContainer === tns[tns.length-1]) last = tns.pop();
      for (let j=0; j<tns.length; ++j) {
        let html = document.createDocumentFragment();
        let span = document.createElement('span');
        span.setAttribute('id','martha-'+g_tts.todo.length);
        span.setAttribute('class','martha-tts');
        span.textContent = tns[j].textContent;
        html.appendChild(span);
        g_tts.todo.push(span);
        tns[j].parentNode.replaceChild(html, tns[j]);
      }

      if (last) {
        let prefix = rng.cloneRange(); prefix.setStartBefore(rng.endContainer);
        let suffix = rng.cloneRange(); suffix.setStart(rng.endContainer, rng.endOffset); suffix.setEndAfter(rng.endContainer);

        let html = document.createDocumentFragment();
        let span = document.createElement('span');
        span.setAttribute('id','martha-'+g_tts.todo.length);
        span.setAttribute('class','martha-tts');
        span.textContent = prefix.toString();
        html.appendChild(span);
        if (suffix.toString().length) html.appendChild(document.createTextNode(suffix.toString()));
        g_tts.todo.push(span);
        rng.endContainer.parentNode.replaceChild(html, rng.endContainer);
      }
    }

    loadRemote();
  }

  function buttonRead(e) {
    e && e.preventDefault && e.preventDefault();
    clearTTS();
    let art = [];
    rate = 1.0;

    if (this && this.hasAttribute && this.hasAttribute('data-martha-rate')) {
      rate = parseFloat(this.getAttribute('data-martha-rate'));
    }
    if (this && this.hasAttribute && this.hasAttribute('data-martha-id')) {
      art.push(document.getElementById(this.getAttribute('data-martha-id')));
    } else if (this && this.hasAttribute && this.hasAttribute('data-martha-select')) {
      let ns = document.querySelectorAll(this.getAttribute('data-martha-select'));
      for (let i=0; i<ns.length; ++i) art.push(ns[i]);
    } else {
      for (let n = this; n && n.parentNode != n; n = n.parentNode) {
        if (n && n.classList && n.classList.contains('martha-article')) { art.push(n); break; }
      }
    }
    if (!art.length) {
      alert('No target found via martha-id, martha-select, or parent .martha-article!');
      return false;
    }
    let rngs = [];
    for (let i=0; i<art.length; ++i) {
      let rng = new Range();
      rng.selectNodeContents(art[i]);
      rngs.push(rng);
    }
    speakRanges(rngs);
    return false;
  }

  function buttonSelected(e) {
    e.preventDefault();
    let sel = window.getSelection();
    if (sel.type !== 'Range') { alert('Must select a text range!'); return false; }
    let rngs = [];
    for (let i = 0; i < sel.rangeCount; ++i) {
      rngs[i] = sel.getRangeAt(i).cloneRange();
      expandToWord(rngs[i]);
    }
    sel.removeAllRanges();
    speakRanges(rngs);
    return false;
  }

  function contentLoaded() {
    // Gør knapper med .martha-button aktive (hvis siden har dem)
    let ns = document.querySelectorAll('.martha-button');
    for (let i=0; i<ns.length; ++i) ns[i].addEventListener('click', buttonRead);

    // Style + kontrolbjælke
    if (!document.getElementById('martha-style')) {
      let style = document.createElement('style');
      style.setAttribute('id', 'martha-style');
      style.textContent = '#martha-selected {position:absolute;background-color:white;box-shadow:0 0 5px 5px white;cursor:pointer;} #martha-controls{position:fixed;bottom:0;display:flex;width:100%;justify-content:center;} #martha-controls>div{border:1px solid white;background-color:black;color:white;padding:1ex;font-size:1.2em;} #martha-controls img{height:30px} .martha-brand{margin-left:2ex;display:inline-block;text-align:center;} .martha-current{box-shadow:0px 2px 2px 2px rgba(255,0,0,0.75);}';
      document.head.appendChild(style);
    }

    if (!document.getElementById('martha-controls')) {
      let html = document.createDocumentFragment();
      let div = document.createElement('div');
      div.setAttribute('id', 'martha-controls');
      div.setAttribute('style', 'display: none');
      div.innerHTML = '<div><tt id="martha-ctime" title="Current time">0:00</tt> <input id="martha-seeker" type="range" step="0.1" min="0" max="100" title="Seek in playback"> <tt id="martha-ttime" title="Total duration">0:00</tt> <button id="martha-play" title="Play/Pause">&#x23EF;</button> <button id="martha-stop" title="Stop">&#x23F9;</button> <div class="martha-brand"><a href="https://oqaasileriffik.gl/" target="_blank" title="Martha text-to-speech by Oqaasileriffik"><img src="https://oqaasileriffik.gl/wp-content/uploads/2021/04/knot2.png"></a></div></div>';
      html.appendChild(div);
      document.body.appendChild(html);

      document.getElementById('martha-seeker').addEventListener('change', function() {
        if (!g_tts.audio.length || g_tts.a >= g_tts.audio.length) return;
        g_tts.audio[g_tts.a].p.pause();
        g_tts.audio[g_tts.a].p.currentTime = 0;
        for (g_tts.a = 0; g_tts.a<g_tts.audio.length; ++g_tts.a) {
          if (g_tts.audio[g_tts.a].td + g_tts.audio[g_tts.a].du >= this.value) {
            g_tts.audio[g_tts.a].p.currentTime = this.value - g_tts.audio[g_tts.a].td;
            g_tts.audio[g_tts.a].p.play().catch(()=>{});
            break;
          }
        }
      });
      document.getElementById('martha-play').addEventListener('click', function() {
        if (!g_tts.audio.length || g_tts.a >= g_tts.audio.length) return;
        if (g_tts.audio[g_tts.a].p.paused) g_tts.audio[g_tts.a].p.play().catch(()=>{});
        else g_tts.audio[g_tts.a].p.pause();
      });
      document.getElementById('martha-stop').addEventListener('click', function() {
        if (!g_tts.audio.length || g_tts.a >= g_tts.audio.length) return;
        g_tts.audio[g_tts.a].p.pause();
        clearTTS();
      });
    }

    // Popup-knap for tekstmarkering (hvis siden ikke har egen UI)
    if (!document.getElementById('martha-selected')) {
      let html = document.createDocumentFragment();
      let div = document.createElement('div');
      div.setAttribute('id', 'martha-selected');
      div.setAttribute('style', 'display: none');
      div.setAttribute('class', 'martha-skip');
      let button = document.createElement('button');
      button.innerHTML = '&#x1F508; Read selection';
      button.addEventListener('click', buttonSelected);
      div.appendChild(button);
      button = document.createElement('button');
      button.setAttribute('data-martha-rate', '0.75');
      button.innerHTML = '&#x1F508; Read slow';
      button.addEventListener('click', buttonSelected);
      div.appendChild(button);
      html.appendChild(div);
      document.body.appendChild(html);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', contentLoaded);
  } else {
    contentLoaded();
  }

  document.addEventListener('selectionchange', function() {
    let sel = window.getSelection();
    const btn = document.getElementById('martha-selected');
    if (!btn) return;
    if (sel.type !== 'Range' || !sel.rangeCount) {
      btn.setAttribute('style', 'display: none');
      return;
    }
    const r = sel.getRangeAt(0).getClientRects()[0];
    if (!r) { btn.setAttribute('style', 'display: none'); return; }
    btn.setAttribute('style', 'left: '+r.x+'px; top: '+(r.y - 50)+'px');
  });

  // Offentligt API:
  return {
    click: buttonRead,
    speakRanges
  };
}));
