// Painel de Gestão de Negativações - JavaScript Principal

// Global Variables
let currentSection = 'dashboard';
let currentImportType = '';
let charts = {};

// Initialize Application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    setupNavigation();
    setupEventListeners();
    loadDashboard();
    
    // Load initial data
    refreshDashboard();
}

// Navigation Setup
function setupNavigation() {
    const navLinks = document.querySelectorAll('[data-section]');
    
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.getAttribute('data-section');
            showSection(section);
            
            // Update active nav link
            navLinks.forEach(l => l.classList.remove('active'));
            this.classList.add('active');
        });
    });
}

function showSection(section) {
    // Hide all sections
    const sections = document.querySelectorAll('.content-section');
    sections.forEach(s => s.style.display = 'none');
    
    // Show selected section
    const targetSection = document.getElementById(section + '-section');
    if (targetSection) {
        targetSection.style.display = 'block';
        targetSection.classList.add('fade-in');
        currentSection = section;
        
        // Load section-specific data
        switch(section) {
            case 'dashboard':
                refreshDashboard();
                break;
            case 'novos-lancamentos':
                refreshClients();
                break;
            case 'historico-geral':
                refreshHistory();
                break;
            case 'gestao-caducados':
                refreshExpired();
                break;
        }
    }
}

// Event Listeners Setup
function setupEventListeners() {
    // Select all checkbox
    document.getElementById('select-all-clients').addEventListener('change', function() {
        const checkboxes = document.querySelectorAll('#novos-lancamentos-tbody input[type="checkbox"]');
        checkboxes.forEach(cb => cb.checked = this.checked);
    });

    // Event listener para o botão de salvar edição do histórico
    document.getElementById('saveClientEditBtn').addEventListener('click', saveClientEdit);

    // Event listener para o botão de mover selecionados
    document.getElementById('moveSelectedBtn').addEventListener('click', moveSelectedToHistory);

    // Event listener para o botão de atualizar do histórico
    document.getElementById('refreshHistoryBtn').addEventListener('click', refreshHistory);

    // Event listener para o botão de atualizar dos caducados
    document.getElementById('refreshExpiredBtn').addEventListener('click', refreshExpired);

    // Event listener para o botão de importar arquivo
    document.getElementById('importFileBtn').addEventListener('click', uploadFile);

    // Event listener para o filtro de status do histórico
    document.getElementById('filter-status').addEventListener('change', refreshHistory);

    // Event listener para a busca do histórico
    document.getElementById('search-history').addEventListener('input', refreshHistory);

    // Event listener para o botão de selecionar todos duplicados
    document.getElementById('select-duplicate-clients').addEventListener('click', selectDuplicateClients);

    // Event listener para o botão de excluir todos duplicados
    document.getElementById('delete-duplicate-clients').addEventListener('click', deleteDuplicateClients);

    // Event listener para o botão de excluir todos os clientes
    document.getElementById('delete-all-clients').addEventListener('click', deleteAllClients);

    // Event listener para o campo de busca por código em novos lançamentos
    document.getElementById('search-novos-lancamentos').addEventListener('input', refreshClients);

    // Event listener para o botão de atualizar clientes
    document.getElementById('refreshClientsBtn').addEventListener('click', refreshClients);
}

