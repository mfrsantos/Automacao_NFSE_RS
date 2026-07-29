// ui.js - Funções de interface
import { fmtMoeda, mostrarErro, mostrarSucesso, mostrarAviso, parseCSV, parseMoeda, validarValor, validarData, normalizarTexto } from './utils.js';
import { salvarItem, atualizarItem, removerItem, obterItem, verificarPedidoExistente } from './data.js';
import { listaMeses, emails, deParaFilial } from './config.js';
import { login, logout } from './auth.js';

let dadosCarregados = {};
const DEBUG = false;
const CHAVE_MES_FILTRO = 'nfse_mes_filtro';

const debugLog = (...args) => {
    if (DEBUG) console.log(...args);
};

const debugError = (...args) => {
    if (DEBUG) console.error(...args);
};

const getMesAtualSistema = () => {
    const now = new Date();
    return listaMeses[now.getMonth()];
};

const setFiltroMesAtual = () => {
    const filtro = document.getElementById('mesFiltro');
    if (!filtro) return;

    const mesSalvo = localStorage.getItem(CHAVE_MES_FILTRO);
    if (mesSalvo && listaMeses.includes(mesSalvo)) {
        filtro.value = mesSalvo;
        return;
    }

    const mesAtual = getMesAtualSistema();
    if (listaMeses.includes(mesAtual)) {
        filtro.value = mesAtual;
        localStorage.setItem(CHAVE_MES_FILTRO, mesAtual);
    }
};

export const initUI = () => {
    setFiltroMesAtual();

    // Event listeners
    document.getElementById('btnLogin').addEventListener('click', handleLogin);
    document.getElementById('btnLogout').addEventListener('click', handleLogout);
    document.getElementById('btnSalvarManual').addEventListener('click', handleSalvarManual);
    document.getElementById('csvInput').addEventListener('change', handleCSVImport);
    document.getElementById('btnImportCsv').addEventListener('click', () => {
        document.getElementById('csvInput').click();
    });
    document.getElementById('btnCleanup').addEventListener('click', handleCleanupImport);
    document.getElementById('mesFiltro').addEventListener('change', () => {
        localStorage.setItem(CHAVE_MES_FILTRO, document.getElementById('mesFiltro').value);
        renderizarDados();
    });
    document.getElementById('filtroLocal').addEventListener('change', renderizarDados);
    document.getElementById('inputBusca').addEventListener('input', renderizarDados);
};

export const onLogin = () => {
    document.getElementById('loginOverlay').style.display = 'none';
    document.getElementById('appContent').style.display = 'block';
    showLoading();
    renderizarDados();
    hideLoading();
};

export const onLogout = () => {
    document.getElementById('loginOverlay').style.display = 'flex';
    document.getElementById('appContent').style.display = 'none';
};

const handleLogin = async () => {
    const email = document.getElementById('loginEmail').value;
    const senha = document.getElementById('loginPass').value;
    try {
        await login(email, senha);
    } catch (error) {
        mostrarErro(error.message);
    }
};

const handleLogout = async () => {
    try {
        await logout();
    } catch (error) {
        mostrarErro('Erro ao fazer logout');
    }
};

const handleSalvarManual = async () => {
    const item = {
        tipo: document.getElementById('mTipo').value,
        local: document.getElementById('mLocal').value,
        pedido: normalizarTexto(document.getElementById('mPedido').value, 30),
        codFor: normalizarTexto(document.getElementById('mCodFor').value, 30),
        fornecedor: normalizarTexto(document.getElementById('mFornecedor').value, 120).toUpperCase(),
        cc: normalizarTexto(document.getElementById('mCC').value, 60),
        valor: parseMoeda(document.getElementById('mValor').value),
        vencimento: normalizarTexto(document.getElementById('mVenc').value, 10),
        pagamento: document.getElementById('mPagamento').value,
        status: "Pendente",
        mes: document.getElementById('mesFiltro').value
    };

    // Validação básica
    if (!item.fornecedor) {
        mostrarErro('Fornecedor é obrigatório');
        return;
    }
    if (!validarValor(item.valor)) {
        mostrarErro('Valor inválido');
        return;
    }
    if (item.vencimento && !validarData(item.vencimento)) {
        mostrarErro('Data de vencimento inválida (formato DD/MM)');
        return;
    }

    try {
        await salvarItem(item);
        mostrarSucesso('Item salvo com sucesso');
        // Limpar campos
        ["mPedido", "mCodFor", "mFornecedor", "mCC", "mValor", "mVenc"].forEach(id => document.getElementById(id).value = "");
    } catch (error) {
        mostrarErro(error.message);
    }
};

