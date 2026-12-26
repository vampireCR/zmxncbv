/* Apple Book cloud persistence layer.
   Supabase is the source of truth for profiles, public content, user state,
   site settings, friendships and messages. localStorage remains only a cache. */
(function () {
  'use strict';
  const URL = 'https://tzkxujrjrhyqxgzytaex.supabase.co';
  const KEY = 'sb_publishable_BrNnF8XCshRm1NmEYvQphg_hcNIJhQV';
  const db = window.supabase.createClient(URL, KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.sessionStorage, storageKey: 'sb-tzkxujrjrhyqxgzytaex-auth-token' }
  });
  window.appleBookSupabase = db;
  window.appleBookCloudRefresh = () => hydrate();
  let authUser = null, channel = null, hydrating = false, ready = false;
  let persistTimer = null, persistChain = Promise.resolve(), lastPersistError = '';
  const $ = (s) => document.querySelector(s);
  const say = (s) => { if (typeof toast === 'function') toast(s); };
  const cleanUsername = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
  async function optimizeChatImage(file) {
    if (!(file instanceof File) || !['image/jpeg','image/png','image/webp'].includes(String(file.type || '').toLowerCase())) return file;
    if (file.size > 32 * 1024 * 1024) throw new Error('Image is too large to process safely (32 MB input limit).');
    let bitmap = null, image = null, objectUrl = '';
    try {
      if (typeof createImageBitmap === 'function') bitmap = await createImageBitmap(file);
      else {
        objectUrl = URL.createObjectURL(file);
        image = await new Promise((resolve, reject) => {
          const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('The selected image could not be decoded.')); img.src = objectUrl;
        });
      }
      const width = bitmap?.width || image?.naturalWidth || 0, height = bitmap?.height || image?.naturalHeight || 0;
      if (!width || !height || width > 20000 || height > 20000) throw new Error('The selected image has invalid dimensions.');
      const scale = Math.min(1, 1920 / Math.max(width, height));
      if (scale === 1 && file.size <= 1.5 * 1024 * 1024) return file;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext('2d', { alpha: true });
      if (!context) throw new Error('Image processing is unavailable in this browser.');
      context.drawImage(bitmap || image, 0, 0, canvas.width, canvas.height);
      const compressed = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.84));
      canvas.width = 1; canvas.height = 1;
      if (!compressed || compressed.type !== 'image/webp') throw new Error('This browser could not encode the image safely.');
      if (compressed.size >= file.size && scale === 1) return file;
      const base = file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'image';
      return new File([compressed], base + '.webp', { type: 'image/webp', lastModified: Date.now() });
    } finally {
      try { bitmap?.close(); } catch (_) {}
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  }
  const safeAppFields = [
    'displayName','school','year','home','rel','bday','site','music','movies','quote',
    'color','cov','pic','avatarEmoji','interest','status','bio','vis','traits','fname','lname','tgUsername','nameColor','profColor','layout','layouts','favLayouts','mood','blurbs','ints','plinks','rel','song','profileGifUrl','profileGifStoragePath','profileGifStyle'
  ];
  function profileToUser(p) {
    const d = p.app_data && typeof p.app_data === 'object' ? p.app_data : {};
    return {
      id: p.id, name: d.displayName || p.username || p.handle || 'Member',
      username: p.username || '', handle: p.handle || '', bio: p.bio || d.bio || '',
      pic: d.pic || p.avatar_url || '', color: Number(d.color ?? 210), cov: Number(d.cov ?? 210),
      role: ({ moderator: 'mod', admin: 'admin', deputy_ceo: 'head', ceo: 'ceo', owner: 'owner' })[p.role] || 'user',
      state: String(d.accountState || 'ok').toLowerCase(), verified: Number(d.verified || 0), friends: [], reqs: [],
      blocked: [], views: Number(d.views || 0), joined: p.created_at ? new Date(p.created_at).getTime() : Date.now(),
      school: d.school || '', year: d.year || '', home: d.home || '', rel: d.rel || '', bday: d.bday || '',
      site: d.site || '', music: d.music || '', movies: d.movies || '', quote: d.quote || '',
      status: p.status || d.status || '', interests: p.interest || d.interest || '', vis: d.vis || 'all', seenv: 'all', theme: d.theme || 'light', email: '', traits: Array.isArray(d.traits) ? d.traits.slice(0,16) : [], fname: d.fname || '', lname: d.lname || '', phone: '', tgUsername: d.tgUsername || '', nameColor: d.nameColor || null, profColor: d.profColor || null, saved: [], layout: d.layout || null, layouts: Array.isArray(d.layouts) ? d.layouts.slice(0,6) : [], favLayouts: Array.isArray(d.favLayouts) ? d.favLayouts.slice(0,100) : [], mood: d.mood || '', blurbs: d.blurbs || {}, ints: d.ints || {}, plinks: Array.isArray(d.plinks) ? d.plinks.slice(0,5) : [], rel: d.rel || {}, song: d.song || '', profileGifUrl: String(d.profileGifUrl || '').slice(0,2048), profileGifStoragePath: String(d.profileGifStoragePath || '').slice(0,512), profileGifStyle: ['card','banner','sticker','inline'].includes(d.profileGifStyle) ? d.profileGifStyle : 'card', blogs: [], blogLikes: [], blogComments: []
    };
  }
  const messageToLocal = (m) => ({
    id: m.id, from: m.sender_id, to: m.receiver_id, txt: m.deleted_at ? '' : (m.content || ''),
    t: new Date(m.created_at).getTime(), read: !!m.read_at, del: !!m.deleted_at,
    ed: !!m.edited_at, rp: m.reply_to_id || undefined, image_path: m.image_path || null
  });
  function mergeInteractions(posts, groups, events, rows) {
    (rows || []).forEach(row => {
      const d = row.data || {};
      if (row.kind === 'like') {
        const p = posts.find(x => x.id === row.object_id);
        if (p && !p.likes.includes(row.actor_id)) p.likes.push(row.actor_id);
      } else if (row.kind === 'comment') {
        const p = posts.find(x => x.id === row.object_id);
        if (p && !p.cm.some(c => c.id === d.id)) p.cm.push(d);
      } else if (row.kind === 'group_member') {
        const g = groups.find(x => x.id === row.object_id);
        if (g && !g.members.includes(row.actor_id)) g.members.push(row.actor_id);
      } else if (row.kind === 'event_going') {
        const e = events.find(x => x.id === row.object_id);
        if (e && !e.going.includes(row.actor_id)) e.going.push(row.actor_id);
      }
    });
  }
  function bootDone() { document.documentElement.classList.remove('ab-boot'); }
  const signedCache = new Map();
  async function signedUrl(path) {
    const hit = signedCache.get(path);
    if (hit && hit.until > Date.now()) return hit.url;
    const r = await db.storage.from('message-files').createSignedUrl(path, 300);
    if (r.error) return '';
    signedCache.set(path, { url: r.data?.signedUrl || '', until: Date.now() + 240000 });
    return r.data?.signedUrl || '';
  }
  async function hydrate() {
    if (!authUser || hydrating) return;
    hydrating = true; ready = false;
    try {
      const id = authUser.id;
      const [pr, fr, mr, stateRes, contentRes, settingsRes, interactionsRes, reactionsRes] = await Promise.all([
        db.from('profiles').select('id,username,username_normalized,handle,bio,status,role,created_at,avatar_url,avatar_emoji,interest,app_data').order('username').limit(2000),
        db.from('friendships').select('id,requester_id,recipient_id,status,created_at').or('requester_id.eq.' + id + ',recipient_id.eq.' + id),
        db.from('messages').select('id,sender_id,receiver_id,content,created_at,read_at,image_path,edited_at,deleted_at,reply_to_id,forwarded_from_id,pinned_at').or('sender_id.eq.' + id + ',receiver_id.eq.' + id).order('created_at', { ascending: true }).limit(1000),
        db.from('applebook_user_state').select('data').eq('user_id', id).maybeSingle(),
        db.from('applebook_content').select('id,kind,owner_id,data,updated_at').in('kind', ['post','group','event']).order('updated_at', { ascending: false }).limit(3000),
        db.from('applebook_site_settings').select('data').eq('id', 1).maybeSingle(),
        db.from('applebook_interactions').select('id,kind,object_id,actor_id,data').limit(10000),
        db.from('applebook_message_reactions').select('message_id,user_id,reaction').limit(5000)
      ]);
      for (const r of [pr, fr, mr, stateRes, contentRes, settingsRes, interactionsRes, reactionsRes]) if (r.error) throw r.error;
      let visibleBlogExtras = [];
      try { const { data, error } = await db.rpc('applebook_visible_blog_extras'); if (error) throw error; visibleBlogExtras = data || []; }
      catch (blogError) { console.warn('Apple Book private blog data is unavailable until the privacy migration is applied:', blogError.message || blogError); }
      S.users = (pr.data || []).map(profileToUser);
      visibleBlogExtras.forEach(row => { const profile = S.users.find(x => x.id === row.profile_id); if (!profile) return; profile.blogs = Array.isArray(row.blogs) ? row.blogs.slice(0, 20) : []; profile.blogLikes = Array.isArray(row.blog_likes) ? row.blog_likes.slice(-400) : []; profile.blogComments = Array.isArray(row.blog_comments) ? row.blog_comments.slice(-150) : []; });
      const meProfile = S.users.find(u => u.id === id);
      if (!meProfile) throw new Error('Profile not found. Check the SQL and that a profiles row exists for the current auth user.');
      meProfile.email = authUser.email || '';
      me = id;
      if (typeof R !== 'undefined' && (R.p === 'login' || R.p === 'home')) R = { p: 'chats' };
      const state = stateRes.data?.data || {};
      const privateUser = { ...(state.profile || {}), ...(state.privateProfile || {}) };
      meProfile.phone = String(privateUser.phone || '').slice(0, 40);
      meProfile.saved = Array.isArray(privateUser.saved) ? privateUser.saved.slice(-300) : [];
      meProfile.blogs = Array.isArray(privateUser.blogs) ? privateUser.blogs.slice(0, 20) : meProfile.blogs;
      meProfile.blogLikes = Array.isArray(privateUser.blogLikes) ? privateUser.blogLikes.slice(-400) : meProfile.blogLikes;
      meProfile.blogComments = Array.isArray(privateUser.blogComments) ? privateUser.blogComments.slice(-150) : meProfile.blogComments;
      if (state.theme) { meProfile.theme = state.theme; document.documentElement.setAttribute('data-theme', state.theme); try { localStorage.setItem('ab2theme', state.theme); } catch (_) {} }
      ['blocked','mute','vis','seenv'].forEach(k => { if (privateUser[k] !== undefined) meProfile[k] = privateUser[k]; });
      meProfile.blocked = meProfile.blocked || [];
      (fr.data || []).forEach(f => {
        const a = S.users.find(u => u.id === f.requester_id), b = S.users.find(u => u.id === f.recipient_id);
        if (f.status === 'accepted') {
          if (a && !a.friends.includes(f.recipient_id)) a.friends.push(f.recipient_id);
          if (b && !b.friends.includes(f.requester_id)) b.friends.push(f.requester_id);
        } else if (f.status === 'pending' && f.recipient_id === id && !meProfile.reqs.includes(f.requester_id)) meProfile.reqs.push(f.requester_id);
      });
      meProfile.friends = (meProfile.friends || []).filter(friendId => !(meProfile.blocked || []).includes(friendId));
      const records = contentRes.data || [];
      const byKind = kind => records.filter(x => x.kind === kind).map(x => ({ ...x.data, id: x.id, by: x.owner_id }));
      S.posts = byKind('post').map(p => ({ ...p, likes: [], cm: [] }));
      S.groups = byKind('group').map(g => ({ ...g, members: [g.by] }));
      S.events = byKind('event').map(e => ({ ...e, going: [e.by] }));
      mergeInteractions(S.posts, S.groups, S.events, interactionsRes.data || []);
      S.notes = Array.isArray(state.notes) ? state.notes : [];
      S.reports = Array.isArray(state.reports) ? state.reports : [];
      S.log = Array.isArray(state.log) && meProfile.role === 'owner' ? state.log : [];
      if (settingsRes.data?.data) S.cfg = { ...S.cfg, ...settingsRes.data.data };
      S.msgs = (mr.data || []).map(messageToLocal);
      // Merge end-to-end encrypted rows only after the local private key has been unlocked.
      // Ciphertext is never silently rendered as plaintext and encrypted messages never fall back to public.messages.
      if (window.ABESecureChat) {
        try {
          if (window.ABESecureChat.isUnlocked()) {
            const secureRows = await window.ABESecureChat.listAllEncrypted(300);
            for (const row of secureRows) S.msgs.push({ id: row.id, from: row.from, to: row.to, txt: row.text, t: new Date(row.createdAt).getTime(), read: !!row.readAt, e2ee: true, e2eeKind: row.kind || 'text', attachment: row.attachment || null, decryptError: !!row.decryptError });
          } else {
            const secureRows = await window.ABESecureChat.listEncryptedMetadata(300);
            for (const row of secureRows) S.msgs.push({ id: row.id, from: row.from, to: row.to, txt: '🔒 Encrypted message — unlock this chat to read', t: new Date(row.createdAt).getTime(), read: !!row.readAt, e2ee: true, locked: true });
          }
        } catch (secureError) { console.warn('Apple Book E2EE hydrate:', secureError); }
      }
      S.msgs.sort((a,b) => a.t - b.t);
      await Promise.all(S.msgs.filter(m => m.image_path).map(async m => { const url = await signedUrl(m.image_path); if (url) m.image_url = url; }));
      const hidden = new Set(state.hiddenMessageIds || []);
      S.msgs.forEach(m => { if (hidden.has(String(m.id))) { m.dfm = [id]; } });
      (reactionsRes.data || []).forEach(x => { const m = S.msgs.find(z => String(z.id) === String(x.message_id)); if (m) { m.rx = m.rx || {}; m.rx[x.user_id] = x.reaction || '❤️'; } });
      ready = true;
      if (me && typeof R !== 'undefined' && (R.p === 'login' || R.p === 'reg')) R = { p: 'chats' };
      if (typeof render === 'function') render();
      bootDone();
    } catch (e) {
      console.error('Apple Book cloud hydrate:', e);
      bootDone();
      say('Failed to load from Supabase: ' + (e.message || 'unknown error'));
    } finally { hydrating = false; }
  }
  function profilePayload(u) {
    const app_data = {};
    safeAppFields.forEach(k => { if (u[k] !== undefined) app_data[k] = u[k]; });
    app_data.displayName = String(u.name || u.username || 'Member').slice(0, 50);
    // Account state, verification and roles are server-managed; never accept them from a profile payload.
    return {
      bio: String(u.bio || '').slice(0, 400), status: String(u.status || '').slice(0, 100),
      interest: String(u.interests || '').slice(0, 300), app_data
    };
  }
  function contentData(item, kind) {
    const d = { ...item };
    delete d.id; delete d.by;
    if (kind === 'post') { delete d.likes; delete d.cm; }
    if (kind === 'group') delete d.members;
    if (kind === 'event') delete d.going;
    return d;
  }
  async function replaceOwnedContent(kind, items, ownerId) {
    const clean = (items || []).filter(x => x && (kind === 'group' ? (x.owner || x.by) : x.by) === ownerId);
    if (clean.length) {
      const rows = clean.map(x => ({ id: String(x.id), kind, owner_id: ownerId, data: contentData(x, kind), updated_at: new Date().toISOString() }));
      const { error } = await db.from('applebook_content').upsert(rows, { onConflict: 'kind,id' });
      if (error) throw error;
    }
    const { data: existing, error: readErr } = await db.from('applebook_content').select('id').eq('owner_id', ownerId).eq('kind', kind);
    if (readErr) throw readErr;
    const keep = new Set(clean.map(x => String(x.id)));
    const stale = (existing || []).filter(x => !keep.has(String(x.id))).map(x => x.id);
    if (stale.length) {
      const { error } = await db.from('applebook_content').delete().eq('owner_id', ownerId).eq('kind', kind).in('id', stale);
      if (error) throw error;
    }
  }
  async function persistNow() {
    if (!authUser || !ready || hydrating || !me) return;
    const id = authUser.id, u = (S.users || []).find(x => x.id === id);
    if (!u) return;
    const profile = profilePayload(u);
    const { error: profileError } = await db.from('profiles').update(profile).eq('id', id);
    if (profileError) throw profileError;
    await Promise.all([
      replaceOwnedContent('post', S.posts, id),
      replaceOwnedContent('group', S.groups, id),
      replaceOwnedContent('event', S.events, id)
    ]);
    const interactions = [];
    (S.posts || []).forEach(p => {
      (p.likes || []).filter(x => x === id).forEach(actor => interactions.push({ id: 'like:' + p.id + ':' + actor, kind: 'like', object_id: String(p.id), actor_id: actor, data: {} }));
      (p.cm || []).filter(c => c.by === id).forEach(c => {
        if (!c.id) c.id = 'c' + Math.random().toString(36).slice(2, 10);
        interactions.push({ id: 'comment:' + p.id + ':' + c.id, kind: 'comment', object_id: String(p.id), actor_id: id, data: c });
      });
    });
    (S.groups || []).forEach(g => { if (g.by !== id && (g.members || []).includes(id)) interactions.push({ id: 'group_member:' + g.id + ':' + id, kind: 'group_member', object_id: String(g.id), actor_id: id, data: {} }); });
    (S.events || []).forEach(e => { if (e.by !== id && (e.going || []).includes(id)) interactions.push({ id: 'event_going:' + e.id + ':' + id, kind: 'event_going', object_id: String(e.id), actor_id: id, data: {} }); });
    const { error: delErr } = await db.from('applebook_interactions').delete().eq('actor_id', id);
    if (delErr) throw delErr;
    if (interactions.length) {
      const { error } = await db.from('applebook_interactions').insert(interactions);
      if (error) throw error;
    }
    const state = {
      profile: { blocked: u.blocked || [], mute: u.mute || {}, vis: u.vis || 'all', seenv: u.seenv || 'all' },
      privateProfile: { phone: String(u.phone || '').slice(0,40), saved: (u.saved || []).slice(-300), blogs: (u.blogs || []).slice(0,20), blogLikes: (u.blogLikes || []).slice(-400), blogComments: (u.blogComments || []).slice(-150) },
      notes: (S.notes || []).filter(n => n.to === id),
      hiddenMessageIds: (S.msgs || []).filter(m => (m.dfm || []).includes(id)).map(m => String(m.id)),
      reports: (S.reports || []).filter(r => r.by === id),
      log: u.role === 'owner' ? (S.log || []).slice(0, 200) : [],
      theme: document.documentElement.getAttribute('data-theme') || u.theme || 'light'
    };
    const { error: stateError } = await db.from('applebook_user_state').upsert({ user_id: id, data: state, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (stateError) throw stateError;
    if (u.role === 'owner') {
      const { error: settingsError } = await db.from('applebook_site_settings').upsert({ id: 1, data: S.cfg || {} }, { onConflict: 'id' });
      if (settingsError) throw settingsError;
    }
    lastPersistError = '';
  }
  function persistSoon() {
    if (!authUser || !ready || hydrating) return;
    clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      persistChain = persistChain.then(persistNow).catch(e => {
        lastPersistError = e.message || String(e);
        console.error('Apple Book cloud save:', e);
        say('Could not save to the cloud: ' + lastPersistError);
      });
    }, 450);
  }
  window.appleBookCloudPersist = persistSoon;
  window.appleBookCloudFlush = async function () {
    clearTimeout(persistTimer);
    persistChain = persistChain.then(persistNow);
    await persistChain;
    if (lastPersistError) throw new Error(lastPersistError);
  };
  async function markRead(otherId) {
    if (!authUser || !otherId) return;
    const { error } = await db.from('messages').update({ read_at: new Date().toISOString() })
      .eq('receiver_id', authUser.id).eq('sender_id', otherId).is('read_at', null);
    if (error) console.warn('mark read:', error.message); else await hydrate();
  }
  async function browserPushIsEnabled() {
    try { return !!(window.ABPush && await window.ABPush.isEnabled()); } catch (_) { return false; }
  }
  async function notifyWhileHidden(title, body, tag) {
    if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
    // A configured Web Push subscription owns background delivery. Keep the local
    // Notification fallback only for browsers/devices without a subscription.
    if (await browserPushIsEnabled()) return;
    try { new Notification(title, { body, tag }); } catch (_) {}
  }
  function listen() {
    if (channel) db.removeChannel(channel);
    channel = db.channel('applebook-user-' + authUser.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ab_e2ee_messages', filter: 'receiver_id=eq.' + authUser.id }, async payload => {
        if (payload.new?.receiver_id === authUser.id) {
          await hydrate(); if (R?.p === 'msgs' && R?.a === payload.new.sender_id && typeof render === 'function') render();
          const envelope = payload.new.envelope || {};
          const encryptedVoice = envelope.kind === 'attachment' && String(envelope.attachment?.mime || '').toLowerCase().startsWith('audio/');
          say(encryptedVoice ? '🎙 New encrypted voice message' : '🔒 New encrypted message');
          await notifyWhileHidden('Apple Book', 'You received a new message.', 'ab-e2ee-' + payload.new.id);
          try { if (navigator.vibrate) navigator.vibrate([45,30,45]); } catch (_) {}
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'ab_e2ee_messages', filter: 'sender_id=eq.' + authUser.id }, async payload => {
        if (payload.new?.sender_id === authUser.id && payload.new?.read_at) { await hydrate(); if (R?.p === 'msgs' && R?.a === payload.new.receiver_id && typeof render === 'function') render(); }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, async payload => {
        const row = payload.new || payload.old;
        if (row && (row.sender_id === authUser.id || row.receiver_id === authUser.id)) {
          await hydrate();
          if (row.receiver_id === authUser.id && row.sender_id !== authUser.id) { const voice = /\.(webm|ogg|oga|mp3|m4a|aac|wav)(?:$|\?)/i.test(String(row.image_path||'')); say(voice ? '🎙 New voice message' : 'New message'); if (voice && document.hidden) { let voiceNotify = true; try { voiceNotify = localStorage.getItem('ab-voice-notify') !== 'off'; } catch (_) {} if (voiceNotify) await notifyWhileHidden('Apple Book', 'You received a voice message.', 'ab-voice-' + row.id); try { if (navigator.vibrate) navigator.vibrate([80,40,80]); } catch (_) {} } }
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, hydrate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'applebook_content' }, hydrate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'applebook_interactions' }, hydrate)
      .subscribe();
  }
  async function cloudLogin() {
    const email = ($('#e')?.value || '').trim().toLowerCase(), password = $('#p')?.value || '', msg = $('#m');
    if (!email || !password) { if (msg) msg.textContent = 'Enter your email and password.'; return; }
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error) { if (msg) msg.textContent = error.message; return; }
    authUser = data.user; await hydrate(); listen();
    if (typeof touch === 'function') touch(); R = { p: 'chats' }; if (typeof render === 'function') render();
  }
  async function cloudRegister() {
    const name = ($('#n')?.value || '').trim(), email = ($('#e')?.value || '').trim().toLowerCase(), password = $('#p')?.value || '', msg = $('#m');
    const username = cleanUsername(name);
    if (name.length < 3 || username.length < 3 || !email.includes('@')) { if (msg) msg.textContent = 'Name must contain at least 3 Latin letters, digits or _. '; return; }
    if (password.length < 8) { if (msg) msg.textContent = 'Password must be at least 8 characters.'; return; }
    if (!$('#rl')?.checked) { if (msg) msg.textContent = 'Please accept the rules.'; return; }
    const school = ($('#s')?.value || '').trim().slice(0, 100);
    const year = ($('#y')?.value || '').trim().slice(0, 30);
    const memberType = ($('#t')?.value || '').trim().slice(0, 30);
    const { data, error } = await db.auth.signUp({ email, password, options: { data: { username, display_name: name, school, year, member_type: memberType }, emailRedirectTo: location.href.split('#')[0] } });
    if (error) { if (msg) msg.textContent = error.message; return; }
    if (!data.session) { if (msg) msg.textContent = 'Check your email and confirm registration, then sign in.'; return; }
    authUser = data.user; await hydrate(); listen(); R = { p: 'chats' }; if (typeof render === 'function') render();
  }
  async function sendMessage(toId) {
    const input = $('#mt'), content = (input?.value || '').trim().slice(0, 4000);
    const fileInput = $('#ab-upload-input');
    const file = fileInput?.files?.[0] || null;
    if (!content && !file) return;
    const uploadFile = file ? await optimizeChatImage(file) : null;
    const secureMode = (() => { try { return localStorage.getItem('ab-e2ee-mode:' + toId) === 'on'; } catch (_) { return false; } })();
    if (secureMode) {
      if (typeof ED !== 'undefined' && ED || typeof RP !== 'undefined' && RP) { say('Edit and reply are not supported for E2EE messages yet.'); return; }
      if (!window.ABESecureChat?.isUnlocked()) { say('Unlock your E2EE key using the lock button before sending.'); return; }
      try {
        let encryptedSent;
        if (file) {
          if (uploadFile.size > 20 * 1024 * 1024) throw new Error('Maximum encrypted attachment size is 20 MB after image optimization.');
          encryptedSent = await window.ABESecureChat.sendAttachment(toId, uploadFile, { name: uploadFile.name, mime: uploadFile.type || 'application/octet-stream' });
        } else if (content) encryptedSent = await window.ABESecureChat.sendEncrypted(toId, content);
        if (encryptedSent?.id && window.ABPush) window.ABPush.notify(encryptedSent.id);
        if (input) input.value = '';
        if (fileInput) fileInput.value = '';
        $('#ab-chat-file-chip')?.remove();
        await hydrate(); R = { p: 'msgs', a: toId }; if (typeof render === 'function') render();
      } catch (e) { say('Encrypted message was not sent: ' + (e.message || e)); }
      return;
    }
    if (uploadFile && uploadFile.size > 20 * 1024 * 1024) { say('Maximum file size is 20 MB after image optimization.'); return; }
    if (typeof ED !== 'undefined' && ED) {
      const { error: editError } = await db.rpc('applebook_edit_message', { target_message_id: ED, new_content: content });
      if (editError) { say('Could not edit message: ' + editError.message); return; }
      ED = null; RP = null; await hydrate(); R = { p: 'msgs', a: toId }; if (typeof render === 'function') render(); return;
    }
    const payload = { sender_id: authUser.id, receiver_id: toId, content };
    if (typeof RP !== 'undefined' && RP) payload.reply_to_id = RP;
    if (file) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-90) || 'attachment';
      const path = authUser.id + '/' + toId + '/' + Date.now() + '-' + safeName;
      const upload = await db.storage.from('message-files').upload(path, uploadFile, { upsert: false, contentType: uploadFile.type || 'application/octet-stream' });
      if (upload.error) { say('Could not upload file: ' + upload.error.message); return; }
      payload.image_path = path;
    }
    const { data: sentMessage, error } = await db.from('messages').insert(payload).select('id').single();
    if (error) { if (file && payload.image_path) await db.storage.from('message-files').remove([payload.image_path]); say(error.message.includes('row-level security') ? 'To send messages, first add this user as a friend and wait for the request to be accepted.' : error.message); return; }
    if (sentMessage?.id && window.ABPush) window.ABPush.notify(sentMessage.id);
    if (fileInput) { fileInput.value = ''; fileInput.removeAttribute('id'); fileInput.id = 'ab-upload-input'; }
    const photoInput = $('#ab-photo-input'); if (photoInput) photoInput.value = '';
    const chip = $('#ab-chat-file-chip'); if (chip) chip.remove();
    if (typeof RP !== 'undefined') RP = null;
    await hydrate(); R = { p: 'msgs', a: toId }; if (typeof render === 'function') render();
  }
  // Dedicated binary voice upload: audio stays in the private message-files bucket.
  window.appleBookSendVoice = async function (toId, blob, duration) {
    let encryptedMode = false; try { encryptedMode = localStorage.getItem('ab-e2ee-mode:' + toId) === 'on'; } catch (_) {}
    if (!authUser || !toId || !(blob instanceof Blob)) throw new Error('Chat session is unavailable.');
    if (encryptedMode) {
      if (!window.ABESecureChat?.isUnlocked()) throw new Error('Unlock your E2EE identity before sending voice messages.');
      const type = String(blob.type || 'audio/webm').split(';')[0].toLowerCase();
      const encryptedVoice = await window.ABESecureChat.sendAttachment(toId, blob, { name: 'voice-message.' + ({'audio/webm':'webm','audio/ogg':'ogg','audio/mp4':'m4a','audio/aac':'aac','audio/mpeg':'mp3','audio/wav':'wav'}[type] || 'audio'), mime: type, duration });
      if (encryptedVoice?.id && window.ABPush) window.ABPush.notify(encryptedVoice.id);
      await hydrate(); if (typeof R !== 'undefined') R = { p:'msgs', a:toId }; if (typeof render === 'function') render();
      return true;
    }
    if (blob.size < 700 || blob.size > 8 * 1024 * 1024) throw new Error('Voice message must be between 0.7 KB and 8 MB.');
    const allowed = ['audio/webm','audio/ogg','audio/mp4','audio/aac','audio/mpeg','audio/wav'];
    const type = String(blob.type || '').split(';')[0].toLowerCase();
    if (!allowed.includes(type)) throw new Error('This browser produced an unsupported audio format.');
    const ext = ({'audio/webm':'webm','audio/ogg':'ogg','audio/mp4':'m4a','audio/aac':'aac','audio/mpeg':'mp3','audio/wav':'wav'})[type];
    const path = authUser.id + '/' + toId + '/voice-' + Date.now() + '-' + crypto.randomUUID() + '.' + ext;
    const up = await db.storage.from('message-files').upload(path, blob, { upsert:false, contentType:type, cacheControl:'3600' });
    if (up.error) throw up.error;
    const { data: sentVoice, error } = await db.from('messages').insert({ sender_id:authUser.id, receiver_id:toId, content:'Voice message · ' + Math.max(1, Math.min(180, Number(duration)||1)) + 's', image_path:path }).select('id').single();
    if (error) { await db.storage.from('message-files').remove([path]); throw error; }
    if (sentVoice?.id && window.ABPush) window.ABPush.notify(sentVoice.id);
    await hydrate();
    if (typeof R !== 'undefined') R = { p:'msgs', a:toId };
    if (typeof render === 'function') render();
    return true;
  };
  async function setRankCloud(targetId) {
    const select = $('#rk' + targetId), requested = select ? select.value : '';
    const roleMap = { user: 'member', mod: 'moderator', admin: 'admin', head: 'deputy_ceo', ceo: 'ceo' }, dbRole = roleMap[requested];
    if (!authUser || !dbRole) { say('Could not determine the user or the new rank.'); return; }
    const { error } = await db.rpc('applebook_set_profile_role', { target_user_id: targetId, requested_role: dbRole });
    if (error) { console.error('Rank update failed:', error); say('Could not change rank: ' + error.message); return; }
    await hydrate(); say('Rank saved to Supabase.'); if (typeof ad === 'function') ad(); else render();
  }
  async function setRankDirect(targetId, dbRole) {
    const { error } = await db.rpc('applebook_set_profile_role', { target_user_id: targetId, requested_role: dbRole });
    if (error) { say('Could not change rank: ' + error.message); return; }
    await hydrate(); if (typeof ad === 'function') ad(); else render();
  }
  async function changePassword() {
    const password = ($('#np')?.value || '');
    if (typeof pwOk === 'function' && pwOk(password)) { say(pwOk(password)); return; }
    const { error } = await db.auth.updateUser({ password });
    if (error) { say('Could not change password: ' + error.message); return; }
    $('#np').value = ''; say('Password updated in Supabase Auth.');
  }
  async function unfriend(id) {
    const { error } = await db.from('friendships').delete()
      .or('and(requester_id.eq.' + authUser.id + ',recipient_id.eq.' + id + '),and(requester_id.eq.' + id + ',recipient_id.eq.' + authUser.id + ')');
    if (error) { say('Could not remove friendship: ' + error.message); return; }
    await hydrate();
  }
  async function staffState(targetId, state) {
    const { error } = await db.rpc('applebook_staff_set_account_state', { target_user_id: targetId, requested_state: state });
    if (error) { say('Could not change account state: ' + error.message); return; }
    await hydrate(); if (typeof ad === 'function') ad(); else render();
  }
  async function staffVerified(targetId, value) {
    const { error } = await db.rpc('applebook_staff_set_verified', { target_user_id: targetId, requested_value: !!value });
    if (error) { say('Could not change the badge: ' + error.message); return; }
    await hydrate(); if (typeof ad === 'function') ad(); else render();
  }
  async function callAdminFunction(action, targetId) {
    const { data: sessionData, error: sessionError } = await db.auth.getSession();
    if (sessionError || !sessionData.session) { say('Session expired. Please sign in again.'); return null; }
    const { data, error } = await db.functions.invoke('applebook-admin', {
      body: { action, target_user_id: targetId || null }
    });
    if (error) { say('Server operation failed: ' + error.message + '. Check that the applebook-admin function is deployed.'); return null; }
    if (data && data.error) { say(data.error); return null; }
    return data;
  }
  async function deleteAccount(targetId, isSelf) {
    const result = await callAdminFunction('delete_user', targetId);
    if (!result) return;
    say(isSelf ? 'Account deleted.' : 'The user’s account was deleted.');
    if (isSelf) {
      await db.auth.signOut(); authUser = null; ready = false;
      if (channel) db.removeChannel(channel); channel = null; me = null;
      S.users = []; S.msgs = []; R = { p: 'login' }; render();
    } else {
      await hydrate(); if (typeof ad === 'function') ad(); else render();
    }
  }
  async function resetUserPassword(targetId) {
    const result = await callAdminFunction('reset_password', targetId);
    if (!result || !result.action_link) return;
    try { await navigator.clipboard.writeText(result.action_link); } catch (_) {}
    window.prompt('Password recovery link (copy it and send it to the user):', result.action_link);
  }
  async function moderateContent(targetId, kind, action) {
    const { error } = await db.rpc('applebook_moderate_content', {
      target_content_id: String(targetId), target_kind: kind, requested_action: action
    });
    if (error) { say('Moderation failed: ' + error.message); return; }
    await hydrate(); if (typeof ad === 'function') ad(); else render();
  }
  async function broadcastAnnouncement() {
    const body = ($('#bc')?.value || '').trim();
    if (!body) { say('Enter the announcement text.'); return; }
    const { error } = await db.rpc('applebook_broadcast', { announcement_body: body });
    if (error) { say('Announcement was not sent: ' + error.message); return; }
    $('#bc').value = ''; say('Announcement sent.');
  }
  async function deleteMessage(messageId) {
    const { error } = await db.rpc('applebook_delete_message', { target_message_id: messageId });
    if (error) { say('Could not delete message: ' + error.message); return; }
    await hydrate(); if (typeof render === 'function') render();
  }
  async function toggleMessageReaction(messageId) {
    const { data, error } = await db.from('applebook_message_reactions').select('message_id').eq('message_id', messageId).eq('user_id', authUser.id).maybeSingle();
    if (error) { say(error.message); return; }
    const result = data
      ? await db.from('applebook_message_reactions').delete().eq('message_id', messageId).eq('user_id', authUser.id)
      : await db.from('applebook_message_reactions').insert({ message_id: messageId, user_id: authUser.id, reaction: '❤️' });
    if (result.error) { say(result.error.message); return; }
    await hydrate(); if (typeof render === 'function') render();
  }
  async function addFriend(id) {
    const { error } = await db.from('friendships').insert({ requester_id: authUser.id, recipient_id: id, status: 'pending' });
    if (error) { say(error.code === '23505' ? 'A request already exists.' : error.message); return; }
    say('Request sent.'); await hydrate();
  }
  async function answerFriend(id, status) {
    const { error } = await db.from('friendships').update({ status }).eq('requester_id', id).eq('recipient_id', authUser.id).eq('status', 'pending');
    if (error) { say(error.message); return; } await hydrate();
  }
  async function searchPeopleRemote(term) {
    const q = String(term || '').trim().slice(0, 80);
    if (!authUser || !q) return;
    const pattern = '%' + q.replace(/[%,]/g, ' ').replace(/_/g, ' ') + '%';
    const fields = 'id,username,username_normalized,handle,bio,status,role,created_at,avatar_url,avatar_emoji,interest,app_data';
    const requests = await Promise.all([
      db.from('profiles').select(fields).ilike('username', pattern).limit(100),
      db.from('profiles').select(fields).ilike('username_normalized', pattern).limit(100),
      db.from('profiles').select(fields).ilike('handle', pattern).limit(100),
      db.from('profiles').select(fields).filter('app_data->>displayName', 'ilike', pattern).limit(100)
    ]);
    const failed = requests.find(r => r.error);
    if (failed) { say('Cloud user search failed: ' + failed.error.message); return; }
    const found = new Map();
    requests.forEach(r => (r.data || []).forEach(row => found.set(row.id, profileToUser(row))));
    found.forEach(user => {
      const i = (S.users || []).findIndex(x => x.id === user.id);
      if (i >= 0) S.users[i] = { ...S.users[i], ...user };
      else S.users.push(user);
    });
    if (R && R.p === 'search' && String(R.a || '').trim() === q && typeof render === 'function') render();
  }
  const originalA = window.A;
  window.A = function (action, x, y) {
    if (!authUser && action !== 'go' && action !== 'login' && action !== 'reg') return;
    if (action === 'login') return cloudLogin();
    if (action === 'reg') return cloudRegister();
    if (action === 'go' && x === 'search') { const result = originalA.apply(this, arguments); searchPeopleRemote(y).catch(e => say('Search error: ' + (e.message || e))); return result; }
    if (action === 'out') {
      (async () => {
        try { await window.ABPush?.signOutCleanup?.(); }
        catch (pushError) { say(pushError.message || 'Browser notification cleanup failed.'); }
        window.ABESecureChat?.lock();
        const { error: signOutError } = await db.auth.signOut();
        if (signOutError) { say('Could not sign out: ' + signOutError.message); return; }
        authUser = null; ready = false; if (channel) db.removeChannel(channel); channel = null; me = null; S.users = []; S.msgs = []; R = { p: 'login' }; render();
      })();
      return;
    }
    if (action === 'send') return sendMessage(x);
    if (action === 'mdelall') return deleteMessage(x);
    if (action === 'mrx') return toggleMessageReaction(x);
    if (action === 'delp') {
      const p = (S.posts || []).find(z => z.id === x);
      if (p && p.by !== authUser.id) return moderateContent(x, 'post', 'delete');
    }
    if (action === 'appr') return moderateContent(x, 'post', 'approve');
    if (action === 'delg') return moderateContent(x, 'group', 'delete');
    if (action === 'dele') return moderateContent(x, 'event', 'delete');
    if (action === 'bcast') return broadcastAnnouncement();
    if (action === 'setrank') return setRankCloud(x);
    if (action === 'modr') { const target = S.users.find(z => z.id === x); return setRankDirect(x, target && target.role === 'mod' ? 'member' : 'moderator'); }
    if (action === 'pw') return changePassword();
    if (action === 'unf') return unfriend(x);
    if (action === 'block') {
      const wasBlocked = !!(cu() && (cu().blocked || []).includes(x));
      const result = originalA.apply(this, arguments);
      if (!wasBlocked) {
        db.from('friendships').delete().or('and(requester_id.eq.' + authUser.id + ',recipient_id.eq.' + x + '),and(requester_id.eq.' + x + ',recipient_id.eq.' + authUser.id + ')')
          .then(({ error }) => { if (error) say('User blocked locally, but the friendship could not be removed: ' + error.message); return hydrate(); });
      }
      return result;
    }
    if (action === 'delme') {
      if (CF !== 'del') return originalA.apply(this, arguments);
      if (S.users.find(z => z.id === authUser.id)?.role === 'owner') { say('The owner cannot delete this account from the interface.'); return; }
      CF = null; return deleteAccount(authUser.id, true);
    }
    if (action === 'deluser') {
      if (CF !== 'd' + x) return originalA.apply(this, arguments);
      CF = null; return deleteAccount(x, false);
    }
    if (action === 'rpw') return resetUserPassword(x);
    if (action === 'wipe') { say('Full data wipe is disabled to avoid accidentally erasing the cloud database.'); return; }
    if (action === 'ban') return staffState(x, 'banned');
    if (action === 'susp') return staffState(x, 'suspended');
    if (action === 'unban') return staffState(x, 'ok');
    if (action === 'ver') { const u = S.users.find(z => z.id === x); return staffVerified(x, !(u && u.verified)); }
    if (action === 'addf') return addFriend(x);
    if (action === 'acc') return answerFriend(x, 'accepted');
    if (action === 'dec') return answerFriend(x, 'rejected');
    if (action === 'theme') {
      const result = originalA.apply(this, arguments);
      const theme = document.documentElement.getAttribute('data-theme') || 'light';
      const current = (S.users || []).find(z => z.id === authUser.id);
      if (current) current.theme = theme;
      persistSoon();
      window.appleBookCloudFlush().then(() => say('Theme saved.')).catch(e => say('Could not save theme: ' + (e.message || e)));
      return result;
    }
    const result = originalA.apply(this, arguments);
    if (action === 'go' && x === 'msgs' && y) { markRead(y); if (window.ABESecureChat?.isUnlocked()) window.ABESecureChat.markRead(y).catch(e => console.warn('E2EE read receipt:', e)); if (window.ABESecureChat?.isUnlocked()) hydrate().then(() => { if (R?.p === 'msgs' && R?.a === y && typeof render === 'function') render(); }); }
    if (['saveset','banner','words','regtog','block','rmpic','mute'].includes(action)) {
      window.appleBookCloudFlush().then(() => {
        if (action === 'saveset') say('Profile saved to the cloud.');
      }).catch(e => say('Change was not saved to the cloud: ' + (e.message || e)));
    }
    return result;
  };
  window.doLogin = cloudLogin; window.doReg = cloudRegister;
  db.auth.getSession().then(async ({ data, error }) => {
    if (error) console.warn(error);
    authUser = data.session?.user || null;
    if (authUser) { await hydrate(); listen(); }
    else { me = null; ready = false; S.users = []; S.msgs = []; R = { p: 'login' }; render(); bootDone(); }
  }).catch(e => { console.warn(e); bootDone(); });
  db.auth.onAuthStateChange((_event, session) => {
    const nextUser = session?.user || null;
    if (authUser?.id && authUser.id !== nextUser?.id) window.ABESecureChat?.lock();
    authUser = nextUser;
    if (authUser) setTimeout(async () => { await hydrate(); listen(); }, 0);
    else { ready = false; window.ABESecureChat?.lock(); if (channel) db.removeChannel(channel); channel = null; }

  });
})();
