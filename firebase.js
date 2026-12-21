import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
    import {
      getFirestore,
      collection,
      doc,
      setDoc,
      query,
      where,
      getDocs,
      updateDoc,
      arrayUnion,
      onSnapshot
    } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

    const firebaseConfig = {
      apiKey: "AIzaSyCvZy37mJujGDA0OYyp_CHa7zNP-Sv1zEw",
      authDomain: "cluster-moto.firebaseapp.com",
      projectId: "cluster-moto",
      storageBucket: "cluster-moto.firebasestorage.app",
      messagingSenderId: "805860033320",
      appId: "1:805860033320:web:8d495b8e97fbe43ed9861d",
      measurementId: "G-TJF1C8ZLGM"
    };

    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    window.handleCreateGroup = async function (e) {
      e.preventDefault();
      if (!state.user) return showToast('Please sign in first.');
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

      try {
        await setDoc(doc(db, 'groups', g.id), g);
        state.groups.unshift(g);
        saveState();
        renderAll();
        e.target.reset();
        generateInviteCode();
        switchTab('groups');
        showToast('Group created online: ' + g.inviteCode);
      } catch (err) {
        console.error('Create group error:', err);
        showToast('Create error: ' + (err.code || err.message));
      }
    };

    window.handleJoinByCode = async function (e) {
      e.preventDefault();
      if (!state.user) return showToast('Please sign in first.');
      const input = document.getElementById('join-code-input');
      const code = input.value.trim().toUpperCase();
      if (!code) return showToast('Enter an invite code.');

      showToast('Searching for ' + code + '...');

      try {
        const q = query(collection(db, 'groups'), where('inviteCode', '==', code));
        const snap = await getDocs(q);
        if (snap.empty) {
          return showToast('No group found in Firestore with code: ' + code);
        }

        const groupDoc = snap.docs[0];
        const g = groupDoc.data();
        if (!Array.isArray(g.members)) g.members = [];
        if (!Array.isArray(g.messages)) g.messages = [];

        if (!g.members.includes(state.user.name)) {
          g.members.push(state.user.name);
        }

        await updateDoc(doc(db, 'groups', groupDoc.id), {
          members: arrayUnion(state.user.name)
        });

        const existingIndex = state.groups.findIndex(x => x.id === g.id);
        if (existingIndex === -1) state.groups.unshift(g);
        else state.groups[existingIndex] = g;

        saveState();
        renderAll();
        input.value = '';
        closeModal('join-group-modal');
        openChat(g.id);
        showToast('Joined ' + g.name + '!');
      } catch (err) {
        console.error('Join group error:', err);
        showToast('Join error: ' + (err.code || err.message));
      }
    };

    window.pushChat = async function (payload) {
      const g = state.groups.find(x => x.id === activeGroupId);
      if (!g) return;
      const msg = {
        ...payload,
        sender: state.user ? state.user.name : 'Rider',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      g.messages.push(msg);
      saveState();
      renderChatMessages();
      try {
        await updateDoc(doc(db, 'groups', g.id), {
          messages: arrayUnion(msg)
        });
      } catch (err) {
        console.error('Message sync error:', err);
      }
    };

    let unsubscribeChat = null;
    const originalOpenChat = window.openChat;
    window.openChat = function (gid) {
      originalOpenChat(gid);
      if (unsubscribeChat) unsubscribeChat();
      unsubscribeChat = onSnapshot(doc(db, 'groups', gid), (docSnap) => {
        if (!docSnap.exists()) return;
        const remoteGroup = docSnap.data();
        const idx = state.groups.findIndex(x => x.id === gid);
        if (idx !== -1) state.groups[idx] = remoteGroup;
        else state.groups.unshift(remoteGroup);
        saveState();
        renderChatMessages();
        document.getElementById('chat-group-meta').textContent =
          `${remoteGroup.members.length} member(s) • ${remoteGroup.inviteCode}`;
      });
    };