const handleCSVImport = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const limiteBytes = 5 * 1024 * 1024;
    if (file.size > limiteBytes) {
        mostrarErro('Arquivo CSV muito grande. Limite: 5 MB.');
        event.target.value = '';
        return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const csvText = e.target.result;
            const dados = parseCSV(csvText);
            const mesAtual = document.getElementById('mesFiltro').value;

            debugLog('=== INICIANDO IMPORTAÇÃO CSV ===');
            debugLog(`Total de linhas: ${dados.length}`);
            debugLog(`Mês selecionado: ${mesAtual}`);

            let processados = 0;
            let ignorados = 0;
            let erros = [];
            let pedidosProcessados = {}; // Rastrear pedidos nesta importação
            let pedidosDuplicados = []; // Rastrear duplicatas

            for (let idx = 0; idx < dados.length; idx++) {
                const linha = dados[idx];
                
                try {
                    // Extrair apenas os campos especificados do novo modelo CSV
                    const codigoFilial = normalizarTexto(linha.Filial || '', 10);
                    const nomeFilial = deParaFilial[codigoFilial];
                    const pedido = normalizarTexto(linha['Nº PC'] || linha['NC PC'] || linha['Numero PC'] || '', 30);
                    const codFor = normalizarTexto(linha['Cod. Fornecedor'] || linha['CodFornecedor'] || '', 30);
                    const fornecedor = normalizarTexto(linha.Fornecedor || '', 120).toUpperCase();
                    const cc = normalizarTexto(linha['C. Custos'] || linha['C.Custos'] || linha['C. de custos'] || '', 60);
                    const valor = parseMoeda(linha.Valor);

                    debugLog(`Linha ${idx + 1} analisada para importacao`);

                    // Validar campos obrigatórios
                    if (!codigoFilial) {
                        erros.push(`Linha ${idx + 1}: Filial vazia`);
                        ignorados++;
                        continue;
                    }

                    if (!nomeFilial) {
                        erros.push(`Linha ${idx + 1}: Filial desconhecida (${codigoFilial}) - Verifique o código`);
                        ignorados++;
                        continue;
                    }

                    if (!pedido) {
                        erros.push(`Linha ${idx + 1}: Nº PC vazio`);
                        ignorados++;
                        continue;
                    }

                    if (!codFor) {
                        erros.push(`Linha ${idx + 1}: Cod. Fornecedor vazio (PC: ${pedido})`);
                        ignorados++;
                        continue;
                    }

                    if (!fornecedor) {
                        erros.push(`Linha ${idx + 1}: Fornecedor vazio (PC: ${pedido})`);
                        ignorados++;
                        continue;
                    }

                    if (!valor || isNaN(valor) || valor <= 0) {
                        erros.push(`Linha ${idx + 1}: Valor inválido (${linha.Valor}) para PC ${pedido}`);
                        ignorados++;
                        continue;
                    }

                    if (!cc) {
                        erros.push(`Linha ${idx + 1}: Centro de Custos vazio (PC: ${pedido})`);
                        ignorados++;
                        continue;
                    }

                    // ===== VERIFICAÇÃO DE DUPLICAÇÃO =====
                    // Verificar se o pedido já existe no Firebase
                    const pedidoExistente = await verificarPedidoExistente(pedido, mesAtual);
                    
                    if (pedidoExistente) {
                        // Se o pedido existe, verificar se é do mesmo fornecedor
                        if (pedidoExistente.fornecedor !== fornecedor) {
                            erros.push(`Linha ${idx + 1}: Pedido ${pedido} já existe com fornecedor diferente (${pedidoExistente.fornecedor}) - não é permitido múltiplos fornecedores para o mesmo pedido`);
                            ignorados++;
                            continue;
                        } else {
                            // Mesmo pedido, mesmo fornecedor = duplicata
                            erros.push(`Linha ${idx + 1}: Pedido ${pedido} do fornecedor ${fornecedor} já foi importado - duplicata ignorada`);
                            ignorados++;
                            pedidosDuplicados.push({ pedido, fornecedor });
                            continue;
                        }
                    }

                    // Verificar se o pedido já foi processado nesta importação
                    if (pedidosProcessados[pedido]) {
                        // Se foi processado, verificar se é do mesmo fornecedor
                        if (pedidosProcessados[pedido] !== fornecedor) {
                            erros.push(`Linha ${idx + 1}: Pedido ${pedido} aparece múltiplas vezes neste arquivo com fornecedores diferentes - não é permitido`);
                            ignorados++;
                            continue;
                        } else {
                            // Mesmo pedido, mesmo fornecedor = duplicata neste arquivo
                            erros.push(`Linha ${idx + 1}: Pedido ${pedido} aparece múltiplas vezes neste arquivo - duplicata ignorada`);
                            ignorados++;
                            pedidosDuplicados.push({ pedido, fornecedor });
                            continue;
                        }
                    }

                    // Registrar o pedido como processado
                    pedidosProcessados[pedido] = fornecedor;

                    // Criar novo item com os campos da importação
                    const item = {
                        tipo: "SERVICO",  // Padrão para importação CSV
                        local: nomeFilial,
                        pedido: pedido,
                        codFor: codFor,
                        fornecedor: fornecedor,
                        cc: cc,
                        valor: valor,
                        vencimento: "",
                        pagamento: "BOLETO",
                        status: "Pendente",
                        mes: mesAtual,
                        dataImportacao: new Date().toISOString()
                    };

                    // Salvar item
                    await salvarItem(item);
                    processados++;
                    debugLog(`Linha ${idx + 1} processada com sucesso`);

                } catch (error) {
                    const msg = `Linha ${idx + 1}: Erro - ${error.message}`;
                    erros.push(msg);
                    ignorados++;
                    debugError(msg, error);
                }
            }

            debugLog('=== RESUMO DA IMPORTAÇÃO ===');
            debugLog(`Processados: ${processados}`);
            debugLog(`Ignorados: ${ignorados}`);
            debugLog(`Duplicatas detectadas: ${pedidosDuplicados.length}`);

            // Exibir resultados
            let mensagem = `RESUMO DA IMPORTAÇÃO:\n\n✓ ${processados} lançamentos importados com sucesso`;
            
            if (pedidosDuplicados.length > 0) {
                mensagem += `\n⚠️ ${pedidosDuplicados.length} pedidos duplicados foram ignorados (já existentes)`;
            }

            if (ignorados > 0) {
                mensagem += `\n✗ ${ignorados} linhas ignoradas`;
                if (erros.length > 0) {
                    mensagem += '\n\nMotivos dos erros:';
                    erros.slice(0, 5).forEach(err => mensagem += '\n• ' + err);
                    if (erros.length > 5) {
                        mensagem += `\n... e mais ${erros.length - 5} erros (veja console para detalhes completos)`;
                    }
                }
            }

            if (processados > 0) {
                mostrarSucesso(mensagem);
            } else if (ignorados > 0) {
                mostrarAviso(mensagem);
            } else {
                mostrarSucesso(mensagem);
            }

            // Limpar o input de arquivo para permitir reimportar o mesmo arquivo sem recarregar a página
            const csvInput = document.getElementById('csvInput');
            if (csvInput) csvInput.value = '';

        } catch (error) {
            debugError('Erro geral na importação:', error);
            mostrarErro(`Erro ao processar arquivo: ${error.message}`);
            const csvInput = document.getElementById('csvInput');
            if (csvInput) csvInput.value = '';
        }
    };
    reader.readAsText(file);
};

