/* ===== Nebula SPA ===== */

// --- API Helper ---
async function api(url, opts = {}) {
    const r = await fetch(url, {
        ...opts,
        headers: { 'Content-Type': 'application/json', ...opts.headers },
    });
    if (r.status === 401) { App.authenticated = false; App.render(); return null; }
    return r.json();
}

// --- State ---
const App = {
    authenticated: false,
    user: '',
    page: 'dashboard',
    subPage: null,
    theme: localStorage.getItem('nebula_theme') || 'dark',

    async init() {
        document.body.setAttribute('data-theme', this.theme);
        const r = await api('/api/auth/check');
        if (r?.authenticated) {
            this.authenticated = true;
            this.user = r.user;
        }
        this.render();
    },

    navigate(page, sub = null) {
        this.page = page;
        this.subPage = sub;
        this.render();
    },

    toggleTheme() {
        this.theme = this.theme === 'dark' ? 'light' : 'dark';
        document.body.setAttribute('data-theme', this.theme);
        localStorage.setItem('nebula_theme', this.theme);
    },

    async logout() {
        await api('/api/auth/logout', { method: 'POST' });
        this.authenticated = false;
        this.render();
    },

    render() {
        const app = document.getElementById('app');
        if (!this.authenticated) {
            app.innerHTML = Login.render();
            Login.init();
            return;
        }
        app.innerHTML = `
            <div class="app">
                ${Sidebar.render()}
                <div class="main">
                    ${Topbar.render()}
                    <div class="content" id="pageContent"></div>
                </div>
            </div>
        `;
        Sidebar.init();
        Topbar.init();
        this.renderPage();
    },

    async renderPage() {
        const content = document.getElementById('pageContent');
        switch (this.page) {
            case 'dashboard': content.innerHTML = await Dashboard.render(); Dashboard.init(); break;
            case 'files': content.innerHTML = await Files.render(); Files.init(); break;
            case 'notes': content.innerHTML = await Notes.render(); Notes.init(); break;
            case 'bookmarks': content.innerHTML = await Bookmarks.render(); Bookmarks.init(); break;
            case 'tasks': content.innerHTML = await Tasks.render(); Tasks.init(); break;
        }
    },

    toast(msg) {
        const el = document.getElementById('toast');
        el.textContent = msg;
        el.classList.add('show');
        setTimeout(() => el.classList.remove('show'), 3000);
    },

    esc(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; },

    fmtSize(b) {
        if (!b) return '0 B';
        const u = ['B','KB','MB','GB','TB'];
        let i = 0, s = b;
        while (s >= 1024 && i < u.length - 1) { s /= 1024; i++; }
        return s.toFixed(1) + ' ' + u[i];
    },

    timeAgo(ts) {
        const d = Date.now() - ts * 1000;
        if (d < 60000) return 'just now';
        if (d < 3600000) return Math.floor(d / 60000) + 'm ago';
        if (d < 86400000) return Math.floor(d / 3600000) + 'h ago';
        return Math.floor(d / 86400000) + 'd ago';
    }
};


// --- Login ---
const Login = {
    render() {
        return `<div class="login-page">
            <div class="login-box">
                <h1>☁️ Nebula</h1>
                <p>Your personal cloud</p>
                <div class="form-group"><input type="text" id="loginUser" placeholder="Username" value="admin"></div>
                <div class="form-group"><input type="password" id="loginPass" placeholder="Password"></div>
                <button class="btn" style="width:100%" onclick="Login.doLogin()">Sign In</button>
                <div class="login-error" id="loginError"></div>
            </div>
        </div>`;
    },
    init() {
        document.getElementById('loginPass')?.addEventListener('keydown', e => { if (e.key === 'Enter') this.doLogin(); });
    },
    async doLogin() {
        const username = document.getElementById('loginUser').value;
        const password = document.getElementById('loginPass').value;
        const r = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password }),
        });
        if (r.ok) {
            App.authenticated = true;
            App.user = username;
            App.render();
        } else {
            document.getElementById('loginError').textContent = 'Invalid credentials';
        }
    }
};


