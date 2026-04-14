"use strict";

var NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
var PIANO_NOTES = (function() {
  var out = [];
  for (var m = 21; m <= 108; m++) {
    out.push(NOTE_NAMES[m % 12] + Math.floor((m - 12) / 12));
  }
  return out;
}());

var SAMPLER_URLS = {
  A0:'A0.mp3',C1:'C1.mp3','D#1':'Ds1.mp3','F#1':'Fs1.mp3',
  A1:'A1.mp3',C2:'C2.mp3','D#2':'Ds2.mp3','F#2':'Fs2.mp3',
  A2:'A2.mp3',C3:'C3.mp3','D#3':'Ds3.mp3','F#3':'Fs3.mp3',
  A3:'A3.mp3',C4:'C4.mp3','D#4':'Ds4.mp3','F#4':'Fs4.mp3',
  A4:'A4.mp3',C5:'C5.mp3','D#5':'Ds5.mp3','F#5':'Fs5.mp3',
  A5:'A5.mp3',C6:'C6.mp3','D#6':'Ds6.mp3','F#6':'Fs6.mp3',
  A6:'A6.mp3',C7:'C7.mp3','D#7':'Ds7.mp3','F#7':'Fs7.mp3',
  A7:'A7.mp3',C8:'C8.mp3'
};

var sampler = null, samplerReady = false;
var parsedCNF = null;
var noteMap = {};
var isPlaying = false, playIval = null;
var fullStr = [], noteIdx = 0, tStart = 0;

function g(id) { return document.getElementById(id); }
var intro  = g('intro'),  app    = g('app');
var ginEl  = g('gin'),    gerrEl = g('gerr');
var durEl  = g('dur'),    ndurEl = g('ndur'), mlenEl = g('mlen');
var nmcont = g('nmcont'), nmgrid = g('nmgrid'), nminfo = g('nminfo');
var cpan   = g('cpan'),   cout   = g('cout');
var spanel = g('span'),   gstr   = g('gstr');
var sdEl   = g('sd'),     stxtEl = g('stxt');
var progb  = g('progb'),  pfEl   = g('pf'), peEl = g('pe'), pdEl = g('pd');
var vizEl  = g('viz');
var bparse = g('bparse'), beg    = g('beg');
var bplay  = g('bplay'),  bstop  = g('bstop');

var modOvl = g('mod-ovl'), modOk = g('mod-ok');
modOk.onclick = function() { modOvl.style.display = 'none'; };

document.querySelectorAll('.btn-enter').forEach(function(btn) {
  btn.onclick = function() {
    intro.style.transition = 'opacity .35s';
    intro.style.opacity = '0';
    setTimeout(function() { intro.style.display = 'none'; app.style.display = 'block'; }, 350);
    if(!sampler) initSampler();
  };
});

function initSampler() {
  setStatus('load', 'Loading Salamander Grand Piano samples...');
  var connCheck = setInterval(function() {
    if (samplerReady) { clearInterval(connCheck); return; }
    modOvl.style.display = 'flex';
  }, 15000);

  sampler = new Tone.Sampler({
    urls: SAMPLER_URLS,
    release: 1.5,
    baseUrl: 'https://tonejs.github.io/audio/salamander/',
    onload: function() {
      samplerReady = true;
      clearInterval(connCheck);
      modOvl.style.display = 'none';
      buildViz();
      setStatus('ok', 'Piano loaded. Parse a grammar to continue.');
    },
    onerror: function() { setStatus('err', 'Could not load piano samples. Check your connection.'); }
  }).toDestination();
}

