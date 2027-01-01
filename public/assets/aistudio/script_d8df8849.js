// ==================== CONFIGURAÇÃO SUPABASE ====================
const SUPABASE_URL = 'https://bhymkxsgrghhpqgzqrni.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJoeW1reHNncmdoaHBxZ3pxcm5pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYwMzEyOTYsImV4cCI6MjA5MTYwNzI5Nn0.GuY32wg63pzCz5aZtGUJBXcb9zicwhsJSzH-czX3Ly4';
let supabaseClient = null;
if (typeof supabase !== 'undefined') {
    supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
} else {
    console.error('Supabase não carregou.');
}

// ==================== AUTENTICAÇÃO ====================
let currentUser = null;
let listenersInitialized = false;

const authContainer = document.getElementById('auth-container');
const appContent = document.getElementById('app-content');
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const tabLogin = document.getElementById('tab-login');
const tabSignup = document.getElementById('tab-signup');
const btnLogout = document.getElementById('btn-logout');
const userEmailDisplay = document.getElementById('user-email-display');

function garantirSupabase() {
    if (!supabaseClient) {
        throw new Error('Cliente Supabase não foi inicializado. Verifique sua conexão e recarregue a página.');
    }
}

function mostrarTelaAuth() {
    if (authContainer) authContainer.style.display = 'flex';
    if (appContent) appContent.style.display = 'none';
}

function mostrarTelaApp(user) {
    currentUser = user;
    if (authContainer) authContainer.style.display = 'none';
    if (appContent) appContent.style.display = 'block';
    if (userEmailDisplay) userEmailDisplay.textContent = user?.email || '';
}

function fecharSidebarMobile() {
    DomUtils.get('sidebar')?.classList.remove('open');
    DomUtils.get('sidebar-backdrop')?.classList.remove('open');
    DomUtils.get('btn-menu-toggle')?.setAttribute('aria-expanded', 'false');
}

if (tabLogin && tabSignup) {
    tabLogin.addEventListener('click', () => {
        tabLogin.classList.add('active');
        tabLogin.setAttribute('aria-selected', 'true');
        tabSignup.classList.remove('active');
        tabSignup.setAttribute('aria-selected', 'false');
        loginForm?.classList.add('active');
        signupForm?.classList.remove('active');
        DomUtils.setText('login-error', '');
    });
    tabSignup.addEventListener('click', () => {
        tabSignup.classList.add('active');
        tabSignup.setAttribute('aria-selected', 'true');
        tabLogin.classList.remove('active');
        tabLogin.setAttribute('aria-selected', 'false');
        signupForm?.classList.add('active');
        loginForm?.classList.remove('active');
        DomUtils.setText('signup-error', '');
    });
}

if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = DomUtils.getValue('login-email').trim();
        const password = DomUtils.getValue('login-password');
        const errorEl = DomUtils.get('login-error');
        errorEl.textContent = '';
        if (!email || !password) {
            errorEl.textContent = 'Preencha todos os campos.';
            return;
        }
        try {
            garantirSupabase();
            LoadingUtils.show('Autenticando…');
            const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
            if (error) throw error;
            mostrarTelaApp(data.user);
            await inicializarApp();
        } catch (error) {
            errorEl.textContent = error.message || 'Falha no login.';
        } finally {
            LoadingUtils.hide();
        }
    });
}

if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = DomUtils.getValue('signup-email').trim();
        const password = DomUtils.getValue('signup-password');
        const confirm = DomUtils.getValue('signup-password-confirm');
        const errorEl = DomUtils.get('signup-error');
        errorEl.textContent = '';
        if (!email || !password || !confirm) {
            errorEl.textContent = 'Preencha todos os campos.';
            return;
        }
        if (password !== confirm) {
            errorEl.textContent = 'As senhas não coincidem.';
            return;
        }
        if (password.length < 6) {
            errorEl.textContent = 'A senha deve ter no mínimo 6 caracteres.';
            return;
        }
        try {
            garantirSupabase();
            LoadingUtils.show('Criando conta…');
            const { data, error } = await supabaseClient.auth.signUp({ email, password });
            if (error) throw error;
            if (data.user && !data.session) {
                AlertUtils.show('Conta criada! Verifique seu e-mail para confirmar.', 'success');
                tabLogin?.click();
            } else {
                mostrarTelaApp(data.user);
                await inicializarApp();
                AlertUtils.show('Conta criada com sucesso!', 'success');
            }
        } catch (error) {
            errorEl.textContent = error.message || 'Erro ao criar conta.';
        } finally {
            LoadingUtils.hide();
        }
    });
}

if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
        if (!await ConfirmModal.show('Deseja realmente sair da sua conta?')) return;
        try {
            garantirSupabase();
            await supabaseClient.auth.signOut();
        } catch (err) {
            console.error('Erro ao sair:', err);
        }
        currentUser = null;
        pendingAgendaId = null;
        fecharSidebarMobile();
        mostrarTelaAuth();
        DomUtils.setValue('login-email', '');
        DomUtils.setValue('login-password', '');
        DomUtils.setValue('signup-email', '');
        DomUtils.setValue('signup-password', '');
        DomUtils.setValue('signup-password-confirm', '');
        tabLogin?.click();
    });
}

async function checkSession() {
    if (!supabaseClient) {
        mostrarTelaAuth();
        DomUtils.setText('login-error', 'Não foi possível conectar ao servidor. Recarregue a página.');
        return;
    }
    try {
        const { data: { session }, error } = await supabaseClient.auth.getSession();
        if (error) throw error;
        if (session?.user) {
            mostrarTelaApp(session.user);
            await inicializarApp();
        } else {
            mostrarTelaAuth();
        }
    } catch (error) {
        console.error('Erro ao verificar sessão:', error);
        mostrarTelaAuth();
    }
}

// ==================== UTILITÁRIOS ====================
const DomUtils = {
    get: (id) => document.getElementById(id),
    setHtml: (id, html) => { const el = DomUtils.get(id); if (el) el.innerHTML = html; },
    setText: (id, text) => { const el = DomUtils.get(id); if (el) el.textContent = text; },
    setValue: (id, value) => { const el = DomUtils.get(id); if (el) el.value = value ?? ''; },
    getValue: (id) => DomUtils.get(id)?.value ?? '',
    setDisplay: (id, display) => { const el = DomUtils.get(id); if (el) el.style.display = display; },
    clearForm: (formId) => {
        const form = DomUtils.get(formId);
        if (!form) return;
        form.reset();
        form.querySelectorAll('input[type="hidden"]').forEach((input) => { input.value = ''; });
    },
    setReadOnly: (id, readonly) => { const el = DomUtils.get(id); if (el) el.readOnly = readonly; },
    setDisabled: (id, disabled) => { const el = DomUtils.get(id); if (el) el.disabled = disabled; }
};