const handleCleanupImport = async () => {
    const mesAtual = document.getElementById('mesFiltro').value;

    abrirConfirmacao(
        'ATENÇÃO',
        `Você está prestes a DELETAR TODOS os lançamentos de ${mesAtual}.\n\nEsta ação não pode ser desfeita!`,
        async () => {
            // Deletar TODOS os itens do mês selecionado
            const itensParaRemover = Object.entries(dadosCarregados)
                .map(([id, item]) => ({ id, ...item }))
                .filter(item => item.mes === mesAtual);

            if (itensParaRemover.length === 0) {
                mostrarErro(`Nenhum lançamento encontrado para ${mesAtual}.`);
                return;
            }

            let removidos = 0;
            let erros = 0;
            
            debugLog(`Iniciando limpeza de ${itensParaRemover.length} registros para ${mesAtual}`);
            
            for (const item of itensParaRemover) {
                try {
                    await removerItem(item.id);
                    removidos++;
                } catch (error) {
                    erros++;
                    debugError('Erro ao remover item:', error);
                }
            }

            let mensagem = `✓ ${removidos} lançamentos removidos de ${mesAtual}`;
            if (erros > 0) {
                mensagem += `\n⚠️ ${erros} erros durante a limpeza`;
            }
            
            debugLog(`Limpeza concluída: ${removidos} removidos, ${erros} erros`);
            mostrarSucesso(mensagem);
            
            // Recarregar dados
            renderizarDados();
        },
        'EXCLUIR',
        'CANCELAR'
    );
};

