const STORAGE_KEY = 'cluster_moto_clean_v1';

    function getEmptyState() {
      return {
        authenticated: false,
        user: null, // Created strictly from user input
        groups: [],
        trips: [],
        notifications: [],
        statusLogs: 0,
        lastCoords: null,
        sharingLocation: false
      };
    }

    let state = loadState();
    let activeGroupId = null;
    let replyTo = null;
    let mapInstance = null;
    let userMarker = null;
    let callTimer = null;
    let callSeconds = 0;
    let callMuted = false;

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      return getEmptyState();
    }

    function saveState() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    }

    // ---- INLINE SVG CLUSTER MOTO LOGO ----
    function clusterMotoSVG() {
      return `
      <svg viewBox="0 0 220 220" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <defs>
          <linearGradient id="cmRing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#E11D48"/>
            <stop offset="100%" stop-color="#8B111C"/>
          </linearGradient>
          <path id="cmTop" d="M 30 110 A 80 80 0 1 1 190 110" />
          <path id="cmBot" d="M 190 110 A 80 80 0 1 1 30 110" />
        </defs>
        <circle cx="110" cy="110" r="106" fill="#09090B" stroke="url(#cmRing)" stroke-width="5"/>
        <circle cx="110" cy="110" r="95" fill="none" stroke="#8B111C" stroke-width="1.8"/>
        <circle cx="110" cy="110" r="64" fill="#170609" stroke="#E11D48" stroke-width="2"/>
        <path d="M55 130 V102 H65 V90 H75 V112 H86 V74 H95 V105 H108 V62 H116 V98 H129 V82 H138 V108 H152 V95 H165 V130 Z" fill="#2A0A10"/>
        <path d="M72 156 C78 130, 88 112, 102 104 C98 84, 110 68, 128 70 C143 72, 150 86, 146 102 C142 114, 132 119, 126 122 C136 130, 144 144, 148 158 Z" fill="#0B0B0E" stroke="#E11D48" stroke-width="2.5"/>
        <path d="M114 82 C126 78, 140 82, 143 93 C136 96, 122 96, 112 91 Z" fill="#1F242D" stroke="#F97316" stroke-width="1.4"/>
        <path d="M88 122 L114 114 L124 128 L96 140 Z" fill="#8B111C" opacity="0.9"/>
        <g transform="translate(26,101)"><rect width="6" height="6" fill="#fff"/><rect x="6" y="6" width="6" height="6" fill="#fff"/><rect x="6" width="6" height="6" fill="#222"/><rect y="6" width="6" height="6" fill="#222"/><rect x="12" width="6" height="6" fill="#fff"/></g>
        <g transform="translate(176,101)"><rect width="6" height="6" fill="#fff"/><rect x="6" y="6" width="6" height="6" fill="#fff"/><rect x="6" width="6" height="6" fill="#222"/><rect y="6" width="6" height="6" fill="#222"/><rect x="12" width="6" height="6" fill="#fff"/></g>
        <text fill="#FFFFFF" font-family="Plus Jakarta Sans, sans-serif" font-weight="800" font-size="18" letter-spacing="2.2">
          <textPath href="#cmTop" startOffset="50%" text-anchor="middle">CLUSTER MOTO</textPath>
        </text>
        <text fill="#D4D4D8" font-family="Inter, sans-serif" font-weight="600" font-size="10.2" letter-spacing="2.6">
          <textPath href="#cmBot" startOffset="50%" text-anchor="middle">RIDE • CONNECT • GROW</textPath>
        </text>
      </svg>`;
    }

    // ---- INIT ----
    window.addEventListener('load', () => {
      document.getElementById('splash-logo').innerHTML = clusterMotoSVG();
      document.getElementById('auth-logo').innerHTML = clusterMotoSVG();
      generateInviteCode();

      setTimeout(() => { document.getElementById('splash-bar').style.width = '100%'; }, 80);
      setTimeout(() => {
        const s = document.getElementById('splash-screen');
        s.style.opacity = '0';
        setTimeout(() => {
          s.classList.add('hidden');
          if (state.authenticated && state.user) {
            enterApp();
          } else {
            document.getElementById('auth-screen').classList.remove('hidden');
          }
        }, 450);
      }, 2200);
    });

    // ---- HELPERS ----
    let toastTimer;
    function showToast(msg) {
      const t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.remove('hidden');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.add('hidden'), 2800);
    }
    function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
    function closeModal(id) { document.getElementById(id).classList.add('hidden'); }
    function openFirebaseModal(provider) {
      document.getElementById('firebase-modal-title').textContent = `Connect ${provider} Sign-In`;
      openModal('firebase-modal');
    }
    function copyText(inputId, msg) {
      const el = document.getElementById(inputId);
      el.select();
      document.execCommand('copy');
      showToast(msg);
    }
    function escapeHtml(str) {
      return String(str || '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
    }

    // ---- AUTH ----
    function setAuthTab(tab) {
      ['login', 'register', 'otp'].forEach(t => {
        document.getElementById('form-' + t).classList.toggle('hidden', t !== tab);
        document.getElementById('auth-tab-' + t).className = t === tab
          ? 'py-2 rounded-xl accent-gradient text-white transition'
          : 'py-2 rounded-xl text-zinc-400 hover:text-white transition';
      });
    }

    function handleLogin(e) {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim().toLowerCase();
      const pass = document.getElementById('login-password').value;
      if (!state.user || state.user.email.toLowerCase() !== email || state.user.password !== pass) {
        showToast('No matching account found. Please create an account first.');
        return;
      }
      state.authenticated = true;
      saveState();
      enterApp();
      showToast('Signed in successfully');
    }

    function handleRegister(e) {
      e.preventDefault();
      state.user = {
        name: document.getElementById('reg-name').value.trim(),
        username: document.getElementById('reg-username').value.replace('@', '').trim(),
        email: document.getElementById('reg-email').value.trim(),
        password: document.getElementById('reg-password').value,
        phone: document.getElementById('reg-phone').value.trim(),
        emergencyName1: document.getElementById('reg-emergency').value.trim() ? 'Primary Contact' : '',
        emergencyPhone1: document.getElementById('reg-emergency').value.trim(),
        emergencyName2: '',
        emergencyPhone2: '',
        bike: document.getElementById('reg-bike').value.trim(),
        city: document.getElementById('reg-city').value.trim(),
        exp: document.getElementById('reg-exp').value,
        avatarDataUrl: ''
      };
      state.authenticated = true;
      saveState();
      enterApp();
      showToast('Welcome to CLUSTER MOTO, ' + state.user.name + '!');
    }

    function handleOtpInfo(e) {
      e.preventDefault();
      openFirebaseModal('Phone OTP');
    }

    function enterApp() {
      document.getElementById('auth-screen').classList.add('hidden');
      document.getElementById('main-app').classList.remove('hidden');
      document.getElementById('bottom-nav').classList.remove('hidden');
      renderAll();
    }

    // ---- TABS ----
    function switchTab(tab) {
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById('tab-' + tab).classList.remove('hidden');
      document.querySelectorAll('.nav-btn').forEach(b => {
        b.classList.remove('text-motoOrange');
        b.classList.add('text-zinc-400');
      });
      const active = document.getElementById('nav-' + tab);
      if (active) { active.classList.remove('text-zinc-400'); active.classList.add('text-motoOrange'); }
      if (tab === 'maps') {
        initMap();
        setTimeout(() => mapInstance && mapInstance.invalidateSize(), 150);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ---- RENDER ALL ----
    function renderAll() {
      if (!state.user) return;
      const u = state.user;
      const initials = u.name.split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase() || 'CM';
      const avatarHtml = u.avatarDataUrl ? `<img src="${u.avatarDataUrl}" class="w-full h-full object-cover" />` : initials;

      document.getElementById('home-avatar').innerHTML = avatarHtml;
      document.getElementById('profile-avatar').innerHTML = avatarHtml;
      document.getElementById('home-name').textContent = u.name;
      document.getElementById('home-location').textContent = state.lastCoords
        ? `${state.lastCoords.lat.toFixed(4)}, ${state.lastCoords.lng.toFixed(4)}`
        : (u.city || 'Location not set');

      document.getElementById('profile-name').textContent = u.name;
      document.getElementById('profile-username').textContent = '@' + u.username;
      const metaParts = [u.bike, u.city, u.exp].filter(Boolean);
      document.getElementById('profile-meta').textContent = metaParts.length ? metaParts.join(' • ') : 'Rider profile';

      document.getElementById('stat-groups').textContent = state.groups.length;
      document.getElementById('stat-trips').textContent = state.trips.length;
      document.getElementById('stat-status').textContent = state.statusLogs;

      document.getElementById('sos-primary-text').textContent = u.emergencyPhone1
        ? `${u.emergencyName1 || 'Primary'}: ${u.emergencyPhone1}`
        : 'No emergency contact added yet.';
      document.getElementById('sos-secondary-text').textContent = u.emergencyPhone2
        ? `${u.emergencyName2 || 'Secondary'}: ${u.emergencyPhone2}`
        : '';

      document.getElementById('privacy-loc-label').textContent = state.sharingLocation ? 'Active' : 'Off';
      document.getElementById('notif-dot').classList.toggle('hidden', state.notifications.length === 0);

      renderHomeGroups();
      renderHomeTrips();
      renderGroupsTab();
      renderTripGroupDropdown();
      renderNotifications();
    }

    function renderHomeGroups() {
      const c = document.getElementById('home-groups-container');
      if (!state.groups.length) {
        c.innerHTML = `
          <div class="glass-card rounded-3xl p-5 text-center space-y-2.5">
            <p class="text-sm font-semibold text-white">No riding groups yet</p>
            <p class="text-xs text-zinc-400">Create your first crew or join with an invite code.</p>
            <div class="flex justify-center gap-2 pt-1">
              <button onclick="switchTab('create'); setCreateMode('group');" class="px-4 py-2 rounded-xl accent-gradient text-xs font-bold text-white">Create Group</button>
              <button onclick="openModal('join-group-modal')" class="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-zinc-200">Join Code</button>
            </div>
          </div>`;
        return;
      }
      c.innerHTML = `<div class="flex gap-3 overflow-x-auto no-scrollbar pb-1">` + state.groups.map(g => `
        <div class="shrink-0 w-[230px] glass-card rounded-3xl p-4 space-y-2.5">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl accent-gradient flex items-center justify-center font-display font-bold text-xs text-white">${escapeHtml(g.name.slice(0,2).toUpperCase())}</div>
            <div class="min-w-0">
              <h3 class="font-display text-sm font-bold text-white truncate">${escapeHtml(g.name)}</h3>
              <p class="text-[10px] text-zinc-400">${escapeHtml(g.privacy)} • ${g.members.length} member</p>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button onclick="openChat('${g.id}')" class="py-2 rounded-xl bg-white/10 text-[11px] font-semibold text-white">Chat</button>
            <button onclick="openCallModal('${g.id}')" class="py-2 rounded-xl accent-gradient text-[11px] font-semibold text-white">Call</button>
          </div>
        </div>
      `).join('') + `</div>`;
    }

    function renderHomeTrips() {
      const c = document.getElementById('home-trips-container');
      if (!state.trips.length) {
        c.innerHTML = `
          <div class="glass-card rounded-3xl p-5 text-center space-y-2.5">
            <p class="text-sm font-semibold text-white">No upcoming trips scheduled</p>
            <p class="text-xs text-zinc-400">Plan your route, stops, date, and budget.</p>
            <button onclick="switchTab('create'); setCreateMode('trip');" class="px-4 py-2 rounded-xl accent-gradient text-xs font-bold text-white">Create a Trip</button>
          </div>`;
        return;
      }
      c.innerHTML = state.trips.map(t => `
        <div class="glass-card rounded-3xl p-4 space-y-1.5">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="font-display text-sm font-bold text-white">${escapeHtml(t.name)}</h3>
              <p class="text-xs text-zinc-400">${escapeHtml(t.start)} → <span class="text-zinc-200">${escapeHtml(t.dest)}</span></p>
            </div>
            <span class="px-2 py-0.5 rounded-full bg-motoOrange/15 text-motoOrange text-[10px] font-bold">${escapeHtml(t.privacy)}</span>
          </div>
          <div class="flex flex-wrap gap-3 text-[11px] text-zinc-400 pt-1">
            <span>📅 ${escapeHtml(t.date)} • ${escapeHtml(t.time)}</span>
            ${t.maxRiders ? `<span>👥 Max ${t.maxRiders}</span>` : ''}
            ${t.budget ? `<span>₹${t.budget}</span>` : ''}
          </div>
        </div>
      `).join('');
    }

    function renderGroupsTab() {
      const q = (document.getElementById('group-search')?.value || '').toLowerCase();
      const filtered = state.groups.filter(g => g.name.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q));
      const c = document.getElementById('groups-list-container');
      if (!filtered.length) {
        c.innerHTML = `<div class="glass-card rounded-3xl p-6 text-center"><p class="text-sm font-semibold text-white">No groups yet</p><p class="text-xs text-zinc-400 mt-1">Create a riding group to unlock group chat & voice calls.</p></div>`;
        return;
      }
      c.innerHTML = filtered.map(g => `
        <div class="glass-card rounded-3xl p-4 space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="font-display text-sm font-bold text-white">${escapeHtml(g.name)}</h3>
              <p class="text-[11px] text-zinc-400">Admin: ${escapeHtml(g.admin)} • ${escapeHtml(g.privacy)} • Code: <span class="font-mono text-motoOrange">${escapeHtml(g.inviteCode)}</span></p>
            </div>
          </div>
          <p class="text-xs text-zinc-300">${escapeHtml(g.desc)}</p>
          <div class="flex justify-end gap-2 pt-1">
            <button onclick="openChat('${g.id}')" class="px-3.5 py-2 rounded-xl bg-white/10 text-xs font-semibold text-white">Chat</button>
            <button onclick="openCallModal('${g.id}')" class="px-3.5 py-2 rounded-xl accent-gradient text-xs font-semibold text-white">Call</button>
          </div>
        </div>
      `).join('');
    }

    // ---- CREATE ----
    function setCreateMode(mode) {
      const isTrip = mode === 'trip';
      document.getElementById('form-create-trip').classList.toggle('hidden', !isTrip);
      document.getElementById('form-create-group').classList.toggle('hidden', isTrip);
      document.getElementById('create-mode-trip').className = isTrip ? 'py-2.5 rounded-xl text-xs font-bold accent-gradient text-white' : 'py-2.5 rounded-xl text-xs font-bold text-zinc-400';
      document.getElementById('create-mode-group').className = !isTrip ? 'py-2.5 rounded-xl text-xs font-bold accent-gradient text-white' : 'py-2.5 rounded-xl text-xs font-bold text-zinc-400';
    }
    function generateInviteCode() {
      const el = document.getElementById('grp-invite');
      if (el) el.value = 'CM-' + Math.floor(1000 + Math.random() * 9000);
    }
    function addStopField() {
      const d = document.createElement('div');
      d.className = 'flex gap-2';
      d.innerHTML = `<input placeholder="Stop location" class="trip-stop-input flex-1 px-3 py-2 rounded-xl bg-black/60 border border-white/10 text-xs text-white" /><button type="button" onclick="this.parentElement.remove()" class="px-2.5 rounded-xl bg-zinc-800 text-xs text-zinc-400">✕</button>`;
      document.getElementById('trip-stops-container').appendChild(d);
    }
    function renderTripGroupDropdown() {
      const sel = document.getElementById('trip-group-select');
      sel.innerHTML = `<option value="">No Group (Solo)</option>` + state.groups.map(g => `<option value="${g.id}">${escapeHtml(g.name)}</option>`).join('');
    }
    function handleCreateGroup(e) {
      e.preventDefault();
      if (!state.user) {
        showToast('Please sign in first.');
        return;
      }
      const inviteEl = document.getElementById('grp-invite');
      if (!inviteEl.value.trim()) generateInviteCode();

      const g = {
        id: 'grp-' + Date.now(),
        name: document.getElementById('grp-name').value.trim(),
        desc: document.getElementById('grp-desc').value.trim(),
        privacy: document.getElementById('grp-privacy').value,
        rules: document.getElementById('grp-rules').value.trim(),
        inviteCode: inviteEl.value.trim().toUpperCase(),
        admin: state.user.name,
        members: [state.user.name],
        messages: []
      };
      state.groups.unshift(g);
      saveState();
      renderAll();
      e.target.reset();
      generateInviteCode();
      switchTab('groups');
      showToast('Group created: ' + g.name);
    }

    function handleJoinByCode(e) {
      e.preventDefault();
      if (!state.user) {
        showToast('Please sign in first.');
        return;
      }
      const input = document.getElementById('join-code-input');
      const code = input.value.trim().toUpperCase();
      const found = state.groups.find(g => (g.inviteCode || '').toUpperCase() === code);
      if (!found) {
        showToast('No group found with code ' + code + ' on this device.');
        return;
      }
      if (!found.members.includes(state.user.name)) {
        found.members.push(state.user.name);
        saveState();
        renderAll();
      }
      input.value = '';
      closeModal('join-group-modal');
      openChat(found.id);
      showToast('Joined ' + found.name);
    }
    function handleCreateTrip(e) {
      e.preventDefault();
      const stops = Array.from(document.querySelectorAll('.trip-stop-input')).map(i => i.value.trim()).filter(Boolean);
      const t = {
        id: 'trp-' + Date.now(),
        name: document.getElementById('trip-name').value.trim(),
        start: document.getElementById('trip-start').value.trim(),
        dest: document.getElementById('trip-dest').value.trim(),
        stops,
        date: document.getElementById('trip-date').value,
        time: document.getElementById('trip-time').value,
        returnDate: document.getElementById('trip-return-date').value,
        maxRiders: document.getElementById('trip-max').value,
        budget: document.getElementById('trip-budget').value,
        category: document.getElementById('trip-category').value,
        privacy: document.getElementById('trip-privacy').value,
        groupId: document.getElementById('trip-group-select').value,
        desc: document.getElementById('trip-desc').value.trim()
      };
      state.trips.unshift(t);
      state.notifications.unshift({ title: 'Trip Created', body: `${t.name} (${t.start} → ${t.dest})`, time: new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}) });
      saveState();
      renderAll();
      e.target.reset();
      document.getElementById('trip-stops-container').innerHTML = '';
      switchTab('home');
      showToast('Trip saved!');
    }

    // ---- CHAT ----
    function openChat(gid) {
      activeGroupId = gid;
      const g = state.groups.find(x => x.id === gid);
      if (!g) return;
      document.getElementById('chat-group-name').textContent = g.name;
      document.getElementById('chat-group-meta').textContent = `${g.members.length} member • ${g.inviteCode}`;
      renderChatMessages();
      openModal('chat-modal');
    }
    function renderChatMessages() {
      const g = state.groups.find(x => x.id === activeGroupId);
      const box = document.getElementById('chat-messages');
      if (!g || !g.messages.length) {
        box.innerHTML = `<div class="h-full flex items-center justify-center text-center"><p class="text-xs text-zinc-500">No messages yet — say hello!</p></div>`;
        return;
      }
      box.innerHTML = g.messages.map((m, i) => `
        <div class="flex flex-col items-end">
          <div onclick="setReply(${i})" class="cursor-pointer max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm accent-gradient text-white">
            ${m.reply ? `<p class="text-[10px] opacity-80 border-l-2 border-white/50 pl-2 mb-1">${escapeHtml(m.reply)}</p>` : ''}
            ${m.image ? `<img src="${m.image}" class="rounded-xl mb-1.5 max-h-48" />` : ''}
            ${m.text ? `<p class="leading-snug">${escapeHtml(m.text)}</p>` : ''}
            <p class="text-[9px] text-white/75 text-right mt-1">${escapeHtml(m.time)}</p>
          </div>
        </div>
      `).join('');
      box.scrollTop = box.scrollHeight;
    }
    function setReply(idx) {
      const g = state.groups.find(x => x.id === activeGroupId);
      if (!g || !g.messages[idx]) return;
      replyTo = g.messages[idx].text || 'Photo';
      document.getElementById('chat-reply-text').textContent = 'Reply: ' + replyTo;
      document.getElementById('chat-reply-bar').classList.remove('hidden');
    }
    function clearReply() {
      replyTo = null;
      document.getElementById('chat-reply-bar').classList.add('hidden');
    }
    function sendChatMessage(e) {
      e.preventDefault();
      const inp = document.getElementById('chat-input');
      const text = inp.value.trim();
      if (!text) return;
      pushChat({ text, reply: replyTo });
      inp.value = '';
      clearReply();
    }
    function sendChatLocation() {
      if (!state.lastCoords) {
        locateUser(() => pushChat({ text: `📍 Live GPS: ${state.lastCoords.lat.toFixed(5)}, ${state.lastCoords.lng.toFixed(5)}` }));
        return;
      }
      pushChat({ text: `📍 Live GPS: ${state.lastCoords.lat.toFixed(5)}, ${state.lastCoords.lng.toFixed(5)}` });
    }
    function sendChatImage(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => pushChat({ image: reader.result, text: '' });
      reader.readAsDataURL(file);
    }
    function pushChat(payload) {
      const g = state.groups.find(x => x.id === activeGroupId);
      if (!g) return;
      g.messages.push({ ...payload, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
      saveState();
      renderChatMessages();
    }

    // ---- CALL MODAL ----
    function openCallModal(gid) {
      const g = state.groups.find(x => x.id === gid);
      const roomKey = g ? g.inviteCode : (gid || 'default');
      const safeId = String(roomKey).replace(/[^a-zA-Z0-9_-]/g, '');
      document.getElementById('call-group-name').textContent = g ? g.name : 'Group Call';
      document.getElementById('group-call-frame').src =
        `https://meet.jit.si/ClusterMoto_${safeId}#config.startWithVideoMuted=true`;
      callSeconds = 0;
      document.getElementById('call-timer').textContent = '00:00';
      openModal('call-modal');
      clearInterval(callTimer);
      callTimer = setInterval(() => {
        callSeconds++;
        document.getElementById('call-timer').textContent =
          `${String(Math.floor(callSeconds/60)).padStart(2,'0')}:${String(callSeconds%60).padStart(2,'0')}`;
      }, 1000);
    }
    function toggleCallMute() {
      showToast('Use the mute button inside the Jitsi call screen.');
    }
    function endCall() {
      clearInterval(callTimer);
      const frame = document.getElementById('group-call-frame');
      if (frame) frame.src = '';
      closeModal('call-modal');
      showToast('Call ended');
    }

    // ---- MAPS (LEAFLET - NO FAKE RIDERS) ----
    function initMap() {
      if (mapInstance || typeof L === 'undefined') return;
      const center = state.lastCoords ? [state.lastCoords.lat, state.lastCoords.lng] : [19.0760, 72.8777];
      mapInstance = L.map('leaflet-map').setView(center, state.lastCoords ? 14 : 11);
	
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png?key=cb1_5tee_1_42edfa8a49f5cbc328db0cbf', {
  attribution: '© OpenStreetMap, © CARTO',
  subdomains: 'abcd',
  maxZoom: 20
}).addTo(mapInstance);
    }
    function placeUserMarker(lat, lng) {
      if (!mapInstance) return;
      if (userMarker) userMarker.setLatLng([lat, lng]);
      else userMarker = L.circleMarker([lat, lng], { radius: 8, fillColor: '#F97316', color: '#fff', weight: 2, fillOpacity: 1 }).addTo(mapInstance).bindPopup('Your GPS Location');
      mapInstance.setView([lat, lng], 14);
    }
    function locateUser(cb) {
      if (!navigator.geolocation) { showToast('Geolocation not supported'); return; }
      navigator.geolocation.getCurrentPosition(pos => {
        state.lastCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        saveState();
        document.getElementById('map-subtitle').textContent = `GPS locked: ${state.lastCoords.lat.toFixed(4)}, ${state.lastCoords.lng.toFixed(4)}`;
        document.getElementById('home-location').textContent = `${state.lastCoords.lat.toFixed(4)}, ${state.lastCoords.lng.toFixed(4)}`;
        placeUserMarker(state.lastCoords.lat, state.lastCoords.lng);
        showToast('Centered on your GPS location');
        if (typeof cb === 'function') cb();
      }, () => showToast('Location permission denied.'));
    }
    function toggleLocationSharing() {
      state.sharingLocation = !state.sharingLocation;
      if (state.sharingLocation) locateUser();
      saveState();
      const btn = document.getElementById('share-loc-btn');
      btn.textContent = state.sharingLocation ? '● Sharing Live' : 'Share GPS';
      btn.className = state.sharingLocation
        ? 'px-3 py-2 rounded-2xl text-xs font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
        : 'px-3 py-2 rounded-2xl text-xs font-semibold bg-zinc-900 text-zinc-300 border border-white/10';
      document.getElementById('privacy-loc-label').textContent = state.sharingLocation ? 'Active' : 'Off';
    }
    function openDestinationInMaps(e) {
      e.preventDefault();
      const q = document.getElementById('map-search-input').value.trim();
      if (!q) return;
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`, '_blank', 'noopener,noreferrer');
    }
    function openNearbySearch(category) {
      const loc = state.lastCoords ? `@${state.lastCoords.lat},${state.lastCoords.lng},14z` : '';
      window.open(`https://www.google.com/maps/search/${encodeURIComponent(category)}/${loc}`, '_blank', 'noopener,noreferrer');
    }
    function broadcastStatus(label) {
      state.statusLogs = (state.statusLogs || 0) + 1;
      const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      state.notifications.unshift({ title: `Status: ${label}`, body: state.lastCoords ? `GPS: ${state.lastCoords.lat.toFixed(4)}, ${state.lastCoords.lng.toFixed(4)}` : 'Logged without GPS', time });
      if (state.groups[0]) {
        state.groups[0].messages.push({ text: `[STATUS] ${label}`, time });
      }
      saveState();
      renderAll();
      showToast('Status logged: ' + label);
    }

    // ---- NOTIFICATIONS ----
    function renderNotifications() {
      const list = document.getElementById('notifications-list');
      if (!state.notifications.length) {
        list.innerHTML = `<p class="text-xs text-zinc-500 text-center py-6">No notifications yet.</p>`;
        return;
      }
      list.innerHTML = state.notifications.map(n => `
        <div class="glass-card rounded-2xl p-3.5">
          <div class="flex justify-between mb-0.5"><p class="text-xs font-bold text-white">${escapeHtml(n.title)}</p><span class="text-[10px] text-zinc-500">${escapeHtml(n.time)}</span></div>
          <p class="text-xs text-zinc-400">${escapeHtml(n.body)}</p>
        </div>`).join('');
    }

    // ---- PROFILE, AVATAR & SOS ----
    function handleAvatarUpload(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { state.user.avatarDataUrl = reader.result; saveState(); renderAll(); showToast('Photo updated'); };
      reader.readAsDataURL(file);
    }
    function openEditProfile() {
      document.getElementById('edit-prof-name').value = state.user.name || '';
      document.getElementById('edit-prof-phone').value = state.user.phone || '';
      document.getElementById('edit-prof-bike').value = state.user.bike || '';
      document.getElementById('edit-prof-city').value = state.user.city || '';
      openModal('edit-profile-modal');
    }
    function saveProfile(e) {
      e.preventDefault();
      state.user.name = document.getElementById('edit-prof-name').value.trim();
      state.user.phone = document.getElementById('edit-prof-phone').value.trim();
      state.user.bike = document.getElementById('edit-prof-bike').value.trim();
      state.user.city = document.getElementById('edit-prof-city').value.trim();
      saveState(); renderAll(); closeModal('edit-profile-modal'); showToast('Profile updated');
    }
    function openEditSos() {
      document.getElementById('edit-sos-name1').value = state.user.emergencyName1 || '';
      document.getElementById('edit-sos-phone1').value = state.user.emergencyPhone1 || '';
      document.getElementById('edit-sos-name2').value = state.user.emergencyName2 || '';
      document.getElementById('edit-sos-phone2').value = state.user.emergencyPhone2 || '';
      openModal('edit-sos-modal');
    }
    function saveSosContacts(e) {
      e.preventDefault();
      state.user.emergencyName1 = document.getElementById('edit-sos-name1').value.trim();
      state.user.emergencyPhone1 = document.getElementById('edit-sos-phone1').value.trim();
      state.user.emergencyName2 = document.getElementById('edit-sos-name2').value.trim();
      state.user.emergencyPhone2 = document.getElementById('edit-sos-phone2').value.trim();
      saveState(); renderAll(); closeModal('edit-sos-modal'); showToast('Emergency contacts saved');
    }
    function triggerSosCall() {
      if (!state.user.emergencyPhone1) {
        showToast('Please add an emergency contact first.');
        openEditSos();
        return;
      }
      document.getElementById('sos-confirm-name').textContent = `${state.user.emergencyName1 || 'Primary Contact'} (${state.user.emergencyPhone1})`;
      document.getElementById('sos-tel-anchor').href = `tel:${state.user.emergencyPhone1.replace(/\s+/g, '')}`;
      openModal('sos-modal');
    }
    function exportDataJson() {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'cluster-moto-data.json';
      a.click();
      showToast('Exported JSON data');
    }
    function handleLogout() {
      state.authenticated = false;
      saveState();
      document.getElementById('main-app').classList.add('hidden');
      document.getElementById('bottom-nav').classList.add('hidden');
      document.getElementById('auth-screen').classList.remove('hidden');
      showToast('Logged out');
    }
    function confirmDeleteAccount() {
      localStorage.removeItem(STORAGE_KEY);
      state = getEmptyState();
      closeModal('delete-modal');
      document.getElementById('main-app').classList.add('hidden');
      document.getElementById('bottom-nav').classList.add('hidden');
      document.getElementById('auth-screen').classList.remove('hidden');
      showToast('Account and local data deleted');
    }