function getLocalDateString(date = new Date()) {
    const dt = date instanceof Date ? date : new Date(date);
    if (isNaN(dt.getTime())) return '';
    const ano = dt.getFullYear();
    const mes = String(dt.getMonth() + 1).padStart(2, '0');
    const dia = String(dt.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
}

function getLocalTimeString(date = new Date()) {
    const dt = date instanceof Date ? date : new Date(date);
    if (isNaN(dt.getTime())) return '';
    const hora = String(dt.getHours()).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    return `${hora}:${min}`;
}

function getLocalYearMonth(date = new Date()) {
    const dt = date instanceof Date ? date : new Date(date);
    if (isNaN(dt.getTime())) return '';
    const ano = dt.getFullYear();
    const mes = String(dt.getMonth() + 1).padStart(2, '0');
    return `${ano}-${mes}`;
}

const DateUtils = {
    formatDate: (date) => {
        if (!date) return '-';
        if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
            const [ano, mes, dia] = date.split('-');
            return `${dia}/${mes}/${ano}`;
        }
        const dt = new Date(date);
        return isNaN(dt.getTime()) ? '-' : dt.toLocaleDateString('pt-BR');
    },
    formatDateTime: (date) => {
        if (!date) return '-';
        const dt = new Date(date);
        return isNaN(dt.getTime()) ? '-' : `${dt.toLocaleDateString('pt-BR')} ${dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    },
    toLocalDateInput: (date) => getLocalDateString(date),
    toLocalTimeInput: (date) => getLocalTimeString(date),
    toLocalYearMonth: (date) => getLocalYearMonth(date),
    getLocalDayRangeISO: (dateStr) => {
        if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
        const [ano, mes, dia] = dateStr.split('-').map(Number);
        const start = new Date(ano, mes - 1, dia, 0, 0, 0, 0);
        const end = new Date(ano, mes - 1, dia, 23, 59, 59, 999);
        return { startISO: start.toISOString(), endISO: end.toISOString() };
    },
    nowDate: () => getLocalDateString()
};

function roundMoney(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
}

const MoneyUtils = {
    format: (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value) || 0),
    parse: (value) => {
        const parsed = parseFloat(value);
        return Number.isFinite(parsed) ? roundMoney(parsed) : 0;
    },
    round: roundMoney
};

function sanitizeSearchFilter(term) {
    return String(term || '').replace(/[,()%*\\]/g, ' ').trim();
}

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[&<>"']/g, (m) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[m]);
}

const ErrorHandler = {
    handle: (context, error) => {
        console.error(`Erro em ${context}:`, error);
        AlertUtils.show(`Erro em ${context}: ${error?.message || error}`, 'error');
    }
};

const AlertUtils = {
    show: (message, type = 'info') => {
        const container = DomUtils.get('alert-container');
        if (!container) return;
        const alertDiv = document.createElement('div');
        const allowedTypes = ['success', 'error', 'warning', 'info'];
        const safeType = allowedTypes.includes(type) ? type : 'info';
        alertDiv.className = `alert alert-${safeType}`;
        const iconMap = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };
        const iconEl = document.createElement('i');
        iconEl.className = `fas ${iconMap[safeType]}`;
        const textEl = document.createElement('span');
        textEl.textContent = String(message ?? '');
        alertDiv.appendChild(iconEl);
        alertDiv.appendChild(textEl);
        container.appendChild(alertDiv);
        setTimeout(() => alertDiv.remove(), 4500);
    }
};

const LoadingUtils = {
    show: (message = 'Carregando…') => {
        let overlay = DomUtils.get('loading-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'loading-overlay';
            const box = document.createElement('div');
            box.className = 'loading-box';
            const icon = document.createElement('i');
            icon.className = 'fas fa-spinner fa-pulse';
            const span = document.createElement('span');
            span.id = 'loading-message';
            box.appendChild(icon);
            box.appendChild(span);
            overlay.appendChild(box);
            document.body.appendChild(overlay);
        }
        const msgSpan = overlay.querySelector('#loading-message');
        if (msgSpan) msgSpan.textContent = message;
        overlay.style.display = 'flex';
    },
    hide: () => {
        const overlay = DomUtils.get('loading-overlay');
        if (overlay) overlay.style.display = 'none';
    }
};

const ConfirmModal = {
    _modal: null,
    _resolve: null,
    init: () => {
        if (ConfirmModal._modal) return;
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.innerHTML = `<div class="modal-content confirm-modal">
            <h3>Confirmar ação</h3>
            <p id="confirm-message"></p>
            <div class="modal-actions">
                <button type="button" class="btn btn-secondary btn-sm" id="confirm-cancel">Cancelar</button>
                <button type="button" class="btn btn-primary btn-sm" id="confirm-ok">Confirmar</button>
            </div>
        </div>`;
        document.body.appendChild(modal);
        ConfirmModal._modal = modal;
        modal.querySelector('#confirm-cancel').addEventListener('click', () => ConfirmModal._handle(false));
        modal.querySelector('#confirm-ok').addEventListener('click', () => ConfirmModal._handle(true));
        modal.addEventListener('click', (e) => { if (e.target === modal) ConfirmModal._handle(false); });
    },
    show: (message) => {
        ConfirmModal.init();
        return new Promise((resolve) => {
            ConfirmModal._resolve = resolve;
            const msgEl = ConfirmModal._modal.querySelector('#confirm-message');
            if (msgEl) msgEl.textContent = message;
            ConfirmModal._modal.style.display = 'block';
        });
    },
    _handle: (result) => {
        ConfirmModal._modal.style.display = 'none';
        if (ConfirmModal._resolve) {
            const resolve = ConfirmModal._resolve;
            ConfirmModal._resolve = null;
            resolve(result);
        }
    }
};

// ==================== ESTADO GLOBAL ====================
const AppState = {
    servicos: [],
    servicosAll: [],
    agenda: [],
    agendaProximos: [],
    caixa: [],
    caixaAll: [],
    vendasPiercingAll: [],
    materiais: [],
    usosMateriais: [],
    config: { repasseEstudio: 30 },
    chartFaturamento: null,
    chartTipos: null,
    piercingChart: null,
    paginacao: {
        caixa: { pagina: 1, itensPorPagina: 10, total: 0 },
        servicos: { pagina: 1, itensPorPagina: 10, total: 0 },
        agenda: { pagina: 1, itensPorPagina: 10, total: 0 },
        usosMateriais: { pagina: 1, itensPorPagina: 10, total: 0 }
    },
    filtrosCaixa: { dataInicio: '', dataFim: '' },
    filtrosUsosMateriais: { materialId: '', dataInicio: '', dataFim: '' }
};

function atualizarLabelsRepasse() {
    const percEstudio = AppState.config.repasseEstudio;
    const percRepasse = 100 - percEstudio;
    DomUtils.setText('repasse-label-dashboard', String(percRepasse));
    DomUtils.setText('repasse-label-relatorios', String(percRepasse));
    DomUtils.setText('repasse-label-servicos', String(percEstudio));
    DomUtils.setValue('config-repasse-estudio', String(percEstudio));
    ServicosModule.calcularRepasse();
}

// ==================== MÓDULO DE DADOS ====================
const DataService = {
    async fetchTable(table, orderBy = null, ascending = true, limit = null, offset = 0, filters = {}) {
        garantirSupabase();
        let query = supabaseClient.from(table).select('*', { count: 'exact' });
        Object.entries(filters).forEach(([key, value]) => {
            if (value !== null && value !== undefined && value !== '') {
                if (key === 'descricao') query = query.ilike('descricao', `%${value}%`);
                else query = query.eq(key, value);
            }
        });
        if (orderBy) query = query.order(orderBy, { ascending });
        if (limit) query = query.range(offset, offset + limit - 1);
        const { data, error, count } = await query;
        if (error) throw error;
        return { data: data || [], count: count ?? 0 };
    },
    async fetchAllBatched(table, select = '*', orders = [], configureQuery = null) {
        garantirSupabase();
        const batchSize = 1000;
        let offset = 0;
        let allRows = [];
        while (true) {
            let query = supabaseClient.from(table).select(select);
            if (configureQuery) query = configureQuery(query);
            orders.forEach(({ column, ascending = true }) => {
                query = query.order(column, { ascending });
            });
            query = query.range(offset, offset + batchSize - 1);
            const { data, error } = await query;
            if (error) throw error;
            const rows = data || [];
            allRows = allRows.concat(rows);
            if (rows.length < batchSize) break;
            offset += batchSize;
        }
        return allRows;
    },
    async fetchAll(table, orderBy = null, ascending = true) {
        const orders = orderBy ? [{ column: orderBy, ascending }] : [];
        return this.fetchAllBatched(table, '*', orders);
    },
    async saveRecord(table, record, id = null) {
        garantirSupabase();
        const query = id
            ? supabaseClient.from(table).update(record).eq('id', id)
            : supabaseClient.from(table).insert([record]);
        const { data, error } = await query;
        if (error) throw new Error(`Falha ao salvar em ${table}: ${error.message || error}`);
        return data;
    },
    async deleteRecord(table, id) {
        garantirSupabase();
        const { error } = await supabaseClient.from(table).delete().eq('id', id);
        if (error) throw error;
    },
    async fetchCaixaCompletoParaResumo() {
        try {
            return await this.fetchAllBatched(
                'caixa',
                'id, data, entradas, saidas, saldo_final',
                [{ column: 'data', ascending: false }, { column: 'id', ascending: false }],
                (query) => {
                    let q = query;
                    if (AppState.filtrosCaixa.dataInicio) q = q.gte('data', AppState.filtrosCaixa.dataInicio);
                    if (AppState.filtrosCaixa.dataFim) q = q.lte('data', AppState.filtrosCaixa.dataFim);
                    return q;
                }
            );
        } catch (e) {
            console.error('Erro ao buscar resumo mensal:', e);
            return [];
        }
    },
    async loadCaixa(pagina = 1, itensPorPagina = 10, searchTerm = '') {
        try {
            garantirSupabase();
            const offset = (pagina - 1) * itensPorPagina;
            let query = supabaseClient.from('caixa').select('*', { count: 'exact' });
            if (AppState.filtrosCaixa.dataInicio) query = query.gte('data', AppState.filtrosCaixa.dataInicio);
            if (AppState.filtrosCaixa.dataFim) query = query.lte('data', AppState.filtrosCaixa.dataFim);
            if (searchTerm) query = query.ilike('descricao', `%${searchTerm}%`);
            query = query
                .order('data', { ascending: false })
                .order('id', { ascending: false })
                .range(offset, offset + itensPorPagina - 1);
            const { data, error, count } = await query;
            if (error) throw error;
            AppState.caixa = data || [];
            AppState.paginacao.caixa.total = count ?? 0;
            AppState.paginacao.caixa.pagina = pagina;
            Renderer.renderCaixa(AppState.caixa);
            Renderer.renderPaginacao('caixa', count ?? 0, pagina, itensPorPagina, (novaPagina) => {
                DataService.loadCaixa(novaPagina, itensPorPagina, DomUtils.getValue('search-caixa'));
            });
            this.fetchCaixaCompletoParaResumo().then((dadosCompletos) => {
                Renderer.renderCaixaResumoMensal(dadosCompletos);
            });
        } catch (e) {
            ErrorHandler.handle('carregar caixa', e);
        }
    },
    async loadServicos(pagina = 1, itensPorPagina = 10) {
        try {
            garantirSupabase();
            const offset = (pagina - 1) * itensPorPagina;
            const tatuador = DomUtils.getValue('filtro-tatuador-servico');
            const tipo = DomUtils.getValue('filtro-tipo-servico');
            const pagamento = DomUtils.getValue('filtro-pagamento');
            const data = DomUtils.getValue('filtro-data-servico');
            const search = sanitizeSearchFilter(DomUtils.getValue('search-servicos'));
            let query = supabaseClient.from('servicos').select('*', { count: 'exact' });
            if (tatuador) query = query.eq('tatuador_nome', tatuador);
            if (tipo) query = query.eq('tipo', tipo);
            if (pagamento) {
                const safePag = sanitizeSearchFilter(pagamento);
                if (safePag) query = query.or(`forma_pagamento_1.eq.${safePag},forma_pagamento_2.eq.${safePag}`);
            }
            if (data) query = query.eq('data', data);
            if (search) query = query.or(`cliente.ilike.%${search}%,descricao.ilike.%${search}%`);
            query = query
                .order('data', { ascending: false })
                .order('id', { ascending: false })
                .range(offset, offset + itensPorPagina - 1);
            const { data: servicos, error, count } = await query;
            if (error) throw error;
            AppState.servicos = servicos || [];
            AppState.paginacao.servicos.total = count ?? 0;
            AppState.paginacao.servicos.pagina = pagina;
            Renderer.renderServicos(AppState.servicos);
            Renderer.renderPaginacao('servicos', count ?? 0, pagina, itensPorPagina, (novaPagina) => DataService.loadServicos(novaPagina, itensPorPagina));
        } catch (e) {
            ErrorHandler.handle('carregar serviços', e);
        }
    },
    async loadAgenda(pagina = 1, itensPorPagina = 10) {
        try {
            garantirSupabase();
            const offset = (pagina - 1) * itensPorPagina;
            const tatuador = DomUtils.getValue('filtro-tatuador-agenda');
            const status = DomUtils.getValue('filtro-status-agenda');
            const data = DomUtils.getValue('filtro-data-agenda');
            let query = supabaseClient.from('agenda').select('*', { count: 'exact' });
            if (tatuador) query = query.eq('tatuador_nome', tatuador);
            if (status) query = query.eq('status', status);
            if (data) {
                const range = DateUtils.getLocalDayRangeISO(data);
                if (range) query = query.gte('data_hora', range.startISO).lte('data_hora', range.endISO);
            }
            query = query
                .order('data_hora', { ascending: false })
                .order('id', { ascending: false })
                .range(offset, offset + itensPorPagina - 1);
            const { data: agenda, error, count } = await query;
            if (error) throw error;
            AppState.agenda = agenda || [];
            AppState.paginacao.agenda.total = count ?? 0;
            AppState.paginacao.agenda.pagina = pagina;
            Renderer.renderAgenda(AppState.agenda);
            Renderer.renderPaginacao('agenda', count ?? 0, pagina, itensPorPagina, (novaPagina) => DataService.loadAgenda(novaPagina, itensPorPagina));
        } catch (e) {
            ErrorHandler.handle('carregar agenda', e);
        }
    },
    async loadAgendaProximos() {
        try {
            garantirSupabase();
            const { data, error } = await supabaseClient
                .from('agenda')
                .select('*')
                .gte('data_hora', new Date().toISOString())
                .not('status', 'in', '("Cancelado","Concluído")')
                .order('data_hora', { ascending: true })
                .limit(5);
            if (error) throw error;
            AppState.agendaProximos = data || [];
        } catch (e) {
            console.error('Erro ao carregar próximos agendamentos:', e);
            AppState.agendaProximos = [];
        }
    },
    async loadAllServicos() {
        try {
            AppState.servicosAll = await this.fetchAllBatched(
                'servicos',
                '*',
                [{ column: 'data', ascending: false }, { column: 'id', ascending: false }]
            );
        } catch (e) {
            ErrorHandler.handle('loadAllServicos', e);
        }
    },
    async loadAllCaixa() {
        try {
            AppState.caixaAll = await this.fetchAllBatched(
                'caixa',
                '*',
                [{ column: 'data', ascending: false }, { column: 'id', ascending: false }]
            );
        } catch (e) {
            ErrorHandler.handle('loadAllCaixa', e);
        }
    },
    async loadAllVendasPiercing() {
        try {
            AppState.vendasPiercingAll = await this.fetchAllBatched(
                'vendas_piercing',
                'data, quantidade, valor_total, piercing_id, piercing:piercings_estoque(nome, custo_unitario)',
                [{ column: 'data', ascending: false }, { column: 'id', ascending: false }]
            );
        } catch (e) {
            ErrorHandler.handle('loadAllVendasPiercing', e);
        }
    },
    async loadPiercings() {
        try {
            const { data } = await this.fetchTable('piercings_estoque', 'nome');
            Renderer.renderEstoquePiercing(data);
        } catch (e) {
            ErrorHandler.handle('loadPiercings', e);
        }
    },
    async loadVendasPiercing() {
        try {
            garantirSupabase();
            const { data, error } = await supabaseClient
                .from('vendas_piercing')
                .select('*, piercing:piercings_estoque(nome)')
                .order('data', { ascending: false })
                .order('id', { ascending: false })
                .limit(100);
            if (error) throw error;
            Renderer.renderVendasPiercing(data || []);
        } catch (e) {
            ErrorHandler.handle('loadVendasPiercing', e);
        }
    },
    async loadMateriais() {
        try {
            const { data } = await this.fetchTable('materiais_estoque', 'nome');
            AppState.materiais = data;
            Renderer.renderEstoqueMaterial(data);
        } catch (e) {
            ErrorHandler.handle('loadMateriais', e);
        }
    },
    async loadUsosMateriais(pagina = 1, itensPorPagina = 10) {
        try {
            garantirSupabase();
            const offset = (pagina - 1) * itensPorPagina;
            let query = supabaseClient
                .from('usos_materiais')
                .select('*, material:materiais_estoque(nome, valor_unitario)', { count: 'exact' });
            if (AppState.filtrosUsosMateriais.materialId) {
                query = query.eq('material_id', AppState.filtrosUsosMateriais.materialId);
            }
            if (AppState.filtrosUsosMateriais.dataInicio) {
                const rangeStart = DateUtils.getLocalDayRangeISO(AppState.filtrosUsosMateriais.dataInicio);
                if (rangeStart) query = query.gte('data', rangeStart.startISO);
            }
            if (AppState.filtrosUsosMateriais.dataFim) {
                const rangeEnd = DateUtils.getLocalDayRangeISO(AppState.filtrosUsosMateriais.dataFim);
                if (rangeEnd) query = query.lte('data', rangeEnd.endISO);
            }
            query = query
                .order('data', { ascending: false })
                .order('id', { ascending: false })
                .range(offset, offset + itensPorPagina - 1);
            const { data, error, count } = await query;
            if (error) throw error;
            AppState.usosMateriais = data || [];
            AppState.paginacao.usosMateriais.total = count ?? 0;
            AppState.paginacao.usosMateriais.pagina = pagina;
            Renderer.renderUsosMateriais(AppState.usosMateriais);
            Renderer.renderPaginacao('usos-materiais', count ?? 0, pagina, itensPorPagina, (novaPagina) => {
                DataService.loadUsosMateriais(novaPagina, itensPorPagina);
            });
        } catch (e) {
            ErrorHandler.handle('loadUsosMateriais', e);
        }
    }
};

// ==================== RENDERIZAÇÃO ====================
const Renderer = {
    _renderTable: (idTbody, linhasHtml, colspan = 10) => {
        const tbody = DomUtils.get(idTbody);
        if (tbody) tbody.innerHTML = linhasHtml || `<tr><td colspan="${colspan}" class="text-muted">Nenhum registro encontrado</td></tr>`;
    },
    renderPaginacao: (prefixo, total, paginaAtual, itensPorPagina, callback) => {
        const container = DomUtils.get(`${prefixo}-paginacao`);
        if (!container) return;
        const totalPaginas = Math.ceil(total / itensPorPagina);
        if (totalPaginas <= 1) { container.innerHTML = ''; return; }
        let html = `<div class="paginacao"><button type="button" ${paginaAtual === 1 ? 'disabled' : ''} data-pagina="${paginaAtual - 1}">&laquo;</button>`;
        for (let i = 1; i <= totalPaginas; i++) {
            html += `<button type="button" class="${i === paginaAtual ? 'active' : ''}" data-pagina="${i}">${i}</button>`;
        }
        html += `<button type="button" ${paginaAtual === totalPaginas ? 'disabled' : ''} data-pagina="${paginaAtual + 1}">&raquo;</button></div>`;
        container.innerHTML = html;
        container.querySelectorAll('button[data-pagina]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const np = parseInt(btn.dataset.pagina, 10);
                if (!isNaN(np) && np >= 1 && np <= totalPaginas && np !== paginaAtual) callback(np);
            });
        });
    },
    renderCaixa(data) {
        const linhas = data.map((item) => {
            const ent = MoneyUtils.parse(item.entradas);
            const sai = MoneyUtils.parse(item.saidas);
            const entText = ent > 0 ? `+ ${MoneyUtils.format(ent)}` : '—';
            const saiText = sai > 0 ? `− ${MoneyUtils.format(sai)}` : '—';
            const qtd = item.quantidade !== null && item.quantidade !== undefined && item.quantidade !== '' ? item.quantidade : '—';
            const un = item.unidade || '—';
            return `<tr>
                <td class="mono">${DateUtils.formatDate(item.data)}</td>
                <td class="col-num ${ent > 0 ? 'text-income' : 'text-muted'}">${entText}</td>
                <td class="col-num ${sai > 0 ? 'text-expense' : 'text-muted'}">${saiText}</td>
                <td class="col-num">${MoneyUtils.format(item.saldo_inicial)}</td>
                <td class="col-num">${MoneyUtils.format(item.saldo_final)}</td>
                <td class="col-num">${escapeHtml(qtd)}</td>
                <td>${escapeHtml(un)}</td>
                <td title="${escapeHtml(item.descricao)}" class="text-truncate">${escapeHtml(item.descricao) || '—'}</td>
                <td class="col-actions">
                    <button type="button" class="btn-icon" data-acao="editar-caixa" data-id="${item.id}" title="Editar" aria-label="Editar descrição"><i class="fas fa-edit"></i></button>
                    <button type="button" class="btn-icon" data-acao="excluir-caixa" data-id="${item.id}" title="Excluir" aria-label="Excluir lançamento"><i class="fas fa-trash-alt"></i></button>
                </td>
            </tr>`;
        }).join('');
        this._renderTable('caixa-tbody', data.length ? linhas : null, 9);
    },
    renderCaixaResumoMensal(dados) {
        const container = DomUtils.get('caixa-resumo-mensal');
        if (!container) return;
        if (!dados || dados.length === 0) { container.innerHTML = ''; return; }
        const meses = {};
        dados.forEach((item) => {
            if (!item.data || typeof item.data !== 'string') return;
            const mes = item.data.substring(0, 7);
            if (!meses[mes]) meses[mes] = { entradas: 0, saidas: 0, saldoFinal: null };
            meses[mes].entradas = roundMoney(meses[mes].entradas + MoneyUtils.parse(item.entradas));
            meses[mes].saidas = roundMoney(meses[mes].saidas + MoneyUtils.parse(item.saidas));
            if (meses[mes].saldoFinal === null) {
                meses[mes].saldoFinal = MoneyUtils.parse(item.saldo_final);
            }
        });
        const mesesOrdenados = Object.keys(meses).sort().reverse();
        let html = `<div class="summary-header"><h3>Resumo mensal</h3>`;
        if (AppState.filtrosCaixa.dataInicio || AppState.filtrosCaixa.dataFim) {
            html += `<span class="summary-filter-note">· filtro ativo</span>`;
        }
        html += `</div><div class="summary-grid">`;
        mesesOrdenados.forEach((mes) => {
            const [ano, mesNum] = mes.split('-');
            const nomeMes = new Date(Number(ano), Number(mesNum) - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
            const totais = meses[mes];
            html += `<div class="resumo-card">
                <div class="resumo-card-title">${escapeHtml(nomeMes)}</div>
                <div class="resumo-row"><span>Entradas</span><span class="text-income">${MoneyUtils.format(totais.entradas)}</span></div>
                <div class="resumo-row"><span>Saídas</span><span class="text-expense">${MoneyUtils.format(totais.saidas)}</span></div>
                <div class="resumo-row resumo-row-total"><span>Saldo final</span><span>${MoneyUtils.format(totais.saldoFinal ?? 0)}</span></div>
            </div>`;
        });
        html += `</div>`;
        container.innerHTML = html;
    },
    renderServicos(data) {
        let totalValor = 0;
        let totalEstudio = 0;
        let totalRepasse = 0;
        const linhas = data.map((s) => {
            const val = MoneyUtils.parse(s.valor_total);
            const perc = (s.tatuador_nome === 'Thalia') ? (s.porcentagem_estudio ?? AppState.config.repasseEstudio) : 100;
            const percEstudio = perc / 100;
            const estudio = roundMoney(s.tatuador_nome === 'Thalia' ? val * percEstudio : val);
            const repasse = roundMoney(s.tatuador_nome === 'Thalia' ? val - estudio : 0);
            totalValor = roundMoney(totalValor + val);
            totalEstudio = roundMoney(totalEstudio + estudio);
            totalRepasse = roundMoney(totalRepasse + repasse);
            const porcentagemExibida = s.tatuador_nome === 'Thalia' ? ` (${perc}%)` : '';

            let pagamentoStr = s.forma_pagamento_1 || '';
            if (s.forma_pagamento_2) pagamentoStr += ` + ${s.forma_pagamento_2}`;
            if (!pagamentoStr) pagamentoStr = '—';

            return `<tr>
                <td class="mono">${DateUtils.formatDate(s.data)}</td>
                <td>${escapeHtml(s.cliente)}</td>
                <td>${escapeHtml(s.tatuador_nome)}</td>
                <td>${escapeHtml(s.tipo)}</td>
                <td title="${escapeHtml(s.descricao)}" class="text-truncate">${escapeHtml(s.descricao) || '—'}</td>
                <td class="col-num">${MoneyUtils.format(val)}</td>
                <td class="col-num">${MoneyUtils.format(estudio)}${escapeHtml(porcentagemExibida)}</td>
                <td class="col-num repasse">${MoneyUtils.format(repasse)}</td>
                <td>${escapeHtml(pagamentoStr)}</td>
                <td class="col-actions">
                    <button type="button" class="btn-icon" data-acao="editar-servico" data-id="${s.id}" title="Editar" aria-label="Editar serviço"><i class="fas fa-edit"></i></button>
                    <button type="button" class="btn-icon" data-acao="comprovante-servico" data-id="${s.id}" title="Comprovante PDF" aria-label="Gerar comprovante PDF"><i class="fas fa-print"></i></button>
                    <button type="button" class="btn-icon" data-acao="excluir-servico" data-id="${s.id}" title="Excluir" aria-label="Excluir serviço"><i class="fas fa-trash-alt"></i></button>
                </td>
            </tr>`;
        }).join('');
        this._renderTable('servicos-tbody', data.length ? linhas : null, 10);
        DomUtils.setText('servicos-total-valor', MoneyUtils.format(totalValor));
        DomUtils.setText('servicos-total-estudio', MoneyUtils.format(totalEstudio));
        DomUtils.setText('servicos-total-repasse', MoneyUtils.format(totalRepasse));
    },
    renderAgenda(data) {
        const linhas = data.map((a) => {
            const statusClass = {
                'Agendado': 'status-warning',
                'Confirmado': 'status-info',
                'Concluído': 'status-success',
                'Cancelado': 'status-danger'
            }[a.status] || '';
            const ativo = a.status !== 'Concluído' && a.status !== 'Cancelado';
            const realizarBtn = ativo ? `<button type="button" class="btn-icon" data-acao="realizar-servico" data-id="${a.id}" title="Realizar serviço" aria-label="Realizar serviço"><i class="fas fa-check"></i></button>` : '';
            const reagendarBtn = ativo ? `<button type="button" class="btn-icon" data-acao="reagendar-agenda" data-id="${a.id}" title="Reagendar" aria-label="Reagendar"><i class="fas fa-calendar-plus"></i></button>` : '';
            const cancelarBtn = ativo ? `<button type="button" class="btn-icon" data-acao="cancelar-agenda" data-id="${a.id}" title="Cancelar" aria-label="Cancelar agendamento"><i class="fas fa-ban"></i></button>` : '';
            const dt = new Date(a.data_hora);
            const dataStr = !isNaN(dt.getTime()) ? dt.toLocaleDateString('pt-BR') : '—';
            const horaStr = !isNaN(dt.getTime()) ? dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—';
            return `<tr>
                <td class="mono">${dataStr}</td>
                <td class="mono">${horaStr}</td>
                <td>${escapeHtml(a.cliente)}</td>
                <td>${escapeHtml(a.tatuador_nome)}</td>
                <td>${escapeHtml(a.tipo_servico)}</td>
                <td><span class="status-text ${statusClass}">${escapeHtml(a.status)}</span></td>
                <td title="${escapeHtml(a.observacoes)}" class="text-truncate">${escapeHtml(a.observacoes) || '—'}</td>
                <td class="col-actions">${realizarBtn}${reagendarBtn}${cancelarBtn}
                    <button type="button" class="btn-icon" data-acao="editar-agenda" data-id="${a.id}" title="Editar" aria-label="Editar agendamento"><i class="fas fa-edit"></i></button>
                    <button type="button" class="btn-icon" data-acao="excluir-agenda" data-id="${a.id}" title="Excluir" aria-label="Excluir agendamento"><i class="fas fa-trash-alt"></i></button>
                </td>
            </tr>`;
        }).join('');
        this._renderTable('agenda-tbody', data.length ? linhas : null, 8);
    },
    renderEstoquePiercing(piercings) {
        const tbody = DomUtils.get('estoque-piercing-tbody');
        if (tbody) {
            tbody.innerHTML = piercings.length ? piercings.map((p) => `<tr>
                <td>${escapeHtml(p.nome)}</td>
                <td class="col-num">${escapeHtml(p.quantidade)}</td>
                <td class="col-num">${MoneyUtils.format(p.preco_venda)}</td>
                <td class="col-num">${MoneyUtils.format(p.custo_unitario || 0)}</td>
                <td class="col-actions">
                    <button type="button" class="btn-icon" data-acao="editar-piercing" data-id="${p.id}" title="Editar" aria-label="Editar piercing"><i class="fas fa-edit"></i></button>
                    <button type="button" class="btn-icon" data-acao="excluir-piercing" data-id="${p.id}" title="Excluir" aria-label="Excluir piercing"><i class="fas fa-trash-alt"></i></button>
                </td>
            </tr>`).join('') : '<tr><td colspan="5" class="text-muted">Nenhum piercing cadastrado</td></tr>';
        }
        const select = DomUtils.get('venda-piercing-id');
        if (select) {
            const currentVal = select.value;
            select.innerHTML = '<option value="">Selecione um piercing</option>' + piercings
                .filter((p) => p.quantidade > 0)
                .map((p) => `<option value="${escapeHtml(p.id)}" data-preco="${escapeHtml(p.preco_venda)}" data-custo="${escapeHtml(p.custo_unitario || 0)}">${escapeHtml(p.nome)} · ${MoneyUtils.format(p.preco_venda)} (${escapeHtml(p.quantidade)} un.)</option>`)
                .join('');
            if (currentVal && select.querySelector(`option[value="${CSS.escape(currentVal)}"]`)) {
                select.value = currentVal;
            }
        }
    },
    renderVendasPiercing(vendas) {
        const tbody = DomUtils.get('vendas-piercing-tbody');
        if (tbody) {
            tbody.innerHTML = vendas.length ? vendas.map((v) => `<tr>
                <td class="mono">${DateUtils.formatDate(v.data)}</td>
                <td>${escapeHtml(v.piercing?.nome || '?')}</td>
                <td class="col-num">${escapeHtml(v.quantidade)}</td>
                <td class="col-num">${MoneyUtils.format(v.valor_total)}</td>
                <td>${escapeHtml(v.cliente || '—')}</td>
            </tr>`).join('') : '<tr><td colspan="5" class="text-muted">Nenhuma venda registrada</td></tr>';
        }
    },
    renderEstoqueMaterial(materiais) {
        const tbody = DomUtils.get('estoque-material-tbody');
        if (tbody) {
            tbody.innerHTML = materiais.length ? materiais.map((m) => `<tr>
                <td>${escapeHtml(m.nome)}</td>
                <td class="col-num">${escapeHtml(m.quantidade)}</td>
                <td class="col-num">${MoneyUtils.format(m.valor_unitario)}</td>
                <td class="col-actions">
                    <button type="button" class="btn-icon" data-acao="editar-material" data-id="${m.id}" title="Editar" aria-label="Editar material"><i class="fas fa-edit"></i></button>
                    <button type="button" class="btn-icon" data-acao="excluir-material" data-id="${m.id}" title="Excluir" aria-label="Excluir material"><i class="fas fa-trash-alt"></i></button>
                </td>
            </tr>`).join('') : '<tr><td colspan="4" class="text-muted">Nenhum material cadastrado</td></tr>';
        }
        const select = DomUtils.get('uso-material-id');
        if (select) {
            const currentVal = select.value;
            select.innerHTML = '<option value="">Selecione um material</option>' + materiais
                .filter((m) => m.quantidade > 0)
                .map((m) => `<option value="${escapeHtml(m.id)}" data-custo="${escapeHtml(m.valor_unitario)}">${escapeHtml(m.nome)} · ${escapeHtml(m.quantidade)} un. (${MoneyUtils.format(m.valor_unitario)}/un)</option>`)
                .join('');
            if (currentVal && select.querySelector(`option[value="${CSS.escape(currentVal)}"]`)) {
                select.value = currentVal;
            }
            MateriaisModule.atualizarCustoUso();
        }
        const filtroSelect = DomUtils.get('filtro-uso-material');
        if (filtroSelect) {
            const currentFilter = AppState.filtrosUsosMateriais.materialId || filtroSelect.value;
            filtroSelect.innerHTML = '<option value="">Todos os materiais</option>' + materiais
                .map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.nome)}</option>`)
                .join('');
            if (currentFilter && filtroSelect.querySelector(`option[value="${CSS.escape(String(currentFilter))}"]`)) {
                filtroSelect.value = String(currentFilter);
            }
        }
    },
    renderUsosMateriais(usos) {
        const tbody = DomUtils.get('usos-materiais-tbody');
        if (!tbody) return;
        if (!usos || usos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-muted">Nenhum uso registrado</td></tr>';
            return;
        }
        tbody.innerHTML = usos.map((u) => {
            const custoTotal = roundMoney((Number(u.material?.valor_unitario) || 0) * (Number(u.quantidade) || 0));
            return `<tr>
                <td class="mono">${DateUtils.formatDateTime(u.data)}</td>
                <td>${escapeHtml(u.material?.nome || '?')}</td>
                <td class="col-num">${escapeHtml(u.quantidade)}</td>
                <td class="col-num">${MoneyUtils.format(custoTotal)}</td>
                <td title="${escapeHtml(u.observacao)}" class="text-truncate">${escapeHtml(u.observacao) || '—'}</td>
                <td class="col-actions">
                    <button type="button" class="btn-icon" data-acao="editar-uso-material" data-id="${u.id}" title="Editar" aria-label="Editar uso"><i class="fas fa-edit"></i></button>
                    <button type="button" class="btn-icon" data-acao="excluir-uso-material" data-id="${u.id}" title="Excluir" aria-label="Excluir uso"><i class="fas fa-trash-alt"></i></button>
                </td>
            </tr>`;
        }).join('');
    }
};

