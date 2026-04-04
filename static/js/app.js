/* ===== Nebula SPA ===== */

// --- API Helper ---
async function api(url, opts = {}) {
    const r = await fetch(url, {
        ...opts,
        headers: { 'Content-Type': 'application/json', ...opts.headers },
    });
    if (r.status === 401) { App.authenticated = false; App.render(); return null; }
    if (!r.ok) { console.error('API Error:', r.status); return null; }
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
    toggleSidebar() {
        const sb = document.querySelector('.sidebar');
        const ov = document.querySelector('.sidebar-overlay');
        if (sb && ov) {
            sb.classList.toggle('active');
            ov.classList.toggle('active');
        }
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
        const isMobile = window.innerWidth <= 768;
        app.innerHTML = `
            <div class="app">
                ${Sidebar.render(isMobile)}
                <div class="main">
                    ${Topbar.render(isMobile)}
                    <div class="content" id="pageContent"></div>
                </div>
            </div>
            ${isMobile ? '<div class="sidebar-overlay" onclick="App.toggleSidebar()"></div>' : ''}
        `;
        Sidebar.init(isMobile);
        Topbar.init(isMobile);
        this.renderPage();
    },

    async renderPage() {
        const content = document.getElementById('pageContent');
        switch (this.page) {
            case 'dashboard': content.innerHTML = await Dashboard.render(); Dashboard.init(); break;
            case 'speeddial': content.innerHTML = await SpeedDial.render(); SpeedDial.init(); break;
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
                <p>Ваше личное облако</p>
                <div class="form-group"><input type="text" id="loginUser" placeholder="Имя пользователя" value="admin"></div>
                <div class="form-group"><input type="password" id="loginPass" placeholder="Пароль"></div>
                <button class="btn" style="width:100%" onclick="Login.doLogin()">Войти</button>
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
            document.getElementById('loginError').textContent = 'Неверные учетные данные';
        }
    }
};


// --- Sidebar ---
const Sidebar = {
    render(isMobile) {
        const items = [
            { icon: '⚡', label: 'Сайты', page: 'speeddial' },
            { icon: '📊', label: 'Панель', page: 'dashboard' },
            { icon: '🔖', label: 'Закладки', page: 'bookmarks' },
            { icon: '📁', label: 'Файлы', page: 'files' },
            { icon: '📝', label: 'Заметки', page: 'notes' },
            { icon: '✅', label: 'Задачи', page: 'tasks' },
        ];
        return '<div class="sidebar">' +
            '<div class="sidebar-logo">☁️ <span>Nebula</span></div>' +
            '<div class="sidebar-nav">' +
            items.map(i => '<div class="nav-item ' + (App.page === i.page ? 'active' : '') + '" onclick="App.navigate(\'' + i.page + '\')">' +
            '<span class="nav-icon">' + i.icon + '</span>' + i.label + '</div>').join('') +
            '</div>' +
            '<div class="sidebar-footer">' +
            '<div class="sidebar-user">' +
            '<div class="sidebar-user-avatar">' + (App.user ? App.user.charAt(0).toUpperCase() : 'A') + '</div>' +
            '<div class="sidebar-user-name">' + App.esc(App.user) + '</div>' +
            '</div>' +
            '<div class="nav-item" onclick="App.logout()" style="margin-top:8px;color:var(--red)">' +
            '<span class="nav-icon">🚪</span>Выход' +
            '</div>' +
            '</div>' +
            '</div>';
    },
    init() {}
};


// --- Topbar ---
const Topbar = {
    titles: { dashboard: '📊 Панель', speeddial: '⚡ Скоро拨号', files: '📁 Файлы', notes: '📝 Заметки', bookmarks: '🔖 Закладки', tasks: '✅ Задачи' },
    render(isMobile) {
        return `<div class="topbar">
            ${isMobile ? '<button class="menu-btn" onclick="App.toggleSidebar()">☰</button>' : ''}
            <div class="topbar-title">${this.titles[App.page] || ''}</div>
            <div class="topbar-actions">
                <button class="icon-btn" onclick="App.toggleTheme()" title="Тема">🌓</button>
            </div>
        </div>`;
    },
    init(isMobile) {
        if (isMobile) {
            document.querySelector('.menu-btn')?.addEventListener('click', App.toggleSidebar);
        }
    }
};