function buildViz() {
  vizEl.innerHTML = '';
  for (var i = 0; i < 40; i++) {
    var b = document.createElement('div');
    b.className = 'vb'; b.style.height = '2px';
    vizEl.appendChild(b);
  }
}
var vizRaf = null;
function animViz(on) {
  cancelAnimationFrame(vizRaf);
  var bars = vizEl.querySelectorAll('.vb');
  if (!on) {
    bars.forEach(function(b) { b.style.height = '2px'; });
    vizEl.style.display = 'none';
    return;
  }
  vizEl.style.display = 'flex';
  var tick = 0;
  (function frame() {
    tick++;
    bars.forEach(function(b, i) {
      b.style.height = (isPlaying ? Math.abs(Math.sin(tick * .06 + i * .38)) * 54 + 4 : 2) + 'px';
    });
    vizRaf = requestAnimationFrame(frame);
  }());
}

function setStatus(type, msg) {
  sdEl.className = 'sd' + (type === 'ok' ? ' ok' : type === 'err' ? ' err' : type === 'play' ? ' play' : '');
  stxtEl.textContent = msg;
}

var EPS = '__EPS__';
var KS = '\x01';

function prodKey(p) { return p.join(KS); }
function addProd(R, lhs, prod) {
  if (!R.has(lhs)) R.set(lhs, []);
  var k = prodKey(prod);
  if (!R.get(lhs).some(function(p) { return prodKey(p) === k; }))
    R.get(lhs).push(prod.slice());
}

function parseRaw(text) {
  var norm = text.replace(/\u2192|->|==>|=>/g, '\x02');
  var lines = norm.split(/[\n;]+/).map(function(s) { return s.trim(); }).filter(Boolean);
  var R = new Map();
  lines.forEach(function(line) {
    var ai = line.indexOf('\x02');
    if (ai < 0) throw new Error('No arrow in: "' + line + '"');
    var lhs = line.slice(0, ai).trim();
    if (!/^[A-Z]$/.test(lhs)) throw new Error('Non-terminal must be uppercase letter: "' + lhs + '"');
    var rhs = line.slice(ai + 1).trim();
    rhs.split('|').map(function(p) { return p.trim(); }).filter(Boolean).forEach(function(prod) {
      var syms = [];
      for (var i = 0; i < prod.length; i++) {
        var ch = prod[i];
        if (ch === '\u03F5' || ch === '\u03B5') { syms.push(EPS); }
        else { syms.push(ch); }
      }
      if (syms.length === 1 && syms[0] === 'e') syms = [EPS];
      if (!R.has(lhs)) R.set(lhs, []);
      R.get(lhs).push(syms);
    });
  });
  if (!R.has('S')) throw new Error('Start symbol S not found.');
  return R;
}

function removeEps(R) {
  var nullable = new Set();
  var changed = true;
  while (changed) {
    changed = false;
    R.forEach(function(prods, lhs) {
      if (!nullable.has(lhs) && prods.some(function(p) {
        return p.every(function(s) { return s === EPS || nullable.has(s); });
      })) { nullable.add(lhs); changed = true; }
    });
  }
  var newR = new Map();
  R.forEach(function(_, lhs) { newR.set(lhs, []); });
  R.forEach(function(prods, lhs) {
    prods.forEach(function(prod) {
      if (prod.length === 1 && prod[0] === EPS) return;
      var npos = prod.reduce(function(acc, s, i) { if (nullable.has(s)) acc.push(i); return acc; }, []);
      for (var mask = 0; mask < (1 << npos.length); mask++) {
        var np = prod.filter(function(s, i) {
          var p = npos.indexOf(i); return p < 0 || ((mask >> p) & 1);
        });
        if (np.length > 0) addProd(newR, lhs, np);
      }
    });
  });
  return newR;
}

function removeUnit(R) {
  var ntSet = new Set(R.keys());
  var newR = new Map();
  R.forEach(function(_, lhs) { newR.set(lhs, []); });
  R.forEach(function(_, lhs) {
    var closure = new Set([lhs]), queue = [lhs];
    while (queue.length) {
      var cur = queue.shift();
      (R.get(cur) || []).forEach(function(p) {
        if (p.length === 1 && ntSet.has(p[0]) && !closure.has(p[0])) { closure.add(p[0]); queue.push(p[0]); }
      });
    }
    closure.forEach(function(nt) {
      (R.get(nt) || []).forEach(function(p) {
        if (!(p.length === 1 && ntSet.has(p[0]))) addProd(newR, lhs, p);
      });
    });
  });
  return newR;
}

