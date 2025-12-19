// Simple placeholder detection logic.
// The user said they'll decide the logic — this function is easy to replace.

const el = id => document.getElementById(id);
const modal = el('resultModal');
const resultBody = el('resultBody');
const resultTitle = el('resultTitle');

// Helpers for UI panels
const qs = sel => document.querySelector(sel);

function saveHistoryItem(item){
  try{
    const key = 'fn_history';
    const raw = localStorage.getItem(key);
    const arr = raw ? JSON.parse(raw) : [];
    arr.unshift(item);
    // keep recent 200
    localStorage.setItem(key, JSON.stringify(arr.slice(0,200)));
  }catch(e){ console.warn('history save failed', e) }
}

function loadHistory(){
  try{
    const raw = localStorage.getItem('fn_history');
    return raw ? JSON.parse(raw) : [];
  }catch(e){ return [] }
}

function renderHistory(){
  const list = el('historyList');
  if(!list) return;
  list.innerHTML = '';
  const items = loadHistory();
  if(items.length === 0){ list.innerHTML = '<p class="muted">No history yet — try analyzing some text.</p>'; return }
  items.forEach(it => {
    const div = document.createElement('div'); div.className = 'history-item';
    const left = document.createElement('div'); left.style.flex = '1';
    const txt = document.createElement('div'); txt.textContent = it.text.length > 140 ? it.text.slice(0,140)+'…' : it.text;
    const meta = document.createElement('div'); meta.style.fontSize='0.85rem'; meta.style.opacity=0.9; meta.textContent = `${it.verdict.toUpperCase()} — ${new Date(it.t).toLocaleString()}`;
    left.appendChild(txt); left.appendChild(meta);
    const right = document.createElement('div'); right.style.minWidth='80px'; right.style.textAlign='right'; right.textContent = it.score!=null?`score:${it.score}`:'';
    div.appendChild(left); div.appendChild(right);
    list.appendChild(div);
  })
}

function clearHistory(){ localStorage.removeItem('fn_history'); renderHistory(); }

// theme
function applyTheme(t){
  const root = document.documentElement;
  if(t === 'light'){ root.setAttribute('data-theme','light'); }
  else { root.removeAttribute('data-theme'); }
  try{ localStorage.setItem('fn_theme', t); }catch(e){}
}

function initTheme(){
  const pref = localStorage.getItem('fn_theme');
  if(pref){ applyTheme(pref); }
  else {
    // respect prefers-color-scheme
    const dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(dark? 'dark':'light');
  }
}

function basicFakeCheck(text){
  // Very simple heuristic: score keywords and length.
  const s = text.toLowerCase();
  if(!s || s.trim().length === 0) return { verdict: 'empty' };

  const fakeWords = ['shocking','you won','unbelievable','exclusive','click here','miracle','cure','congratulations','scam','hoax','rumor'];
  const realWords = ['reuters','ap','bbc','cnn','study','research','according to','report','analysis','interview','official'];

  let fakeScore = 0, realScore = 0;

  fakeWords.forEach(w => { if(s.includes(w)) fakeScore += 1 });
  realWords.forEach(w => { if(s.includes(w)) realScore += 1 });

  // Penalize very short strings (headlines only) slightly in favor of fake
  if(s.split('\n').join(' ').trim().split(' ').length <= 6) fakeScore += 1;

  // Long, detailed text leans toward real
  if(s.length > 300) realScore += 1;

  // Combine
  const score = realScore - fakeScore;

  // Thresholds: >0 -> Real, <0 -> Fake, 0 -> Unsure
  if(score > 0) return { verdict: 'real', score };
  if(score < 0) return { verdict: 'fake', score };
  return { verdict: 'unsure', score };
}