// --- Sidebar ---
const Sidebar = {
    render() {
        const items = [
            { icon: '📊', label: 'Dashboard', page: 'dashboard' },
            { icon: '📁', label: 'Files', page: 'files' },
            { icon: '📝', label: 'Notes', page: 'notes' },
            { icon: '🔖', label: 'Bookmarks', page: 'bookmarks' },
            { icon: '✅', label: 'Tasks', page: 'tasks' },
        ];
        return `<div class="sidebar">
            <div class="sidebar-logo">☁️ <span>Nebula</span></div>
            <div class="sidebar-nav">
                ${items.map(i => `<div class="nav-item ${App.page === i.page ? 'active' : ''}" onclick="App.navigate('${i.page}')">
                    <span class="nav-icon">${i.icon}</span>${i.label}
                </div>`).join('')}
            </div>
            <div class="sidebar-footer">
                <div class="sidebar-user">
                    <div class="sidebar-user-avatar">${App.user[0]?.toUpperCase() || 'A'}</div>
                    <div class="sidebar-user-name">${App.esc(App.user)}</div>
                </div>
                <div class="nav-item" onclick="App.logout()" style="margin-top:8px;color:var(--red)">
                    <span class="nav-icon">🚪</span>Logout
                </div>
            </div>
        </div>`;
    },
    init() {}
};


// --- Topbar ---
const Topbar = {
    titles: { dashboard: '📊 Dashboard', files: '📁 Files', notes: '📝 Notes', bookmarks: '🔖 Bookmarks', tasks: '✅ Tasks' },
    render() {
        return `<div class="topbar">
            <div class="topbar-title">${this.titles[App.page] || ''}</div>
            <div class="topbar-actions">
                <button class="icon-btn" onclick="App.toggleTheme()" title="Theme">🌓</button>
            </div>
        </div>`;
    },
    init() {}
};


// --- Dashboard ---
const Dashboard = {
    async render() {
        const stats = await api('/api/dashboard/stats') || {};
        return `<div class="grid grid-4">
            <div class="card stat-card" onclick="App.navigate('files')"><div class="stat-icon">📁</div><div class="stat-value">${stats.files || 0}</div><div class="stat-label">Files</div></div>
            <div class="card stat-card" onclick="App.navigate('notes')"><div class="stat-icon">📝</div><div class="stat-value">${stats.notes || 0}</div><div class="stat-label">Notes</div></div>
            <div class="card stat-card" onclick="App.navigate('bookmarks')"><div class="stat-icon">🔖</div><div class="stat-value">${stats.bookmarks || 0}</div><div class="stat-label">Bookmarks</div></div>
            <div class="card stat-card" onclick="App.navigate('tasks')"><div class="stat-icon">✅</div><div class="stat-value">${stats.tasks || 0}</div><div class="stat-label">Tasks</div></div>
        </div>
        <div class="grid grid-2" style="margin-top:16px">
            <div class="card">
                <div class="card-title">Quick Actions</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                    <button class="btn" onclick="App.navigate('notes');setTimeout(()=>Notes.showEditor(),100)">📝 New Note</button>
                    <button class="btn" onclick="App.navigate('bookmarks');setTimeout(()=>Bookmarks.showAdd(),100)">🔖 New Bookmark</button>
                    <button class="btn" onclick="App.navigate('tasks');setTimeout(()=>Tasks.showAdd(),100)">✅ New Task</button>
                </div>
            </div>
            <div class="card">
                <div class="card-title">Tasks Overview</div>
                <div style="display:flex;gap:16px">
                    <div><div style="font-size:24px;font-weight:900">${stats.tasks_todo || 0}</div><div style="font-size:11px;color:var(--dim)">To Do</div></div>
                    <div><div style="font-size:24px;font-weight:900;color:var(--green)">${stats.tasks_done || 0}</div><div style="font-size:11px;color:var(--dim)">Done</div></div>
                </div>
            </div>
        </div>`;
    },
    init() {}
};