function removeUseless(R) {
  var ntSet = new Set(R.keys());
  var gen = new Set(), changed = true;
  while (changed) {
    changed = false;
    R.forEach(function(prods, lhs) {
      if (!gen.has(lhs) && prods.some(function(p) {
        return p.every(function(s) { return !ntSet.has(s) || gen.has(s); });
      })) { gen.add(lhs); changed = true; }
    });
  }
  var reach = new Set(['S']), q = ['S'];
  while (q.length) {
    var cur = q.shift();
    (R.get(cur) || []).forEach(function(p) {
      p.forEach(function(s) { if (ntSet.has(s) && !reach.has(s)) { reach.add(s); q.push(s); } });
    });
  }
  var newR = new Map();
  R.forEach(function(prods, lhs) {
    if (!reach.has(lhs) || !gen.has(lhs)) return;
    var filt = prods.filter(function(p) {
      return p.every(function(s) { return !ntSet.has(s) || (gen.has(s) && reach.has(s)); });
    });
    if (filt.length) newR.set(lhs, filt);
  });
  return newR;
}

function toCNF(R) {
  var ntSet = new Set(R.keys());
  var usedLetters = new Set(R.keys());
  var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var freshPool = [];
  for (var li = 0; li < ALPHA.length; li++) { if (!usedLetters.has(ALPHA[li])) freshPool.push(ALPHA[li]); }
  for (var a = 0; a < ALPHA.length; a++) {
    for (var b = 0; b < ALPHA.length; b++) { freshPool.push(ALPHA[a] + ALPHA[b]); }
  }
  var poolIdx = 0;
  function freshNT() {
    var n;
    do { n = freshPool[poolIdx++]; } while (ntSet.has(n) && poolIdx < freshPool.length);
    ntSet.add(n); return n;
  }
  var newR = new Map();
  R.forEach(function(prods, lhs) { newR.set(lhs, prods.map(function(p) { return p.slice(); })); });
  var tw = new Map();
  newR.forEach(function(prods) {
    prods.forEach(function(p) {
      if (p.length < 2) return;
      for (var i = 0; i < p.length; i++) {
        var s = p[i];
        if (!ntSet.has(s) && s !== EPS) {
          if (!tw.has(s)) { var nt = freshNT(); tw.set(s, nt); newR.set(nt, [[s]]); }
          p[i] = tw.get(s);
        }
      }
    });
  });
  var more = true;
  while (more) {
    more = false;
    Array.from(newR.entries()).forEach(function(e) {
      e[1].forEach(function(p, pi) {
        if (p.length > 2) {
          more = true;
          var nt = freshNT();
          newR.set(nt, [p.slice(1)]);
          e[1][pi] = [p[0], nt];
        }
      });
    });
  }
  return { rules: newR, ntSet: ntSet };
}

function processGrammar(text) {
  var R = parseRaw(text);
  R = removeEps(R);
  R = removeUnit(R);
  R = removeUseless(R);
  var cnf = toCNF(R);
  var rules = cnf.rules, ntSet = cnf.ntSet;
  var terms = new Set();
  rules.forEach(function(prods) {
    prods.forEach(function(p) {
      if (p.length === 1 && !ntSet.has(p[0]) && p[0] !== EPS) terms.add(p[0]);
    });
  });
  return { rules: rules, start: 'S', terminals: terms, ntSet: ntSet };
}