const getGrupoExibicao = (item) => {
    if (item.status === 'Enviado ao CSC') return 3;
    if (item.pedido && String(item.pedido).trim() !== '') return 1;
    return 2;
};

const getTextoGrupo = (group) => {
    if (group === 1) return 'Notas com Nº PC';
    if (group === 2) return 'Notas Pendentes';
    return 'Notas enviadas ao CSC';
};

const criarLinhaGrupo = (texto, colSpan = 10) => {
    const tr = document.createElement('tr');
    tr.className = 'table-group-row';
    const td = document.createElement('td');
    td.colSpan = colSpan;
    td.textContent = texto;
    tr.appendChild(td);
    return tr;
};

const criarCelulaTexto = (texto, className = '') => {
    const td = document.createElement('td');
    if (className) td.className = className;
    td.textContent = String(texto ?? '');
    return td;
};

const criarInputTabela = (valor, onCommit, className = 'input-tabela') => {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = String(valor ?? '');
    input.className = className;
    input.addEventListener('blur', () => onCommit(input.value));
    return input;
};

export const renderizarDados = () => {
    if (!dadosCarregados) return;

    const mesAtu = document.getElementById('mesFiltro').value;
    const localF = document.getElementById('filtroLocal').value;
    const busca = document.getElementById('inputBusca').value.toLowerCase();

    const itens = Object.keys(dadosCarregados).map(id => ({ id, ...dadosCarregados[id] }))
        .filter(i => {
            const termo = String((i.pedido || "") + (i.fornecedor || "") + (i.codFor || "")).toLowerCase();
            return i.mes === mesAtu && (localF === "TODOS" || i.local === localF) && termo.includes(busca);
        })
        .sort((a, b) => {
            const ga = getGrupoExibicao(a);
            const gb = getGrupoExibicao(b);
            if (ga !== gb) return ga - gb;
            if (ga === 1) {
                return String(a.pedido || '').localeCompare(String(b.pedido || ''), undefined, { numeric: true, sensitivity: 'base' }) || String(a.fornecedor || '').localeCompare(String(b.fornecedor || ''), undefined, { sensitivity: 'base' });
            }
            return String(a.fornecedor || '').localeCompare(String(b.fornecedor || ''), undefined, { sensitivity: 'base' });
        });

    const tServ = document.getElementById('tabelaServico');
    const tProd = document.getElementById('tabelaProduto');
    tServ.innerHTML = ""; tProd.innerHTML = "";

    const servicos = itens.filter(item => item.tipo === "SERVICO");
    const produtos = itens.filter(item => item.tipo === "PRODUTO");

    let pVal = 0, eVal = 0, pCount = 0, eCount = 0;

    const renderGrupo = (lista, container) => {
        let ultimoGrupo = null;
        lista.forEach(item => {
            const grupo = getGrupoExibicao(item);
            if (grupo !== ultimoGrupo) {
                container.appendChild(criarLinhaGrupo(getTextoGrupo(grupo), 10));
                ultimoGrupo = grupo;
            }

            const isEnv = item.status === "Enviado ao CSC";
            if (!isEnv) {
                pVal += item.valor;
                pCount++;
            } else {
                eVal += item.valor;
                eCount++;
            }
            const tr = document.createElement('tr');
            tr.classList.add(`row-grupo-${grupo}`);
            const statusSeguro = item.status === 'Enviado ao CSC' ? 'Enviado ao CSC' : 'Pendente';
            if (statusSeguro === 'Enviado ao CSC') tr.classList.add('row-enviada');

            const idItem = String(item.id || '');
            const pagamentoSeguro = item.pagamento === 'DEPOSITO' ? 'DEPOSITO' : 'BOLETO';
            const iconeTipo = item.tipo === 'SERVICO' ? 'fa-paper-plane' : 'fa-copy';

            tr.appendChild(criarCelulaTexto(item.local || ''));

            const tdPedido = document.createElement('td');
            tdPedido.className = 'col-pedido';
            tdPedido.appendChild(criarInputTabela(item.pedido || '', (valor) => atualizarCampoUI(idItem, 'pedido', valor)));
            tr.appendChild(tdPedido);

            tr.appendChild(criarCelulaTexto(item.codFor || '', 'col-codfor'));
            tr.appendChild(criarCelulaTexto(item.fornecedor || ''));
            tr.appendChild(criarCelulaTexto(item.cc || '', 'col-cc'));

            const tdValor = document.createElement('td');
            tdValor.className = 'col-valor';
            tdValor.append('R$ ');
            tdValor.appendChild(criarInputTabela(fmtMoeda(item.valor), (valor) => atualizarCampoUI(idItem, 'valor', valor), 'input-tabela col-valor'));
            tr.appendChild(tdValor);

            const tdVenc = document.createElement('td');
            tdVenc.className = 'col-venc';
            tdVenc.appendChild(criarInputTabela(item.vencimento || '', (valor) => atualizarCampoUI(idItem, 'vencimento', valor)));
            tr.appendChild(tdVenc);

            const tdPagamento = document.createElement('td');
            const selectPag = document.createElement('select');
            selectPag.className = 'input-tabela';
            const optBoleto = document.createElement('option');
            optBoleto.value = 'BOLETO';
            optBoleto.textContent = 'Boleto';
            optBoleto.selected = pagamentoSeguro === 'BOLETO';
            const optDeposito = document.createElement('option');
            optDeposito.value = 'DEPOSITO';
            optDeposito.textContent = 'Deposito';
            optDeposito.selected = pagamentoSeguro === 'DEPOSITO';
            selectPag.appendChild(optBoleto);
            selectPag.appendChild(optDeposito);
            selectPag.addEventListener('change', () => atualizarCampoUI(idItem, 'pagamento', selectPag.value));
            tdPagamento.appendChild(selectPag);
            tr.appendChild(tdPagamento);

            const tdStatus = document.createElement('td');
            const badge = document.createElement('span');
            badge.className = `status-badge ${statusSeguro === 'Enviado ao CSC' ? 'status-enviado' : 'status-pendente'}`;
            badge.textContent = statusSeguro;
            tdStatus.appendChild(badge);
            tr.appendChild(tdStatus);

            const tdAcoes = document.createElement('td');
            const btnAbrir = document.createElement('button');
            btnAbrir.className = 'btn-acao';
            btnAbrir.type = 'button';
            btnAbrir.addEventListener('click', () => abrirModalItemUI(idItem));
            const iconeAbrir = document.createElement('i');
            iconeAbrir.className = `fas ${iconeTipo}`;
            btnAbrir.appendChild(iconeAbrir);

            const btnRemover = document.createElement('button');
            btnRemover.className = 'btn-acao-del';
            btnRemover.type = 'button';
            btnRemover.addEventListener('click', () => removerItemUI(idItem));
            const iconeRemover = document.createElement('i');
            iconeRemover.className = 'fas fa-trash';
            btnRemover.appendChild(iconeRemover);

            tdAcoes.appendChild(btnAbrir);
            tdAcoes.appendChild(btnRemover);
            tr.appendChild(tdAcoes);
            container.appendChild(tr);
        });
    };

    renderGrupo(servicos, tServ);
    renderGrupo(produtos, tProd);

    document.getElementById('totalPendente').innerText = "R$ " + fmtMoeda(pVal);
    document.getElementById('totalEnviado').innerText = "R$ " + fmtMoeda(eVal);
    document.getElementById('countPendente').innerText = pCount + " notas";
    document.getElementById('countEnviado').innerText = eCount + " notas";



    // Botão aprovação
    document.getElementById('btnAprovacao').onclick = () => {
        const alto = itens.filter(i => i.valor >= 10000 && i.status === "Pendente");
        if (alto.length === 0) return mostrarErro("Nenhuma nota > 10k pendente.");
        
        let corpoEmail = "Juliana, tudo bem?\n\nSegue abaixo os pedidos aguardando aprovação:\n\n";
        
        alto.forEach(i => {
            corpoEmail += `${i.local} - Pedido: ${i.pedido || ''} - Fornecedor: ${i.codFor || ''} - ${i.fornecedor} - Valor: R$ ${fmtMoeda(i.valor)} - C/C: ${i.cc || ''} - Venc.: ${i.vencimento || ''}.\n`;
        });

        window.location.href = `mailto:${emails.aprovacao}?cc=${emails.ccAprovacao}&subject=Pedidos aguardando aprovação&body=${encodeURIComponent(corpoEmail)}`;
    };
};