// API Helper Functions
async function apiCall(endpoint, options = {}) {
    showLoading(true);
    
    try {
        const response = await fetch(`/api${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Erro na requisição');
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        showAlert('Erro: ' + error.message, 'danger');
        throw error;
    } finally {
        showLoading(false);
    }
}

// Dashboard Functions
async function refreshDashboard() {
    try {
        const data = await apiCall('/dashboard/summary');
        
        updateKPICards(data.kpis);
        updateCharts(data.charts);
        
    } catch (error) {
        console.error('Erro ao carregar dashboard:', error);
    }
}

function updateKPICards(kpis) {
    const kpiContainer = document.getElementById('kpi-cards');
    
    const kpiData = [
        {
            label: 'Dívida Ativa Total',
            value: formatCurrency(kpis.dividaAtivaTotal), 
            class: 'danger'
        },
        {
            label: 'Total Recuperado',
            value: formatCurrency(kpis.totalRecuperado),
            icon: 'fas fa-check-circle',
            class: 'success'
        },
        {
            label: 'Clientes Ativos',
            value: kpis.clientesAtivos,
            icon: 'fas fa-users',
            class: 'info'
        },
        {
            label: 'Pendentes Análise',
            value: kpis.pendentesAnalise,
            icon: 'fas fa-clock',
            class: 'warning'
        },
        {
            label: 'Não Localizados',
            value: kpis.errosLocalizacao,
            icon: 'fas fa-question-circle',
            class: 'secondary'
        },
        {
            label: 'Dívidas Caducadas',
            value: kpis.dividasCaducadas,
            icon: 'fas fa-exclamation-triangle',
            class: 'info'
        }
    ];
    
    kpiContainer.innerHTML = kpiData.map(kpi => `
        <div class="col-lg-2 col-md-4 col-sm-6 mb-3">
            <div class="kpi-card ${kpi.class}">
                <div class="kpi-icon">
                    <i class="${kpi.icon}"></i>
                </div>
                <div class="kpi-value">${kpi.value}</div>
                <div class="kpi-label">${kpi.label}</div>
            </div>
        </div>
    `).join('');
}

function updateCharts(chartData) {
    // Destroy existing charts
    if (charts.statusChart) {
        charts.statusChart.destroy();
    }
    if (charts.trendsChart) {
        charts.trendsChart.destroy();
    }
    
    // Status Distribution Chart
    const statusCtx = document.getElementById('statusChart').getContext('2d');
    charts.statusChart = new Chart(statusCtx, {
        type: 'pie',
        data: {
            labels: chartData.statusDistribution.labels,
            datasets: [{
                data: chartData.statusDistribution.data,
                backgroundColor: [
                    '#dc3545', // Danger
                    '#0dcaf0', // Info
                    '#198754', // Success
                    '#ffc107', // Warning
                    '#6c757d', // Secondary
                    '#fd7e14'  // Orange
                ],
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        usePointStyle: true
                    }
                }
            }
        }
    });
    
    // Monthly Trends Chart
    const trendsCtx = document.getElementById('trendsChart').getContext('2d');
    charts.trendsChart = new Chart(trendsCtx, {
        type: 'bar',
        data: {
            labels: chartData.monthlyTrends.labels,
            datasets: [{
                label: 'Negativações',
                data: chartData.monthlyTrends.datasets[0].data,
                backgroundColor: '#dc3545',
                borderColor: '#dc3545',
                borderWidth: 1
            }, {
                label: 'Baixas (Pagamentos)',
                data: chartData.monthlyTrends.datasets[1].data,
                backgroundColor: '#198754',
                borderColor: '#198754',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            },
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        padding: 20,
                        usePointStyle: true
                    }
                }
            }
        }
    });
}

// Clients Functions (Novos Lançamentos)
async function refreshClients() {
    try {
        const search = document.getElementById("search-novos-lancamentos").value;
        const params = new URLSearchParams();
        if (search) params.append("search", search);

        const data = await apiCall(`/clients?${params.toString()}`);
        updateClientsTable(data.clients);
    } catch (error) {
        console.error("Erro ao carregar clientes:", error);
    }
}

function updateClientsTable(clients) {
    const tbody = document.getElementById('novos-lancamentos-tbody');
    
    if (clients.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center text-muted py-4">
                    <i class="fas fa-inbox fa-2x mb-2"></i><br>
                    Nenhum cliente encontrado
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = clients.map(client => `
        <tr class="${client.isDuplicate ? 'duplicate-warning' : ''} ${!client.cpf_valido ? 'cpf-invalid' : ''}">
            <td>
                <input type="checkbox" value="${client.id}" class="client-checkbox">
            </td>
            <td>
                ${client.codigo}
                ${client.isDuplicate ? '<i class="fas fa-exclamation-triangle duplicate-icon" title="Cliente duplicado"></i>' : ''}
            </td>
            <td class="text-truncate" title="${client.nome}">${client.nome}</td>
            <td>
                <span class="${client.cpf_valido ? 'text-success' : 'text-danger'}">
                    ${client.cpf || 'N/A'}
                    ${client.cpf && !client.cpf_valido ? '<i class="fas fa-times ms-1" title="CPF inválido"></i>' : ''}
                </span>
            </td>
            <td>${client.data_inicio_divida || 'N/A'}</td>
            <td>
                ${client.tempo_divida_anos ? client.tempo_divida_anos + ' anos' : ''}
                ${client.tempo_divida_meses ? client.tempo_divida_meses + ' meses' : ''}
                ${!client.tempo_divida_anos && !client.tempo_divida_meses ? 'N/A' : ''}
            </td>
            <td>
                <span class="status-badge status-${client.status.toLowerCase().replace(/[^a-z]/g, '-')}">${client.status}</span>
            </td>
            <td>
                <button class="btn btn-sm btn-outline-primary" onclick="editClient('${client.id}')">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger ms-1" onclick="deleteClient('${client.id}')">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

// History Functions
async function refreshHistory() {
    try {
        const status = document.getElementById('filter-status').value;
        const search = document.getElementById('search-history').value;
        
        const params = new URLSearchParams();
        if (status !== 'all') params.append('status', status);
        if (search) params.append('search', search);
        
        const data = await apiCall(`/clients/history?${params.toString()}`);
        updateHistoryTable(data.clients);
    } catch (error) {
        console.error('Erro ao carregar histórico:', error);
    }
}

function updateHistoryTable(clients) {
    const tbody = document.getElementById('historico-tbody');
    
    if (clients.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="text-center text-muted py-4">
                    <i class="fas fa-inbox fa-2x mb-2"></i><br>
                    Nenhum cliente encontrado
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = clients.map(client => {
        const valorInicial = parseFloat(client.valor_inicial) || 0;
        const valorFinal = valorInicial + 7.90;
        const isExpired = client.status === 'Caducou';
        
        return `
            <tr class="${isExpired ? 'expired-row' : ''}">
                <td>
                    <span class="status-badge status-${client.status.toLowerCase().replace(/[^a-z]/g, '-')}">${client.status}</span>
                </td>
                <td>${client.codigo}</td>
                <td class="text-truncate" title="${client.nome}">${client.nome}</td>
                <td>
                    <input type="text" class="form-control form-control-sm" value="${client.cpf || ''}" onchange="updateClientField('${client.id}', 'cpf', this.value)">
                </td>
                <td>${client.data_inicio_divida || 'N/A'}</td>
                <td>
                    <input type="number" step="0.01" class="form-control form-control-sm" value="${valorInicial.toFixed(2)}" onchange="updateClientField('${client.id}', 'valor_inicial', parseFloat(this.value))">
                </td>
                <td>${formatCurrency(valorFinal)}</td>
                <td>
                    ${client.tempo_divida_anos ? client.tempo_divida_anos + ' anos' : ''}
                    ${client.tempo_divida_meses ? client.tempo_divida_meses + ' meses' : ''}
                    ${!client.tempo_divida_anos && !client.tempo_divida_meses ? 'N/A' : ''}
                </td>
                <td>
                    <button class="btn btn-sm btn-outline-primary me-1" onclick="editHistoryClient('${client.id || client.codigo}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-sm btn-outline-danger" onclick="deleteHistoryClient('${client.id || client.codigo}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

// Expired Clients Functions
async function refreshExpired() {
    try {
        const data = await apiCall('/clients/expired');
        updateExpiredTable(data.clients);
    } catch (error) {
        console.error('Erro ao carregar clientes caducados:', error);
    }
}

function updateExpiredTable(clients) {
    const tbody = document.getElementById('caducados-tbody');
    
    if (clients.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="text-center text-muted py-4">
                    <i class="fas fa-check-circle fa-2x mb-2 text-success"></i><br>
                    Nenhum cliente caducado encontrado
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = clients.map(client => `
        <tr>
            <td>${client.codigo}</td>
            <td class="text-truncate" title="${client.nome}">${client.nome}</td>
            <td>${client.cpf || 'N/A'}</td>
            <td>${client.data_inicio_divida || 'N/A'}</td>
            <td>
                ${client.tempo_divida_anos ? client.tempo_divida_anos + ' anos' : ''}
                ${client.tempo_divida_meses ? client.tempo_divida_meses + ' meses' : ''}
                ${!client.tempo_divida_anos && !client.tempo_divida_meses ? 'N/A' : ''}
            </td>
            <td>
                <button class="btn btn-sm btn-outline-success" onclick="relaunchClient('${client.id || client.codigo}')">
                    <i class="fas fa-redo me-1"></i>Relançar
                </button>
            </td>
        </tr>
    `).join('');
}

// Import Functions
function showImportModal(type) {
    currentImportType = type;
    const modal = new bootstrap.Modal(document.getElementById('importModal'));
    const title = document.getElementById('importModalTitle');
    const help = document.getElementById('importHelp');
    const fileInput = document.getElementById('importFile');
    
    if (type === 'txt') {
        title.textContent = 'Importar Relatório TXT';
        help.textContent = 'Selecione um arquivo .txt com o relatório de clientes em atraso.';
        fileInput.accept = '.txt';
    } else {
        title.textContent = 'Importar Planilha Excel/CSV';
        help.textContent = 'Selecione um arquivo .xlsx, .xls ou .csv com dados históricos.';
        fileInput.accept = '.xlsx,.xls,.csv';
    }
    
    modal.show();
}

async function uploadFile() {
    const fileInput = document.getElementById('importFile');
    const file = fileInput.files[0];
    
    if (!file) {
        showAlert('Selecione um arquivo para importar.', 'warning');
        return;
    }
    
    const formData = new FormData();
    formData.append('file', file);
    
    const progressBar = document.getElementById('importProgress');
    const progressBarInner = progressBar.querySelector('.progress-bar');
    
    progressBar.style.display = 'block';
    progressBarInner.style.width = '0%';
    
    try {
        const endpoint = currentImportType === 'txt' ? '/import/txt' : '/import/excel';
        
        // Simulate progress
        let progress = 0;
        const progressInterval = setInterval(() => {
            progress += 10;
            progressBarInner.style.width = progress + '%';
            if (progress >= 90) clearInterval(progressInterval);
        }, 100);
        
        const response = await fetch(`/api${endpoint}`, {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        clearInterval(progressInterval);
        progressBarInner.style.width = '100%';
        
        if (data.success) {
            showAlert(`Importação concluída! ${data.totalAdded} clientes adicionados.`, 'success');
            
            // Close modal
            const modal = bootstrap.Modal.getInstance(document.getElementById('importModal'));
            modal.hide();
            
            // Refresh current section
            if (currentSection === 'novos-lancamentos') {
                refreshClients();
            } else if (currentSection === 'historico-geral') {
                refreshHistory();
            }
            
            // Refresh dashboard
            refreshDashboard();
        } else {
            showAlert('Erro na importação: ' + data.error, 'danger');
        }
        
    } catch (error) {
        console.error('Erro no upload:', error);
        showAlert('Erro no upload: ' + error.message, 'danger');
    } finally {
        setTimeout(() => {
            progressBar.style.display = 'none';
            progressBarInner.style.width = '0%';
        }, 1000);
    }
}

// Client Management Functions
async function moveSelectedToHistory() {
    const checkboxes = document.querySelectorAll('#novos-lancamentos-tbody input[type="checkbox"]:checked');
    
    if (checkboxes.length === 0) {
        showAlert('Selecione pelo menos um cliente.', 'warning');
        return;
    }
    
    const status = prompt('Digite o status para os clientes selecionados (ex: Pendente de Análise, Feito, Negativado, Inadimplente, Baixa, N/Localizado, Caducou):', 'Pendente de Análise');
    if (!status) return;
    
    const clientIds = Array.from(checkboxes).map(cb => cb.value);
    
    try {
        for (const id of clientIds) {
            await apiCall(`/clients/${id}/move-to-history`, {
                method: 'POST',
                body: JSON.stringify({ status })
            });
        }
        showAlert('Clientes movidos para o histórico com sucesso!', 'success');
        refreshClients();
        refreshDashboard();
    } catch (error) {
        console.error('Erro ao mover clientes:', error);
        showAlert('Erro ao mover clientes: ' + error.message, 'danger');
    }
}

async function selectDuplicateClients() {
    const clients = await apiCall('/clients');
    const duplicateCodes = new Set();
    
    clients.clients.forEach(client => {
        if (client.isDuplicate) {
            duplicateCodes.add(client.codigo);
        }
    });

    const checkboxes = document.querySelectorAll('#novos-lancamentos-tbody input[type="checkbox"]');
    checkboxes.forEach(cb => {
        const clientRow = cb.closest('tr');
        const clientCode = clientRow.querySelector('td:nth-child(2)').textContent.trim();
        if (duplicateCodes.has(clientCode)) {
            cb.checked = true;
        }
    });
}

async function deleteDuplicateClients() {
    const confirmed = confirm('Tem certeza que deseja excluir todos os clientes duplicados selecionados?');
    if (!confirmed) return;

    const checkboxes = document.querySelectorAll('#novos-lancamentos-tbody input[type="checkbox"]:checked');
    const clientIdsToDelete = Array.from(checkboxes)
        .filter(cb => cb.closest('tr').classList.contains('duplicate-warning'))
        .map(cb => cb.value);

    if (clientIdsToDelete.length === 0) {
        showAlert('Nenhum cliente duplicado selecionado para exclusão.', 'warning');
        return;
    }

    try {
        for (const id of clientIdsToDelete) {
            await apiCall(`/clients/${id}`, { method: 'DELETE' });
        }
        showAlert('Clientes duplicados excluídos com sucesso!', 'success');
        refreshClients();
        refreshDashboard();
    } catch (error) {
        console.error('Erro ao excluir clientes duplicados:', error);
        showAlert('Erro ao excluir clientes duplicados: ' + error.message, 'danger');
    }
}

async function deleteAllClients() {
    const confirmed = confirm('Tem certeza que deseja excluir TODOS os clientes selecionados? Esta ação é irreversível.');
    if (!confirmed) return;

    const checkboxes = document.querySelectorAll('#novos-lancamentos-tbody input[type="checkbox"]:checked');
    const clientIdsToDelete = Array.from(checkboxes).map(cb => cb.value);

    if (clientIdsToDelete.length === 0) {
        showAlert('Nenhum cliente selecionado para exclusão.', 'warning');
        return;
    }

    try {
        for (const id of clientIdsToDelete) {
            await apiCall(`/clients/${id}`, { method: 'DELETE' });
        }
        showAlert('Todos os clientes selecionados foram excluídos com sucesso!', 'success');
        refreshClients();
        refreshDashboard();
    } catch (error) {
        console.error('Erro ao excluir todos os clientes:', error);
        showAlert('Erro ao excluir todos os clientes: ' + error.message, 'danger');
    }
}

async function editHistoryClient(id) {
    try {
        const data = await apiCall(`/clients/${id}`);
        const client = data.client;
        
        document.getElementById("editClientId").value = id;
        document.getElementById("editClientNome").value = client.nome;
        document.getElementById("editClientStatus").value = client.status;
        document.getElementById("editClientCpf").value = client.cpf || '';
        document.getElementById("editClientValorInicial").value = (client.valor_inicial || 0).toFixed(2);
        
        // Formatar a data para o input type="date"
        if (client.data_inicio_divida) {
            const [day, month, year] = client.data_inicio_divida.split("/");
            document.getElementById("editClientDataInicio").value = `${year}-${month}-${day}`;
        } else {
            document.getElementById("editClientDataInicio").value = "";
        }

        const modal = new bootstrap.Modal(document.getElementById("editClientModal"));
        modal.show();
        
    } catch (error) {
        console.error("Erro ao carregar cliente do histórico:", error);
    }
}

async function saveClientEdit() {
    const id = document.getElementById("editClientId").value;
    const nome = document.getElementById("editClientNome").value;
    const status = document.getElementById("editClientStatus").value;
    const dataInicio = document.getElementById("editClientDataInicio").value;
    const cpf = document.getElementById("editClientCpf").value;
    const valorInicial = parseFloat(document.getElementById("editClientValorInicial").value);
    
    const updates = { nome, status, cpf, valor_inicial: valorInicial };
    if (dataInicio) {
        updates.data_inicio_divida = formatDateToBR(dataInicio);
    }
    
    try {
        await apiCall(`/clients/${id}`, {
            method: "PUT",
            body: JSON.stringify(updates)
        });
        
        showAlert("Cliente atualizado com sucesso!", "success");
        
        const modal = bootstrap.Modal.getInstance(document.getElementById("editClientModal"));
        modal.hide();
        
        // Atualizar a seção correta após a edição
        if (currentSection === "novos-lancamentos") {
            refreshClients();
        } else if (currentSection === "historico-geral") {
            refreshHistory();
        } else if (currentSection === "gestao-caducados") {
            refreshExpired();
        }
        
    } catch (error) {
        console.error("Erro ao atualizar cliente:", error);
    }
}

async function updateClientField(id, field, value) {
    try {
        const updates = {};
        updates[field] = value;
        
        await apiCall(`/clients/${id}`, {
            method: "PUT",
            body: JSON.stringify(updates)
        });
        
        showAlert("Campo atualizado com sucesso!", "success");
        
    } catch (error) {
        console.error("Erro ao atualizar campo:", error);
        showAlert("Erro ao atualizar campo: " + error.message, "danger");
    }
}

// Utility Functions
function showAlert(message, type) {
    const alertPlaceholder = document.getElementById('alertPlaceholder');
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
        <div class="alert alert-${type} alert-dismissible fade show" role="alert">
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        </div>
    `;
    alertPlaceholder.append(wrapper);
    
    setTimeout(() => {
        const alert = wrapper.querySelector('.alert');
        if (alert) {
            bootstrap.Alert.getInstance(alert).close();
        }
    }, 5000);
}

function showLoading(show) {
    const spinner = document.getElementById('loadingSpinner');
    if (show) {
        spinner.style.display = 'flex';
    } else {
        spinner.style.display = 'none';
    }
}

function formatCurrency(value) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(value);
}

function formatDate(isoString) {
    if (!isoString) return 'N/A';
    const date = new Date(isoString);
    return date.toLocaleDateString('pt-BR');
}

function formatDateToBR(dateString) {
    // Converte 'YYYY-MM-DD' para 'DD/MM/YYYY'
    if (!dateString) return '';
    const [year, month, day] = dateString.split('-');
    return `${day}/${month}/${year}`;
}

function validateCPF(cpf) {
    cpf = cpf.replace(/[.\-]/g, '');
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
    let sum = 0;
    let remainder;
    for (let i = 1; i <= 9; i++) sum = sum + parseInt(cpf.substring(i - 1, i)) * (11 - i);
    remainder = (sum * 10) % 11;
    if ((remainder === 10) || (remainder === 11)) remainder = 0;
    if (remainder !== parseInt(cpf.substring(9, 10))) return false;
    sum = 0;
    for (let i = 1; i <= 10; i++) sum = sum + parseInt(cpf.substring(i - 1, i)) * (12 - i);
    remainder = (sum * 10) % 11;
    if ((remainder === 10) || (remainder === 11)) remainder = 0;
    if (remainder !== parseInt(cpf.substring(10, 11))) return false;
    return true;
}

// Initial load
showSection('dashboard');



// Client Edit and Delete Functions
async function editClient(id) {
    try {
        const data = await apiCall(`/clients/${id}`);
        const client = data.client;
        
        document.getElementById("editClientId").value = id;
        document.getElementById("editClientNome").value = client.nome;
        document.getElementById("editClientStatus").value = client.status;
        document.getElementById("editClientCpf").value = client.cpf || '';
        document.getElementById("editClientValorInicial").value = (client.valor_inicial || 0).toFixed(2);
        
        // Formatar a data para o input type="date"
        if (client.data_inicio_divida) {
            const [day, month, year] = client.data_inicio_divida.split("/");
            document.getElementById("editClientDataInicio").value = `${year}-${month}-${day}`;
        } else {
            document.getElementById("editClientDataInicio").value = "";
        }

        const modal = new bootstrap.Modal(document.getElementById("editClientModal"));
        modal.show();
        
    } catch (error) {
        console.error("Erro ao carregar cliente:", error);
        showAlert("Erro ao carregar cliente: " + error.message, "danger");
    }
}

async function deleteClient(id) {
    const confirmed = confirm('Tem certeza que deseja excluir este cliente? Esta ação é irreversível.');
    if (!confirmed) return;

    try {
        await apiCall(`/clients/${id}`, { method: 'DELETE' });
        showAlert('Cliente excluído com sucesso!', 'success');
        refreshClients();
        refreshDashboard();
    } catch (error) {
        console.error('Erro ao excluir cliente:', error);
        showAlert('Erro ao excluir cliente: ' + error.message, 'danger');
    }
}

async function relaunchClient(id) {
    const newDate = prompt('Digite a nova data de início da dívida (DD/MM/AAAA):');
    if (!newDate) return;
    
    // Validar formato da data
    const dateRegex = /^(\d{2})\/(\d{2})\/(\d{4})$/;
    if (!dateRegex.test(newDate)) {
        showAlert('Formato de data inválido. Use DD/MM/AAAA', 'danger');
        return;
    }
    
    try {
        await apiCall(`/clients/${id}/relaunch`, {
            method: 'POST',
            body: JSON.stringify({ new_date: newDate })
        });
        
        showAlert('Cliente relançado com sucesso!', 'success');
        refreshExpired();
        refreshClients();
        refreshDashboard();
    } catch (error) {
        console.error('Erro ao relançar cliente:', error);
        showAlert('Erro ao relançar cliente: ' + error.message, 'danger');
    }
}


async function deleteHistoryClient(id) {
    const confirmed = confirm('Tem certeza que deseja excluir este registro do histórico? Esta ação é irreversível.');
    if (!confirmed) return;

    try {
        await apiCall(`/clients/history/${id}`, { method: 'DELETE' });
        showAlert('Registro excluído do histórico com sucesso!', 'success');
        refreshHistory();
        refreshDashboard();
    } catch (error) {
        console.error('Erro ao excluir registro do histórico:', error);
        showAlert('Erro ao excluir registro do histórico: ' + error.message, 'danger');
    }
}

