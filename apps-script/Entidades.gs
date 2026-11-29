/**
 * Entidades.gs — as 5 listas da festa, descritas num lugar só.
 *
 * Cada entidade diz: aba, prefixo do id, campo que dá nome ao registro e os campos com tipo e regras.
 * Listar, salvar e excluir são genéricos (acaoSalvar / acaoExcluir), então criar um campo novo é:
 *   1. acrescentar aqui;  2. acrescentar o nome no cabeçalho em Db.gs;  3. rodar setupPlanilha (completa a coluna).
 *
 * Tipos: texto (max) · inteiro (min) · numero (min) · data · lista (opcoes) · ref (outra entidade).
 */

var STATUS_CONVIDADO = ['Confirmado', 'Talvez', 'Pendente', 'Não vai'];
var FORMAS_PAGAMENTO = ['Pix', 'Dinheiro', 'Cartão', 'Transferência'];
var STATUS_COMIDA = ['Orçado', 'Encomendado', 'Entregue', 'Cancelado'];
var STATUS_COMPRA = ['Pendente', 'Comprado', 'Cancelado'];

function entidades_() {
  return {
    convidado: {
      aba: ABA_CONVIDADOS, prefixo: 'C', digitos: 4, nome: 'nome', rotulo: 'Convidado',
      campos: [
        { n: 'nome', t: 'texto', max: 120, obrig: 'Informe o nome do convidado.' },
        { n: 'telefone', t: 'texto', max: 30 },
        { n: 'acompanhantes', t: 'inteiro', min: 0, padrao: 0, rotulo: 'Acompanhantes' },
        { n: 'status', t: 'lista', opcoes: STATUS_CONVIDADO, padrao: 'Pendente' },
        { n: 'valor_pessoa', t: 'numero', min: 0, rotulo: 'Cota especial' },
        { n: 'restricao', t: 'texto', max: 120 },
        { n: 'observacao', t: 'texto', max: 1000 }
      ]
    },
    pagamento: {
      aba: ABA_PAGAMENTOS, prefixo: 'P', digitos: 4, nome: 'convidado_id', rotulo: 'Pagamento',
      campos: [
        { n: 'convidado_id', t: 'ref', entidade: 'convidado', obrig: 'Escolha o convidado.' },
        { n: 'data', t: 'data', padraoHoje: true, rotulo: 'Data' },
        { n: 'valor', t: 'numero', min: 0.01, obrig: 'Informe o valor pago.', rotulo: 'Valor' },
        { n: 'forma', t: 'lista', opcoes: FORMAS_PAGAMENTO, padrao: 'Pix' },
        { n: 'observacao', t: 'texto', max: 500 }
      ]
    },
    comida: {
      aba: ABA_COMIDAS, prefixo: 'CM', digitos: 4, nome: 'item', rotulo: 'Comida',
      campos: [
        { n: 'item', t: 'texto', max: 150, obrig: 'Informe o item.' },
        { n: 'fornecedor', t: 'texto', max: 120 },
        { n: 'contato', t: 'texto', max: 60 },
        { n: 'quantidade', t: 'numero', min: 0, padrao: 1, rotulo: 'Quantidade' },
        { n: 'unidade', t: 'texto', max: 30 },
        { n: 'valor_unitario', t: 'numero', min: 0, rotulo: 'Valor unitário' },
        { n: 'valor_pago', t: 'numero', min: 0, rotulo: 'Sinal / valor pago' },
        { n: 'data_entrega', t: 'data', rotulo: 'Data de entrega' },
        { n: 'status', t: 'lista', opcoes: STATUS_COMIDA, padrao: 'Orçado' },
        { n: 'observacao', t: 'texto', max: 1000 }
      ]
    },
    bebida: {
      aba: ABA_BEBIDAS, prefixo: 'B', digitos: 4, nome: 'item', rotulo: 'Bebida',
      campos: [
        { n: 'item', t: 'texto', max: 150, obrig: 'Informe a bebida.' },
        { n: 'tipo', t: 'texto', max: 60 },
        { n: 'quantidade', t: 'numero', min: 0, padrao: 1, rotulo: 'Quantidade' },
        { n: 'unidade', t: 'texto', max: 30 },
        { n: 'valor_unitario', t: 'numero', min: 0, rotulo: 'Valor unitário' },
        { n: 'local', t: 'texto', max: 120 },
        { n: 'responsavel', t: 'texto', max: 80 },
        { n: 'status', t: 'lista', opcoes: STATUS_COMPRA, padrao: 'Pendente' },
        { n: 'observacao', t: 'texto', max: 1000 }
      ]
    },
    decoracao: {
      aba: ABA_DECORACAO, prefixo: 'D', digitos: 4, nome: 'item', rotulo: 'Decoração',
      campos: [
        { n: 'item', t: 'texto', max: 150, obrig: 'Informe o item.' },
        { n: 'categoria', t: 'texto', max: 60 },
        { n: 'quantidade', t: 'numero', min: 0, padrao: 1, rotulo: 'Quantidade' },
        { n: 'valor_unitario', t: 'numero', min: 0, rotulo: 'Valor unitário' },
        { n: 'local', t: 'texto', max: 120 },
        { n: 'responsavel', t: 'texto', max: 80 },
        { n: 'status', t: 'lista', opcoes: STATUS_COMPRA, padrao: 'Pendente' },
        { n: 'observacao', t: 'texto', max: 1000 }
      ]
    }
  };
}

