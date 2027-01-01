const C = window.CFG;
if (C && C.firebase.apiKey) start();
const mail = n => n.trim().toLowerCase() + '@hisab.app';
const fields = withName => (withName ? '<p><input name="n" required placeholder="নাম (যেমন: আয়েশা)"></p>' : '') + '<p><input name="u" required pattern="[A-Za-z0-9._]{3,20}" autocapitalize="none" placeholder="ইউজারনেম (ইংরেজিতে)"></p><p><input name="p" type="password" required minlength="6" placeholder="পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"></p>';
async function start() {
  const gate = document.createElement('div');
  gate.style.cssText = 'position:fixed;inset:0;z-index:50;background:var(--bg);display:grid;place-items:center;padding:24px;overflow:auto';
  gate.innerHTML = '<p>অপেক্ষা করুন…</p>';
  document.body.append(gate);
  try {
    const v = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
    const [A, Au, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(v + n + '.js')));
    const app = A.initializeApp(C.firebase), auth = Au.getAuth(app);
    const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache() });
    const ref = (c, id) => F.doc(db, c, id);
    const setup = !(await F.getDoc(ref('meta', 'owner'))).exists();
    gate.innerHTML = '<form style="width:100%;max-width:340px;text-align:center"><img src="icon-192.png" width="120" alt=""><h1>' + (setup ? 'মালিকের অ্যাকাউন্ট তৈরি' : 'নিজের হিসাব') + '</h1>' + fields(setup) + '<button class="pri" style="width:100%">' + (setup ? 'অ্যাকাউন্ট তৈরি করুন' : 'লগইন করুন') + '</button><p class="out" role="status"></p></form>';
    const msg = gate.querySelector('[role=status]');
    let on = false, busy = false;
    const enter = async u => {
      if (on) return;
      const [me, own] = await Promise.all([F.getDoc(ref('users', u.uid)), F.getDoc(ref('meta', 'owner'))]);
      if (!me.exists()) { msg.textContent = 'এই অ্যাকাউন্টের অনুমতি নেই।'; Au.signOut(auth); return; }
      on = true; run(u, me.data().name, own.data().uid === u.uid, auth, Au, db, F, A); gate.remove();
    };
    gate.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const f = e.target.elements, m = mail(f.u.value), p = f.p.value;
      msg.textContent = 'অপেক্ষা করুন…'; busy = true;
      try {
        if (setup) {
          const c = await Au.createUserWithEmailAndPassword(auth, m, p).catch(err => { if (err.code === 'auth/email-already-in-use') return Au.signInWithEmailAndPassword(auth, m, p); throw err; });
          await F.setDoc(ref('meta', 'owner'), { uid: c.user.uid });
          await F.setDoc(ref('users', c.user.uid), { name: f.n.value.trim(), username: f.u.value.trim() });
          await enter(c.user);
        } else await enter((await Au.signInWithEmailAndPassword(auth, m, p)).user);
      } catch (err) { msg.textContent = setup ? 'তৈরি হয়নি। Firebase সেটিং ও rules দেখুন।' : 'ইউজারনেম বা পাসওয়ার্ড ভুল, অথবা ইন্টারনেট নেই।'; }
      busy = false;
    };
    Au.onAuthStateChanged(auth, u => { if (u && !busy && !setup) enter(u).catch(() => msg.textContent = 'সংযোগ হয়নি।'); });
  } catch (e) { gate.innerHTML = '<p>সংযোগ হয়নি। ইন্টারনেট ও Firebase সেটিং দেখে আবার খুলুন।</p>'; }
}
function run(u, me, boss, auth, Au, db, F, A) {
  let people = [], au2;
  const last = new Map(), localSave = save, drawBase = draw;
  let seeded = false, metaLast = '', metaReady = false;
  S.name = me; S.log = [];
  const PK = 'hisabPhoto_' + u.uid;
  try { S.photo = localStorage.getItem(PK) || S.photo; } catch (e) {}
  const fail = () => { note('সেভ হয়নি: অনুমতি বা rules দেখুন।'); drawBase(); };
  const put = x => F.setDoc(F.doc(db, 'tx', String(x.id)), x).catch(fail);
  const meta = () => ({ cats: S.cats, budget: S.budget, members: S.members, app: S.app });
  save = () => {
    const ids = new Set();
    for (const x of S.tx) {
      if (!x.uid) { x.uid = u.uid; x.by = me; }
      const k = String(x.id), j = JSON.stringify(x); ids.add(k);
      if (last.get(k) !== j) { last.set(k, j); put(x); }
    }
    for (const k of [...last.keys()]) if (!ids.has(k)) { last.delete(k); F.deleteDoc(F.doc(db, 'tx', k)).catch(fail); }
    const m = JSON.stringify(meta());
    if (boss && metaReady && m !== metaLast) { metaLast = m; F.setDoc(F.doc(db, 'meta', 'main'), meta()).catch(fail); }
    try { if (S.photo) localStorage.setItem(PK, S.photo); } catch (e) {}
    localSave();
  };
  draw = () => {
    drawBase();
    if (tab === 'more') document.querySelector('#app').insertAdjacentHTML('afterbegin', '<p class="box">লগইন: ' + esc(me) + (boss ? ' (ফান্ডের মালিক)' : '') + ' <button id="logout">লগআউট</button></p>' + (boss ? '<div class="box"><h2>লগইন সদস্য<button id="member">＋ নতুন</button></h2>' + people.map(p => '<p>' + esc(p.name) + ' <span class="tag">' + esc(p.username) + '</span> ' + (p.id === u.uid ? '' : '<button data-kick="' + esc(p.id) + '">বাদ দিন</button>') + '</p>').join('') + '</div>' : ''));
  };
  addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'logout') Au.signOut(auth).then(() => { localStorage.removeItem(KEY); location.reload(); });
    if (b.id === 'member') { e.stopPropagation(); if (boss) addMember(); else b.lastChild.textContent = 'শুধু মালিক'; return; }
    if (b.dataset.kick) { if (b.dataset.sure) F.deleteDoc(F.doc(db, 'users', b.dataset.kick)).catch(fail); else { b.dataset.sure = 1; b.textContent = 'নিশ্চিত? আবার চাপুন'; } }
    const x = b.dataset.edit && S.tx.find(v => v.id == b.dataset.edit);
    if (x && !boss && x.uid !== u.uid) { e.stopPropagation(); b.querySelector('small').textContent = 'শুধু ' + x.by + ' বা মালিক বদলাতে পারবেন'; }
  }, true);
  F.onSnapshot(F.doc(db, 'meta', 'main'), d => {
    if (d.exists()) { Object.assign(S, d.data()); metaLast = JSON.stringify(meta()); }
    if (!d.metadata.fromCache) { const first = !metaReady; metaReady = true; if (first && !d.exists()) save(); }
    localSave(); draw();
  }, fail);
  if (boss) F.onSnapshot(F.collection(db, 'users'), q => { people = q.docs.map(d => ({ id: d.id, ...d.data() })); draw(); }, fail);
  function addMember() {
    const d = document.querySelector('#dlg');
    d.innerHTML = '<form><h2>নতুন সদস্য</h2>' + fields(true) + '<p class="out" role="status"></p><p class="g"><button type="button" id="x">বাতিল</button><button class="pri">তৈরি করুন</button></p></form>';
    d.showModal();
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const f = e.target.elements, name = f.n.value.trim(), msg = d.querySelector('[role=status]');
      msg.textContent = 'অপেক্ষা করুন…';
      try {
        au2 = au2 || Au.initializeAuth(A.initializeApp(C.firebase, 'second'), { persistence: Au.inMemoryPersistence });
        const c = await Au.createUserWithEmailAndPassword(au2, mail(f.u.value), f.p.value);
        await F.setDoc(F.doc(db, 'users', c.user.uid), { name, username: f.u.value.trim() });
        await Au.signOut(au2);
        if (!S.members.includes(name)) S.members.push(name);
        note('নতুন সদস্য: ' + name); save(); d.close(); draw();
      } catch (err) { msg.textContent = err.code === 'auth/email-already-in-use' ? 'এই ইউজারনেম আগে ব্যবহার হয়েছে।' : 'তৈরি হয়নি। আবার চেষ্টা করুন।'; }
    };
  }
  let old = boss ? S.tx.filter(x => !x.uid) : [];
  S.tx = [];
  F.onSnapshot(F.collection(db, 'tx'), snap => {
    if (seeded) snap.docChanges().forEach(c => { const x = c.doc.data(); if (c.type === 'added' && x.uid !== u.uid) note(x.by + ' যোগ করেছেন: ' + x.n + ' ' + tk(x.a)); });
    last.clear();
    S.tx = snap.docs.map(d => { const x = d.data(); last.set(d.id, JSON.stringify(x)); return x; });
    if (!snap.metadata.fromCache) seeded = true;
    if (old.length) { const o = old; old = []; S.tx.push(...o.filter(x => !last.has(String(x.id)))); save(); }
    localSave(); draw();
  }, fail);
  draw();
}