// ==================== DASHBOARD ====================
async function atualizarDashboard() {
    await Promise.all([
        DataService.loadAllServicos(),
        DataService.loadAllCaixa(),
        DataService.loadAgendaProximos()
    ]);

    const servicos = AppState.servicosAll;
    const caixa = AppState.caixaAll;

    const saldoAtual = caixa.length > 0 ? MoneyUtils.parse(caixa[0].saldo_final) : 0;
    const totalSaidas = roundMoney(caixa.reduce((s, i) => s + MoneyUtils.parse(i.saidas), 0));
    const servicosRealizados = servicos.length;
    const faturamentoBruto = roundMoney(servicos.reduce((s, sv) => s + MoneyUtils.parse(sv.valor_total), 0));
    const parteEstudio = roundMoney(servicos.reduce((s, sv) => {
        const valor = MoneyUtils.parse(sv.valor_total);
        const perc = (sv.tatuador_nome === 'Thalia') ? (sv.porcentagem_estudio ?? AppState.config.repasseEstudio) : 100;
        return s + (sv.tatuador_nome === 'Thalia' ? valor * (perc / 100) : valor);
    }, 0));
    const repasseThalia = roundMoney(servicos.reduce((s, sv) => {
        const valor = MoneyUtils.parse(sv.valor_total);
        if (sv.tatuador_nome !== 'Thalia') return s;
        const perc = sv.porcentagem_estudio ?? AppState.config.repasseEstudio;
        return s + valor * (1 - perc / 100);
    }, 0));

    DomUtils.setText('saldo-atual', MoneyUtils.format(saldoAtual));
    DomUtils.setText('faturamento-bruto', MoneyUtils.format(faturamentoBruto));
    DomUtils.setText('parte-estudio', MoneyUtils.format(parteEstudio));
    DomUtils.setText('repasse-thalia', MoneyUtils.format(repasseThalia));
    DomUtils.setText('total-saidas', MoneyUtils.format(totalSaidas));
    DomUtils.setText('servicos-realizados', String(servicosRealizados));

    const recentes = servicos.slice(0, 5);
    DomUtils.setHtml(
        'servicos-recentes',
        recentes.length
            ? `<ul>${recentes.map((s) => `<li><span>${escapeHtml(s.cliente)} · ${DateUtils.formatDate(s.data)}</span><strong>${MoneyUtils.format(s.valor_total)}</strong></li>`).join('')}</ul>`
            : '<p class="text-muted">Nenhum serviço registrado</p>'
    );

    const proximos = AppState.agendaProximos;
    DomUtils.setHtml(
        'proximos-agendamentos',
        proximos.length
            ? `<ul>${proximos.map((a) => `<li><span>${escapeHtml(a.cliente)} · ${escapeHtml(a.tatuador_nome)}</span><strong>${DateUtils.formatDateTime(a.data_hora)}</strong></li>`).join('')}</ul>`
            : '<p class="text-muted">Nenhum agendamento futuro</p>'
    );

    const canvasFaturamento = DomUtils.get('chart-faturamento');
    if (canvasFaturamento && typeof Chart !== 'undefined') {
        const ctx = canvasFaturamento.getContext('2d');
        const meses = [];
        const valores = [];
        const hoje = new Date();
        for (let i = 5; i >= 0; i--) {
            const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
            const anoMes = DateUtils.toLocalYearMonth(d);
            meses.push(d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }));
            const soma = servicos
                .filter((s) => s.data && typeof s.data === 'string' && s.data.startsWith(anoMes))
                .reduce((acc, sv) => acc + MoneyUtils.parse(sv.valor_total), 0);
            valores.push(roundMoney(soma));
        }
        if (!AppState.chartFaturamento) {
            AppState.chartFaturamento = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: meses,
                    datasets: [{ label: 'Faturamento bruto', data: valores, backgroundColor: '#D4D8DF', borderRadius: 4 }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: { beginAtZero: true, ticks: { color: '#767E8C', font: { family: 'JetBrains Mono' } }, grid: { color: '#1F232B' } },
                        x: { ticks: { color: '#9AA2AE', font: { family: 'Plus Jakarta Sans' } }, grid: { display: false } }
                    }
                }
            });
        } else {
            AppState.chartFaturamento.data.labels = meses;
            AppState.chartFaturamento.data.datasets[0].data = valores;
            AppState.chartFaturamento.update();
        }
    }

    const canvasTipos = DomUtils.get('chart-tipos');
    if (canvasTipos && typeof Chart !== 'undefined') {
        const ctx = canvasTipos.getContext('2d');
        const tatuagens = servicos.filter((s) => s.tipo === 'Tatuagem').length;
        const piercingsServ = servicos.filter((s) => s.tipo === 'Piercing').length;
        if (!AppState.chartTipos) {
            AppState.chartTipos = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['Tatuagens', 'Piercings'],
                    datasets: [{ data: [tatuagens, piercingsServ], backgroundColor: ['#E5E7EB', '#4B5563'], borderColor: '#111317', borderWidth: 3 }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '66%',
                    plugins: { legend: { position: 'bottom', labels: { color: '#9AA2AE', padding: 16, font: { family: 'Plus Jakarta Sans' } } } }
                }
            });
        } else {
            AppState.chartTipos.data.datasets[0].data = [tatuagens, piercingsServ];
            AppState.chartTipos.update();
        }
    }
}