// --- Files ---
const Files = {
    currentFolder: '/',
    async render() {
        const data = await api(`/api/files?folder=${encodeURIComponent(this.currentFolder)}`);
        const files = data?.files || [];
        return `<div style="display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap">
            <input type="text" placeholder="Search files..." style="max-width:300px" id="fileSearch" oninput="Files.search()">
            <button class="btn" onclick="document.getElementById('fileUpload').click()">📤 Upload</button>
            <input type="file" id="fileUpload" style="display:none" multiple onchange="Files.upload()">
            <button class="btn btn-ghost" onclick="Files.showMkdir()">📁 New Folder</button>
        </div>
        <div class="upload-zone" id="dropZone" ondragover="event.preventDefault();this.classList.add('dragover')" ondragleave="this.classList.remove('dragover')" ondrop="Files.handleDrop(event)">
            <div class="upload-zone-icon">📂</div>
            <div class="upload-zone-text">Drop files here or click Upload</div>
        </div>
        <div class="file-grid" style="margin-top:16px">
            ${this.currentFolder !== '/' ? `<div class="file-item" onclick="Files.goUp()"><div class="file-icon">⬆️</div><div class="file-name">..</div></div>` : ''}
            ${files.map(f => `<div class="file-item" onclick="${f.is_folder ? `Files.openFolder('${f.path}')` : `Files.download(${f.id})`}">
                <div class="file-icon">${f.is_folder ? '📁' : this.getFileIcon(f.mime)}</div>
                <div class="file-name">${App.esc(f.name)}</div>
                ${!f.is_folder ? `<div class="file-size">${App.fmtSize(f.size)}</div>` : ''}
                <button class="btn btn-sm btn-danger" style="margin-top:6px" onclick="event.stopPropagation();Files.delete(${f.id})">🗑</button>
            </div>`).join('')}
        </div>`;
    },
    init() {
        const dz = document.getElementById('dropZone');
        if (dz) dz.onclick = () => document.getElementById('fileUpload').click();
    },
    getFileIcon(mime) {
        if (!mime) return '📄';
        if (mime.startsWith('image/')) return '🖼️';
        if (mime.startsWith('video/')) return '🎬';
        if (mime.startsWith('audio/')) return '🎵';
        if (mime.includes('pdf')) return '📕';
        if (mime.includes('zip') || mime.includes('archive')) return '📦';
        return '📄';
    },
    openFolder(path) { this.currentFolder = path; App.renderPage(); },
    goUp() {
        const parts = this.currentFolder.split('/').filter(Boolean);
        parts.pop();
        this.currentFolder = parts.length ? '/' + parts.join('/') : '/';
        App.renderPage();
    },
    async upload() {
        const input = document.getElementById('fileUpload');
        for (const file of input.files) {
            const fd = new FormData();
            fd.append('file', file);
            await fetch(`/api/files/upload?folder=${encodeURIComponent(this.currentFolder)}`, { method: 'POST', body: fd });
        }
        App.toast('Uploaded!');
        App.renderPage();
    },
    handleDrop(e) {
        e.preventDefault();
        document.getElementById('dropZone').classList.remove('dragover');
        const input = document.getElementById('fileUpload');
        input.files = e.dataTransfer.files;
        this.upload();
    },
    async download(id) { window.open(`/api/files/download/${id}`, '_blank'); },
    async delete(id) {
        if (!confirm('Delete?')) return;
        await api(`/api/files/${id}`, { method: 'DELETE' });
        App.toast('Deleted');
        App.renderPage();
    },
    async search() {
        const q = document.getElementById('fileSearch').value;
        if (q.length < 2) { App.renderPage(); return; }
        const data = await api(`/api/files/search?q=${encodeURIComponent(q)}`);
        // Quick render results
    },
    async showMkdir() {
        const name = prompt('Folder name:');
        if (!name) return;
        await api(`/api/files/mkdir?name=${encodeURIComponent(name)}&parent=${encodeURIComponent(this.currentFolder)}`, { method: 'POST' });
        App.toast('Folder created');
        App.renderPage();
    }
};


