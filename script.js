/* ===========================
   RefleQuran - updated script
   Supports: Quran & Reflection CRUD + Public Interaction
=========================== */

/* ---------- Storage Keys ---------- */
const KEY_USER = 'rq_user';
const KEY_REF = 'rq_reflections';
const KEY_PUBLIC = 'rq_public';
const KEY_SAVED_SURAH = 'rq_saved_surahs';
const KEY_LAST = 'rq_last_surah';
const KEY_STREAK = 'rq_streak_days';
const KEY_SAVED_REF = 'rq_saved_reflections';

/* ---------- App State ---------- */
let currentUser = JSON.parse(localStorage.getItem(KEY_USER)) || { name: 'Guest', initials: 'G', logged: false };
let reflections = JSON.parse(localStorage.getItem(KEY_REF)) || [];
let publicPosts = JSON.parse(localStorage.getItem(KEY_PUBLIC)) || [];
let savedSurahs = JSON.parse(localStorage.getItem(KEY_SAVED_SURAH)) || [];
let savedReflections = JSON.parse(localStorage.getItem(KEY_SAVED_REF)) || [];
let lastSurah = JSON.parse(localStorage.getItem(KEY_LAST)) || null;
let streakDates = JSON.parse(localStorage.getItem(KEY_STREAK)) || [];

/* ---------- Public Interactions ---------- */
let publicLikes = JSON.parse(localStorage.getItem('rq_public_likes')) || {};
let publicReposts = JSON.parse(localStorage.getItem('rq_public_reposts')) || [];

/* ---------- Util Functions ---------- */
function saveAll() {
  localStorage.setItem(KEY_USER, JSON.stringify(currentUser));
  localStorage.setItem(KEY_REF, JSON.stringify(reflections));
  localStorage.setItem(KEY_PUBLIC, JSON.stringify(publicPosts));
  localStorage.setItem(KEY_SAVED_SURAH, JSON.stringify(savedSurahs));
  localStorage.setItem(KEY_LAST, JSON.stringify(lastSurah));
  localStorage.setItem(KEY_STREAK, JSON.stringify(streakDates));
  localStorage.setItem(KEY_SAVED_REF, JSON.stringify(savedReflections));

  localStorage.setItem('rq_public_likes', JSON.stringify(publicLikes));
  localStorage.setItem('rq_public_reposts', JSON.stringify(publicReposts));
}

function makeInitials(name){
  if(!name) return 'G';
  const parts = name.trim().split(' ');
  return parts.length===1 ? parts[0][0].toUpperCase() : (parts[0][0]+parts[parts.length-1][0]).toUpperCase();
}

function nowKey(d=new Date()){ return d.toISOString().split('T')[0]; }

function showToast(msg,error=false){
  const t = document.createElement('div');
  t.className='toast';
  t.textContent=msg;
  if(error) t.style.background='#dc2626';
  document.body.appendChild(t);
  setTimeout(()=>{ t.style.opacity='0'; setTimeout(()=>t.remove(),300); },2000);
}