export const setDados = (dados) => {
    dadosCarregados = dados;
    renderizarDados();
};

const atualizarCampoUI = async (id, campo, valor) => {
    try {
        const valorTexto = normalizarTexto(valor, campo === 'fornecedor' ? 120 : 60);
        const valorFinal = (campo === 'valor') ? parseMoeda(valor) : valor;
        const valorAjustado = (campo === 'valor') ? valorFinal : valorTexto;
        await atualizarItem(id, campo, valorAjustado);
    } catch (error) {
        mostrarErro(error.message);
    }
};

const abrirModalItemUI = async (id) => {
    try {
        const item = await obterItem(id);
        const corpoEmail = gerarTextoEmail(item);
        const assunto = `Enc. ${item.local} - Pedido: ${item.pedido || ''} - Fornecedor: ${item.codFor || ''} - ${item.fornecedor} - Valor: R$ ${fmtMoeda(item.valor)} - C/C: ${item.cc || ''} - Venc.: ${item.vencimento || ''}`;

        if (item.tipo === 'SERVICO') {
            abrirModal("Tratar Serviço", corpoEmail, [
                { txt: "ENVIAR E-MAIL", cl: "btn-primary-modal", fn: () => {
                    window.location.href = `mailto:${emails.servicos}?cc=${emails.ccServicos}&subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpoEmail)}`;
                    atualizarItem(id, 'status', 'Enviado ao CSC');
                    fecharModal();
                }},
                { txt: "MARCAR COMO ENVIADO", cl: "btn-secondary-modal", fn: () => {
                    atualizarItem(id, 'status', 'Enviado ao CSC');
                    fecharModal();
                }}
            ]);
        } else {
            const textoCopia = corpoEmail;
            abrirModal("Copiar Dados Produto", textoCopia, [
                { txt: "COPIAR E MARCAR", cl: "btn-primary-modal", fn: () => {
                    navigator.clipboard.writeText(textoCopia).then(() => {
                        mostrarSucesso("Mensagem copiada!");
                        atualizarItem(id, 'status', 'Enviado ao CSC');
                        fecharModal();
                    });
                }}
            ]);
        }
    } catch (error) {
        mostrarErro(error.message);
    }
};