function showResult(result, details){
  modal.setAttribute('aria-hidden','false');
  if(result === 'real'){
    resultTitle.textContent = 'Likely Real';
    resultBody.className = 'result-body real';
    resultBody.textContent = 'This text looks more like a credible news report.';
  } else if(result === 'fake'){
    resultTitle.textContent = 'Likely Fake';
    resultBody.className = 'result-body fake';
    resultBody.textContent = 'This text contains characteristics of misinformation or clickbait.';
  } else if(result === 'unsure'){
    resultTitle.textContent = 'Unsure';
    resultBody.className = 'result-body';
    resultBody.textContent = 'Not enough signals — review sources and evidence manually.';
  } else if(result === 'empty'){
    resultTitle.textContent = 'Empty input';
    resultBody.className = 'result-body';
    resultBody.textContent = 'Please paste some text to analyze.';
  }
  // append optional details for debugging
  if(details && typeof details.score !== 'undefined'){
    const small = document.createElement('div');
    small.style.marginTop = '10px'; small.style.fontSize = '0.85rem'; small.style.opacity = 0.9;
    small.textContent = `debug score: ${details.score}`;
    resultBody.appendChild(small);
  }
}

function hideResult(){
  modal.setAttribute('aria-hidden','true');
  resultBody.className = 'result-body';
  resultBody.textContent = '';
}

document.addEventListener('DOMContentLoaded', ()=>{
  // Theme init and toggle
  initTheme();
  const themeToggle = el('themeToggle');
  if(themeToggle){ themeToggle.addEventListener('click', ()=>{
    const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    const next = cur === 'light' ? 'dark' : 'light';
    applyTheme(next);
  }) }

  // Tab handling
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('.tab').forEach(b=>b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
      btn.classList.add('active');
      const target = btn.getAttribute('data-target');
      const panel = document.getElementById(target);
      if(panel) panel.classList.add('active');
      // render history when switching
      if(target === 'tab-history') renderHistory();
    })
  });

  // subtabs for trending
  document.querySelectorAll('.subtab').forEach(st => st.addEventListener('click', ()=>{
    document.querySelectorAll('.subtab').forEach(x=>x.classList.remove('active'));
    document.querySelectorAll('.trending-list').forEach(x=>x.classList.remove('active'));
    st.classList.add('active');
    const id = st.getAttribute('data-sub');
    const elsub = document.getElementById(id); if(elsub) elsub.classList.add('active');
  }));

  // populate trending lists and media
  const trendingReal = [
    {title:'Global markets steady after talks',link:'https://www.reuters.com'},
    {title:'New study reveals climate progress',link:'https://www.bbc.com'},
  ];
  const trendingFake = [
    {title:'Miracle cure discovered — click to learn',link:'#'},
    {title:'Celebrity secret revealed: unbelievable',link:'#'},
  ];
  const trR = el('trending-real');
  const trF = el('trending-fake');
  if(trR){ trendingReal.forEach(it=>{ const d=document.createElement('div'); d.className='trending-item'; d.innerHTML=`<a href="${it.link}" target="_blank" rel="noopener">${it.title}</a>`; trR.appendChild(d) }) }
  if(trF){ trendingFake.forEach(it=>{ const d=document.createElement('div'); d.className='trending-item'; d.innerHTML=`<a href="${it.link}" target="_blank" rel="noopener">${it.title}</a>`; trF.appendChild(d) }) }

  // check button behavior (also logs to history)
  el('checkBtn').addEventListener('click', ()=>{
    const text = el('newsInput').value;
    const res = basicFakeCheck(text);
    showResult(res.verdict, res);
    if(res.verdict !== 'empty'){
      saveHistoryItem({ text: text.slice(0,1000), verdict: res.verdict, score: res.score, t: Date.now() });
    }
  });

  el('sampleBtn').addEventListener('click', ()=>{
    const sample = "BREAKING: Scientists discover astonishing cure — click here to learn how to get it now! Experts shocked.";
    el('newsInput').value = sample;
  });

  // history clear
  const clearBtn = el('clearHistory'); if(clearBtn) clearBtn.addEventListener('click', clearHistory);

  el('closeModal').addEventListener('click', hideResult);
  el('okBtn').addEventListener('click', hideResult);

  // close on outside click
  modal.addEventListener('click', (e)=>{ if(e.target === modal) hideResult(); });
  // allow Escape to close
  document.addEventListener('keydown', (e)=>{ if(e.key === 'Escape') hideResult(); });
});

// Export heuristic for easy replacement in other scripts or tests
window.basicFakeCheck = basicFakeCheck;