// --- Notes ---
const Notes = {
    editingId: null,
    filter: '',
    async render() {
        const url = this.filter ? `/api/notes/search?q=${encodeURIComponent(this.filter)}` : '/api/notes';
        const data = await api(url);
        const notes = data?.notes || [];
        return `<div style="display:flex;gap:12px;margin-bottom:16px">
            <input type="text" placeholder="Search notes..." style="max-width:300px" id="noteSearch" value="${App.esc(this.filter)}" oninput="Notes.doSearch()">
            <button class="btn" onclick="Notes.showEditor()">📝 New Note</button>
        </div>
        <div class="card" style="padding:0">
            ${notes.length === 0 ? '<div style="text-align:center;padding:40px;opacity:0.4">No notes yet</div>' :
            notes.map(n => `<div class="note-item" onclick="Notes.showEditor(${n.id})">
                <div class="note-title">${App.esc(n.title)}</div>
                <div class="note-preview">${App.esc((n.content || '').substring(0, 120))}</div>
                <div class="note-meta">
                    <span>${App.timeAgo(n.updated_at)}</span>
                    ${n.tags ? n.tags.split(',').map(t => `<span class="tag">${App.esc(t.trim())}</span>`).join('') : ''}
                </div>
            </div>`).join('')}
        </div>
        <div class="modal" id="noteModal" onclick="if(event.target===this)this.classList.remove('active')">
            <div class="modal-box" style="max-width:800px">
                <h2 id="noteModalTitle">New Note</h2>
                <input type="hidden" id="noteEditId">
                <div class="form-group"><input type="text" id="noteTitle" placeholder="Title"></div>
                <div class="editor-split">
                    <div>
                        <div class="editor-toolbar">
                            <button onclick="Notes.insertMd('**','**')">B</button>
                            <button onclick="Notes.insertMd('*','*')">I</button>
                            <button onclick="Notes.insertMd('# ','')">H1</button>
                            <button onclick="Notes.insertMd('## ','')">H2</button>
                            <button onclick="Notes.insertMd('`','`')">Code</button>
                            <button onclick="Notes.insertMd('- ','')">List</button>
                            <button onclick="Notes.insertMd('> ','')">Quote</button>
                            <button onclick="Notes.insertMd('[','](url)')">Link</button>
                        </div>
                        <textarea id="noteContent" placeholder="Write in Markdown..."></textarea>
                    </div>
                    <div class="editor-preview" id="notePreview"></div>
                </div>
                <div class="form-group" style="margin-top:12px"><input type="text" id="noteTags" placeholder="Tags (comma separated)"></div>
                <div class="modal-actions">
                    <button class="btn btn-ghost" onclick="document.getElementById('noteModal').classList.remove('active')">Cancel</button>
                    <button class="btn" onclick="Notes.save()">Save</button>
                    <button class="btn btn-danger" id="noteDeleteBtn" style="display:none" onclick="Notes.delete()">Delete</button>
                </div>
            </div>
        </div>`;
    },
    init() {
        document.getElementById('noteContent')?.addEventListener('input', () => this.previewMd());
    },
    doSearch() {
        clearTimeout(this._timer);
        this._timer = setTimeout(() => {
            this.filter = document.getElementById('noteSearch').value.trim();
            App.renderPage();
        }, 300);
    },
    async showEditor(id = null) {
        this.editingId = id;
        const modal = document.getElementById('noteModal');
        const delBtn = document.getElementById('noteDeleteBtn');
        document.getElementById('noteModalTitle').textContent = id ? 'Edit Note' : 'New Note';
        document.getElementById('noteEditId').value = id || '';
        delBtn.style.display = id ? 'inline-block' : 'none';

        if (id) {
            const n = await api(`/api/notes/${id}`);
            document.getElementById('noteTitle').value = n?.title || '';
            document.getElementById('noteContent').value = n?.content || '';
            document.getElementById('noteTags').value = n?.tags || '';
        } else {
            document.getElementById('noteTitle').value = '';
            document.getElementById('noteContent').value = '';
            document.getElementById('noteTags').value = '';
        }
        this.previewMd();
        modal.classList.add('active');
    },
    previewMd() {
        const raw = document.getElementById('noteContent')?.value || '';
        document.getElementById('notePreview').innerHTML = this.mdToHtml(raw);
    },
    mdToHtml(md) {
        return md
            .replace(/^### (.*$)/gm, '<h3>$1</h3>')
            .replace(/^## (.*$)/gm, '<h2>$1</h2>')
            .replace(/^# (.*$)/gm, '<h1>$1</h1>')
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`([^`]+)`/g, '<code>$1</code>')
            .replace(/```[\s\S]*?```/g, m => `<pre>${m.slice(3, -3)}</pre>`)
            .replace(/^> (.*$)/gm, '<blockquote>$1</blockquote>')
            .replace(/^- (.*$)/gm, '<li>$1</li>')
            .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
            .replace(/\n/g, '<br>');
    },
    insertMd(before, after) {
        const ta = document.getElementById('noteContent');
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const sel = ta.value.substring(start, end);
        ta.value = ta.value.substring(0, start) + before + sel + after + ta.value.substring(end);
        ta.focus();
        ta.setSelectionRange(start + before.length, start + before.length + sel.length);
        this.previewMd();
    },
    async save() {
        const id = document.getElementById('noteEditId').value;
        const body = {
            title: document.getElementById('noteTitle').value || 'Untitled',
            content: document.getElementById('noteContent').value,
            tags: document.getElementById('noteTags').value,
        };
        if (id) {
            await api(`/api/notes/${id}`, { method: 'PUT', body: JSON.stringify(body) });
        } else {
            await api('/api/notes', { method: 'POST', body: JSON.stringify(body) });
        }
        document.getElementById('noteModal').classList.remove('active');
        App.toast('Saved!');
        App.renderPage();
    },
    async delete() {
        const id = document.getElementById('noteEditId').value;
        if (!id || !confirm('Delete this note?')) return;
        await api(`/api/notes/${id}`, { method: 'DELETE' });
        document.getElementById('noteModal').classList.remove('active');
        App.toast('Deleted');
        App.renderPage();
    }
};


// --- Bookmarks ---
const Bookmarks = {
    async render() {
        const data = await api('/api/bookmarks');
        const bms = data?.bookmarks || [];
        return `<div style="display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap">
            <input type="text" placeholder="Search bookmarks..." style="max-width:300px" id="bmSearch" oninput="Bookmarks.doSearch()">
            <button class="btn" onclick="Bookmarks.showAdd()">🔖 Add Bookmark</button>
        </div>
        <table class="table">
            <thead><tr><th></th><th>Title</th><th>URL</th><th>Tags</th><th>Actions</th></tr></thead>
            <tbody>
                ${bms.map(b => `<tr>
                    <td><span style="cursor:pointer" onclick="Bookmarks.toggleStar(${b.id},${!b.starred})">${b.starred ? '⭐' : '☆'}</span></td>
                    <td><strong>${App.esc(b.title)}</strong></td>
                    <td><a href="${b.url}" target="_blank" style="font-size:12px;color:var(--dim)">${App.esc(b.url.substring(0,50))}</a></td>
                    <td>${(b.tags||'').split(',').filter(Boolean).map(t => `<span class="tag">${App.esc(t.trim())}</span>`).join('')}</td>
                    <td>
                        <button class="btn btn-sm btn-ghost" onclick="Bookmarks.showEdit(${b.id})">✏️</button>
                        <button class="btn btn-sm btn-danger" onclick="Bookmarks.delete(${b.id})">🗑</button>
                    </td>
                </tr>`).join('')}
            </tbody>
        </table>
        <div class="modal" id="bmModal" onclick="if(event.target===this)this.classList.remove('active')">
            <div class="modal-box">
                <h2 id="bmModalTitle">Add Bookmark</h2>
                <input type="hidden" id="bmEditId">
                <div class="form-group"><label>URL</label><input type="url" id="bmUrl" placeholder="https://..."></div>
                <div class="form-group"><label>Title</label><input type="text" id="bmTitle" placeholder="Bookmark title"></div>
                <div class="form-group"><label>Description</label><input type="text" id="bmDesc" placeholder="Optional"></div>
                <div class="form-group"><label>Tags</label><input type="text" id="bmTags" placeholder="dev, python"></div>
                <div class="modal-actions">
                    <button class="btn btn-ghost" onclick="document.getElementById('bmModal').classList.remove('active')">Cancel</button>
                    <button class="btn" onclick="Bookmarks.save()">Save</button>
                </div>
            </div>
        </div>`;
    },
    init() {},
    showAdd() {
        document.getElementById('bmModalTitle').textContent = 'Add Bookmark';
        document.getElementById('bmEditId').value = '';
        document.getElementById('bmUrl').value = '';
        document.getElementById('bmTitle').value = '';
        document.getElementById('bmDesc').value = '';
        document.getElementById('bmTags').value = '';
        document.getElementById('bmModal').classList.add('active');
    },
    async showEdit(id) {
        const data = await api('/api/bookmarks');
        const b = data?.bookmarks?.find(x => x.id === id);
        if (!b) return;
        document.getElementById('bmModalTitle').textContent = 'Edit Bookmark';
        document.getElementById('bmEditId').value = id;
        document.getElementById('bmUrl').value = b.url;
        document.getElementById('bmTitle').value = b.title;
        document.getElementById('bmDesc').value = b.description;
        document.getElementById('bmTags').value = b.tags;
        document.getElementById('bmModal').classList.add('active');
    },
    async save() {
        const id = document.getElementById('bmEditId').value;
        const body = {
            url: document.getElementById('bmUrl').value,
            title: document.getElementById('bmTitle').value,
            description: document.getElementById('bmDesc').value,
            tags: document.getElementById('bmTags').value,
        };
        if (id) await api(`/api/bookmarks/${id}`, { method: 'PUT', body: JSON.stringify(body) });
        else await api('/api/bookmarks', { method: 'POST', body: JSON.stringify(body) });
        document.getElementById('bmModal').classList.remove('active');
        App.toast('Saved!');
        App.renderPage();
    },
    async delete(id) { if (!confirm('Delete?')) return; await api(`/api/bookmarks/${id}`, { method: 'DELETE' }); App.renderPage(); },
    async toggleStar(id, val) { await api(`/api/bookmarks/${id}`, { method: 'PUT', body: JSON.stringify({ starred: val }) }); App.renderPage(); },
    async doSearch() {
        clearTimeout(this._timer);
        this._timer = setTimeout(async () => {
            const q = document.getElementById('bmSearch').value;
            const data = await api(`/api/bookmarks?q=${encodeURIComponent(q)}`);
            // re-render with results
            App.renderPage();
        }, 300);
    }
};


// --- Tasks (Kanban) ---
const Tasks = {
    columns: ['todo', 'doing', 'done'],
    colLabels: { todo: '📋 To Do', doing: '🔨 In Progress', done: '✅ Done' },
    async render() {
        const board = await api('/api/tasks');
        return `<div style="margin-bottom:16px">
            <button class="btn" onclick="Tasks.showAdd()">✅ New Task</button>
        </div>
        <div class="kanban">
            ${this.columns.map(col => `<div class="kanban-col" ondragover="event.preventDefault()" ondrop="Tasks.handleDrop(event,'${col}')">
                <div class="kanban-col-title">
                    <span>${this.colLabels[col]}</span>
                    <span>${(board?.[col] || []).length}</span>
                </div>
                ${(board?.[col] || []).map(t => `<div class="kanban-card" draggable="true" ondragstart="Tasks.dragStart(event,${t.id})">
                    ${t.color ? `<div class="kanban-card-color" style="background:${t.color}"></div>` : ''}
                    <div class="kanban-card-title">${App.esc(t.title)}</div>
                    ${t.description ? `<div class="kanban-card-desc">${App.esc(t.description.substring(0, 80))}</div>` : ''}
                    <div class="kanban-card-meta">
                        ${t.due_date ? `<span>📅 ${t.due_date}</span>` : ''}
                        <span style="margin-left:auto;cursor:pointer" onclick="Tasks.delete(${t.id})">🗑</span>
                    </div>
                </div>`).join('')}
            </div>`).join('')}
        </div>
        <div class="modal" id="taskModal" onclick="if(event.target===this)this.classList.remove('active')">
            <div class="modal-box">
                <h2>New Task</h2>
                <div class="form-group"><label>Title</label><input type="text" id="taskTitle" placeholder="Task title"></div>
                <div class="form-group"><label>Description</label><input type="text" id="taskDesc" placeholder="Optional"></div>
                <div class="form-group"><label>Column</label>
                    <select id="taskCol">${this.columns.map(c => `<option value="${c}">${this.colLabels[c]}</option>`).join('')}</select>
                </div>
                <div class="form-group"><label>Due Date</label><input type="text" id="taskDue" placeholder="2026-04-01"></div>
                <div class="form-group"><label>Color</label>
                    <div style="display:flex;gap:8px">
                        ${['#f87171','#fbbf24','#4ade80','#60a5fa','#7c5cfc','#f472b6'].map(c =>
                            `<div style="width:28px;height:28px;border-radius:50%;background:${c};cursor:pointer;border:2px solid transparent" onclick="document.getElementById('taskColor').value='${c}';this.style.borderColor='white'" ></div>`
                        ).join('')}
                    </div>
                    <input type="hidden" id="taskColor" value="">
                </div>
                <div class="modal-actions">
                    <button class="btn btn-ghost" onclick="document.getElementById('taskModal').classList.remove('active')">Cancel</button>
                    <button class="btn" onclick="Tasks.save()">Create</button>
                </div>
            </div>
        </div>`;
    },
    init() {},
    _dragId: null,
    dragStart(e, id) { this._dragId = id; e.dataTransfer.effectAllowed = 'move'; },
    async handleDrop(e, col) {
        e.preventDefault();
        if (!this._dragId) return;
        await api(`/api/tasks/${this._dragId}`, { method: 'PUT', body: JSON.stringify({ column: col }) });
        this._dragId = null;
        App.renderPage();
    },
    showAdd() {
        document.getElementById('taskTitle').value = '';
        document.getElementById('taskDesc').value = '';
        document.getElementById('taskDue').value = '';
        document.getElementById('taskColor').value = '';
        document.getElementById('taskModal').classList.add('active');
    },
    async save() {
        const body = {
            title: document.getElementById('taskTitle').value,
            description: document.getElementById('taskDesc').value,
            column: document.getElementById('taskCol').value,
            due_date: document.getElementById('taskDue').value,
            color: document.getElementById('taskColor').value,
        };
        await api('/api/tasks', { method: 'POST', body: JSON.stringify(body) });
        document.getElementById('taskModal').classList.remove('active');
        App.toast('Task created!');
        App.renderPage();
    },
    async delete(id) { if (!confirm('Delete?')) return; await api(`/api/tasks/${id}`, { method: 'DELETE' }); App.renderPage(); }
};


// --- Init ---
document.addEventListener('DOMContentLoaded', () => App.init());