const removerItemUI = async (id) => {
    abrirConfirmacao(
        'EXCLUIR ITEM',
        'Deseja realmente excluir este item?',
        async () => {
            try {
                await removerItem(id);
                mostrarSucesso("Item removido");
            } catch (error) {
                mostrarErro(error.message);
            }
        },
        'EXCLUIR',
        'CANCELAR'
    );
};

const gerarTextoEmail = (c) => {
    const vFmt = fmtMoeda(c.valor);
    return `Bom dia! \n\nSegue Para Lançamento: \n${c.local} - Pedido: ${c.pedido || ''} - Fornecedor: ${c.codFor || ''} - ${c.fornecedor} - Valor: R$ ${vFmt} - C/C: ${c.cc || ''} - Venc.: ${c.vencimento || ''} \n\nPagamento via: ${c.pagamento}.`;
};

const abrirModal = (t, p, btns) => {
    document.getElementById('modalTitle').innerText = t; 
    document.getElementById('modalPreview').innerText = p;
    const c = document.getElementById('modalActions'); c.innerHTML = "";
    btns.forEach(b => {
        const el = document.createElement('button'); el.innerText = b.txt; el.className = `modal-btn ${b.cl}`; el.onclick = b.fn; c.appendChild(el);
    });
    const bc = document.createElement('button'); bc.innerText = "CANCELAR"; bc.className = "modal-btn btn-secondary-modal"; bc.onclick = fecharModal; c.appendChild(bc);
    document.getElementById('modalApp').style.display = 'flex';
};

const fecharModal = () => {
    document.getElementById('modalApp').style.display = 'none';
};

const abrirConfirmacao = (titulo, mensagem, fnConfirmar, textoConfirmar = 'OK', textoCancelar = 'CANCELAR') => {
    abrirModal(titulo, mensagem, [
        { txt: textoConfirmar, cl: 'btn-primary-modal', fn: async () => {
            await fnConfirmar();
            fecharModal();
        }}
    ]);
};

const showLoading = () => {
    document.getElementById('loadingIndicator').style.display = 'block';
};

const hideLoading = () => {
    document.getElementById('loadingIndicator').style.display = 'none';
};
