/**
 * Festa.gs — ajustes (cota, Pix, mensagem), cálculo da festa e a carga única do site.
 *
 * Regras de cálculo (as mesmas da planilha Controle_Reveillon):
 *  - Pessoas do convidado = 1 + acompanhantes.
 *  - Cota do convidado = cota especial (se preenchida) ou a cota geral dos Ajustes.
 *  - Valor devido = pessoas × cota, para quem está Confirmado (ou já pagou algo e não marcou "Não vai").
 *  - Comida: total = quantidade × valor unitário; pago = sinal/valor pago.
 *  - Bebida e decoração: total = quantidade × valor unitário; pago = total quando o status é "Comprado".
 *  - Itens "Cancelado" não entram nos gastos.
 */

var CONFIG_PADRAO = {
  festa_nome: 'Réveillon 2027',
  festa_data: '2026-12-31',
  festa_local: '',
  cota: '250',
  pix_chave: '',
  pix_nome: '',
  mensagem_cobranca: 'Oi, {nome}! Tudo bem? 🥂 Passando para lembrar da cota do {festa}: {pessoas} pessoa(s), total {devido}. Já recebi {pago}, falta {falta}. Pix: {pix} ({pix_nome}). Obrigada!'
};

function lerConfig_() {
  var cfg = {};
  Object.keys(CONFIG_PADRAO).forEach(function (k) { cfg[k] = CONFIG_PADRAO[k]; });
  lerTabela_(ABA_CONFIG).forEach(function (l) {
    var chave = texto_(l.chave);
    if (Object.prototype.hasOwnProperty.call(CONFIG_PADRAO, chave)) cfg[chave] = texto_(l.valor);
  });
  return {
    festa_nome: cfg.festa_nome,
    festa_data: dataIso_(cfg.festa_data),
    festa_local: cfg.festa_local,
    cota: numero_(cfg.cota) || 0,
    pix_chave: cfg.pix_chave,
    pix_nome: cfg.pix_nome,
    mensagem_cobranca: cfg.mensagem_cobranca
  };
}

function acaoSaveConfig(dados, usuario) {
  // Só muda o que veio: campo ausente mantém o valor atual (o formulário manda todos).
  var antes = lerConfig_();
  var c = {};
  Object.keys(CONFIG_PADRAO).forEach(function (k) { c[k] = antes[k]; });
  var veio = dados.config || {};
  Object.keys(veio).forEach(function (k) { if (Object.prototype.hasOwnProperty.call(CONFIG_PADRAO, k)) c[k] = veio[k]; });
  var cota = numero_(c.cota);
  if (cota === null || cota < 0) falha_('Informe uma cota válida (valor por pessoa).');
  var data = dataIso_(c.festa_data);
  if (c.festa_data && !data) falha_('Data da festa inválida.');
  var novos = {
    festa_nome: texto_(c.festa_nome, 80) || CONFIG_PADRAO.festa_nome,
    festa_data: data,
    festa_local: texto_(c.festa_local, 150),
    cota: String(Math.round(cota * 100) / 100),
    pix_chave: texto_(c.pix_chave, 120),
    pix_nome: texto_(c.pix_nome, 80),
    mensagem_cobranca: texto_(c.mensagem_cobranca, 1000) || CONFIG_PADRAO.mensagem_cobranca
  };
  var linhas = lerTabela_(ABA_CONFIG);
  Object.keys(novos).forEach(function (k) {
    var l = linhas.filter(function (x) { return texto_(x.chave) === k; })[0];
    if (l) atualizarLinha_(ABA_CONFIG, l._linha, { valor: novos[k] });
    else inserirLinha_(ABA_CONFIG, { chave: k, valor: novos[k] });
  });
  var mudou = antes.cota !== numero_(novos.cota) ? 'Cota ' + antes.cota + ' → ' + novos.cota : 'Ajustes salvos';
  registrarLog_(usuario, 'editar', 'ajustes', '', mudou);
  return lerConfig_();
}

/** Cria as chaves de ajuste que faltam (setup). Nunca sobrescreve. */
function semearConfig_() {
  var existentes = lerTabela_(ABA_CONFIG).map(function (l) { return texto_(l.chave); });
  var faltam = Object.keys(CONFIG_PADRAO).filter(function (k) { return existentes.indexOf(k) < 0; });
  inserirLinhas_(ABA_CONFIG, faltam.map(function (k) { return { chave: k, valor: CONFIG_PADRAO[k] }; }));
}

// ───────────────────────────── Cálculo ─────────────────────────────

function r2_(n) { return Math.round((Number(n) || 0) * 100) / 100; }