function generateString(pcnf, maxLen) {
  var rules = pcnf.rules, ntSet = pcnf.ntSet;
  var finalResult = [];
  var attempts = 0;
  while (finalResult.length === 0 && attempts < 15) {
    attempts++;
    var stack = [pcnf.start], currentRes = [], steps = 0, MAX = maxLen * 80;
    while (stack.length && currentRes.length < maxLen && steps++ < MAX) {
      var sym = stack.shift();
      if (!ntSet.has(sym)) { if (sym !== EPS) currentRes.push(sym); continue; }
      var prods = rules.get(sym);
      if (!prods || !prods.length) continue;
      var W = prods.map(function(p) {
        var tc = p.filter(function(s) { return !ntSet.has(s) && s !== EPS; }).length;
        var nc = p.filter(function(s) { return ntSet.has(s); }).length;
        return (Math.pow(1.2, tc) / Math.pow(1.1, nc)) + 1.0;
      });
      var tot = W.reduce(function(a, b) { return a + b; }, 0);
      var r = Math.random() * tot, chosen = prods[prods.length - 1];
      for (var i = 0; i < prods.length; i++) { r -= W[i]; if (r <= 0) { chosen = prods[i]; break; } }
      stack = chosen.slice().concat(stack);
    }
    while (stack.length && currentRes.length < maxLen) {
      var s = stack.shift(); if (!ntSet.has(s) && s !== EPS) currentRes.push(s);
    }
    finalResult = currentRes;
  }
  return finalResult;
}

function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

function renderCNF(pcnf) {
  var nt = pcnf.ntSet, html = '';
  pcnf.rules.forEach(function(prods, lhs) {
    html += '<div><span class="nt">' + esc(lhs) + '</span><span class="ar"> -&gt; </span>' +
      prods.map(function(p) {
        return p.map(function(s) {
          return nt.has(s) ? '<span class="nt">' + esc(s) + '</span>'
               : s === EPS ? '<span class="ar">eps</span>'
               : '<span class="t">' + esc(s) + '</span>';
        }).join('');
      }).join('<span class="ar"> | </span>') + '</div>';
  });
  cout.innerHTML = html || '<span style="color:var(--txm)">No rules.</span>';
  cpan.style.display = 'block';
}

var PENTA = ['C3','E3','G3','A3','C4','E4','G4','A4','C5','E5','G5','A5','C6','E6','G6'];
var EG_NOTES = { a:'C4', b:'E4', c:'G4', d:'A4', e:'C5', f:'E5', g:'G5' };

function buildNoteMapUI(terminals) {
  nmgrid.innerHTML = '';
  var i = 0;
  terminals.forEach(function(t) {
    var row = document.createElement('div'); row.className = 'nmr';
    var badge = document.createElement('div'); badge.className = 'tbg'; badge.textContent = t;
    var arrow = document.createElement('div'); arrow.className = 'albl'; arrow.textContent = '->';
    var sel = document.createElement('select'); sel.dataset.t = t;
    PIANO_NOTES.forEach(function(n) {
      var o = document.createElement('option'); o.value = n; o.textContent = n; sel.appendChild(o);
    });
    sel.value = EG_NOTES[t] || PENTA[i % PENTA.length];
    i++;
    row.appendChild(badge); row.appendChild(arrow); row.appendChild(sel);
    nmgrid.appendChild(row);
  });
  nmcont.style.display = 'block';
  nminfo.style.display = 'none';
}

function getNoteMap() {
  var m = {};
  nmgrid.querySelectorAll('select').forEach(function(s) { m[s.dataset.t] = s.value; });
  return m;
}

var EXAMPLE = [
  'S->AB|CD|EF|a',
  'A->aB|bC|a',
  'B->cA|dE|c',
  'C->eD|fS|e',
  'D->gC|aD|g',
  'E->bF|cS|b',
  'F->dA|eF|d'
].join('\n');

beg.onclick = function() { ginEl.value = EXAMPLE; };

