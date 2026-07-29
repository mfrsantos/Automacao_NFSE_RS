// utils.js - Funções utilitárias
export const fmtMoeda = (v) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);

export const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const escapeAttr = (value) => escapeHtml(value).replace(/`/g, '&#96;');

export const normalizarTexto = (value, maxLen = 120) => {
    const semControle = String(value ?? '').replace(/[\u0000-\u001F\u007F]/g, '');
    return semControle.trim().slice(0, maxLen);
};

export const parseMoeda = (s) => {
    if (typeof s === 'number') return s;
    if (s == null) return 0;
    
    let limpo = String(s).trim();
    
    // Se tem vírgula e ponto, determinar qual é o separador decimal
    // Baseado na posição do último separador
    if (limpo.includes(',') && limpo.includes('.')) {
        const ultimoVirgula = limpo.lastIndexOf(',');
        const ultimoPonto = limpo.lastIndexOf('.');
        
        if (ultimoVirgula > ultimoPonto) {
            // Formato brasileiro: 1.234,56
            limpo = limpo.replace(/\./g, '').replace(',', '.');
        } else {
            // Formato internacional: 1,234.56
            limpo = limpo.replace(/,/g, '');
        }
    } else if (limpo.includes(',')) {
        // Só vírgula - formato brasileiro
        limpo = limpo.replace(',', '.');
    }
    // Se só tem ponto, deixar como está (formato internacional)
    
    limpo = limpo.replace(/[^\d.-]/g, '');
    return parseFloat(limpo) || 0;
};

export const validarData = (dataStr) => {
    const regex = /^(\d{2})\/(\d{2})(?:\/(\d{4}))?$/;
    const match = regex.exec(dataStr);
    if (!match) return false;

    const dia = Number(match[1]);
    const mes = Number(match[2]);
    const ano = match[3] ? Number(match[3]) : new Date().getFullYear();
    const data = new Date(ano, mes - 1, dia);

    return data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia;
};

export const validarValor = (valor) => {
    const num = parseMoeda(valor);
    return !isNaN(num) && num >= 0;
};

export const mostrarErro = (mensagem) => {
    mostrarNotificacao(mensagem, 'erro', 'ERRO');
};

export const mostrarSucesso = (mensagem) => {
    mostrarNotificacao(mensagem, 'sucesso', 'SUCESSO');
};

export const mostrarAviso = (mensagem) => {
    mostrarNotificacao(mensagem, 'aviso', 'AVISO');
};

export const mostrarNotificacao = (mensagem, tipo = 'sucesso', titulo = '', duracao = 8000) => {
    const container = document.getElementById('notificacaoContainer');
    if (!container) return;

    const notificacao = document.createElement('div');
    notificacao.className = `notificacao notificacao-${tipo}`;
    
    let icone = '✓';
    if (tipo === 'erro') icone = '✕';
    if (tipo === 'aviso') icone = '⚠';

    const iconeEl = document.createElement('div');
    iconeEl.className = 'notificacao-icone';
    iconeEl.textContent = icone;

    const conteudoEl = document.createElement('div');
    conteudoEl.className = 'notificacao-conteudo';

    if (titulo) {
        const tituloEl = document.createElement('div');
        tituloEl.className = 'notificacao-titulo';
        tituloEl.textContent = titulo;
        conteudoEl.appendChild(tituloEl);
    }

    const mensagemEl = document.createElement('div');
    mensagemEl.className = 'notificacao-mensagem';
    mensagemEl.textContent = String(mensagem ?? '');
    conteudoEl.appendChild(mensagemEl);

    const fecharBtn = document.createElement('button');
    fecharBtn.className = 'notificacao-fechar';
    fecharBtn.type = 'button';
    fecharBtn.textContent = '×';

    notificacao.appendChild(iconeEl);
    notificacao.appendChild(conteudoEl);
    notificacao.appendChild(fecharBtn);

    container.appendChild(notificacao);

    fecharBtn.addEventListener('click', () => {
        fecharNotificacao(notificacao);
    });

    if (duracao > 0) {
        setTimeout(() => {
            fecharNotificacao(notificacao);
        }, duracao);
    }
};

const fecharNotificacao = (notificacao) => {
    notificacao.classList.add('saindo');
    setTimeout(() => {
        notificacao.remove();
    }, 300);
};

export const parseCSV = (csvText) => {
    const linhas = csvText.split(/\r?\n/).filter(l => l.trim());
    if (linhas.length < 2) return [];
    
    // Parse header
    const cabecalhos = linhas[0].split(';').map(h => 
        h.trim().replace(/\ufeff/g, '').replace(/^"|"$/g, '')
    );
    
    // Parse data rows
    const dados = linhas.slice(1).map(linha => {
        // Handle quoted values with semicolons inside
        const valores = [];
        let valor = '';
        let dentro_aspas = false;
        
        for (let i = 0; i < linha.length; i++) {
            const char = linha[i];
            
            if (char === '"') {
                dentro_aspas = !dentro_aspas;
            } else if (char === ';' && !dentro_aspas) {
                valores.push(valor.trim().replace(/^"|"$/g, ''));
                valor = '';
            } else {
                valor += char;
            }
        }
        valores.push(valor.trim().replace(/^"|"$/g, ''));
        
        const obj = {};
        cabecalhos.forEach((h, i) => obj[h] = valores[i] || '');
        return obj;
    });
    return dados;
};