function escapeHtml(s){ return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

/* ---------- NAV / AUTH ---------- */
function openPage(page){ window.location.href = page; }
function exitApp(){ if(window && window.close) try{ window.close(); } catch(e){ alert('Exit (browser mode)'); } }

function doAuthFromIndex(){
  const name = document.getElementById('authNameIndex').value.trim();
  const pass = document.getElementById('authPassIndex').value.trim();
  if(!name || !pass) return showToast('Enter name & password',true);
  currentUser = { name, initials: makeInitials(name), logged:true };
  saveAll();
  document.getElementById('welcomeLoginState').textContent = `Logged in as ${name}`;
  refreshAccountDisplays();
  showToast('Logged in as '+name);
}

/* Theme */
let themeDark = false;
function toggleMode(){
  themeDark = !themeDark;
  document.body.classList.toggle('dark',themeDark);
  const btn = document.getElementById('modeToggle');
  if(btn) btn.textContent = themeDark?'☀️':'🌙';
}

/* Account display */
function refreshAccountDisplays(){
  const acc = document.getElementById('accountDisplay');
  if(acc) acc.textContent = currentUser.initials||'U';
}

/* ---------- Quran Page ---------- */
async function loadSurahDropdown() {
  const dataList = document.getElementById('surahList');
  if(!dataList) return;
  if(dataList.options.length > 0) return; 

  try {
    const res = await fetch('https://api.alquran.cloud/v1/surah');
    const data = await res.json();
    data.data.forEach(s => {
      const opt = document.createElement('option');
      opt.value = `${s.number} - ${s.englishName}`;
      dataList.appendChild(opt);
    });
  } catch(e) {
    console.error(e);
    showToast('Failed to load surah list. Check your connection.', true);
  }
}


function filterSurah() {
  const query = document.getElementById('searchSurah').value.trim().toLowerCase();
  const select = document.getElementById('reflectSurah');
  Array.from(select.options).forEach((opt, i) => {
    if(i === 0) return; // skip first "Select Surah"
    const name = opt.textContent.toLowerCase();
    const num = opt.value.split('||')[0];
    if(name.includes(query) || num.includes(query)) {
      opt.style.display = 'block';
    } else {
      opt.style.display = 'none';
    }
  });
}

async function searchSurah() {
  const q = document.getElementById('searchBar').value.trim();
  if (!q) return showToast('Type surah name or number', true);

  // CASE: user masukkan nombor
  if (/^\d+$/.test(q)) {
    const num = Number(q);

    // ERROR HANDLING: pastikan nombor 1–114
    if (num < 1 || num > 114) {
      return showToast('Surah number must be between 1 and 114', true);
    }

    // pastikan fetch API siap sebelum show surah
    try {
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${num}`);
      const data = await res.json();
      if (!data.data) return showToast('Surah not found in the list', true);
      return showSurahModal(num);
    } catch (e) {
      return showToast('Failed to load surah, check your connection', true);
    }
  }

  // CASE: user masukkan nama surah
  try {
    const res = await fetch('https://api.alquran.cloud/v1/surah');
    const data = await res.json();
    const found = data.data.find(
      s =>
        s.englishName.toLowerCase().includes(q.toLowerCase()) ||
        s.name.toLowerCase().includes(q.toLowerCase())
    );
    if (found) return showSurahModal(found.number);
    return showToast('Surah not found in the list', true);
  } catch (e) {
    return showToast('Failed to load surah list, check your connection', true);
  }
}


async function loadQuranList(){
  const container=document.getElementById('surahList');
  if(!container) return;
  container.innerHTML='<p>Loading...</p>';
  try{
    const res = await fetch('https://api.alquran.cloud/v1/surah');
    const data = await res.json();
    container.innerHTML='';
    data.data.forEach(s=>{
      const div=document.createElement('div');
      div.className='surah-item';
      div.textContent=`${s.number}. ${s.englishName} (${s.numberOfAyahs} ayahs)`;
      div.onclick=()=> showSurahModal(s.number);
      container.appendChild(div);
    });
  }catch(e){ container.innerHTML='<p style="color:red">Failed to load surah list</p>'; }
}

async function searchSurah(){
  const q=document.getElementById('searchBar').value.trim();
  if(!q) return showToast('Type surah name or number',true);
  if(/^\d+$/.test(q)) return showSurahModal(Number(q));
  try{
    const res = await fetch('https://api.alquran.cloud/v1/surah');
    const data = await res.json();
    const found = data.data.find(s=>s.englishName.toLowerCase().includes(q.toLowerCase()) || s.name.toLowerCase().includes(q.toLowerCase()));
    if(found) showSurahModal(found.number);
    else showToast('No surah found: '+q,true);
  }catch(e){ showToast('Search failed',true);}
}

async function showSurahModal(num){
  const modal=document.getElementById('surahModal');
  const inner=document.getElementById('surahModalInner');
  if(!modal||!inner) return;
  inner.innerHTML='<p>Loading surah...</p>';
  modal.style.display='flex';
  try{
    const res = await fetch(`https://api.alquran.cloud/v1/surah/${num}`);
    const data = await res.json();
    const surah = data.data;
    inner.innerHTML = `
      <div>
        <h3>${surah.englishName} • ${surah.name}</h3>
        <p><strong>Meaning:</strong> ${surah.englishNameTranslation}</p>
        <p><strong>Surah Number:</strong> ${surah.number}</p>
        <p><strong>Total Ayahs:</strong> ${surah.numberOfAyahs}</p>
        <p><strong>Revelation Type:</strong> ${surah.revelationType}</p>
        <button class="btn" onclick="toggleSaveSurah(${num})" id="saveSurahBtn">💾 ${savedSurahs.find(s=>s.num===num)?'Saved':'Save'}</button>
        <button class="btn secondary" onclick="closeSurahModal()">Close</button>
      </div>
    `;
    lastSurah={num,surah:surah.englishName};
    saveAll();
    updateContinueDisplay();
  }catch(e){ inner.innerHTML='<p style="color:red">Failed to load surah</p>'; }
}

function closeSurahModal(){ const m=document.getElementById('surahModal'); if(m)m.style.display='none'; }

function toggleSaveSurah(num){
  const idx=savedSurahs.findIndex(s=>s.num===num);
  if(idx>=0){ savedSurahs.splice(idx,1); showToast('Removed from saved');}
  else { savedSurahs.unshift({num,savedAt:new Date().toISOString()}); showToast('Surah saved');}
  saveAll();
  const btn=document.getElementById('saveSurahBtn');
  if(btn) btn.textContent = savedSurahs.find(s=>s.num===num)?'💾 Saved':'💾 Save';
}

function updateContinueDisplay(){
  const el=document.getElementById('continueReadingDisplay');
  if(el) el.textContent = lastSurah?lastSurah.surah:'No last surah';
}
function continueReading(){ if(lastSurah) showSurahModal(lastSurah.num); else showToast('No last surah',true); }

function markToday(){ const key=nowKey(); if(!streakDates.includes(key)) streakDates.push(key); saveAll(); document.getElementById('streakSummary').textContent=`You have ${streakDates.length} reading days marked.`; showToast('Marked today'); }
function resetStreak(){ if(confirm('Reset streak?')){ streakDates=[]; saveAll(); document.getElementById('streakSummary').textContent='You have 0 reading days';} }

function suggestSurah(){
  const m=document.getElementById('moodSelect').value;
  const out=document.getElementById('moodSuggestion');
  if(!out) return;
  const suggestions = {calm:112,sad:36,thankful:18,lost:68,stressed:2,motivated:18,repent:66,love:55};
  if(suggestions[m]) out.innerHTML=`Suggested: <button class="btn" onclick="showSurahModal(${suggestions[m]})">Surah ${suggestions[m]}</button>`;
  else out.innerHTML='';
}

/* ---------- Reflection CRUD ---------- */
function saveReflection(){
  const surahVal=document.getElementById('reflectSurah')?.value||'';
  const from=document.getElementById('reflectFrom')?.value||'';
  const to=document.getElementById('reflectTo')?.value||'';
  const text=document.getElementById('reflectionText')?.value.trim()||'';
  const isPublic=document.getElementById('isPublic')?.checked||false;
  if(!text) return showToast('Write reflection first',true);

  const surahObj = surahVal?(()=>{ const p=surahVal.split('||'); return {num:Number(p[0]),name:p[1],ayahCount:Number(p[2])}; })():null;
  const id=Date.now();
  const item={id,surah:surahObj,from:from||null,to:to||null,text,isPublic,createdAt:new Date().toLocaleString()};
  reflections.unshift(item);
  if(isPublic) publicPosts.unshift(item);
  saveAll(); renderReflectionLists(); clearEditor(); showToast('Reflection saved');
}

function renderReflectionLists(){
  const userList=document.getElementById('reflectionList');
  if(userList){ 
    userList.innerHTML='';
    if(reflections.length===0) userList.innerHTML='<p>No reflections yet.</p>';
    reflections.forEach(r=>{
      const div=document.createElement('div');
      div.className='post';
      div.innerHTML=`
        <div class="avatar">${currentUser.initials||'U'}</div>
        <div class="post-body">
          <div class="post-meta">${r.createdAt} ${r.isPublic?'• Public':'• Private'}</div>
          ${r.surah?`<div style="font-size:14px;color:var(--muted)">📖 ${r.surah.name}${r.from?` (Ayah ${r.from}${r.to?` - ${r.to}`:''})`:''}</div>`:''}
          <div class="post-text">${escapeHtml(r.text)}</div>
          <div class="post-actions">
            ${!r.isPublic?`<button class="small-btn" onclick="openEditModal(${r.id})">✏️ Edit</button>
            <button class="small-btn" onclick="deleteReflection(${r.id})">🗑️ Delete</button>
            <button class="small-btn" onclick="saveToSavedReflections(${r.id})">💾 Save</button>`:''}
          </div>
        </div>
      `;
      userList.appendChild(div);
    });
  }

  const pubList=document.getElementById('publicList');
  if(pubList){
    pubList.innerHTML='';
    if(publicPosts.length===0) pubList.innerHTML='<p>No public reflections.</p>';
    publicPosts.forEach(r=>{
      const div=document.createElement('div');
      div.className='post';
      const likedCount = publicLikes[r.id] || 0;
      const reposted = publicReposts.find(x=>x.id===r.id);
      div.innerHTML=`
        <div class="avatar">P</div>
        <div class="post-body">
          <div class="post-meta">${r.createdAt}</div>
          ${r.surah?`<div style="font-size:14px;color:var(--muted)">📖 ${r.surah.name}${r.from?` (Ayah ${r.from}${r.to?` - ${r.to}`:''})`:''}</div>`:''}
          <div class="post-text">${escapeHtml(r.text)}</div>
          <div class="post-actions">
            <button class="small-btn" onclick="likePost(${r.id})">❤️ Like (${likedCount})</button>
            <button class="small-btn" onclick="saveToSavedReflections(${r.id})">💾 Save</button>
            <button class="small-btn" onclick="repostReflection(${r.id})">🔁 Repost</button>
            ${currentUser.name===r.createdBy?' <button class="small-btn" onclick="deleteReflection(${r.id})">🗑️ Delete</button>':''}
          </div>
        </div>
      `;
      pubList.appendChild(div);
    });
  }
}

function clearEditor(){ 
  document.getElementById('reflectionText').value='';
  document.getElementById('reflectFrom').value='';
  document.getElementById('reflectTo').value='';
  document.getElementById('reflectSurah').value='';
  document.getElementById('isPublic').checked=false;
}

function openEditModal(id){
  const r = reflections.find(x=>x.id===id);
  if(!r) return showToast('Reflection not found',true);
  const modal=document.getElementById('editModal');
  document.getElementById('editText').value=r.text;
  modal.style.display='flex';
  modal.dataset.editId=id;
}

function saveEdit(){
  const modal=document.getElementById('editModal');
  const id=Number(modal.dataset.editId);
  const newText=document.getElementById('editText').value.trim();
  if(!newText) return showToast('Cannot save empty',true);
  const r = reflections.find(x=>x.id===id);
  if(!r) return showToast('Reflection not found',true);
  r.text=newText;
  r.createdAt=new Date().toLocaleString();
  const p = publicPosts.find(x=>x.id===id);
  if(p) p.text=newText;
  saveAll(); renderReflectionLists(); modal.style.display='none'; showToast('Reflection updated');
}

function closeModal(){ const m=document.getElementById('editModal'); if(m)m.style.display='none'; }

function deleteReflection(id){
  if(!confirm('Delete this reflection?')) return;
  reflections=reflections.filter(x=>x.id!==id);
  publicPosts=publicPosts.filter(x=>x.id!==id);
  publicReposts=publicReposts.filter(x=>x.id!==id);
  saveAll(); renderReflectionLists(); showToast('Reflection deleted');
}

function saveToSavedReflections(id){
  const r=reflections.find(x=>x.id===id) || publicPosts.find(x=>x.id===id);
  if(!r) return showToast('Not found',true);
  if(savedReflections.find(x=>x.id===id)) return showToast('Already saved');
  savedReflections.unshift(r);
  saveAll(); showToast('Reflection saved to Saved page');
}

/* ---------- Public Interaction Functions ---------- */
function likePost(id){
  publicLikes[id] = publicLikes[id] || 0;
  publicLikes[id]++;
  saveAll();
  renderReflectionLists();
}

function repostReflection(id){
  const r = reflections.find(x=>x.id===id) || publicPosts.find(x=>x.id===id);
  if(!r) return showToast('Not found',true);
  if(publicReposts.find(x=>x.id===id)) return showToast('Already reposted');
  publicReposts.unshift({...r, repostedBy: currentUser.name, createdAt: new Date().toLocaleString()});
  saveAll(); renderReflectionLists();
  showToast('Reposted!');
}

/* ---------- Init ---------- */
window.onload=()=>{
  if(!currentUser.initials) currentUser.initials = makeInitials(currentUser.name);
  refreshAccountDisplays();
  if(window.location.href.includes('quran.html')){
    loadQuranList();
    updateContinueDisplay();
    document.getElementById('streakSummary').textContent=`You have ${streakDates.length} reading days marked.`;
  }
  if(window.location.href.includes('reflection.html')){
    loadSurahDropdown();
    renderReflectionLists();
  }
};