bparse.onclick = function() {
  gerrEl.style.display = 'none';
  var text = ginEl.value.trim();
  if (!text) { showErr('Please enter production rules.'); return; }
  try {
    parsedCNF = processGrammar(text);
    renderCNF(parsedCNF);
    buildNoteMapUI(parsedCNF.terminals);
    bplay.disabled = false;
    setStatus('ok', 'Parsed ' + parsedCNF.terminals.size + ' terminals.');
  } catch(e) {
    showErr(e.message); setStatus('err', 'Grammar error.');
  }
};
function showErr(m) { gerrEl.textContent = 'Error: ' + m; gerrEl.style.display = 'block'; }

bplay.onclick = function() {
  if (!parsedCNF) return;

  // MODIFIED: If piano isn't ready, show the connection modal
  if (!samplerReady) { 
    modOvl.style.display = 'flex';
    setStatus('err', 'Piano still loading...'); 
    return; 
  }
  
  // NEW: Stop previous if playing before starting a new one
  if (isPlaying) {
      stopPlay();
  }

  // Validation Check
  if (!durEl.reportValidity() || !ndurEl.reportValidity() || !mlenEl.reportValidity()) {
    return;
  }

  Tone.start().then(function() {
    var d  = parseInt(durEl.value);
    var nd = parseInt(ndurEl.value);
    var ml = parseInt(mlenEl.value);
    
    noteMap = getNoteMap();
    isPlaying = true;
    fullStr = []; noteIdx = 0; tStart = Date.now();
    gstr.innerHTML = '';
    
    // bplay.disabled removed so it can be clicked again to restart
    bstop.disabled = false;
    spanel.style.display = 'block';
    progb.style.display = 'block';
    pdEl.textContent = d + 's';
    setStatus('play', 'Playing...');
    animViz(true);
    appendStr(ml);
    playIval = setInterval(function() {
      var el = (Date.now() - tStart) / 1000;
      pfEl.style.width = Math.min(100, el / d * 100) + '%';
      peEl.textContent = el.toFixed(1) + 's';
      if (el >= d) { stopPlay(); return; }
      if (noteIdx >= fullStr.length - 2) appendStr(ml);
      if (noteIdx < fullStr.length) { playNote(noteIdx, nd); noteIdx++; }
    }, nd);
  });
};

function appendStr(ml) {
  var ns = generateString(parsedCNF, ml), base = fullStr.length;
  if (ns.length === 0) { stopPlay(); setStatus('err', 'Empty string.'); return; }
  if (base > 0) {
    var sep = document.createElement('span');
    sep.className = 'str-sep'; sep.textContent = ' . ';
    gstr.appendChild(sep);
  }
  fullStr = fullStr.concat(ns);
  ns.forEach(function(ch, i) {
    var sp = document.createElement('span');
    sp.className = 'nc'; sp.id = 'n' + (base + i); sp.textContent = ch;
    gstr.appendChild(sp);
  });
}

function playNote(idx, nd) {
  var ch = fullStr[idx], note = noteMap[ch];
  if (!note) return;
  try { sampler.triggerAttackRelease(note, nd / 1000 * 0.8); } catch(e) {}
  var sp = document.getElementById('n' + idx);
  if (sp) { sp.classList.add('pl'); setTimeout(function() { if(sp) sp.classList.remove('pl'); }, nd * .75); }
}

function stopPlay() {
  isPlaying = false;
  clearInterval(playIval); playIval = null;
  bplay.disabled = false; bstop.disabled = true;
  try { sampler.releaseAll(); } catch(e) {}
  pfEl.style.width = '100%';
  setStatus('ok', 'Done.');
  animViz(false);
}
bstop.onclick = stopPlay;

g('bhow').onclick = function() {
  intro.style.opacity = '0';
  intro.style.display = 'flex';
  intro.style.transition = 'opacity .35s';
  setTimeout(function() { intro.style.opacity = '1'; }, 10);
};