// ==================== RELATÓRIOS ====================
async function carregarRelatorios() {
    await Promise.all([
        DataService.loadAllServicos(),
        DataService.loadAllCaixa(),
        DataService.loadAllVendasPiercing()
    ]);

    const servicos = AppState.servicosAll;
    const caixa = AppState.caixaAll;
    const vendasPiercing = AppState.vendasPiercingAll;

    const faturamentoPorTatuador = {};
    servicos.forEach((s) => {
        const nome = s.tatuador_nome || 'Não informado';
        faturamentoPorTatuador[nome] = roundMoney((faturamentoPorTatuador[nome] || 0) + MoneyUtils.parse(s.valor_total));
    });
    DomUtils.setHtml(
        'faturamento-tatuador',
        Object.entries(faturamentoPorTatuador)
            .map(([nome, valor]) => `<div class="resumo-row"><span>${escapeHtml(nome)}</span><strong>${MoneyUtils.format(valor)}</strong></div>`)
            .join('') || '<span class="text-muted">Sem dados</span>'
    );

    const totalRepThalia = roundMoney(servicos.reduce((s, sv) => {
        if (sv.tatuador_nome !== 'Thalia') return s;
        const valor = MoneyUtils.parse(sv.valor_total);
        const perc = sv.porcentagem_estudio ?? AppState.config.repasseEstudio;
        return s + valor * (1 - perc / 100);
    }, 0));
    DomUtils.setHtml('relatorio-repasse', `<strong class="kpi-value kpi-warning">${MoneyUtils.format(totalRepThalia)}</strong><span class="detail-line">Total acumulado</span>`);

    const parteEstudioServicos = roundMoney(servicos.reduce((s, sv) => {
        const valor = MoneyUtils.parse(sv.valor_total);
        const perc = (sv.tatuador_nome === 'Thalia') ? (sv.porcentagem_estudio ?? AppState.config.repasseEstudio) : 100;
        return s + (sv.tatuador_nome === 'Thalia' ? valor * (perc / 100) : valor);
    }, 0));
    const totalVendasPiercing = roundMoney(vendasPiercing.reduce((s, v) => s + MoneyUtils.parse(v.valor_total), 0));
    const totalSaidas = roundMoney(caixa.reduce((s, c) => s + MoneyUtils.parse(c.saidas), 0));
    const lucroLiquido = roundMoney((parteEstudioServicos + totalVendasPiercing) - totalSaidas);

    DomUtils.setHtml(
        'relatorio-lucro-liquido',
        `<strong class="kpi-value ${lucroLiquido >= 0 ? 'kpi-success' : 'kpi-danger'}">${MoneyUtils.format(lucroLiquido)}</strong>
         <span class="detail-line">Serviços: ${MoneyUtils.format(parteEstudioServicos)}</span>
         <span class="detail-line">Piercings: ${MoneyUtils.format(totalVendasPiercing)}</span>
         <span class="detail-line">Saídas: −${MoneyUtils.format(totalSaidas)}</span>`
    );

    const diasPorMes = {};
    servicos.forEach((servico) => {
        if (servico.data && typeof servico.data === 'string' && servico.data.length >= 7) {
            const mes = servico.data.substring(0, 7);
            if (!diasPorMes[mes]) diasPorMes[mes] = new Set();
            diasPorMes[mes].add(servico.data);
        }
    });
    const mesesOrdenados = Object.keys(diasPorMes).sort().reverse();
    let htmlDias = `<h2 class="block-title">Dias trabalhados por mês</h2>`;
    if (mesesOrdenados.length) {
        htmlDias += `<ul class="dias-list">`;
        for (const mes of mesesOrdenados) {
            const [ano, mesNum] = mes.split('-');
            const nomeMes = new Date(Number(ano), Number(mesNum) - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
            htmlDias += `<li><strong>${escapeHtml(nomeMes)}</strong><span>${diasPorMes[mes].size} dia(s)</span></li>`;
        }
        htmlDias += `</ul>`;
    } else {
        htmlDias += `<p class="text-muted">Nenhum dia registrado.</p>`;
    }
    DomUtils.setHtml('dias-trabalhados-container', htmlDias);
}

// ==================== FUNÇÕES AUXILIARES DO CAIXA ====================
async function obterUltimoCaixa() {
    garantirSupabase();
    const { data, error } = await supabaseClient
        .from('caixa')
        .select('id, data, saldo_final')
        .order('data', { ascending: false })
        .order('id', { ascending: false })
        .limit(1);
    if (error) throw error;
    return data?.length ? data[0] : null;
}

async function recalcularSaldosSilencioso() {
    const todos = await DataService.fetchAllBatched(
        'caixa',
        'id, data, entradas, saidas, saldo_inicial, saldo_final',
        [{ column: 'data', ascending: true }, { column: 'id', ascending: true }]
    );
    let saldoCorrente = 0;
    let atualizados = 0;
    for (const row of todos) {
        const ent = MoneyUtils.parse(row.entradas);
        const sai = MoneyUtils.parse(row.saidas);
        const novoInicial = roundMoney(saldoCorrente);
        const novoFinal = roundMoney(novoInicial + ent - sai);
        const inicialAtual = MoneyUtils.parse(row.saldo_inicial);
        const finalAtual = MoneyUtils.parse(row.saldo_final);
        if (Math.abs(inicialAtual - novoInicial) > 0.001 || Math.abs(finalAtual - novoFinal) > 0.001) {
            const { error } = await supabaseClient
                .from('caixa')
                .update({ saldo_inicial: novoInicial, saldo_final: novoFinal })
                .eq('id', row.id);
            if (error) throw error;
            atualizados++;
        }
        saldoCorrente = novoFinal;
    }
    return atualizados;
}

async function registrarEntradaCaixa(data, valor, descricao) {
    const valorNum = MoneyUtils.parse(valor);
    if (valorNum <= 0) return;
    const ultimo = await obterUltimoCaixa();
    const saldoInicial = ultimo ? MoneyUtils.parse(ultimo.saldo_final) : 0;
    const { error } = await supabaseClient.from('caixa').insert([{
        data,
        saldo_inicial: saldoInicial,
        entradas: valorNum,
        saidas: 0,
        saldo_final: roundMoney(saldoInicial + valorNum),
        descricao
    }]);
    if (error) throw error;
    if (ultimo && data < ultimo.data) {
        await recalcularSaldosSilencioso();
    }
    await DataService.loadCaixa(AppState.paginacao.caixa.pagina, 10, DomUtils.getValue('search-caixa'));
    AlertUtils.show(`Entrada registrada: ${MoneyUtils.format(valorNum)}`, 'success');
}

async function registrarSaidaCaixa(data, valor, descricao) {
    const valorNum = MoneyUtils.parse(valor);
    if (valorNum <= 0) return;
    const ultimo = await obterUltimoCaixa();
    const saldoInicial = ultimo ? MoneyUtils.parse(ultimo.saldo_final) : 0;
    const { error } = await supabaseClient.from('caixa').insert([{
        data,
        saldo_inicial: saldoInicial,
        entradas: 0,
        saidas: valorNum,
        saldo_final: roundMoney(saldoInicial - valorNum),
        descricao
    }]);
    if (error) throw error;
    if (ultimo && data < ultimo.data) {
        await recalcularSaldosSilencioso();
    }
    await DataService.loadCaixa(AppState.paginacao.caixa.pagina, 10, DomUtils.getValue('search-caixa'));
    AlertUtils.show(`Saída registrada: ${MoneyUtils.format(valorNum)}`, 'success');
}

async function encontrarLancamentoServico(servicoOriginal) {
    garantirSupabase();
    const prefixo = `Serviço #${servicoOriginal.id}:`;
    const { data, error } = await supabaseClient
        .from('caixa')
        .select('*')
        .ilike('descricao', `${prefixo}%`)
        .order('id', { ascending: false })
        .limit(1);
    if (error) {
        console.warn('Erro ao buscar lançamento no caixa:', error);
        return null;
    }
    return data?.[0] || null;
}

// ==================== GERAR COMPROVANTES PDF ====================
async function obterDadosEstudioPDF() {
    const { data: studio } = await supabaseClient
        .from('studio_config')
        .select('nome, endereco, instagram, whatsapp')
        .eq('id', 1)
        .maybeSingle();
    return {
        nomeStudio: studio?.nome || 'DARK013TATTOO',
        endereco: studio?.endereco || '',
        instagram: studio?.instagram || '',
        whatsapp: studio?.whatsapp || ''
    };
}

async function renderizarDivParaPDF(htmlContent, filename) {
    let element = null;
    try {
        if (typeof html2canvas === 'undefined') throw new Error('html2canvas não carregada.');
        if (typeof window.jspdf === 'undefined') throw new Error('jsPDF não carregado.');

        element = document.createElement('div');
        element.style.cssText = 'background-color:#FFFFFF;color:#000000;font-family:"Plus Jakarta Sans",sans-serif;padding:30px;border-radius:12px;max-width:600px;width:600px;margin:0 auto;border:1px solid #CCCCCC;position:absolute;left:-9999px;top:0;';
        element.innerHTML = htmlContent;
        document.body.appendChild(element);

        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 50)));
        const canvas = await html2canvas(element, {
            scale: 2,
            backgroundColor: '#FFFFFF',
            logging: false,
            useCORS: true
        });

        const imgData = canvas.toDataURL('image/png');
        const jsPDFCtor = window.jspdf.jsPDF || window.jspdf;
        const pdf = new jsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const imgWidth = 190;
        const pageHeight = pdf.internal.pageSize.getHeight();
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        const yPosition = (pageHeight - imgHeight) / 2;

        pdf.addImage(imgData, 'PNG', 10, Math.max(10, yPosition), imgWidth, imgHeight);
        pdf.save(filename);
    } finally {
        if (element && element.parentNode) document.body.removeChild(element);
    }
}