function definicao_(entidade) {
  var defs = entidades_();
  if (!Object.prototype.hasOwnProperty.call(defs, entidade)) falha_('Lista desconhecida.');
  return defs[entidade];
}

/** Converte a linha da planilha no objeto que vai para o site (tipos já certos). */
function daLinha_(def, l) {
  var obj = { id: texto_(l.id), ativo: booleano_(l.ativo), atualizado_em: texto_(l.atualizado_em), atualizado_por: texto_(l.atualizado_por), _linha: l._linha };
  def.campos.forEach(function (c) {
    var v = l[c.n];
    if (c.t === 'numero' || c.t === 'inteiro') obj[c.n] = numero_(v);
    else if (c.t === 'data') obj[c.n] = dataIso_(v);
    else obj[c.n] = texto_(v);
  });
  return obj;
}

function lerEntidade_(entidade) {
  var def = definicao_(entidade);
  return lerTabela_(def.aba).map(function (l) { return daLinha_(def, l); });
}

function ativos_(entidade) {
  return lerEntidade_(entidade).filter(function (r) { return r.ativo; });
}

/** Valida e normaliza o que veio do site. Devolve só os campos da definição. */
function validar_(def, r) {
  var saida = {};
  def.campos.forEach(function (c) {
    var bruto = r[c.n];
    var vazio = bruto === '' || bruto == null;
    var rotulo = c.rotulo || c.n;
    var v;
    if (c.t === 'texto') {
      v = texto_(bruto, c.max);
      if (!v && c.obrig) falha_(c.obrig);
    } else if (c.t === 'inteiro' || c.t === 'numero') {
      if (vazio) {
        if (c.obrig) falha_(c.obrig);
        v = c.padrao != null ? c.padrao : '';
      } else {
        v = c.t === 'inteiro' ? inteiro_(bruto) : numero_(bruto);
        if (v === null) falha_(rotulo + ': valor inválido.');
        if (c.min != null && v < c.min) falha_(c.obrig && c.min > 0 ? c.obrig : rotulo + ' não pode ser menor que ' + c.min + '.');
        if (c.t === 'numero') v = Math.round(v * 100) / 100;
      }
    } else if (c.t === 'data') {
      v = dataIso_(bruto);
      if (!vazio && !v) falha_(rotulo + ': data inválida.');
      if (!v && c.padraoHoje) v = hojeIso_();
      if (!v && c.obrig) falha_(c.obrig);
    } else if (c.t === 'lista') {
      v = texto_(bruto) || c.padrao;
      if (c.opcoes.indexOf(v) < 0) falha_('Opção inválida em ' + rotulo + '.');
    } else if (c.t === 'ref') {
      v = texto_(bruto);
      if (!v) { if (c.obrig) falha_(c.obrig); }
      else if (!ativos_(c.entidade).some(function (x) { return x.id === v; })) falha_('Esse convidado não existe mais. Recarregue a página.');
    }
    saida[c.n] = v;
  });
  return saida;
}

function nomeDoRegistro_(def, obj) {
  if (def.nome === 'convidado_id') {
    var c = ativos_('convidado').filter(function (x) { return x.id === obj.convidado_id; })[0];
    return (c ? c.nome : obj.convidado_id) + ' · R$ ' + String(obj.valor).replace('.', ',');
  }
  return obj[def.nome];
}

function acaoSalvar(dados, usuario) {
  var entidade = texto_(dados.entidade);
  var def = definicao_(entidade);
  var r = dados.registro || {};
  var campos = validar_(def, r);
  campos.atualizado_em = agoraTexto_();
  campos.atualizado_por = usuario.nome;

  var todos = lerEntidade_(entidade);
  if (r.id) {
    var atual = todos.filter(function (x) { return x.id === texto_(r.id) && x.ativo; })[0];
    if (!atual) falha_(def.rotulo + ' não encontrado. Recarregue a página.');
    atualizarLinha_(def.aba, atual._linha, campos);
    registrarLog_(usuario, 'editar', entidade, atual.id, nomeDoRegistro_(def, campos));
    return publico_(Object.assign({}, atual, campos, { ativo: true }));
  }
  var novo = Object.assign({
    id: proximoId_(def.prefixo, def.digitos, todos),
    ativo: true,
    criado_em: agoraTexto_(),
    criado_por: usuario.nome
  }, campos);
  inserirLinha_(def.aba, novo);
  registrarLog_(usuario, 'criar', entidade, novo.id, nomeDoRegistro_(def, campos));
  return publico_(novo);
}

function acaoExcluir(dados, usuario) {
  var entidade = texto_(dados.entidade);
  var def = definicao_(entidade);
  var id = texto_(dados.id);
  var atual = lerEntidade_(entidade).filter(function (x) { return x.id === id && x.ativo; })[0];
  if (!atual) falha_(def.rotulo + ' não encontrado.');
  if (entidade === 'convidado' && ativos_('pagamento').some(function (p) { return p.convidado_id === id; })) {
    falha_('Esse convidado tem pagamentos lançados. Exclua os pagamentos antes ou marque o status como "Não vai".');
  }
  var resumo = nomeDoRegistro_(def, atual);
  atualizarLinha_(def.aba, atual._linha, { ativo: false, atualizado_em: agoraTexto_(), atualizado_por: usuario.nome });
  registrarLog_(usuario, 'excluir', entidade, id, resumo);
  return { excluido: id };
}