/** Função pura: recebe as listas ativas e devolve as listas com campos calculados + o resumo. */
function calcularFesta_(cfg, convidados, pagamentos, comidas, bebidas, decoracao) {
  var pagoPor = {};
  var porForma = {};
  pagamentos.forEach(function (p) {
    pagoPor[p.convidado_id] = r2_((pagoPor[p.convidado_id] || 0) + (p.valor || 0));
    porForma[p.forma] = r2_((porForma[p.forma] || 0) + (p.valor || 0));
  });

  var cs = convidados.map(function (c) {
    var pessoas = 1 + (c.acompanhantes || 0);
    var cota = c.valor_pessoa != null ? c.valor_pessoa : cfg.cota;
    var pago = pagoPor[c.id] || 0;
    var cobra = c.status === 'Confirmado' || (c.status !== 'Não vai' && pago > 0);
    var devido = cobra ? r2_(pessoas * cota) : 0;
    var saldo = r2_(devido - pago);
    var situacao;
    if (devido === 0 && pago === 0) situacao = 'Sem cobrança';
    else if (saldo < 0) situacao = 'Pagou a mais';
    else if (saldo === 0) situacao = 'Pago';
    else if (pago > 0) situacao = 'Parcial';
    else situacao = 'Pendente';
    return Object.assign({}, c, { pessoas: pessoas, cota: cota, devido: devido, pago: pago, saldo: saldo, situacao: situacao });
  });

  function itens(lista, pagoDe) {
    return lista.map(function (i) {
      var total = i.status === 'Cancelado' ? 0 : r2_((i.quantidade || 0) * (i.valor_unitario || 0));
      var pago = i.status === 'Cancelado' ? 0 : r2_(pagoDe(i, total));
      return Object.assign({}, i, { total: total, pago: pago, a_pagar: r2_(total - pago) });
    });
  }
  var cm = itens(comidas, function (i) { return i.valor_pago || 0; });
  var bb = itens(bebidas, function (i, total) { return i.status === 'Comprado' ? total : 0; });
  var dc = itens(decoracao, function (i, total) { return i.status === 'Comprado' ? total : 0; });

  function soma(lista, campo) { return r2_(lista.reduce(function (t, x) { return t + (x[campo] || 0); }, 0)); }

  var confirmados = cs.filter(function (c) { return c.status === 'Confirmado'; });
  var pessoasConfirmadas = confirmados.reduce(function (t, c) { return t + c.pessoas; }, 0);
  var gastosTotal = r2_(soma(cm, 'total') + soma(bb, 'total') + soma(dc, 'total'));
  var gastosPagos = r2_(soma(cm, 'pago') + soma(bb, 'pago') + soma(dc, 'pago'));
  var recebido = soma(pagamentos, 'valor');
  var aReceber = soma(cs, 'devido');

  var resumo = {
    convidados: {
      nomes: cs.length,
      confirmados: confirmados.length,
      pessoas_confirmadas: pessoasConfirmadas,
      talvez: cs.filter(function (c) { return c.status === 'Talvez'; }).length,
      pendentes: cs.filter(function (c) { return c.status === 'Pendente'; }).length,
      nao_vao: cs.filter(function (c) { return c.status === 'Não vai'; }).length,
      restricoes: confirmados.filter(function (c) { return c.restricao; }).map(function (c) { return { nome: c.nome, restricao: c.restricao }; })
    },
    arrecadacao: {
      a_receber: aReceber,
      recebido: recebido,
      falta: r2_(cs.reduce(function (t, c) { return t + Math.max(c.saldo, 0); }, 0)),
      pagos: cs.filter(function (c) { return c.situacao === 'Pago' || c.situacao === 'Pagou a mais'; }).length,
      devendo: cs.filter(function (c) { return c.saldo > 0; }).length,
      por_forma: porForma
    },
    gastos: {
      comidas: soma(cm, 'total'),
      bebidas: soma(bb, 'total'),
      decoracao: soma(dc, 'total'),
      total: gastosTotal,
      pago: gastosPagos,
      a_pagar: r2_(gastosTotal - gastosPagos),
      a_pagar_comida: soma(cm, 'a_pagar')
    },
    caixa: {
      saldo_atual: r2_(recebido - gastosPagos),
      saldo_previsto: r2_(aReceber - gastosTotal),
      custo_por_pessoa: pessoasConfirmadas ? r2_(gastosTotal / pessoasConfirmadas) : 0
    }
  };
  return { convidados: cs, comidas: cm, bebidas: bb, decoracao: dc, resumo: resumo };
}

/** Uma chamada só traz tudo: as listas são pequenas e o site fica rápido no celular. */
function acaoListTudo() {
  var cfg = lerConfig_();
  var pagamentos = ativos_('pagamento');
  var calc = calcularFesta_(cfg, ativos_('convidado'), pagamentos, ativos_('comida'), ativos_('bebida'), ativos_('decoracao'));
  var porNome = function (a, b) { return String(a.nome || a.item).localeCompare(String(b.nome || b.item), 'pt-BR'); };
  return {
    config: cfg,
    convidados: calc.convidados.sort(porNome).map(publico_),
    pagamentos: pagamentos.sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : (a.id < b.id ? 1 : -1); }).map(publico_),
    comidas: calc.comidas.map(publico_),
    bebidas: calc.bebidas.map(publico_),
    decoracao: calc.decoracao.map(publico_),
    resumo: calc.resumo,
    opcoes: {
      status_convidado: STATUS_CONVIDADO, formas: FORMAS_PAGAMENTO,
      status_comida: STATUS_COMIDA, status_compra: STATUS_COMPRA
    },
    gerado_em: agoraTexto_()
  };
}