async function gerarComprovanteServicoPDF(servico) {
    if (!servico) return;
    try {
        LoadingUtils.show('Gerando comprovante do serviço…');
        const { nomeStudio, endereco, instagram, whatsapp } = await obterDadosEstudioPDF();

        const valorTotal = MoneyUtils.parse(servico.valor_total);
        let estudoValor = valorTotal;
        let repasseValor = 0;
        let percentualEstudio = 100;
        if (servico.tatuador_nome === 'Thalia') {
            percentualEstudio = servico.porcentagem_estudio ?? AppState.config.repasseEstudio;
            estudoValor = roundMoney(valorTotal * (percentualEstudio / 100));
            repasseValor = roundMoney(valorTotal - estudoValor);
        }

        const dataFormatada = DateUtils.formatDate(servico.data);
        const protocolo = `SRV-${servico.id ?? '0'}-${Date.now()}`;

        let pagamentoStr = servico.forma_pagamento_1 || '';
        if (servico.forma_pagamento_2) pagamentoStr += ` + ${servico.forma_pagamento_2}`;
        if (!pagamentoStr) pagamentoStr = '-';

        const html = `
            <div style="text-align:center;margin-bottom:25px;">
                <h1 style="color:#000000;margin:0;font-size:26px;">${escapeHtml(nomeStudio)}</h1>
                ${endereco ? `<p style="color:#333333;margin:5px 0 0;font-size:14px;">${escapeHtml(endereco)}</p>` : ''}
                ${instagram ? `<p style="color:#333333;margin:2px 0 0;font-size:14px;">${escapeHtml(instagram)}</p>` : ''}
                ${whatsapp ? `<p style="color:#333333;margin:2px 0 0;font-size:14px;">WhatsApp: ${escapeHtml(whatsapp)}</p>` : ''}
                <p style="color:#555555;margin:15px 0 0;font-size:15px;">Comprovante de serviço</p>
            </div>
            <div style="border-top:1px solid #CCCCCC;padding:15px 0;line-height:1.7;">
                <p><strong>Protocolo:</strong> ${escapeHtml(protocolo)}</p>
                <p><strong>Data:</strong> ${escapeHtml(dataFormatada)}</p>
                <p><strong>Cliente:</strong> ${escapeHtml(servico.cliente || '-')}</p>
                <p><strong>Tatuador(a):</strong> ${escapeHtml(servico.tatuador_nome || '-')}</p>
                <p><strong>Tipo:</strong> ${escapeHtml(servico.tipo || '-')}</p>
                ${servico.descricao ? `<p><strong>Descrição:</strong> ${escapeHtml(servico.descricao)}</p>` : ''}
                <p><strong>Valor total:</strong> ${MoneyUtils.format(valorTotal)}</p>
                <p><strong>Pagamento:</strong> ${escapeHtml(pagamentoStr)}</p>
                ${servico.forma_pagamento_2 ? `<p><strong>Detalhamento:</strong> ${escapeHtml(servico.forma_pagamento_1 || '')} ${MoneyUtils.format(servico.valor_pagamento_1)} + ${escapeHtml(servico.forma_pagamento_2 || '')} ${MoneyUtils.format(servico.valor_pagamento_2)}</p>` : ''}
                ${servico.tatuador_nome === 'Thalia' ? `
                    <div style="background:#F5F5F5;padding:12px;border-radius:8px;margin-top:12px;">
                        <p><strong>Parte do estúdio (${escapeHtml(percentualEstudio)}%):</strong> ${MoneyUtils.format(estudoValor)}</p>
                        <p><strong>Repasse para Thalia (${escapeHtml(100 - percentualEstudio)}%):</strong> ${MoneyUtils.format(repasseValor)}</p>
                    </div>
                ` : ''}
            </div>
            <div style="border-top:1px solid #CCCCCC;margin-top:15px;padding-top:15px;text-align:center;font-size:12px;color:#666666;">
                <p>Este documento serve como recibo de prestação de serviço.</p>
                <p>${escapeHtml(nomeStudio)}</p>
            </div>`;

        const nomeCliente = String(servico.cliente || 'cliente').replace(/[^a-zA-Z0-9_\-]/g, '_') || 'cliente';
        const dataArquivo = dataFormatada.replace(/\//g, '-');
        await renderizarDivParaPDF(html, `comprovante_servico_${nomeCliente}_${dataArquivo}.pdf`);
        AlertUtils.show('Comprovante de serviço gerado com sucesso!', 'success');
    } catch (error) {
        ErrorHandler.handle('gerar comprovante serviço', error);
    } finally {
        LoadingUtils.hide();
    }
}

async function gerarComprovanteAgendamentoPDF(dados) {
    if (!dados) return;
    try {
        LoadingUtils.show('Gerando comprovante PDF…');
        const { nomeStudio, endereco, instagram, whatsapp } = await obterDadosEstudioPDF();

        const dataHora = dados.data_hora instanceof Date ? dados.data_hora : new Date(dados.data_hora);
        const dataFormatada = isNaN(dataHora.getTime()) ? '-' : dataHora.toLocaleDateString('pt-BR');
        const horaFormatada = isNaN(dataHora.getTime()) ? '-' : dataHora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const protocolo = `DARK-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
        const clienteNome = dados.cliente || 'Cliente';
        const textoReagendamento = dados.reagendado ? '<p style="color:#B45309;font-weight:bold;margin-top:10px;">Reagendamento</p>' : '';

        const html = `
            <div style="text-align:center;margin-bottom:25px;">
                <h1 style="color:#000000;margin:0;font-size:26px;">${escapeHtml(nomeStudio)}</h1>
                ${endereco ? `<p style="color:#333333;margin:5px 0 0;font-size:14px;">${escapeHtml(endereco)}</p>` : ''}
                ${instagram ? `<p style="color:#333333;margin:2px 0 0;font-size:14px;">${escapeHtml(instagram)}</p>` : ''}
                ${whatsapp ? `<p style="color:#333333;margin:2px 0 0;font-size:14px;">WhatsApp: ${escapeHtml(whatsapp)}</p>` : ''}
                <p style="color:#555555;margin:15px 0 0;font-size:15px;">Comprovante de agendamento</p>
                ${textoReagendamento}
            </div>
            <div style="border-top:1px solid #CCCCCC;padding:15px 0;line-height:1.7;">
                <p><strong>Protocolo:</strong> ${escapeHtml(protocolo)}</p>
                <p><strong>Data:</strong> ${escapeHtml(dataFormatada)} às ${escapeHtml(horaFormatada)}</p>
                <p><strong>Cliente:</strong> ${escapeHtml(clienteNome)}</p>
                <p><strong>Tatuador(a):</strong> ${escapeHtml(dados.tatuador_nome || 'N/A')}</p>
                <p><strong>Tipo:</strong> ${escapeHtml(dados.tipo_servico || 'N/A')}</p>
                <p><strong>Status:</strong> ${escapeHtml(dados.status || 'N/A')}</p>
                ${dados.observacoes ? `<p><strong>Observações:</strong> ${escapeHtml(dados.observacoes)}</p>` : ''}
            </div>
            <div style="border-top:1px solid #CCCCCC;margin-top:15px;padding-top:15px;text-align:center;font-size:12px;color:#666666;">
                <p>Em caso de cancelamento ou reagendamento, avisar com 24h de antecedência.</p>
                <p>${escapeHtml(nomeStudio)}</p>
            </div>`;

        const safeFilename = String(clienteNome).replace(/[^a-zA-Z0-9_\-]/g, '_') || 'cliente';
        const dataFile = dataFormatada.replace(/\//g, '-');
        await renderizarDivParaPDF(html, `comprovante_${safeFilename}_${dataFile}.pdf`);
        AlertUtils.show('Comprovante PDF gerado com sucesso!', 'success');
    } catch (error) {
        ErrorHandler.handle('gerar PDF', error);
    } finally {
        LoadingUtils.hide();
    }
}

// ==================== MÓDULO CAIXA ====================
const CaixaModule = {
    abrirModal: async () => {
        DomUtils.clearForm('form-caixa');
        DomUtils.setValue('caixa-data', DateUtils.nowDate());
        DomUtils.setValue('caixa-entradas', '0');
        DomUtils.setValue('caixa-saidas', '0');
        DomUtils.setValue('caixa-quantidade', '');
        DomUtils.setValue('caixa-unidade', '');
        DomUtils.setReadOnly('caixa-data', false);
        DomUtils.setReadOnly('caixa-entradas', false);
        DomUtils.setReadOnly('caixa-saidas', false);
        DomUtils.setReadOnly('caixa-saldo-inicial', true);
        const aviso = DomUtils.get('caixa-edicao-aviso');
        if (aviso) aviso.remove();
        try {
            const ultimo = await obterUltimoCaixa();
            DomUtils.setValue('caixa-saldo-inicial', ultimo ? MoneyUtils.parse(ultimo.saldo_final) : 0);
        } catch (e) {
            ErrorHandler.handle('obter saldo inicial', e);
        }
        DomUtils.setDisplay('modal-caixa', 'block');
    },
    salvar: async () => {
        const id = DomUtils.getValue('caixa-id');
        const data = DomUtils.getValue('caixa-data');
        const entradas = MoneyUtils.parse(DomUtils.getValue('caixa-entradas'));
        const saidas = MoneyUtils.parse(DomUtils.getValue('caixa-saidas'));
        const descricao = DomUtils.getValue('caixa-descricao').trim();
        const qtdRaw = DomUtils.getValue('caixa-quantidade');
        const quantidade = qtdRaw !== '' ? parseFloat(qtdRaw) : null;
        const unidade = DomUtils.getValue('caixa-unidade') || null;

        if (!data) { AlertUtils.show('Data é obrigatória.', 'error'); return; }
        if (!id && (entradas < 0 || saidas < 0)) { AlertUtils.show('Entradas e saídas não podem ser negativas.', 'error'); return; }
        if (!id && entradas === 0 && saidas === 0) { AlertUtils.show('Informe um valor de entrada ou saída maior que zero.', 'error'); return; }
        if (quantidade !== null && (isNaN(quantidade) || quantidade < 0)) { AlertUtils.show('Quantidade inválida.', 'error'); return; }

        try {
            LoadingUtils.show('Salvando…');
            if (id) {
                const registroOriginal = AppState.caixa.find((c) => String(c.id) === String(id));
                if (!registroOriginal) throw new Error('Registro não encontrado.');
                await DataService.saveRecord('caixa', {
                    data: registroOriginal.data,
                    saldo_inicial: registroOriginal.saldo_inicial,
                    entradas: MoneyUtils.parse(registroOriginal.entradas),
                    saidas: MoneyUtils.parse(registroOriginal.saidas),
                    saldo_final: registroOriginal.saldo_final,
                    descricao,
                    quantidade,
                    unidade
                }, id);
            } else {
                const ultimo = await obterUltimoCaixa();
                const saldoInicial = ultimo ? MoneyUtils.parse(ultimo.saldo_final) : 0;
                await DataService.saveRecord('caixa', {
                    data,
                    saldo_inicial: saldoInicial,
                    entradas,
                    saidas,
                    saldo_final: roundMoney(saldoInicial + entradas - saidas),
                    descricao,
                    quantidade,
                    unidade
                }, null);
                if (ultimo && data < ultimo.data) {
                    await recalcularSaldosSilencioso();
                }
            }
            DomUtils.setDisplay('modal-caixa', 'none');
            await DataService.loadCaixa(AppState.paginacao.caixa.pagina, 10, DomUtils.getValue('search-caixa'));
            await atualizarDashboard();
            AlertUtils.show(id ? 'Lançamento atualizado.' : 'Lançamento salvo.', 'success');
        } catch (e) {
            ErrorHandler.handle('salvar caixa', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    editar: (id) => {
        const item = AppState.caixa.find((c) => String(c.id) === String(id));
        if (!item) {
            AlertUtils.show('Lançamento não encontrado.', 'error');
            return;
        }
        DomUtils.setValue('caixa-id', item.id);
        DomUtils.setValue('caixa-data', item.data);
        DomUtils.setValue('caixa-saldo-inicial', item.saldo_inicial);
        DomUtils.setValue('caixa-entradas', item.entradas);
        DomUtils.setValue('caixa-saidas', item.saidas);
        DomUtils.setValue('caixa-descricao', item.descricao || '');
        DomUtils.setValue('caixa-quantidade', item.quantidade ?? '');
        DomUtils.setValue('caixa-unidade', item.unidade || '');
        DomUtils.setReadOnly('caixa-data', true);
        DomUtils.setReadOnly('caixa-entradas', true);
        DomUtils.setReadOnly('caixa-saidas', true);
        DomUtils.setReadOnly('caixa-saldo-inicial', true);

        const formCaixa = DomUtils.get('form-caixa');
        let aviso = DomUtils.get('caixa-edicao-aviso');
        if (!aviso && formCaixa) {
            aviso = document.createElement('div');
            aviso.id = 'caixa-edicao-aviso';
            aviso.className = 'inline-warning';
            aviso.textContent = 'Apenas descrição, quantidade e unidade podem ser editadas. Para alterar valor ou data, faça um lançamento de ajuste.';
            const scrollArea = formCaixa.querySelector('.form-scrollable');
            if (scrollArea) scrollArea.insertBefore(aviso, scrollArea.firstChild);
        }
        DomUtils.setDisplay('modal-caixa', 'block');
    },
    excluir: async (id) => {
        if (!await ConfirmModal.show('Excluir este lançamento? Os saldos subsequentes serão recalculados automaticamente.')) return;
        try {
            LoadingUtils.show('Excluindo e recalculando saldos…');
            await DataService.deleteRecord('caixa', id);
            await recalcularSaldosSilencioso();
            await DataService.loadCaixa(1, 10, DomUtils.getValue('search-caixa'));
            await atualizarDashboard();
            AlertUtils.show('Lançamento excluído e saldos atualizados.', 'success');
        } catch (e) {
            ErrorHandler.handle('excluir caixa', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    recalcularSaldos: async () => {
        if (!await ConfirmModal.show('Recalcular todos os saldos do caixa em ordem cronológica?')) return;
        try {
            LoadingUtils.show('Recalculando saldos…');
            const atualizados = await recalcularSaldosSilencioso();
            await DataService.loadCaixa(AppState.paginacao.caixa.pagina, 10, DomUtils.getValue('search-caixa'));
            await atualizarDashboard();
            AlertUtils.show(
                atualizados > 0
                    ? `Saldos recalculados: ${atualizados} lançamento(s) ajustado(s).`
                    : 'Todos os saldos já estavam consistentes.',
                'success'
            );
        } catch (e) {
            ErrorHandler.handle('recalcular saldos', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    filtrar: () => DataService.loadCaixa(1, 10, DomUtils.getValue('search-caixa')),
    aplicarFiltroPeriodo: () => {
        AppState.filtrosCaixa.dataInicio = DomUtils.getValue('filtro-caixa-inicio');
        AppState.filtrosCaixa.dataFim = DomUtils.getValue('filtro-caixa-fim');
        DataService.loadCaixa(1, 10, DomUtils.getValue('search-caixa'));
    },
    limparFiltros: () => {
        AppState.filtrosCaixa.dataInicio = '';
        AppState.filtrosCaixa.dataFim = '';
        DomUtils.setValue('filtro-caixa-inicio', '');
        DomUtils.setValue('filtro-caixa-fim', '');
        DomUtils.setValue('search-caixa', '');
        DataService.loadCaixa(1, 10, '');
    }
};

// ==================== MÓDULO SERVIÇOS ====================
let pendingAgendaId = null;

const ServicosModule = {
    abrirModal: () => {
        DomUtils.clearForm('form-servico');
        DomUtils.setValue('servico-data', DateUtils.nowDate());
        DomUtils.setValue('servico-valor1', '0');
        DomUtils.setValue('servico-valor2', '0');
        DomUtils.setValue('servico-pagamento2', '');
        ServicosModule.calcularTotal();
        DomUtils.setDisplay('modal-servico', 'block');
    },
    calcularTotal: () => {
        const v1 = MoneyUtils.parse(DomUtils.getValue('servico-valor1'));
        const v2 = MoneyUtils.parse(DomUtils.getValue('servico-valor2'));
        const total = roundMoney(v1 + v2);
        DomUtils.setValue('servico-valor', total.toFixed(2));
        ServicosModule.calcularRepasse();
    },
    calcularRepasse: () => {
        const valor = MoneyUtils.parse(DomUtils.getValue('servico-valor'));
        const tatuador = DomUtils.getValue('servico-tatuador');
        const percEstudioNum = tatuador === 'Thalia' ? AppState.config.repasseEstudio : 100;
        const estudio = roundMoney(tatuador === 'Thalia' ? valor * (percEstudioNum / 100) : valor);
        const repasse = roundMoney(tatuador === 'Thalia' ? valor - estudio : 0);
        DomUtils.setText('valor-estudio', MoneyUtils.format(estudio));
        DomUtils.setText('valor-repasse', MoneyUtils.format(repasse));
        DomUtils.setText('repasse-percent-label', String(percEstudioNum));
    },
    salvar: async () => {
        const id = DomUtils.getValue('servico-id');
        const tatuador = DomUtils.getValue('servico-tatuador');
        const v1 = MoneyUtils.parse(DomUtils.getValue('servico-valor1'));
        const v2 = MoneyUtils.parse(DomUtils.getValue('servico-valor2'));
        const pagamento1 = DomUtils.getValue('servico-pagamento1');
        const pagamento2Raw = DomUtils.getValue('servico-pagamento2');
        const temPagamento2 = Boolean(pagamento2Raw && v2 > 0);
        const valorTotal = roundMoney(v1 + (temPagamento2 ? v2 : 0));

        if (v1 < 0 || v2 < 0) {
            AlertUtils.show('Os valores de pagamento não podem ser negativos.', 'error');
            return;
        }
        if (v2 > 0 && !pagamento2Raw) {
            AlertUtils.show('Selecione a forma de pagamento 2 para o valor informado.', 'error');
            return;
        }

        const record = {
            data: DomUtils.getValue('servico-data'),
            cliente: DomUtils.getValue('servico-cliente').trim(),
            tatuador_nome: tatuador,
            tipo: DomUtils.getValue('servico-tipo'),
            descricao: DomUtils.getValue('servico-descricao').trim(),
            valor_total: valorTotal,
            forma_pagamento_1: pagamento1,
            valor_pagamento_1: v1,
            forma_pagamento_2: temPagamento2 ? pagamento2Raw : null,
            valor_pagamento_2: temPagamento2 ? v2 : null,
            forma_pagamento: temPagamento2 ? `${pagamento1}+${pagamento2Raw}` : pagamento1,
            porcentagem_estudio: tatuador === 'Thalia' ? AppState.config.repasseEstudio : null
        };

        if (!record.data || !record.cliente || !record.tatuador_nome || !record.tipo) {
            AlertUtils.show('Preencha todos os campos obrigatórios.', 'error');
            return;
        }
        if (valorTotal <= 0) {
            AlertUtils.show('O valor total deve ser maior que zero.', 'error');
            return;
        }

        try {
            LoadingUtils.show(id ? 'Atualizando serviço…' : 'Criando serviço…');
            if (id) {
                const { data: original, error: errOriginal } = await supabaseClient
                    .from('servicos')
                    .select('*')
                    .eq('id', id)
                    .single();
                if (errOriginal) throw errOriginal;

                await DataService.saveRecord('servicos', record, id);

                const novaDescricao = `Serviço #${id}: ${record.cliente} - ${record.tipo} (${record.tatuador_nome})`;
                const precisaAtualizarCaixa =
                    MoneyUtils.parse(original.valor_total) !== record.valor_total ||
                    original.data !== record.data ||
                    original.cliente !== record.cliente ||
                    original.tipo !== record.tipo ||
                    original.tatuador_nome !== record.tatuador_nome;

                if (precisaAtualizarCaixa) {
                    const lancamento = await encontrarLancamentoServico(original);
                    if (lancamento) {
                        const { error: errCaixa } = await supabaseClient
                            .from('caixa')
                            .update({
                                data: record.data,
                                entradas: record.valor_total,
                                saidas: 0,
                                descricao: novaDescricao
                            })
                            .eq('id', lancamento.id);
                        if (errCaixa) throw errCaixa;
                        await recalcularSaldosSilencioso();
                        await DataService.loadCaixa(AppState.paginacao.caixa.pagina, 10, DomUtils.getValue('search-caixa'));
                        AlertUtils.show('Serviço e caixa atualizados.', 'success');
                    } else {
                        AlertUtils.show('Serviço atualizado, mas o lançamento original no caixa não foi encontrado.', 'warning');
                    }
                } else {
                    AlertUtils.show('Serviço atualizado.', 'success');
                }
            } else {
                const { data: novo, error: insertError } = await supabaseClient
                    .from('servicos')
                    .insert([record])
                    .select('id')
                    .single();
                if (insertError) throw insertError;
                await registrarEntradaCaixa(
                    record.data,
                    record.valor_total,
                    `Serviço #${novo.id}: ${record.cliente} - ${record.tipo} (${record.tatuador_nome})`
                );
                AlertUtils.show('Serviço criado e registrado no caixa.', 'success');
            }

            DomUtils.setDisplay('modal-servico', 'none');
            await DataService.loadServicos(AppState.paginacao.servicos.pagina);
            await atualizarDashboard();

            if (pendingAgendaId) {
                const agendaIdConcluir = pendingAgendaId;
                pendingAgendaId = null;
                await DataService.saveRecord('agenda', { status: 'Concluído' }, agendaIdConcluir);
                await DataService.loadAgenda(AppState.paginacao.agenda.pagina);
                await atualizarDashboard();
                AlertUtils.show('Agendamento concluído!', 'success');
            }
        } catch (e) {
            ErrorHandler.handle('salvar serviço', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    editar: async (id) => {
        try {
            let item = AppState.servicos.find((s) => String(s.id) === String(id));
            if (!item) {
                garantirSupabase();
                const { data, error } = await supabaseClient.from('servicos').select('*').eq('id', id).single();
                if (error || !data) {
                    AlertUtils.show('Serviço não encontrado.', 'error');
                    return;
                }
                item = data;
            }
            DomUtils.clearForm('form-servico');
            DomUtils.setValue('servico-id', item.id);
            DomUtils.setValue('servico-data', item.data);
            DomUtils.setValue('servico-cliente', item.cliente);
            DomUtils.setValue('servico-tatuador', item.tatuador_nome);
            DomUtils.setValue('servico-tipo', item.tipo);
            DomUtils.setValue('servico-descricao', item.descricao || '');
            DomUtils.setValue('servico-pagamento1', item.forma_pagamento_1 || 'PIX');
            DomUtils.setValue('servico-valor1', item.valor_pagamento_1 ?? item.valor_total ?? 0);
            DomUtils.setValue('servico-pagamento2', item.forma_pagamento_2 || '');
            DomUtils.setValue('servico-valor2', item.valor_pagamento_2 || 0);
            ServicosModule.calcularTotal();
            DomUtils.setDisplay('modal-servico', 'block');
        } catch (e) {
            ErrorHandler.handle('editar serviço', e);
        }
    },
    excluir: async (id) => {
        if (!await ConfirmModal.show('Excluir este serviço? O lançamento vinculado no caixa (se encontrado) também será removido e os saldos recalculados.')) return;
        try {
            LoadingUtils.show('Excluindo…');
            const { data: original } = await supabaseClient.from('servicos').select('*').eq('id', id).maybeSingle();
            await DataService.deleteRecord('servicos', id);
            if (original) {
                const lancamento = await encontrarLancamentoServico(original);
                if (lancamento) {
                    await DataService.deleteRecord('caixa', lancamento.id);
                    await recalcularSaldosSilencioso();
                    await DataService.loadCaixa(AppState.paginacao.caixa.pagina, 10, DomUtils.getValue('search-caixa'));
                }
            }
            await DataService.loadServicos(AppState.paginacao.servicos.pagina);
            await atualizarDashboard();
            AlertUtils.show('Serviço excluído.', 'success');
        } catch (e) {
            ErrorHandler.handle('excluir serviço', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    filtrar: () => DataService.loadServicos(1),
    limparFiltros: () => {
        DomUtils.setValue('filtro-tatuador-servico', '');
        DomUtils.setValue('filtro-tipo-servico', '');
        DomUtils.setValue('filtro-pagamento', '');
        DomUtils.setValue('filtro-data-servico', '');
        DomUtils.setValue('search-servicos', '');
        DataService.loadServicos(1);
    }
};

// ==================== MÓDULO AGENDA ====================
const AgendaModule = {
    _isReagendamento: false,
    _agendamentoOriginal: null,
    abrirModal: () => {
        DomUtils.clearForm('form-agenda');
        DomUtils.setValue('agenda-data', DateUtils.nowDate());
        DomUtils.setValue('agenda-status', 'Agendado');
        AgendaModule._isReagendamento = false;
        AgendaModule._agendamentoOriginal = null;
        DomUtils.setDisplay('modal-agenda', 'block');
    },
    salvar: async () => {
        const id = DomUtils.getValue('agenda-id');
        const dataLocal = DomUtils.getValue('agenda-data');
        const horaLocal = DomUtils.getValue('agenda-horario');
        const cliente = DomUtils.getValue('agenda-cliente').trim();
        if (!dataLocal || !horaLocal) { AlertUtils.show('Data e horário obrigatórios.', 'error'); return; }
        if (!cliente) { AlertUtils.show('Nome do cliente é obrigatório.', 'error'); return; }

        const dataHoraLocal = new Date(`${dataLocal}T${horaLocal}:00`);
        if (isNaN(dataHoraLocal.getTime())) { AlertUtils.show('Data/hora inválida.', 'error'); return; }

        const record = {
            data_hora: dataHoraLocal.toISOString(),
            cliente,
            tatuador_nome: DomUtils.getValue('agenda-tatuador'),
            tipo_servico: DomUtils.getValue('agenda-tipo'),
            valor_estimado: 0,
            forma_pagamento: null,
            status: DomUtils.getValue('agenda-status'),
            observacoes: DomUtils.getValue('agenda-obs').trim()
        };

        const isReagendamento = AgendaModule._isReagendamento;
        try {
            LoadingUtils.show('Salvando…');
            if (isReagendamento) {
                const notaReagendamento = `[Reagendado em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}]`;
                record.observacoes = record.observacoes ? `${record.observacoes} ${notaReagendamento}` : notaReagendamento;
                record.status = 'Agendado';
            }
            let savedId = id || null;
            if (id) {
                await DataService.saveRecord('agenda', record, id);
            } else {
                const { data: inserted, error } = await supabaseClient.from('agenda').insert([record]).select('id').single();
                if (error) throw error;
                savedId = inserted?.id ?? null;
            }
            DomUtils.setDisplay('modal-agenda', 'none');
            await DataService.loadAgenda(AppState.paginacao.agenda.pagina);
            await atualizarDashboard();
            AlertUtils.show(
                id ? (isReagendamento ? 'Agendamento reagendado.' : 'Agendamento atualizado.') : 'Agendamento salvo.',
                'success'
            );

            await gerarComprovanteAgendamentoPDF({ id: savedId, ...record, data_hora: dataHoraLocal, reagendado: isReagendamento });
            AgendaModule._isReagendamento = false;
            AgendaModule._agendamentoOriginal = null;
        } catch (e) {
            ErrorHandler.handle('salvar agenda', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    editar: async (id) => {
        try {
            let item = AppState.agenda.find((a) => String(a.id) === String(id));
            if (!item) {
                garantirSupabase();
                const { data, error } = await supabaseClient.from('agenda').select('*').eq('id', id).single();
                if (error || !data) {
                    AlertUtils.show('Agendamento não encontrado.', 'error');
                    return;
                }
                item = data;
            }
            const dt = new Date(item.data_hora);
            if (isNaN(dt.getTime())) {
                AlertUtils.show('Data/hora do agendamento inválida.', 'error');
                return;
            }
            DomUtils.clearForm('form-agenda');
            DomUtils.setValue('agenda-id', item.id);
            DomUtils.setValue('agenda-data', DateUtils.toLocalDateInput(dt));
            DomUtils.setValue('agenda-horario', DateUtils.toLocalTimeInput(dt));
            DomUtils.setValue('agenda-cliente', item.cliente);
            DomUtils.setValue('agenda-tatuador', item.tatuador_nome);
            DomUtils.setValue('agenda-tipo', item.tipo_servico);
            DomUtils.setValue('agenda-status', item.status);
            DomUtils.setValue('agenda-obs', item.observacoes || '');
            AgendaModule._agendamentoOriginal = { ...item };
            DomUtils.setDisplay('modal-agenda', 'block');
        } catch (e) {
            ErrorHandler.handle('editar agenda', e);
        }
    },
    reagendar: async (id) => {
        AgendaModule._isReagendamento = true;
        await AgendaModule.editar(id);
    },
    cancelar: async (id) => {
        if (!await ConfirmModal.show('Deseja realmente cancelar este agendamento?')) return;
        try {
            LoadingUtils.show('Cancelando…');
            await DataService.saveRecord('agenda', { status: 'Cancelado' }, id);
            await DataService.loadAgenda(AppState.paginacao.agenda.pagina);
            await atualizarDashboard();
            AlertUtils.show('Agendamento cancelado.', 'success');
        } catch (e) {
            ErrorHandler.handle('cancelar agenda', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    excluir: async (id) => {
        if (!await ConfirmModal.show('Excluir este agendamento?')) return;
        try {
            LoadingUtils.show('Excluindo…');
            await DataService.deleteRecord('agenda', id);
            await DataService.loadAgenda(AppState.paginacao.agenda.pagina);
            await atualizarDashboard();
            AlertUtils.show('Agendamento excluído.', 'success');
        } catch (e) {
            ErrorHandler.handle('excluir agenda', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    realizarServico: (id) => {
        const item = AppState.agenda.find((a) => String(a.id) === String(id));
        if (!item) return;
        DomUtils.clearForm('form-servico');
        DomUtils.setValue('servico-data', DateUtils.toLocalDateInput(item.data_hora));
        DomUtils.setValue('servico-cliente', item.cliente);
        DomUtils.setValue('servico-tatuador', item.tatuador_nome);
        DomUtils.setValue('servico-tipo', item.tipo_servico);
        DomUtils.setValue('servico-descricao', item.observacoes || '');
        DomUtils.setValue('servico-valor1', '0');
        DomUtils.setValue('servico-valor2', '0');
        DomUtils.setValue('servico-pagamento2', '');
        ServicosModule.calcularTotal();
        pendingAgendaId = id;
        DomUtils.setDisplay('modal-servico', 'block');
    },
    filtrar: () => DataService.loadAgenda(1),
    filtrarHoje: () => {
        DomUtils.setValue('filtro-data-agenda', DateUtils.nowDate());
        DataService.loadAgenda(1);
    },
    limparFiltros: () => {
        DomUtils.setValue('filtro-tatuador-agenda', '');
        DomUtils.setValue('filtro-status-agenda', '');
        DomUtils.setValue('filtro-data-agenda', '');
        DataService.loadAgenda(1);
    }
};

// ==================== ANÁLISE DE PIERCING ====================
async function carregarAnalisePiercing() {
    try {
        await DataService.loadAllVendasPiercing();
        const vendas = AppState.vendasPiercingAll;
        if (!vendas || vendas.length === 0) {
            DomUtils.setHtml('piercing-resumo', `<div class="kpi-item" style="grid-column:1/-1;"><span class="text-muted">Nenhuma venda registrada ainda.</span></div>`);
            if (AppState.piercingChart) {
                AppState.piercingChart.destroy();
                AppState.piercingChart = null;
            }
            return;
        }
        const totalVendas = roundMoney(vendas.reduce((sum, v) => sum + MoneyUtils.parse(v.valor_total), 0));
        const totalCusto = roundMoney(vendas.reduce((sum, v) => sum + ((Number(v.piercing?.custo_unitario) || 0) * (Number(v.quantidade) || 0)), 0));
        const lucro = roundMoney(totalVendas - totalCusto);
        const margem = totalVendas > 0 ? ((lucro / totalVendas) * 100).toFixed(1) : '0.0';
        const vendasPorPiercing = {};
        vendas.forEach((v) => {
            const nome = v.piercing?.nome || 'Desconhecido';
            vendasPorPiercing[nome] = (vendasPorPiercing[nome] || 0) + (Number(v.quantidade) || 0);
        });
        const maisVendido = Object.entries(vendasPorPiercing).sort((a, b) => b[1] - a[1])[0];

        DomUtils.setHtml(
            'piercing-resumo',
            `<div class="kpi-item"><span class="kpi-label">Vendas totais</span><strong class="kpi-value">${MoneyUtils.format(totalVendas)}</strong></div>
             <div class="kpi-item"><span class="kpi-label">Custo total</span><strong class="kpi-value kpi-danger">${MoneyUtils.format(totalCusto)}</strong></div>
             <div class="kpi-item"><span class="kpi-label">Lucro</span><strong class="kpi-value kpi-success">${MoneyUtils.format(lucro)}</strong><span class="kpi-sub">Margem ${margem}%</span></div>
             <div class="kpi-item"><span class="kpi-label">Mais vendido</span><strong class="kpi-value kpi-value-sm">${escapeHtml(maisVendido ? maisVendido[0] : '—')}</strong><span class="kpi-sub">${maisVendido ? `${maisVendido[1]} unidade(s)` : ''}</span></div>`
        );

        const mesesLabels = [];
        const valoresMensais = [];
        const hoje = new Date();
        for (let i = 5; i >= 0; i--) {
            const data = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
            const anoMes = DateUtils.toLocalYearMonth(data);
            mesesLabels.push(data.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }));
            valoresMensais.push(roundMoney(
                vendas
                    .filter((v) => v.data && typeof v.data === 'string' && v.data.startsWith(anoMes))
                    .reduce((sum, v) => sum + MoneyUtils.parse(v.valor_total), 0)
            ));
        }

        const canvas = DomUtils.get('chart-piercing-vendas');
        if (!canvas || typeof Chart === 'undefined') return;
        const ctx = canvas.getContext('2d');
        if (AppState.piercingChart) AppState.piercingChart.destroy();
        AppState.piercingChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: mesesLabels,
                datasets: [{ label: 'Vendas (R$)', data: valoresMensais, backgroundColor: '#D4D8DF', borderRadius: 4 }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { color: '#767E8C', font: { family: 'JetBrains Mono' } }, grid: { color: '#1F232B' } },
                    x: { ticks: { color: '#9AA2AE', font: { family: 'Plus Jakarta Sans' } }, grid: { display: false } }
                }
            }
        });
    } catch (e) {
        console.error('Erro ao carregar análise de piercing:', e);
    }
}

// ==================== MÓDULO MATERIAIS ====================
const MateriaisModule = {
    abrirModal: async (id = null) => {
        DomUtils.clearForm('form-material');
        if (id) {
            try {
                garantirSupabase();
                const { data, error } = await supabaseClient.from('materiais_estoque').select('*').eq('id', id).single();
                if (error) throw error;
                if (data) {
                    DomUtils.setValue('material-id', data.id);
                    DomUtils.setValue('material-nome', data.nome);
                    DomUtils.setValue('material-qtd', data.quantidade);
                    DomUtils.setValue('material-preco', data.valor_unitario);
                    DomUtils.setDisplay('modal-material', 'block');
                }
            } catch (e) {
                ErrorHandler.handle('carregar material', e);
            }
        } else {
            DomUtils.setValue('material-qtd', '0');
            DomUtils.setValue('material-preco', '0');
            DomUtils.setDisplay('modal-material', 'block');
        }
    },
    salvar: async () => {
        const id = DomUtils.getValue('material-id');
        const nome = DomUtils.getValue('material-nome').trim();
        const quantidade = parseInt(DomUtils.getValue('material-qtd'), 10) || 0;
        const valor_unitario = MoneyUtils.parse(DomUtils.getValue('material-preco'));
        if (!nome) { AlertUtils.show('Nome obrigatório.', 'error'); return; }
        if (valor_unitario <= 0) { AlertUtils.show('Valor unitário deve ser maior que zero.', 'error'); return; }
        if (quantidade < 0) { AlertUtils.show('Quantidade não pode ser negativa.', 'error'); return; }

        try {
            LoadingUtils.show('Salvando…');
            let quantidadeAnterior = 0;
            if (id) {
                const { data, error } = await supabaseClient.from('materiais_estoque').select('quantidade').eq('id', id).single();
                if (error) throw error;
                quantidadeAnterior = data?.quantidade || 0;
            }
            await DataService.saveRecord('materiais_estoque', { nome, quantidade, valor_unitario }, id || null);
            const dataHoje = DateUtils.nowDate();
            if (!id) {
                if (quantidade * valor_unitario > 0) {
                    await registrarSaidaCaixa(dataHoje, roundMoney(quantidade * valor_unitario), `Compra inicial: ${quantidade} un. de ${nome}`);
                }
            } else {
                const diferenca = quantidade - quantidadeAnterior;
                if (diferenca > 0) {
                    await registrarSaidaCaixa(dataHoje, roundMoney(diferenca * valor_unitario), `Adição ao estoque: +${diferenca} un. de ${nome}`);
                } else if (diferenca < 0) {
                    AlertUtils.show(`Estoque reduzido em ${-diferenca} un. sem lançamento financeiro.`, 'info');
                }
            }
            DomUtils.setDisplay('modal-material', 'none');
            await DataService.loadMateriais();
            await DataService.loadUsosMateriais(1, 10);
            AlertUtils.show('Material salvo.', 'success');
        } catch (e) {
            ErrorHandler.handle('salvar material', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    editar: (id) => MateriaisModule.abrirModal(id),
    excluir: async (id) => {
        try {
            garantirSupabase();
            const { count, error } = await supabaseClient
                .from('usos_materiais')
                .select('*', { count: 'exact', head: true })
                .eq('material_id', id);
            if (error) throw error;
            if (count > 0) {
                AlertUtils.show('Este material possui registros de uso e não pode ser excluído.', 'error');
                return;
            }
            if (!await ConfirmModal.show('Excluir este material?')) return;
            await DataService.deleteRecord('materiais_estoque', id);
            await DataService.loadMateriais();
            await DataService.loadUsosMateriais(1, 10);
            AlertUtils.show('Material excluído.', 'success');
        } catch (e) {
            ErrorHandler.handle('excluir material', e);
        }
    },
    registrarUso: async () => {
        const materialId = DomUtils.getValue('uso-material-id');
        const quantidade = parseInt(DomUtils.getValue('uso-qtd'), 10) || 0;
        const observacao = DomUtils.getValue('uso-obs').trim();
        if (!materialId) { AlertUtils.show('Selecione um material.', 'error'); return; }
        if (quantidade <= 0) { AlertUtils.show('Quantidade deve ser maior que zero.', 'error'); return; }
        if (!observacao) { AlertUtils.show('Informe a observação do uso.', 'error'); return; }

        try {
            LoadingUtils.show('Registrando uso…');
            const { data: material, error: fetchError } = await supabaseClient
                .from('materiais_estoque')
                .select('*')
                .eq('id', materialId)
                .single();
            if (fetchError || !material) throw new Error('Material não encontrado.');
            if (material.quantidade < quantidade) throw new Error(`Estoque insuficiente. Disponível: ${material.quantidade}`);

            const { error: updErr } = await supabaseClient
                .from('materiais_estoque')
                .update({ quantidade: material.quantidade - quantidade })
                .eq('id', materialId);
            if (updErr) throw updErr;

            const { error: insErr } = await supabaseClient
                .from('usos_materiais')
                .insert([{ material_id: materialId, quantidade, observacao, data: new Date().toISOString() }]);
            if (insErr) {
                await supabaseClient.from('materiais_estoque').update({ quantidade: material.quantidade }).eq('id', materialId);
                throw insErr;
            }

            await DataService.loadMateriais();
            await DataService.loadUsosMateriais(1, 10);
            DomUtils.setValue('uso-qtd', '1');
            DomUtils.setValue('uso-obs', '');
            MateriaisModule.atualizarCustoUso();
            AlertUtils.show(`Uso de ${quantidade} unidade(s) registrado.`, 'success');
        } catch (e) {
            ErrorHandler.handle('uso material', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    editarUso: (id) => {
        const uso = AppState.usosMateriais.find((u) => String(u.id) === String(id));
        if (!uso) { AlertUtils.show('Uso não encontrado.', 'error'); return; }
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.style.display = 'block';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.innerHTML = `<div class="modal-content" style="max-width:440px;">
            <button type="button" class="close" aria-label="Fechar">&times;</button>
            <form id="form-editar-uso" class="modal-inner-form" novalidate>
                <h3>Editar uso de material</h3>
                <div class="form-group">
                    <label for="edit-uso-qtd">Quantidade</label>
                    <input type="number" id="edit-uso-qtd" value="${escapeHtml(uso.quantidade)}" step="1" min="1" required>
                </div>
                <div class="form-group">
                    <label for="edit-uso-obs">Observação</label>
                    <textarea id="edit-uso-obs" rows="2">${escapeHtml(uso.observacao || '')}</textarea>
                </div>
                <div class="modal-actions">
                    <button type="button" class="btn btn-secondary btn-sm" id="cancel-edit-uso">Cancelar</button>
                    <button type="submit" class="btn btn-primary btn-sm">Salvar</button>
                </div>
            </form>
        </div>`;
        document.body.appendChild(modal);

        const closeModal = () => modal.remove();
        modal.querySelector('.close').addEventListener('click', closeModal);
        modal.querySelector('#cancel-edit-uso').addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

        modal.querySelector('#form-editar-uso').addEventListener('submit', async (e) => {
            e.preventDefault();
            const novaQuantidade = parseInt(modal.querySelector('#edit-uso-qtd').value, 10);
            const novaObs = modal.querySelector('#edit-uso-obs').value.trim();
            if (isNaN(novaQuantidade) || novaQuantidade <= 0) {
                AlertUtils.show('Quantidade inválida.', 'error');
                return;
            }
            if (!novaObs) {
                AlertUtils.show('Informe a observação do uso.', 'error');
                return;
            }
            try {
                LoadingUtils.show('Atualizando uso…');
                const { data: material, error: fetchErr } = await supabaseClient
                    .from('materiais_estoque')
                    .select('*')
                    .eq('id', uso.material_id)
                    .single();
                if (fetchErr || !material) throw new Error('Material não encontrado.');
                const diferenca = novaQuantidade - uso.quantidade;
                const novaQuantidadeEstoque = material.quantidade - diferenca;
                if (novaQuantidadeEstoque < 0) throw new Error('Estoque ficaria negativo após ajuste.');

                const { error: errUso } = await supabaseClient
                    .from('usos_materiais')
                    .update({ quantidade: novaQuantidade, observacao: novaObs })
                    .eq('id', id);
                if (errUso) throw errUso;

                const { error: errEst } = await supabaseClient
                    .from('materiais_estoque')
                    .update({ quantidade: novaQuantidadeEstoque })
                    .eq('id', uso.material_id);
                if (errEst) {
                    await supabaseClient
                        .from('usos_materiais')
                        .update({ quantidade: uso.quantidade, observacao: uso.observacao })
                        .eq('id', id);
                    throw errEst;
                }

                await DataService.loadMateriais();
                await DataService.loadUsosMateriais(AppState.paginacao.usosMateriais.pagina, 10);
                AlertUtils.show('Uso atualizado.', 'success');
                closeModal();
            } catch (err) {
                ErrorHandler.handle('editar uso material', err);
            } finally {
                LoadingUtils.hide();
            }
        });
    },
    excluirUso: async (id) => {
        if (!await ConfirmModal.show('Excluir este registro de uso? O material será devolvido ao estoque (sem alteração financeira).')) return;
        const uso = AppState.usosMateriais.find((u) => String(u.id) === String(id));
        if (!uso) { AlertUtils.show('Uso não encontrado.', 'error'); return; }
        try {
            LoadingUtils.show('Excluindo uso…');
            const { data: material, error: fetchErr } = await supabaseClient
                .from('materiais_estoque')
                .select('*')
                .eq('id', uso.material_id)
                .single();
            if (fetchErr || !material) throw new Error('Material não encontrado.');

            const { error: delErr } = await supabaseClient.from('usos_materiais').delete().eq('id', id);
            if (delErr) throw delErr;

            const { error: updErr } = await supabaseClient
                .from('materiais_estoque')
                .update({ quantidade: material.quantidade + uso.quantidade })
                .eq('id', uso.material_id);
            if (updErr) throw updErr;

            await DataService.loadMateriais();
            await DataService.loadUsosMateriais(AppState.paginacao.usosMateriais.pagina, 10);
            AlertUtils.show('Uso excluído e estoque ajustado.', 'success');
        } catch (e) {
            ErrorHandler.handle('excluir uso material', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    aplicarFiltroUsos: () => {
        AppState.filtrosUsosMateriais.materialId = DomUtils.getValue('filtro-uso-material');
        AppState.filtrosUsosMateriais.dataInicio = DomUtils.getValue('filtro-uso-data-inicio');
        AppState.filtrosUsosMateriais.dataFim = DomUtils.getValue('filtro-uso-data-fim');
        DataService.loadUsosMateriais(1, 10);
    },
    limparFiltrosUsos: () => {
        AppState.filtrosUsosMateriais = { materialId: '', dataInicio: '', dataFim: '' };
        DomUtils.setValue('filtro-uso-material', '');
        DomUtils.setValue('filtro-uso-data-inicio', '');
        DomUtils.setValue('filtro-uso-data-fim', '');
        DataService.loadUsosMateriais(1, 10);
    },
    atualizarCustoUso: () => {
        const spanCusto = DomUtils.get('uso-custo-total');
        if (!spanCusto) return;
        const select = DomUtils.get('uso-material-id');
        const selectedOption = select?.options[select.selectedIndex];
        if (!selectedOption || !selectedOption.dataset.custo) {
            spanCusto.textContent = MoneyUtils.format(0);
            return;
        }
        const custoUnitario = MoneyUtils.parse(selectedOption.dataset.custo);
        const quantidade = Math.max(0, parseInt(DomUtils.getValue('uso-qtd'), 10) || 0);
        spanCusto.textContent = MoneyUtils.format(roundMoney(custoUnitario * quantidade));
    }
};

// ==================== MÓDULO PIERCING ====================
const PiercingModule = {
    abrirModal: async (id = null) => {
        DomUtils.clearForm('form-piercing');
        if (id) {
            try {
                garantirSupabase();
                const { data, error } = await supabaseClient.from('piercings_estoque').select('*').eq('id', id).single();
                if (error) throw error;
                if (data) {
                    DomUtils.setValue('piercing-id', data.id);
                    DomUtils.setValue('piercing-nome', data.nome);
                    DomUtils.setValue('piercing-qtd', data.quantidade);
                    DomUtils.setValue('piercing-preco', data.preco_venda);
                    DomUtils.setValue('piercing-custo', data.custo_unitario || 0);
                    DomUtils.setDisplay('modal-piercing', 'block');
                }
            } catch (e) {
                ErrorHandler.handle('carregar piercing', e);
            }
        } else {
            DomUtils.setValue('piercing-qtd', '0');
            DomUtils.setValue('piercing-preco', '0');
            DomUtils.setValue('piercing-custo', '0');
            DomUtils.setDisplay('modal-piercing', 'block');
        }
    },
    salvar: async () => {
        const id = DomUtils.getValue('piercing-id');
        const nome = DomUtils.getValue('piercing-nome').trim();
        const quantidade = parseInt(DomUtils.getValue('piercing-qtd'), 10) || 0;
        const preco_venda = MoneyUtils.parse(DomUtils.getValue('piercing-preco'));
        const custo_unitario = MoneyUtils.parse(DomUtils.getValue('piercing-custo'));

        if (!nome) { AlertUtils.show('Nome obrigatório.', 'error'); return; }
        if (quantidade < 0 || preco_venda < 0 || custo_unitario < 0) {
            AlertUtils.show('Valores e quantidade não podem ser negativos.', 'error');
            return;
        }
        if (!id && custo_unitario <= 0) {
            AlertUtils.show('Para novo piercing, o Valor de Custo é obrigatório.', 'error');
            return;
        }

        try {
            LoadingUtils.show('Salvando…');
            let quantidadeAnterior = 0;
            if (id) {
                const { data, error } = await supabaseClient.from('piercings_estoque').select('quantidade').eq('id', id).single();
                if (error) throw error;
                quantidadeAnterior = data?.quantidade || 0;
            }
            await DataService.saveRecord('piercings_estoque', { nome, quantidade, preco_venda, custo_unitario }, id || null);
            const dataHoje = DateUtils.nowDate();
            if (!id) {
                if (quantidade * custo_unitario > 0) {
                    await registrarSaidaCaixa(dataHoje, roundMoney(quantidade * custo_unitario), `Compra: ${quantidade} un. de ${nome}`);
                }
            } else {
                const aumento = quantidade - quantidadeAnterior;
                if (aumento > 0 && aumento * custo_unitario > 0) {
                    await registrarSaidaCaixa(dataHoje, roundMoney(aumento * custo_unitario), `Adição ao estoque: +${aumento} un. de ${nome}`);
                }
            }
            DomUtils.setDisplay('modal-piercing', 'none');
            await DataService.loadPiercings();
            await DataService.loadVendasPiercing();
            await carregarAnalisePiercing();
            AlertUtils.show('Piercing salvo.', 'success');
        } catch (e) {
            ErrorHandler.handle('salvar piercing', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    editar: (id) => PiercingModule.abrirModal(id),
    excluir: async (id) => {
        try {
            garantirSupabase();
            const { count, error } = await supabaseClient
                .from('vendas_piercing')
                .select('*', { count: 'exact', head: true })
                .eq('piercing_id', id);
            if (error) throw error;
            if (count > 0) {
                AlertUtils.show('Este piercing possui histórico de vendas e não pode ser excluído.', 'error');
                return;
            }
            if (!await ConfirmModal.show('Excluir este piercing?')) return;
            await DataService.deleteRecord('piercings_estoque', id);
            await DataService.loadPiercings();
            await DataService.loadVendasPiercing();
            await carregarAnalisePiercing();
            AlertUtils.show('Piercing excluído.', 'success');
        } catch (e) {
            ErrorHandler.handle('excluir piercing', e);
        }
    },
    registrarVenda: async () => {
        const piercingId = DomUtils.getValue('venda-piercing-id');
        const quantidade = parseInt(DomUtils.getValue('venda-qtd'), 10) || 0;
        const cliente = DomUtils.getValue('venda-cliente').trim();
        if (!piercingId) { AlertUtils.show('Selecione um piercing.', 'error'); return; }
        if (quantidade <= 0) { AlertUtils.show('Quantidade deve ser maior que zero.', 'error'); return; }

        try {
            LoadingUtils.show('Registrando venda…');
            const { data: piercing, error: fetchErr } = await supabaseClient
                .from('piercings_estoque')
                .select('*')
                .eq('id', piercingId)
                .single();
            if (fetchErr || !piercing) throw new Error('Piercing não encontrado.');
            if (piercing.quantidade < quantidade) throw new Error(`Estoque insuficiente. Disponível: ${piercing.quantidade}`);

            const valorTotal = roundMoney(quantidade * MoneyUtils.parse(piercing.preco_venda));
            const { error: updErr } = await supabaseClient
                .from('piercings_estoque')
                .update({ quantidade: piercing.quantidade - quantidade })
                .eq('id', piercingId);
            if (updErr) throw updErr;

            const { error: insErr } = await supabaseClient
                .from('vendas_piercing')
                .insert([{
                    piercing_id: piercingId,
                    quantidade,
                    valor_total: valorTotal,
                    cliente: cliente || null,
                    data: getLocalDateString()
                }]);
            if (insErr) {
                await supabaseClient.from('piercings_estoque').update({ quantidade: piercing.quantidade }).eq('id', piercingId);
                throw insErr;
            }

            if (valorTotal > 0) {
                await registrarEntradaCaixa(
                    DateUtils.nowDate(),
                    valorTotal,
                    `Venda: ${quantidade} un. de ${piercing.nome}${cliente ? ` - ${cliente}` : ''}`
                );
            }
            await DataService.loadPiercings();
            await DataService.loadVendasPiercing();
            await carregarAnalisePiercing();
            await atualizarDashboard();
            DomUtils.setValue('venda-qtd', '1');
            DomUtils.setValue('venda-cliente', '');
            AlertUtils.show(`Venda registrada: ${MoneyUtils.format(valorTotal)}`, 'success');
        } catch (e) {
            ErrorHandler.handle('venda piercing', e);
        } finally {
            LoadingUtils.hide();
        }
    }
};

// ==================== BACKUP ====================
const BackupModule = {
    exportar: async () => {
        try {
            LoadingUtils.show('Gerando backup…');
            const tabelas = ['servicos', 'agenda', 'caixa', 'piercings_estoque', 'vendas_piercing', 'materiais_estoque', 'usos_materiais', 'studio_config'];
            const backup = { versao: 2, data_exportacao: new Date().toISOString() };
            for (const t of tabelas) {
                backup[t] = await DataService.fetchAllBatched(t, '*', [{ column: 'id', ascending: true }]);
            }
            const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `backup-dark013-${DateUtils.nowDate()}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            AlertUtils.show('Backup exportado.', 'success');
        } catch (e) {
            ErrorHandler.handle('exportar backup', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    importar: async (input) => {
        const file = input.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const backup = JSON.parse(text);
            if (!backup || typeof backup !== 'object' || !Array.isArray(backup.servicos)) {
                throw new Error('Arquivo de backup inválido.');
            }
            if (!await ConfirmModal.show(`Importar backup de ${backup.data_exportacao || 'data desconhecida'}? Isso adicionará registros e pode duplicar dados existentes.`)) {
                return;
            }
            LoadingUtils.show('Importando backup…');
            garantirSupabase();

            const piercingIdMap = new Map();
            const materialIdMap = new Map();

            const inserirComMapa = async (tabela, registros, mapa = null) => {
                for (const reg of registros || []) {
                    const { id: oldId, ...rest } = reg;
                    const { data: novo, error } = await supabaseClient.from(tabela).insert([rest]).select('id').single();
                    if (error) throw error;
                    if (mapa && oldId !== undefined && novo?.id !== undefined) {
                        mapa.set(String(oldId), novo.id);
                    }
                }
            };

            await inserirComMapa('piercings_estoque', backup.piercings_estoque, piercingIdMap);
            await inserirComMapa('materiais_estoque', backup.materiais_estoque, materialIdMap);

            for (const reg of backup.vendas_piercing || []) {
                const { id, piercing_id, ...rest } = reg;
                const mappedId = piercingIdMap.get(String(piercing_id)) ?? piercing_id;
                const { error } = await supabaseClient.from('vendas_piercing').insert([{ ...rest, piercing_id: mappedId }]);
                if (error) throw error;
            }

            for (const reg of backup.usos_materiais || []) {
                const { id, material_id, ...rest } = reg;
                const mappedId = materialIdMap.get(String(material_id)) ?? material_id;
                const { error } = await supabaseClient.from('usos_materiais').insert([{ ...rest, material_id: mappedId }]);
                if (error) throw error;
            }

            for (const tabela of ['servicos', 'agenda', 'caixa']) {
                const registros = (backup[tabela] || []).map(({ id, ...rest }) => rest);
                if (registros.length > 0) {
                    const { error } = await supabaseClient.from(tabela).insert(registros);
                    if (error) throw error;
                }
            }

            if (Array.isArray(backup.studio_config) && backup.studio_config.length > 0) {
                const { id, ...cfg } = backup.studio_config[0];
                const { error } = await supabaseClient.from('studio_config').upsert({ id: 1, ...cfg }, { onConflict: 'id' });
                if (error) console.warn('Não foi possível restaurar studio_config:', error);
            }

            await recalcularSaldosSilencioso();
            AlertUtils.show('Backup importado com sucesso! Recarregando…', 'success');
            setTimeout(() => location.reload(), 1500);
        } catch (e) {
            ErrorHandler.handle('importar backup', e);
        } finally {
            LoadingUtils.hide();
            input.value = '';
        }
    }
};

// ==================== EXEMPLOS E CONFIGURAÇÕES ====================
const ExemplosModule = {
    popularPiercings: async () => {
        if (!await ConfirmModal.show('Adicionar piercings de exemplo?')) return;
        const exemplos = [
            { nome: 'Piercing Nariz Cristal', quantidade: 10, preco_venda: 80.00, custo_unitario: 25.00 },
            { nome: 'Piercing Septo Aço', quantidade: 8, preco_venda: 120.00, custo_unitario: 35.00 },
            { nome: 'Piercing Lábio Argola', quantidade: 5, preco_venda: 70.00, custo_unitario: 20.00 }
        ];
        try {
            LoadingUtils.show('Adicionando…');
            for (const item of exemplos) {
                const { data: existente, error: checkErr } = await supabaseClient.from('piercings_estoque').select('id').eq('nome', item.nome).maybeSingle();
                if (checkErr) throw checkErr;
                if (!existente) {
                    const { error: insErr } = await supabaseClient.from('piercings_estoque').insert([item]);
                    if (insErr) throw insErr;
                }
            }
            await DataService.loadPiercings();
            await DataService.loadVendasPiercing();
            await carregarAnalisePiercing();
            AlertUtils.show('Exemplos adicionados.', 'success');
        } catch (e) {
            ErrorHandler.handle('exemplos piercings', e);
        } finally {
            LoadingUtils.hide();
        }
    },
    popularMateriais: async () => {
        if (!await ConfirmModal.show('Adicionar materiais de exemplo?')) return;
        const exemplos = [
            { nome: 'Agulha 1207RL', quantidade: 50, valor_unitario: 2.50 },
            { nome: 'Tinta Preta Intenze', quantidade: 8, valor_unitario: 45.00 },
            { nome: 'Luvas Descartáveis M', quantidade: 100, valor_unitario: 0.80 }
        ];
        try {
            LoadingUtils.show('Adicionando…');
            for (const item of exemplos) {
                const { data: existente, error: checkErr } = await supabaseClient.from('materiais_estoque').select('id').eq('nome', item.nome).maybeSingle();
                if (checkErr) throw checkErr;
                if (!existente) {
                    const { error: insErr } = await supabaseClient.from('materiais_estoque').insert([item]);
                    if (insErr) throw insErr;
                }
            }
            await DataService.loadMateriais();
            await DataService.loadUsosMateriais(1, 10);
            AlertUtils.show('Exemplos adicionados.', 'success');
        } catch (e) {
            ErrorHandler.handle('exemplos materiais', e);
        } finally {
            LoadingUtils.hide();
        }
    }
};

const ConfigModule = {
    salvar: async () => {
        const novoValor = parseInt(DomUtils.getValue('config-repasse-estudio'), 10);
        if (isNaN(novoValor) || novoValor < 0 || novoValor > 100) {
            AlertUtils.show('Porcentagem inválida (0–100).', 'error');
            return;
        }
        try {
            LoadingUtils.show('Salvando ajuste…');
            garantirSupabase();
            const { error } = await supabaseClient
                .from('studio_config')
                .upsert({ id: 1, repasse_porcentagem_estudio: novoValor }, { onConflict: 'id' });
            if (error) throw error;
            AppState.config.repasseEstudio = novoValor;
            atualizarLabelsRepasse();
            await Promise.all([
                DataService.loadServicos(AppState.paginacao.servicos.pagina),
                atualizarDashboard(),
                carregarRelatorios()
            ]);
            AlertUtils.show('Porcentagem do estúdio atualizada.', 'success');
        } catch (e) {
            ErrorHandler.handle('salvar ajuste de repasse', e);
        } finally {
            LoadingUtils.hide();
        }
    }
};

// ==================== INICIALIZAÇÃO ====================
async function testarConexao() {
    const statusEl = DomUtils.get('status-nuvem');
    if (!supabaseClient) {
        if (statusEl) {
            statusEl.textContent = 'Desconectado';
            statusEl.className = 'connection-label status-error';
        }
        return false;
    }
    try {
        const { error } = await supabaseClient.from('caixa').select('id').limit(1);
        if (error) throw error;
        if (statusEl) {
            statusEl.textContent = 'Conectado';
            statusEl.className = 'connection-label status-connected';
        }
        return true;
    } catch (err) {
        if (statusEl) {
            statusEl.textContent = 'Falha na conexão';
            statusEl.className = 'connection-label status-error';
        }
        ErrorHandler.handle('conexão', err);
        return false;
    }
}

async function carregarConfiguracoes() {
    try {
        garantirSupabase();
        const { data, error } = await supabaseClient
            .from('studio_config')
            .select('repasse_porcentagem_estudio')
            .eq('id', 1)
            .maybeSingle();
        if (error) throw error;
        if (data && data.repasse_porcentagem_estudio !== null && data.repasse_porcentagem_estudio !== undefined) {
            AppState.config.repasseEstudio = Number(data.repasse_porcentagem_estudio);
        }
    } catch (e) {
        console.warn('Usando valor padrão de repasse:', e);
    } finally {
        atualizarLabelsRepasse();
    }
}

async function carregarDadosPrincipais() {
    await Promise.all([
        DataService.loadCaixa(1, 10, ''),
        DataService.loadServicos(1, 10),
        DataService.loadAgenda(1, 10),
        DataService.loadPiercings(),
        DataService.loadVendasPiercing(),
        DataService.loadMateriais(),
        DataService.loadUsosMateriais(1, 10)
    ]);
    await Promise.all([
        carregarAnalisePiercing(),
        atualizarDashboard(),
        carregarRelatorios()
    ]);
}

async function carregarDadosSecao(sectionId) {
    const map = {
        dashboard: () => atualizarDashboard(),
        caixa: () => DataService.loadCaixa(1, 10, DomUtils.getValue('search-caixa')),
        servicos: () => DataService.loadServicos(1, 10),
        agenda: () => DataService.loadAgenda(1, 10),
        relatorios: () => carregarRelatorios(),
        piercing: async () => {
            await DataService.loadPiercings();
            await DataService.loadVendasPiercing();
            await carregarAnalisePiercing();
        },
        materiais: async () => {
            await DataService.loadMateriais();
            await DataService.loadUsosMateriais(1, 10);
        },
        ajustes: () => {
            DomUtils.setValue('config-repasse-estudio', String(AppState.config.repasseEstudio));
        }
    };
    if (map[sectionId]) await map[sectionId]();
}

function setupEventListeners() {
    if (listenersInitialized) return;
    listenersInitialized = true;

    // Menu mobile
    DomUtils.get('btn-menu-toggle')?.addEventListener('click', () => {
        const sidebar = DomUtils.get('sidebar');
        const backdrop = DomUtils.get('sidebar-backdrop');
        const isOpen = sidebar?.classList.toggle('open');
        backdrop?.classList.toggle('open', Boolean(isOpen));
        DomUtils.get('btn-menu-toggle')?.setAttribute('aria-expanded', String(Boolean(isOpen)));
    });
    DomUtils.get('sidebar-backdrop')?.addEventListener('click', fecharSidebarMobile);

    // Navegação principal (sidebar)
    document.querySelectorAll('.nav-item').forEach((btn) => {
        btn.addEventListener('click', () => {
            const sectionId = btn.getAttribute('data-section');
            const title = btn.getAttribute('data-title') || '';
            document.querySelectorAll('.section').forEach((s) => s.classList.remove('active'));
            DomUtils.get(sectionId)?.classList.add('active');
            document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            if (title) DomUtils.setText('page-title', title);
            fecharSidebarMobile();
            carregarDadosSecao(sectionId);
        });
    });

    // Sub-abas internas (Piercing e Materiais)
    document.querySelectorAll('.subnav').forEach((nav) => {
        const section = nav.closest('.section');
        if (!section) return;
        nav.querySelectorAll('.subnav-item').forEach((tab) => {
            tab.addEventListener('click', () => {
                const targetId = tab.getAttribute('data-subtab');
                nav.querySelectorAll('.subnav-item').forEach((t) => t.classList.remove('active'));
                tab.classList.add('active');
                section.querySelectorAll('.subtab-panel').forEach((p) => p.classList.remove('active'));
                DomUtils.get(targetId)?.classList.add('active');
                if (targetId === 'piercing-tab-analise') {
                    carregarAnalisePiercing();
                } else if (targetId === 'materiais-tab-historico') {
                    DataService.loadUsosMateriais(1, 10);
                }
            });
        });
    });

    // Fechar modais
    document.querySelectorAll('.close[data-modal]').forEach((close) => {
        close.addEventListener('click', () => {
            const modalId = close.getAttribute('data-modal');
            if (modalId) {
                DomUtils.setDisplay(modalId, 'none');
                if (modalId === 'modal-servico') pendingAgendaId = null;
                if (modalId === 'modal-agenda') AgendaModule._isReagendamento = false;
            }
        });
    });

    // Submits dos formulários
    DomUtils.get('form-caixa')?.addEventListener('submit', (e) => { e.preventDefault(); CaixaModule.salvar(); });
    DomUtils.get('form-servico')?.addEventListener('submit', (e) => { e.preventDefault(); ServicosModule.salvar(); });
    DomUtils.get('form-agenda')?.addEventListener('submit', (e) => { e.preventDefault(); AgendaModule.salvar(); });
    DomUtils.get('form-piercing')?.addEventListener('submit', (e) => { e.preventDefault(); PiercingModule.salvar(); });
    DomUtils.get('form-material')?.addEventListener('submit', (e) => { e.preventDefault(); MateriaisModule.salvar(); });
    DomUtils.get('form-config-repasse')?.addEventListener('submit', (e) => { e.preventDefault(); ConfigModule.salvar(); });

    // Caixa
    DomUtils.get('btn-novo-caixa')?.addEventListener('click', () => CaixaModule.abrirModal());
    DomUtils.get('btn-recalcular-saldos')?.addEventListener('click', () => CaixaModule.recalcularSaldos());
    DomUtils.get('search-caixa')?.addEventListener('input', () => CaixaModule.filtrar());
    DomUtils.get('btn-filtrar-caixa')?.addEventListener('click', () => CaixaModule.aplicarFiltroPeriodo());
    DomUtils.get('btn-limpar-filtros-caixa')?.addEventListener('click', () => CaixaModule.limparFiltros());

    // Serviços
    DomUtils.get('btn-novo-servico')?.addEventListener('click', () => { pendingAgendaId = null; ServicosModule.abrirModal(); });
    DomUtils.get('limpar-filtros-servicos')?.addEventListener('click', () => ServicosModule.limparFiltros());
    DomUtils.get('search-servicos')?.addEventListener('input', () => ServicosModule.filtrar());
    ['filtro-tatuador-servico', 'filtro-tipo-servico', 'filtro-pagamento', 'filtro-data-servico'].forEach((id) => {
        DomUtils.get(id)?.addEventListener('change', () => ServicosModule.filtrar());
    });
    DomUtils.get('servico-tatuador')?.addEventListener('change', () => ServicosModule.calcularRepasse());
    DomUtils.get('servico-valor1')?.addEventListener('input', () => ServicosModule.calcularTotal());
    DomUtils.get('servico-valor2')?.addEventListener('input', () => ServicosModule.calcularTotal());

    // Agenda
    DomUtils.get('btn-novo-agendamento')?.addEventListener('click', () => AgendaModule.abrirModal());
    DomUtils.get('filtrar-agenda-hoje')?.addEventListener('click', () => AgendaModule.filtrarHoje());
    DomUtils.get('limpar-filtros-agenda')?.addEventListener('click', () => AgendaModule.limparFiltros());
    ['filtro-tatuador-agenda', 'filtro-status-agenda', 'filtro-data-agenda'].forEach((id) => {
        DomUtils.get(id)?.addEventListener('change', () => AgendaModule.filtrar());
    });

    // Piercing
    DomUtils.get('btn-add-piercing')?.addEventListener('click', () => PiercingModule.abrirModal());
    DomUtils.get('btn-registrar-venda')?.addEventListener('click', () => PiercingModule.registrarVenda());
    DomUtils.get('btn-popular-piercings')?.addEventListener('click', () => ExemplosModule.popularPiercings());

    // Materiais
    DomUtils.get('btn-add-material')?.addEventListener('click', () => MateriaisModule.abrirModal());
    DomUtils.get('btn-usar-material')?.addEventListener('click', () => MateriaisModule.registrarUso());
    DomUtils.get('btn-popular-materiais')?.addEventListener('click', () => ExemplosModule.popularMateriais());
    DomUtils.get('btn-filtrar-usos')?.addEventListener('click', () => MateriaisModule.aplicarFiltroUsos());
    DomUtils.get('btn-limpar-filtros-usos')?.addEventListener('click', () => MateriaisModule.limparFiltrosUsos());
    DomUtils.get('uso-material-id')?.addEventListener('change', () => MateriaisModule.atualizarCustoUso());
    DomUtils.get('uso-qtd')?.addEventListener('input', () => MateriaisModule.atualizarCustoUso());

    // Ajustes / Backup
    DomUtils.get('btn-exportar-backup')?.addEventListener('click', () => BackupModule.exportar());
    DomUtils.get('btn-importar-backup')?.addEventListener('click', () => DomUtils.get('import-backup')?.click());
    DomUtils.get('import-backup')?.addEventListener('change', (e) => BackupModule.importar(e.target));
    DomUtils.get('btn-sincronizar')?.addEventListener('click', async () => {
        LoadingUtils.show('Sincronizando dados…');
        try {
            await carregarConfiguracoes();
            await carregarDadosPrincipais();
            AlertUtils.show('Dados sincronizados.', 'success');
        } catch (err) {
            ErrorHandler.handle('sincronizar', err);
        } finally {
            LoadingUtils.hide();
        }
    });

    // Delegação de ações das tabelas
    document.body.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-acao]');
        if (!btn) return;
        const acao = btn.dataset.acao;
        const id = btn.dataset.id;
        if (acao === 'editar-caixa') CaixaModule.editar(id);
        else if (acao === 'excluir-caixa') await CaixaModule.excluir(id);
        else if (acao === 'editar-servico') await ServicosModule.editar(id);
        else if (acao === 'excluir-servico') await ServicosModule.excluir(id);
        else if (acao === 'comprovante-servico') {
            const servico = AppState.servicos.find((s) => String(s.id) === String(id));
            if (servico) await gerarComprovanteServicoPDF(servico);
            else AlertUtils.show('Serviço não encontrado para gerar comprovante.', 'error');
        }
        else if (acao === 'realizar-servico') AgendaModule.realizarServico(id);
        else if (acao === 'reagendar-agenda') await AgendaModule.reagendar(id);
        else if (acao === 'cancelar-agenda') await AgendaModule.cancelar(id);
        else if (acao === 'editar-agenda') await AgendaModule.editar(id);
        else if (acao === 'excluir-agenda') await AgendaModule.excluir(id);
        else if (acao === 'editar-piercing') await PiercingModule.editar(id);
        else if (acao === 'excluir-piercing') await PiercingModule.excluir(id);
        else if (acao === 'editar-material') await MateriaisModule.editar(id);
        else if (acao === 'excluir-material') await MateriaisModule.excluir(id);
        else if (acao === 'editar-uso-material') MateriaisModule.editarUso(id);
        else if (acao === 'excluir-uso-material') await MateriaisModule.excluirUso(id);
    });
}

async function inicializarApp() {
    setupEventListeners();
    const conectado = await testarConexao();
    if (conectado) {
        await carregarConfiguracoes();
        await carregarDadosPrincipais();
    }
}

document.addEventListener('DOMContentLoaded', checkSession);