// --- Dashboard ---
const Dashboard = {
    async render() {
        const stats = await api('/api/dashboard/stats') || {};
        const recentFiles = await api('/api/files/all?limit=5') || {};
        const recentNotes = await api('/api/notes') || {};
        
        const notes = (recentNotes.notes || []).slice(0, 3);
        const files = (recentFiles.files || []).slice(0, 6);
        
        const progress = stats.tasks > 0 ? Math.round((stats.tasks_done / stats.tasks) * 100) : 0;
        
        return `
        <div class="grid grid-4">
            <div class="card stat-card" onclick="App.navigate('files')">
                <div class="stat-icon">📁</div>
                <div class="stat-value">${stats.files || 0}</div>
                <div class="stat-label">Files</div>
            </div>
            <div class="card stat-card" onclick="App.navigate('notes')">
                <div class="stat-icon">📝</div>
                <div class="stat-value">${stats.notes || 0}</div>
                <div class="stat-label">Notes</div>
            </div>
            <div class="card stat-card" onclick="App.navigate('bookmarks')">
                <div class="stat-icon">🔖</div>
                <div class="stat-value">${stats.bookmarks || 0}</div>
                <div class="stat-label">Bookmarks</div>
            </div>
            <div class="card stat-card" onclick="App.navigate('tasks')">
                <div class="stat-icon">✅</div>
                <div class="stat-value">${stats.tasks || 0}</div>
                <div class="stat-label">Tasks</div>
            </div>
        </div>
        
        <div class="grid grid-2" style="margin-top:16px">
            <div class="card">
                <div class="card-title">📊 Прогресс задач</div>
                <div style="margin-top:12px">
                    <div style="display:flex;justify-content:space-between;margin-bottom:8px">
                        <span style="color:var(--dim)">${stats.tasks_done || 0} из ${stats.tasks || 0} выполнено</span>
                        <span style="font-weight:700">${progress}%</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width:${progress}%"></div>
                    </div>
                </div>
                <div style="display:flex;gap:24px;margin-top:20px">
                    <div><div style="font-size:20px;font-weight:900">${stats.tasks_todo || 0}</div><div style="font-size:11px;color:var(--dim)">К выполнению</div></div>
                    <div><div style="font-size:20px;font-weight:900;color:var(--blue)">${(stats.tasks || 0) - (stats.tasks_todo || 0) - (stats.tasks_done || 0)}</div><div style="font-size:11px;color:var(--dim)">В процессе</div></div>
                    <div><div style="font-size:20px;font-weight:900;color:var(--green)">${stats.tasks_done || 0}</div><div style="font-size:11px;color:var(--dim)">Готово</div></div>
                </div>
                <button class="btn" style="margin-top:16px;width:100%" onclick="App.navigate('tasks')">Задачи →</button>
            </div>
            <div class="card">
                <div class="card-title">⚡ Быстрые действия</div>
                <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-top:12px">
                    <button class="btn btn-ghost" onclick="App.navigate('notes');setTimeout(()=>Notes.showEditor(),100)">
                        <span style="font-size:20px">📝</span><br>Новая заметка
                    </button>
                    <button class="btn btn-ghost" onclick="App.navigate('files')">
                        <span style="font-size:20px">📤</span><br>Загрузить
                    </button>
                    <button class="btn btn-ghost" onclick="App.navigate('bookmarks');setTimeout(()=>Bookmarks.showAdd(),100)">
                        <span style="font-size:20px">🔖</span><br>Закладка
                    </button>
                    <button class="btn btn-ghost" onclick="App.navigate('tasks');setTimeout(()=>Tasks.showAdd(),100)">
                        <span style="font-size:20px">✅</span><br>Новая задача
                    </button>
                </div>
            </div>
        </div>
        
        ${files.length > 0 ? `
        <div class="card" style="margin-top:16px">
            <div class="card-title">📁 Недавние файлы</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(200px, 1fr));gap:12px;margin-top:12px">
                ${files.map(f => `<div class="recent-file" onclick="App.navigate('files')">
                    <span style="font-size:24px">${Files.getFileIcon(f.mime)}</span>
                    <div style="overflow:hidden">
                        <div style="font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${App.esc(f.name)}</div>
                        <div style="font-size:11px;color:var(--dim)">${App.fmtSize(f.size)}</div>
                    </div>
                </div>`).join('')}
            </div>
        </div>` : ''}
        
        ${notes.length > 0 ? `
        <div class="card" style="margin-top:16px">
            <div class="card-title">📝 Недавние заметки</div>
            <div style="margin-top:12px">
                ${notes.map(n => `<div class="recent-note" onclick="App.navigate('notes');setTimeout(()=>Notes.showEditor(${n.id}),100)">
                    <div style="font-weight:600">${App.esc(n.title)}</div>
                    <div style="font-size:12px;color:var(--dim)">${App.timeAgo(n.updated_at)}</div>
                </div>`).join('')}
            </div>
            <button class="btn btn-ghost" style="margin-top:12px;width:100%" onclick="App.navigate('notes')">Все заметки →</button>
        </div>` : ''}`;
    },
    init() {}
};


// --- Speed Dial ---
const SpeedDial = {
    editingId: null,
    async render() {
        const data = await api('/api/speeddial');
        const items = data ? data.items : [];
        
        return '<div style="margin-bottom:16px">' +
            '<button class="btn" onclick="SpeedDial.showAdd()">➕ Добавить сайт</button>' +
            '</div>' +
            '<div class="speeddial-grid">' +
            (items.length === 0 ? '<div class="empty-state"><div style="font-size:64px">⚡</div><div style="margin-top:16px">Скоро拨号 пуст</div><div style="color:var(--dim);margin-top:8px">Добавьте любимые сайты</div></div>' :
            items.map(item => SpeedDial.renderCard(item)).join('')) +
            '</div>' +
            '<div class="modal" id="sdModal" onclick="if(event.target===this)this.classList.remove(\'active\')">' +
            '<div class="modal-box">' +
            '<h2 id="sdModalTitle">Добавить сайт</h2>' +
            '<input type="hidden" id="sdEditId">' +
            '<div class="form-group"><label>URL</label><input type="url" id="sdUrl" placeholder="https://example.com"></div>' +
            '<div class="form-group"><label>Название</label><input type="text" id="sdTitle" placeholder="Название (необязательно)"></div>' +
            '<div class="modal-actions">' +
            '<button class="btn btn-danger" id="sdDeleteBtn" style="display:none;margin-right:auto" onclick="SpeedDial.delete()">Удалить</button>' +
            '<button class="btn btn-ghost" onclick="document.getElementById(\'sdModal\').classList.remove(\'active\')">Отмена</button>' +
            '<button class="btn" onclick="SpeedDial.save()">Сохранить</button>' +
            '</div>' +
            '</div>' +
            '</div>';
    },
    renderCard(item) {
        let domain = '';
        try { domain = new URL(item.url).hostname; } catch(e) { domain = item.url; }
        const favicon = item.favicon || ('https://www.google.com/s2/favicons?domain=' + domain + '&sz=64');
        return '<div class="speeddial-item" onclick="window.open(\'' + item.url + '\', \'_blank\')">' +
            '<div class="speeddial-fav">' +
            '<img src="' + favicon + '" onerror="this.parentElement.innerHTML=\'🌐\'" alt="">' +
            '</div>' +
            '<div class="speeddial-title">' + App.esc(item.title || domain) + '</div>' +
            '<div class="speeddial-actions">' +
            '<button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();SpeedDial.showEdit(' + item.id + ')">✏️</button>' +
            '<button class="btn btn-sm btn-danger" onclick="event.stopPropagation();SpeedDial.deleteItem(' + item.id + ')">🗑</button>' +
            '</div>' +
            '</div>';
    },
    init() {},
    showAdd() {
        document.getElementById('sdModalTitle').textContent = 'Добавить сайт';
        document.getElementById('sdEditId').value = '';
        document.getElementById('sdUrl').value = '';
        document.getElementById('sdTitle').value = '';
        document.getElementById('sdDeleteBtn').style.display = 'none';
        document.getElementById('sdModal').classList.add('active');
    },
    async showEdit(id) {
        const data = await api('/api/speeddial');
        const item = data ? data.items.find(x => x.id === id) : null;
        if (!item) return;
        document.getElementById('sdModalTitle').textContent = 'Редактировать';
        document.getElementById('sdEditId').value = id;
        document.getElementById('sdUrl').value = item.url;
        document.getElementById('sdTitle').value = item.title || '';
        document.getElementById('sdDeleteBtn').style.display = 'inline-block';
        document.getElementById('sdModal').classList.add('active');
    },
    async save() {
        const id = document.getElementById('sdEditId').value;
        const url = document.getElementById('sdUrl').value;
        const title = document.getElementById('sdTitle').value;
        if (!url) { App.toast('Введите URL'); return; }
        const body = { url: url, title: title };
        if (id) {
            await api('/api/speeddial/' + id, { method: 'PUT', body: JSON.stringify(body) });
            App.toast('Обновлено!');
        } else {
            await api('/api/speeddial', { method: 'POST', body: JSON.stringify(body) });
            App.toast('Добавлено!');
        }
        document.getElementById('sdModal').classList.remove('active');
        App.renderPage();
    },
    async delete() {
        const id = document.getElementById('sdEditId').value;
        if (!id || !confirm('Удалить?')) return;
        await api('/api/speeddial/' + id, { method: 'DELETE' });
        document.getElementById('sdModal').classList.remove('active');
        App.toast('Удалено');
        App.renderPage();
    },
    async deleteItem(id) {
        if (!confirm('Удалить?')) return;
        await api('/api/speeddial/' + id, { method: 'DELETE' });
        App.renderPage();
    }
};


