'use strict';
/**
 * dados.js — carga única da festa (listTudo) com cache curto, e as escritas genéricas.
 * Toda escrita recarrega a carga, então os totais da tela vêm sempre do backend (a planilha manda).
 */

const dados = {
  festa: null,
  carregadoEm: 0,

  async carregar(forcar = false) {
    if (!forcar && this.festa && Date.now() - this.carregadoEm < 60000) return this.festa;
    this.festa = await api('listTudo');
    this.carregadoEm = Date.now();
    return this.festa;
  },

  limpar() { this.festa = null; },

  async salvar(entidade, registro) {
    const salvo = await api('salvar', { entidade, registro });
    await this.carregar(true);
    return salvo;
  },

  async excluir(entidade, id) {
    await api('excluir', { entidade, id });
    await this.carregar(true);
  },

  convidado(id) { return (this.festa?.convidados || []).find((c) => c.id === id); },
  pagamentosDe(id) { return (this.festa?.pagamentos || []).filter((p) => p.convidado_id === id); },
};

const CLASSE_STATUS_CONVIDADO = { 'Confirmado': 'st-pago', 'Talvez': 'st-breve', 'Pendente': 'st-vencer', 'Não vai': 'st-neutro' };
const CLASSE_SITUACAO = { 'Pago': 'st-pago', 'Pagou a mais': 'st-conferir', 'Parcial': 'st-breve', 'Pendente': 'st-atrasado', 'Sem cobrança': 'st-neutro' };
const CLASSE_STATUS_ITEM = { 'Orçado': 'st-vencer', 'Encomendado': 'st-breve', 'Entregue': 'st-pago', 'Comprado': 'st-pago', 'Pendente': 'st-breve', 'Cancelado': 'st-neutro' };

/** Dias até a festa (0 = hoje; negativo = já passou). */
function diasAteFesta(cfg) {
  if (!cfg.festa_data) return null;
  const um = (iso) => { const [a, m, d] = iso.split('-').map(Number); return Date.UTC(a, m - 1, d); };
  return Math.round((um(cfg.festa_data) - um(hojeIso())) / 86400000);
}

/** Link do WhatsApp com a mensagem de cobrança preenchida. Sem telefone válido → null. */
function linkCobranca(c, cfg) {
  let tel = String(c.telefone || '').replace(/\D/g, '');
  if (tel.length === 10 || tel.length === 11) tel = '55' + tel;
  if (tel.length < 12) return null;
  const trocas = {
    nome: String(c.nome || '').split(/\s+/)[0],
    festa: cfg.festa_nome,
    pessoas: c.pessoas,
    devido: moeda(c.devido),
    pago: moeda(c.pago),
    falta: moeda(Math.max(c.saldo, 0)),
    pix: cfg.pix_chave || '(chave Pix)',
    pix_nome: cfg.pix_nome || '',
  };
  const texto = String(cfg.mensagem_cobranca || '').replace(/\{(\w+)\}/g, (m, k) => (k in trocas ? trocas[k] : m))
    .replace(/\s*\(\)/g, '');
  return `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`;
}

/** Botão do WhatsApp (ou nada, se não houver telefone). */
function botaoWhats(c, cfg, rotulo = 'Cobrar') {
  const link = linkCobranca(c, cfg);
  return link ? `<a class="botao botao-whats botao-pequeno" href="${esc(link)}" target="_blank" rel="noopener">${esc(rotulo)}</a>` : '';
}

/** Lê um formulário em objeto simples. */
function lerFormulario(form) {
  const obj = {};
  new FormData(form).forEach((v, k) => { obj[k] = typeof v === 'string' ? v.trim() : v; });
  return obj;
}

/** Envia um formulário de modal com botão "Salvando…" e aviso de erro. */
function enviarFormulario(form, avisoId, acao) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const botao = form.querySelector('[type=submit]');
    const aviso = el(avisoId);
    const textoBotao = botao.textContent;
    aviso.hidden = true;
    botao.disabled = true; botao.textContent = 'Salvando…';
    try {
      await acao(lerFormulario(form));
    } catch (erro) {
      if (erro.codigo === 'SESSAO') return;
      aviso.textContent = erro.message; aviso.hidden = false;
      botao.disabled = false; botao.textContent = textoBotao;
    }
  });
}