// --- Files ---
const Files = {
    currentFolder: '/',
    searchResults: null,
    async render() {
        const isSearch = this.searchResults !== null;
        let files = [];
        let folder = this.currentFolder;

        if (isSearch) {
            files = this.searchResults;
        } else {
            const data = await api('/api/files?folder=' + encodeURIComponent(this.currentFolder));
            files = data ? data.files : [];
            folder = data ? data.folder : this.currentFolder;
        }

        let breadcrumbHtml = '';
        if (!isSearch && folder !== '/') {
            const parts = folder.split('/').filter(Boolean);
            breadcrumbHtml = '<div class="breadcrumb" style="margin-bottom:12px;color:var(--dim)">';
            if (folder !== '/') {
                breadcrumbHtml += '<span class="breadcrumb-item" onclick="Files.navigateTo(\'/\')">root</span>';
                for (let i = 0; i < parts.length; i++) {
                    breadcrumbHtml += '<span class="breadcrumb-sep">/</span>';
                    breadcrumbHtml += '<span class="breadcrumb-item" onclick="Files.navigateTo(\'/' + parts.slice(0, i+1).join('/') + '\')">' + parts[i] + '</span>';
                }
            }
            breadcrumbHtml += '</div>';
        }

        let filesHtml = '';
        if (!isSearch && folder !== '/') {
            filesHtml += '<div class="file-item" onclick="Files.goUp()"><div class="file-icon">⬆️</div><div class="file-name">..</div></div>';
        }
        if (files.length === 0) {
            filesHtml += '<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--dim)">' + (isSearch ? 'No files found' : 'Folder is empty') + '</div>';
        } else {
            for (const f of files) {
                const icon = f.is_folder ? '📁' : Files.getFileIcon(f.mime);
                const onclick = f.is_folder ? "Files.openFolder('" + f.path + "')" : (f.mime && f.mime.startsWith('image/') ? "Files.preview(" + f.id + ")" : "Files.download(" + f.id + ")");
                filesHtml += '<div class="file-item" onclick="' + onclick + '">';
                filesHtml += '<div class="file-icon">' + icon + '</div>';
                filesHtml += '<div class="file-name">' + App.esc(f.name) + '</div>';
                if (!f.is_folder) {
                    filesHtml += '<div class="file-size">' + App.fmtSize(f.size) + '</div>';
                }
                filesHtml += '<div class="file-actions">';
                filesHtml += '<button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();Files.download(' + f.id + ')">⬇</button>';
                filesHtml += '<button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();Files.showShareModal(' + f.id + ')">🔗</button>';
                filesHtml += '<button class="btn btn-sm btn-danger" onclick="event.stopPropagation();Files.delete(' + f.id + ')">🗑</button>';
                filesHtml += '</div></div>';
            }
        }

        return '<div style="display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap">' +
            '<input type="text" placeholder="Search files..." style="max-width:300px" id="fileSearch" oninput="Files.doSearch()">' +
            (isSearch ? '<button class="btn btn-ghost" onclick="Files.clearSearch()">✕ Clear</button>' : '') +
            '<button class="btn" onclick="document.getElementById(\'fileUpload\').click()">📤 Upload</button>' +
            '<input type="file" id="fileUpload" style="display:none" multiple onchange="Files.upload()">' +
            '<button class="btn btn-ghost" onclick="Files.showMkdir()">📁 New Folder</button>' +
            '</div>' +
            (isSearch ? '<div style="margin-bottom:12px;color:var(--dim)">🔍 Search results (' + files.length + ')</div>' : breadcrumbHtml) +
            '<div class="upload-zone" id="dropZone" ondragover="event.preventDefault();this.classList.add(\'dragover\')" ondragleave="this.classList.remove(\'dragover\')" ondrop="Files.handleDrop(event)">' +
            '<div class="upload-zone-icon">📂</div>' +
            '<div class="upload-zone-text">Drop files here or click Upload</div>' +
            '</div>' +
            '<div class="file-grid" style="margin-top:16px">' + filesHtml + '</div>' +
            '<div class="modal" id="previewModal" onclick="if(event.target===this)this.classList.remove(\'active\')">' +
            '<div class="modal-box" style="max-width:90vw;max-height:90vh;background:var(--bg)">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">' +
            '<h3 id="previewTitle" style="margin:0">Preview</h3>' +
            '<button class="btn btn-ghost" onclick="document.getElementById(\'previewModal\').classList.remove(\'active\')">✕</button>' +
            '</div>' +
            '<div id="previewContent" style="display:flex;justify-content:center;align-items:center;min-height:400px"></div>' +
            '<div style="margin-top:16px;text-align:center">' +
            '<button class="btn" id="previewDownloadBtn" onclick="Files.downloadCurrent()">⬇ Download</button>' +
            '</div></div></div>' +
            '<div class="modal" id="shareModal" onclick="if(event.target===this)this.classList.remove(\'active\')">' +
            '<div class="modal-box">' +
            '<h2>🔗 Поделиться файлом</h2>' +
            '<input type="hidden" id="shareFileId">' +
            '<div class="form-group"><label>Срок действия (часы)</label><input type="number" id="shareExpires" value="24" min="1" max="720"></div>' +
            '<div class="form-group"><label>Пароль (необязательно)</label><input type="password" id="sharePassword" placeholder="Оставьте пустым"></div>' +
            '<button class="btn" onclick="Files.createShare()">Создать ссылку</button>' +
            '<div class="form-group" style="margin-top:16px"><input type="text" id="shareLink" readonly style="display:none" onclick="this.select()"></div>' +
            '</div></div>';
    },
    init() {
        const dz = document.getElementById('dropZone');
        if (dz) dz.onclick = function() { document.getElementById('fileUpload').click(); };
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
    openFolder(path) { this.currentFolder = path; this.searchResults = null; App.renderPage(); },
    navigateTo(path) { this.currentFolder = path; this.searchResults = null; App.renderPage(); },
    goUp() {
        const parts = this.currentFolder.split('/').filter(Boolean);
        parts.pop();
        this.currentFolder = parts.length ? '/' + parts.join('/') : '/';
        this.searchResults = null;
        App.renderPage();
    },
    async upload() {
        const input = document.getElementById('fileUpload');
        for (const file of input.files) {
            const fd = new FormData();
            fd.append('file', file);
            await fetch('/api/files/upload?folder=' + encodeURIComponent(this.currentFolder), { method: 'POST', body: fd });
        }
        App.toast('Загружено!');
        App.renderPage();
    },
    handleDrop(e) {
        e.preventDefault();
        document.getElementById('dropZone').classList.remove('dragover');
        const input = document.getElementById('fileUpload');
        input.files = e.dataTransfer.files;
        this.upload();
    },
    async download(id) { window.open('/api/files/download/' + id, '_blank'); },
    previewId: null,
    async preview(id) {
        this.previewId = id;
        const f = await api('/api/files/' + id);
        if (!f) return;
        document.getElementById('previewTitle').textContent = f.name;
        const content = document.getElementById('previewContent');
        
        if (f.mime && f.mime.startsWith('image/')) {
            content.innerHTML = '<img src="/api/files/download/' + id + '" style="max-width:100%;max-height:70vh;object-fit:contain;border-radius:8px">';
        } else if (f.mime && f.mime.startsWith('video/')) {
            content.innerHTML = '<video src="/api/files/download/' + id + '" controls style="max-width:100%;max-height:70vh"></video>';
        } else if (f.mime && f.mime.startsWith('audio/')) {
            content.innerHTML = '<audio src="/api/files/download/' + id + '" controls></audio>';
        } else {
            content.innerHTML = '<div style="text-align:center;color:var(--dim)"><div style="font-size:64px">' + this.getFileIcon(f.mime) + '</div><div style="margin-top:16px">' + (f.mime || 'Неизвестный тип') + '</div><div style="margin-top:8px">' + App.fmtSize(f.size) + '</div></div>';
        }
        document.getElementById('previewModal').classList.add('active');
    },
    downloadCurrent() {
        if (this.previewId) this.download(this.previewId);
    },
    async delete(id) {
        if (!confirm('Удалить?')) return;
        await api('/api/files/' + id, { method: 'DELETE' });
        App.toast('Удалено');
        App.renderPage();
    },
    _searchTimer: null,
    async doSearch() {
        clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(async () => {
            const q = document.getElementById('fileSearch').value.trim();
            if (q.length < 2) {
                this.searchResults = null;
                App.renderPage();
                return;
            }
            const data = await api('/api/files/search?q=' + encodeURIComponent(q));
            this.searchResults = data ? data.files : [];
            App.renderPage();
        }, 300);
    },
    clearSearch() {
        this.searchResults = null;
        document.getElementById('fileSearch').value = '';
        App.renderPage();
    },
    async showMkdir() {
        const name = prompt('Имя папки:');
        if (!name) return;
        await api('/api/files/mkdir?name=' + encodeURIComponent(name) + '&parent=' + encodeURIComponent(this.currentFolder), { method: 'POST' });
        App.toast('Папка создана');
        App.renderPage();
    },
    async share(id) {
        const expires = prompt('Срок действия (часы):', '24');
        if (expires === null) return;
        const password = prompt('Пароль (необязательно):', '');
        const data = await api('/api/files/share', {
            method: 'POST',
            body: JSON.stringify({ file_id: id, expires_hours: parseInt(expires) || 24, password: password || '' })
        });
        if (data) {
            const url = window.location.origin + '/file/' + data.token;
            navigator.clipboard.writeText(url);
            App.toast('Ссылка скопирована!');
        }
    },
    showShareModal(id) {
        document.getElementById('shareFileId').value = id;
        document.getElementById('shareModal').classList.add('active');
    },
    async createShare() {
        const id = document.getElementById('shareFileId').value;
        const expires = document.getElementById('shareExpires').value || 24;
        const password = document.getElementById('sharePassword').value || '';
        const data = await api('/api/files/share', {
            method: 'POST',
            body: JSON.stringify({ file_id: parseInt(id), expires_hours: parseInt(expires), password })
        });
        if (data && data.token) {
            const url = window.location.origin + '/file/' + data.token;
            document.getElementById('shareLink').value = url;
            document.getElementById('shareLink').classList.add('active');
            App.toast('Ссылка создана!');
        } else {
            App.toast('Ошибка создания ссылки');
        }
    }
};


// --- Notes ---
const Notes = {
    editingId: null,
    filter: '',
    sortBy: 'updated_at',
    async render() {
        const url = this.filter ? '/api/notes/search?q=' + encodeURIComponent(this.filter) : '/api/notes';
        const data = await api(url);
        let notes = data ? data.notes : [];
        
        if (this.sortBy === 'updated_at') notes.sort((a,b) => b.updated_at - a.updated_at);
        else if (this.sortBy === 'created_at') notes.sort((a,b) => b.created_at - a.created_at);
        else if (this.sortBy === 'title') notes.sort((a,b) => a.title.localeCompare(b.title));
        
        return '<div style="display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap;align-items:center">' +
            '<input type="text" placeholder="Поиск заметок..." style="max-width:300px" id="noteSearch" value="' + App.esc(this.filter) + '" oninput="Notes.doSearch()">' +
            '<select id="noteSort" onchange="Notes.changeSort()" style="width:auto">' +
            '<option value="updated_at" ' + (this.sortBy === 'updated_at' ? 'selected' : '') + '>Недавно обновлено</option>' +
            '<option value="created_at" ' + (this.sortBy === 'created_at' ? 'selected' : '') + '>Недавно создано</option>' +
            '<option value="title" ' + (this.sortBy === 'title' ? 'selected' : '') + '>По названию А-Я</option>' +
            '</select>' +
            '<button class="btn" onclick="Notes.showEditor()">📝 Новая заметка</button>' +
            '</div>' +
            '<div class="notes-grid">' +
            (notes.length === 0 ? '<div class="empty-state"><div style="font-size:48px">📝</div><div style="margin-top:16px">Заметок пока нет</div><div style="color:var(--dim);margin-top:8px">Создайте свою первую заметку</div></div>' :
            notes.map(n => '<div class="note-card" onclick="Notes.showEditor(' + n.id + ')">' +
                '<div class="note-card-title">' + App.esc(n.title) + '</div>' +
                '<div class="note-card-preview">' + App.esc((n.content || '').substring(0, 150)) + '</div>' +
                '<div class="note-card-footer">' +
                '<span class="note-date">' + App.timeAgo(n.updated_at) + '</span>' +
                (n.tags ? '<div class="note-tags">' + n.tags.split(',').slice(0,3).map(t => '<span class="tag">' + App.esc(t.trim()) + '</span>').join('') + '</div>' : '') +
                '</div></div>').join('')) +
            '</div>' +
            '<div class="modal" id="noteModal" onclick="if(event.target===this)this.classList.remove(\'active\')">' +
            '<div class="modal-box" style="max-width:1000px;max-height:90vh;overflow-y:auto">' +
            '<h2 id="noteModalTitle">Новая заметка</h2>' +
            '<input type="hidden" id="noteEditId">' +
            '<div class="form-group"><input type="text" id="noteTitle" placeholder="Заголовок" style="font-size:18px;font-weight:700"></div>' +
            '<div class="editor-toolbar">' +
            '<button onclick="Notes.insertMd(\'**\',\'**\')" title="Жирный"><b>B</b></button>' +
            '<button onclick="Notes.insertMd(\'*\',\'*\')" title="Курсив"><i>I</i></button>' +
            '<button onclick="Notes.insertMd(\'~~\',\'~~\')" title="Зачеркнутый"><s>S</s></button>' +
            '<span class="toolbar-sep"></span>' +
            '<button onclick="Notes.insertMd(\'# \',\'\')">H1</button>' +
            '<button onclick="Notes.insertMd(\'## \',\'\')">H2</button>' +
            '<button onclick="Notes.insertMd(\'### \',\'\')">H3</button>' +
            '<span class="toolbar-sep"></span>' +
            '<button onclick="Notes.insertMd(Notes.codeChar(),Notes.codeChar())" title="Код">&lt;/&gt;</button>' +
            '<button onclick="Notes.insertMd(Notes.codeBlock(),Notes.codeBlock(true))" title="Блок кода">Code</button>' +
            '<span class="toolbar-sep"></span>' +
            '<button onclick="Notes.insertMd(\'- \',\'\')">• Список</button>' +
            '<button onclick="Notes.insertMd(\'1. \',\'\')">1. Нумер.</button>' +
            '<button onclick="Notes.insertMd(\'- [ ] \',\'\')" title="Чекбокс">☐ Задача</button>' +
            '<span class="toolbar-sep"></span>' +
            '<button onclick="Notes.insertMd(\'> \',\'\')">Цитата</button>' +
            '<button onclick="Notes.insertMd(\'[\',\'](url)\')">Ссылка</button>' +
            '<button onclick="Notes.insertMd(\'---\',\'\')">Разделитель</button>' +
            '</div>' +
            '<div class="editor-split">' +
            '<div class="editor-pane">' +
            '<textarea id="noteContent" placeholder="Пишите на Markdown..."></textarea>' +
            '</div>' +
            '<div class="editor-pane">' +
            '<div class="preview-label">Превью</div>' +
            '<div class="editor-preview" id="notePreview"></div>' +
            '</div>' +
            '</div>' +
            '<div class="form-group" style="margin-top:12px">' +
            '<label>Теги</label>' +
            '<input type="text" id="noteTags" placeholder="тег1, тег2, тег3">' +
            '</div>' +
            '<div class="modal-actions">' +
            '<button class="btn btn-danger" id="noteDeleteBtn" style="display:none;margin-right:auto" onclick="Notes.delete()">Удалить</button>' +
            '<button class="btn btn-ghost" onclick="document.getElementById(\'noteModal\').classList.remove(\'active\')">Отмена</button>' +
            '<button class="btn" onclick="Notes.save()">Сохранить</button>' +
            '</div>' +
            '</div>' +
            '</div>';
    },
    init() {
        document.getElementById('noteContent')?.addEventListener('input', () => this.previewMd());
        document.getElementById('noteContent')?.addEventListener('keydown', e => {
            if (e.key === 'Tab') { e.preventDefault(); Notes.insertMd('    ',''); }
            if (e.ctrlKey && e.key === 's') { e.preventDefault(); Notes.save(); }
        });
    },
    changeSort() {
        this.sortBy = document.getElementById('noteSort').value;
        App.renderPage();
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
        document.getElementById('noteModalTitle').textContent = id ? '✏️ Редактировать' : '📝 Новая заметка';
        document.getElementById('noteEditId').value = id || '';
        delBtn.style.display = id ? 'inline-block' : 'none';

        if (id) {
            const n = await api('/api/notes/' + id);
            document.getElementById('noteTitle').value = n ? n.title : '';
            document.getElementById('noteContent').value = n ? n.content : '';
            document.getElementById('noteTags').value = n ? n.tags : '';
        } else {
            document.getElementById('noteTitle').value = '';
            document.getElementById('noteContent').value = '';
            document.getElementById('noteTags').value = '';
        }
        this.previewMd();
        modal.classList.add('active');
        document.getElementById('noteTitle')?.focus();
    },
    previewMd() {
        const raw = document.getElementById('noteContent')?.value || '';
        document.getElementById('notePreview').innerHTML = this.mdToHtml(raw);
    },
    mdToHtml(md) {
        return md
            .replace(/^#### (.*$)/gm, '<h4>$1</h4>')
            .replace(/^### (.*$)/gm, '<h3>$1</h3>')
            .replace(/^## (.*$)/gm, '<h2>$1</h2>')
            .replace(/^# (.*$)/gm, '<h1>$1</h1>')
            .replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/~~(.*?)~~/g, '<del>$1</del>')
            .replace(/`([^`]+)`/g, '<code class="inline">$1</code>')
            .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="code-block"><code class="lang-$1">$2</code></pre>')
            .replace(/^> (.*$)/gm, '<blockquote>$1</blockquote>')
            .replace(/^- \[ \] (.*$)/gm, '<div class="task"><input type="checkbox" disabled> $1</div>')
            .replace(/^- \[x\] (.*$)/gm, '<div class="task"><input type="checkbox" checked disabled> $1</div>')
            .replace(/^- (.*$)/gm, '<li>$1</li>')
            .replace(/^\d+\. (.*$)/gm, '<li>$1</li>')
            .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
            .replace(/^---$/gm, '<hr>')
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
    backtick() { return String.fromCharCode(96); },
    codeChar() { return String.fromCharCode(96); },
    codeBlock(end) { 
        const c = String.fromCharCode(96);
        return end ? '\n' + c + c + c : c + c + c + '\n';
    },
    tripleBacktick() { return String.fromCharCode(96,96,96); },
    async save() {
        const id = document.getElementById('noteEditId').value;
        const body = {
            title: document.getElementById('noteTitle').value || 'Без названия',
            content: document.getElementById('noteContent').value,
            tags: document.getElementById('noteTags').value,
        };
        if (id) {
            await api('/api/notes/' + id, { method: 'PUT', body: JSON.stringify(body) });
        } else {
            await api('/api/notes', { method: 'POST', body: JSON.stringify(body) });
        }
        document.getElementById('noteModal').classList.remove('active');
        App.toast('Сохранено!');
        App.renderPage();
    },
    async delete() {
        const id = document.getElementById('noteEditId').value;
        if (!id || !confirm('Удалить эту заметку?')) return;
        await api('/api/notes/' + id, { method: 'DELETE' });
        document.getElementById('noteModal').classList.remove('active');
        App.toast('Удалено');
        App.renderPage();
    }
};


// --- Bookmarks ---
const Bookmarks = {
    filterTag: '',
    async render() {
        const data = await api('/api/bookmarks');
        let bms = data ? data.bookmarks : [];
        
        const allTags = [...new Set(bms.flatMap(b => (b.tags || '').split(',').filter(Boolean).map(t => t.trim())))].sort();
        
        if (this.filterTag) {
            bms = bms.filter(b => (b.tags || '').split(',').map(t => t.trim()).includes(this.filterTag));
        }
        
        const starred = bms.filter(b => b.starred);
        const unstarred = bms.filter(b => !b.starred);
        
        return '<div style="display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap;align-items:center">' +
            '<input type="text" placeholder="Поиск закладок..." style="max-width:300px" id="bmSearch" oninput="Bookmarks.doSearch()">' +
            '<button class="btn" onclick="Bookmarks.showAdd()">🔖 Добавить закладку</button>' +
            '</div>' +
            '<div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap">' +
            '<span class="tag ' + (!this.filterTag ? 'active' : '') + '" onclick="Bookmarks.filterByTag(\'\')">Все</span>' +
            allTags.map(t => '<span class="tag ' + (this.filterTag === t ? 'active' : '') + '" onclick="Bookmarks.filterByTag(\'' + App.esc(t) + '\')">' + App.esc(t) + '</span>').join('') +
            '</div>' +
            (starred.length > 0 ? '<div class="section-title">⭐ Избранное (' + starred.length + ')</div><div class="bookmarks-grid">' + starred.map(b => Bookmarks.renderCard(b)).join('') + '</div>' : '') +
            (unstarred.length > 0 ? '<div class="section-title" style="margin-top:24px">📚 Все закладки (' + unstarred.length + ')</div><div class="bookmarks-grid">' + unstarred.map(b => Bookmarks.renderCard(b)).join('') + '</div>' : '') +
            (bms.length === 0 ? '<div class="empty-state"><div style="font-size:48px">🔖</div><div style="margin-top:16px">Закладок пока нет</div></div>' : '') +
            '<div class="modal" id="bmModal" onclick="if(event.target===this)this.classList.remove(\'active\')">' +
            '<div class="modal-box">' +
            '<h2 id="bmModalTitle">Добавить закладку</h2>' +
            '<input type="hidden" id="bmEditId">' +
            '<div class="form-group"><label>URL</label><input type="url" id="bmUrl" placeholder="https://..."></div>' +
            '<div class="form-group"><label>Название</label><input type="text" id="bmTitle" placeholder="Название закладки"></div>' +
            '<div class="form-group"><label>Описание</label><input type="text" id="bmDesc" placeholder="Описание (необязательно)"></div>' +
            '<div class="form-group"><label>Теги</label><input type="text" id="bmTags" placeholder="тег1, тег2"></div>' +
            '<div class="form-group"><label>Иконка</label>' +
            '<select id="bmIcon">' +
            '<option value="">🔖 По умолчанию</option>' +
            '<option value="🔧">🔧 Инструменты</option>' +
            '<option value="📚">📚 Документы</option>' +
            '<option value="💻">💻 Код</option>' +
            '<option value="🎨">🎨 Дизайн</option>' +
            '<option value="🚀">🚀 Разработка</option>' +
            '<option value="📰">📰 Новости</option>' +
            '<option value="🎮">🎮 Игры</option>' +
            '<option value="🎬">🎬 Медиа</option>' +
            '</select>' +
            '</div>' +
            '<div class="modal-actions">' +
            '<button class="btn btn-ghost" onclick="document.getElementById(\'bmModal\').classList.remove(\'active\')">Отмена</button>' +
            '<button class="btn" onclick="Bookmarks.save()">Сохранить</button>' +
            '</div>' +
            '</div>' +
            '</div>';
    },
    renderCard(b) {
        const icon = b.icon || '🔖';
        const desc = b.description ? '<div class="bm-desc">' + App.esc(b.description) + '</div>' : '';
        return '<div class="bookmark-card">' +
            '<div class="bookmark-header">' +
            '<span class="bookmark-icon">' + icon + '</span>' +
            '<span class="bookmark-star ' + (b.starred ? 'starred' : '') + '" onclick="event.stopPropagation();Bookmarks.toggleStar(' + b.id + ',' + (!b.starred) + ')">' + (b.starred ? '⭐' : '☆') + '</span>' +
            '</div>' +
            '<a href="' + b.url + '" target="_blank" class="bookmark-title">' + App.esc(b.title) + '</a>' +
            desc +
            '<div class="bookmark-tags">' +
            (b.tags || '').split(',').filter(Boolean).map(t => '<span class="tag" onclick="event.stopPropagation();Bookmarks.filterByTag(\'' + App.esc(t.trim()) + '\')">' + App.esc(t.trim()) + '</span>').join('') +
            '</div>' +
            '<div class="bookmark-actions">' +
            '<button class="btn btn-sm btn-ghost" onclick="Bookmarks.showEdit(' + b.id + ')">✏️</button>' +
            '<button class="btn btn-sm btn-danger" onclick="Bookmarks.delete(' + b.id + ')">🗑</button>' +
            '</div>' +
            '</div>';
    },
    init() {},
    filterByTag(tag) {
        this.filterTag = tag;
        App.renderPage();
    },
    showAdd() {
        document.getElementById('bmModalTitle').textContent = 'Add Bookmark';
        document.getElementById('bmEditId').value = '';
        document.getElementById('bmUrl').value = '';
        document.getElementById('bmTitle').value = '';
        document.getElementById('bmDesc').value = '';
        document.getElementById('bmTags').value = '';
        document.getElementById('bmIcon').value = '';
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
        document.getElementById('bmIcon').value = b.icon || '';
        document.getElementById('bmModal').classList.add('active');
    },
    async save() {
        const id = document.getElementById('bmEditId').value;
        const body = {
            url: document.getElementById('bmUrl').value,
            title: document.getElementById('bmTitle').value,
            description: document.getElementById('bmDesc').value,
            tags: document.getElementById('bmTags').value,
            icon: document.getElementById('bmIcon').value,
        };
        if (id) await api(`/api/bookmarks/${id}`, { method: 'PUT', body: JSON.stringify(body) });
        else await api('/api/bookmarks', { method: 'POST', body: JSON.stringify(body) });
        document.getElementById('bmModal').classList.remove('active');
        App.toast('Сохранено!');
        App.renderPage();
    },
    async delete(id) { if (!confirm('Удалить?')) return; await api('/api/bookmarks/' + id, { method: 'DELETE' }); App.renderPage(); },
    async toggleStar(id, val) { await api('/api/bookmarks/' + id, { method: 'PUT', body: JSON.stringify({ starred: val }) }); App.renderPage(); },
    _searchTimer: null,
    async doSearch() {
        clearTimeout(this._searchTimer);
        this._searchTimer = setTimeout(async () => {
            const q = document.getElementById('bmSearch').value.trim();
            if (q.length < 2) { App.renderPage(); return; }
            const data = await api('/api/bookmarks?q=' + encodeURIComponent(q));
            const bms = data ? data.bookmarks : [];
            const content = document.getElementById('pageContent');
            content.innerHTML = '<div style="margin-bottom:16px">🔍 Результаты поиска "' + App.esc(q) + '" (' + bms.length + ')</div><div class="bookmarks-grid">' + bms.map(b => Bookmarks.renderCard(b)).join('') + '</div>';
        }, 300);
    }
};


// --- Tasks (Kanban) ---
const Tasks = {
    columns: ['todo', 'doing', 'done'],
    colLabels: { todo: '📋 К выполнению', doing: '🔨 В процессе', done: '✅ Готово' },
    sortBy: 'priority',
    async render() {
        const board = await api('/api/tasks');
        return '<div style="display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap;align-items:center">' +
            '<button class="btn" onclick="Tasks.showAdd()">✅ Новая задача</button>' +
            '<select id="taskSort" onchange="Tasks.changeSort()" style="width:auto">' +
            '<option value="priority" ' + (this.sortBy === 'priority' ? 'selected' : '') + '>По приоритету</option>' +
            '<option value="due_date" ' + (this.sortBy === 'due_date' ? 'selected' : '') + '>По сроку</option>' +
            '<option value="created" ' + (this.sortBy === 'created' ? 'selected' : '') + '>По созданию</option>' +
            '</select>' +
            '<div style="margin-left:auto;display:flex;gap:16px">' +
            '<span style="font-size:13px;color:var(--dim)">📋 ' + (board ? board.todo : []).length + '</span>' +
            '<span style="font-size:13px;color:var(--dim)">🔨 ' + (board ? board.doing : []).length + '</span>' +
            '<span style="font-size:13px;color:var(--dim)">✅ ' + (board ? board.done : []).length + '</span>' +
            '</div>' +
            '</div>' +
            '<div class="kanban">' +
            this.columns.map(col => {
                let tasks = board ? board[col] : [];
                if (this.sortBy === 'due_date') tasks.sort((a,b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'));
                else if (this.sortBy === 'created') tasks.sort((a,b) => b.created_at - a.created_at);
                else if (this.sortBy === 'priority') tasks.sort((a,b) => (b.priority || 0) - (a.priority || 0));
                
                return '<div class="kanban-col" ondragover="event.preventDefault()" ondrop="Tasks.handleDrop(event,\'' + col + '\')">' +
                    '<div class="kanban-col-title">' +
                    '<span>' + this.colLabels[col] + '</span>' +
                    '<span class="kanban-count">' + tasks.length + '</span>' +
                    '</div>' +
                    '<div class="kanban-cards">' +
                    tasks.map(t => Tasks.renderCard(t)).join('') +
                    '</div>' +
                    '</div>';
            }).join('') +
        '</div>' +
        '<div class="modal" id="taskModal" onclick="if(event.target===this)this.classList.remove(\'active\')">' +
        '<div class="modal-box">' +
        '<h2 id="taskModalTitle">Новая задача</h2>' +
        '<input type="hidden" id="taskEditId">' +
        '<div class="form-group"><label>Название</label><input type="text" id="taskTitle" placeholder="Название задачи"></div>' +
        '<div class="form-group"><label>Описание</label><textarea id="taskDesc" placeholder="Описание (необязательно)" style="min-height:80px"></textarea></div>' +
        '<div class="form-row">' +
        '<div class="form-group" style="flex:1"><label>Колонка</label>' +
        '<select id="taskCol">' + this.columns.map(c => '<option value="' + c + '">' + this.colLabels[c] + '</option>').join('') + '</select>' +
        '</div>' +
        '<div class="form-group" style="flex:1"><label>Приоритет</label>' +
        '<select id="taskPriority">' +
        '<option value="0">Нет</option>' +
        '<option value="3">🔴 Высокий</option>' +
        '<option value="2">🟡 Средний</option>' +
        '<option value="1">🟢 Низкий</option>' +
        '</select>' +
        '</div>' +
        '</div>' +
        '<div class="form-group"><label>Срок</label><input type="text" id="taskDue" placeholder="2026-04-01"></div>' +
        '<div class="form-group"><label>Цвет</label>' +
        '<div class="color-picker">' +
        ['#f87171','#fbbf24','#4ade80','#60a5fa','#7c5cfc','#f472b6','#fff','transparent'].map((c, i) =>
            '<div class="color-option ' + (c === 'transparent' ? 'no-color' : '') + '" style="background:' + c + '" onclick="Tasks.selectColor(\'' + c + '\', this)" ' + (i === 7 ? 'title="Без цвета"' : '') + '></div>'
        ).join('') +
        '</div>' +
        '<input type="hidden" id="taskColor" value="">' +
        '</div>' +
        '<div class="modal-actions">' +
        '<button class="btn btn-danger" id="taskDeleteBtn" style="display:none;margin-right:auto" onclick="Tasks.delete()">Удалить</button>' +
        '<button class="btn btn-ghost" onclick="document.getElementById(\'taskModal\').classList.remove(\'active\')">Отмена</button>' +
        '<button class="btn" onclick="Tasks.save()">Сохранить</button>' +
        '</div>' +
        '</div>' +
        '</div>';
    },
    renderCard(t) {
        const priorityIcon = t.priority === 3 ? '🔴' : t.priority === 2 ? '🟡' : t.priority === 1 ? '🟢' : '';
        const dueClass = t.due_date ? Tasks.getDueClass(t.due_date) : '';
        return '<div class="kanban-card" draggable="true" ondragstart="Tasks.dragStart(event,' + t.id + ')" onclick="Tasks.showEdit(' + t.id + ')">' +
            (t.color ? '<div class="kanban-card-color" style="background:' + t.color + '"></div>' : '') +
            '<div class="kanban-card-header">' +
            '<div class="kanban-card-title">' + App.esc(t.title) + '</div>' +
            (priorityIcon ? '<span class="priority-badge">' + priorityIcon + '</span>' : '') +
            '</div>' +
            (t.description ? '<div class="kanban-card-desc">' + App.esc(t.description.substring(0, 80)) + '</div>' : '') +
            '<div class="kanban-card-meta">' +
            (t.due_date ? '<span class="due-badge ' + dueClass + '">📅 ' + t.due_date + '</span>' : '') +
            '</div>' +
            '</div>';
    },
    getDueClass(date) {
        if (!date) return '';
        const due = new Date(date);
        const now = new Date();
        const diff = (due - now) / (1000*60*60*24);
        if (diff < 0) return 'overdue';
        if (diff < 2) return 'soon';
        return '';
    },
    init() {},
    changeSort() {
        this.sortBy = document.getElementById('taskSort').value;
        App.renderPage();
    },
    _dragId: null,
    dragStart(e, id) { this._dragId = id; e.dataTransfer.effectAllowed = 'move'; },
    async handleDrop(e, col) {
        e.preventDefault();
        if (!this._dragId) return;
        await api(`/api/tasks/${this._dragId}`, { method: 'PUT', body: JSON.stringify({ column: col }) });
        this._dragId = null;
        App.renderPage();
    },
    selectColor(c, el) {
        document.getElementById('taskColor').value = c;
        document.querySelectorAll('.color-option').forEach(o => o.classList.remove('selected'));
        el.classList.add('selected');
    },
    showAdd() {
        document.getElementById('taskModalTitle').textContent = 'New Task';
        document.getElementById('taskEditId').value = '';
        document.getElementById('taskTitle').value = '';
        document.getElementById('taskDesc').value = '';
        document.getElementById('taskCol').value = 'todo';
        document.getElementById('taskPriority').value = '0';
        document.getElementById('taskDue').value = '';
        document.getElementById('taskColor').value = '';
        document.getElementById('taskDeleteBtn').style.display = 'none';
        document.querySelectorAll('.color-option').forEach(o => o.classList.remove('selected'));
        document.getElementById('taskModal').classList.add('active');
    },
    async showEdit(id) {
        const board = await api('/api/tasks');
        let task = null;
        for (const col of Object.values(board)) {
            const found = col.find(t => t.id === id);
            if (found) { task = found; break; }
        }
        if (!task) return;
        
        document.getElementById('taskModalTitle').textContent = 'Edit Task';
        document.getElementById('taskEditId').value = id;
        document.getElementById('taskTitle').value = task.title;
        document.getElementById('taskDesc').value = task.description || '';
        document.getElementById('taskCol').value = task.column;
        document.getElementById('taskPriority').value = task.priority || 0;
        document.getElementById('taskDue').value = task.due_date || '';
        document.getElementById('taskColor').value = task.color || '';
        document.getElementById('taskDeleteBtn').style.display = 'inline-block';
        
        document.querySelectorAll('.color-option').forEach(o => {
            const c = o.style.background;
            o.classList.toggle('selected', c === task.color || (c === 'rgba(0,0,0,0)' && !task.color));
        });
        
        document.getElementById('taskModal').classList.add('active');
    },
    async save() {
        const id = document.getElementById('taskEditId').value;
        const body = {
            title: document.getElementById('taskTitle').value,
            description: document.getElementById('taskDesc').value,
            column: document.getElementById('taskCol').value,
            priority: parseInt(document.getElementById('taskPriority').value),
            due_date: document.getElementById('taskDue').value,
            color: document.getElementById('taskColor').value,
        };
        if (id) await api(`/api/tasks/${id}`, { method: 'PUT', body: JSON.stringify(body) });
        else await api('/api/tasks', { method: 'POST', body: JSON.stringify(body) });
        document.getElementById('taskModal').classList.remove('active');
        App.toast(id ? 'Updated!' : 'Task created!');
        App.renderPage();
    },
    async delete() {
        const id = document.getElementById('taskEditId').value;
        if (!id || !confirm('Delete this task?')) return;
        await api(`/api/tasks/${id}`, { method: 'DELETE' });
        document.getElementById('taskModal').classList.remove('active');
        App.toast('Deleted');
        App.renderPage();
    }
};


// --- Init ---
document.addEventListener('DOMContentLoaded', () => App.init());
