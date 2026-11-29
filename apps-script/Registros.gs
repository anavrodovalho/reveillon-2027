/**
 * Registros.gs — EXEMPLO de entidade completa (listar, criar/editar, excluir).
 *
 * Para cada entidade nova do sistema (vendas, chaves, contratos…):
 *   1. Copie este arquivo e troque "Registro" pelo nome da entidade.
 *   2. Crie a constante ABA_* em Code.gs, o cabeçalho e as colunas de texto em Db.gs,
 *      inclua a aba em abasDoSistema_() (Setup.gs) e as ações em acoes_() (Code.gs).
 *   3. Escreva os testes em tests/testes-backend.js.
 *
 * Padrões que valem para todas as entidades:
 *   - id estável com prefixo (R00001), nunca o número da linha.
 *   - Excluir = ativo FALSE (exclusão suave), salvo pedido explícito.
 *   - Validar tudo aqui: o site valida para ajudar, o backend valida para proteger.
 *   - Toda escrita registra em db_log quem fez, o quê e quando.
 */

var STATUS_REGISTRO = ['Aberto', 'Em andamento', 'Concluído'];

function registroDaLinha_(l) {
  return {
    id: texto_(l.id),
    data: dataIso_(l.data),
    titulo: texto_(l.titulo),
    categoria: texto_(l.categoria),
    valor: numero_(l.valor),
    status: texto_(l.status) || STATUS_REGISTRO[0],
    observacao: texto_(l.observacao),
    ativo: booleano_(l.ativo),
    atualizado_em: texto_(l.atualizado_em),
    atualizado_por: texto_(l.atualizado_por),
    _linha: l._linha
  };
}

function lerRegistros_() {
  return lerTabela_(ABA_REGISTROS).map(registroDaLinha_);
}

function acaoListRegistros() {
  return lerRegistros_()
    .filter(function (r) { return r.ativo; })
    .sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : (a.id < b.id ? 1 : -1); })
    .map(publico_);
}

function acaoSaveRegistro(dados, usuario) {
  var r = dados.registro || {};
  var titulo = texto_(r.titulo, 200);
  var data = dataIso_(r.data);
  if (!titulo) falha_('Informe o título.');
  if (!data) falha_('Informe uma data válida.');
  var valor = r.valor === '' || r.valor == null ? null : numero_(r.valor);
  if (r.valor !== '' && r.valor != null && valor === null) falha_('Valor inválido.');
  var status = texto_(r.status) || STATUS_REGISTRO[0];
  if (STATUS_REGISTRO.indexOf(status) < 0) falha_('Status inválido.');

  var campos = {
    data: data,
    titulo: titulo,
    categoria: texto_(r.categoria, 80),
    valor: valor === null ? '' : Math.round(valor * 100) / 100,
    status: status,
    observacao: texto_(r.observacao, 1000),
    atualizado_em: agoraTexto_(),
    atualizado_por: usuario.nome
  };

  var todos = lerRegistros_();
  if (r.id) {
    var atual = todos.filter(function (x) { return x.id === texto_(r.id) && x.ativo; })[0];
    if (!atual) falha_('Registro não encontrado. Recarregue a página.');
    atualizarLinha_(ABA_REGISTROS, atual._linha, campos);
    registrarLog_(usuario, 'editar', 'registro', atual.id, titulo);
    return publico_(registroDaLinha_(Object.assign({}, atual, campos, { ativo: true })));
  }

  var novo = Object.assign({
    id: proximoId_('R', 5, todos),
    ativo: true,
    criado_em: agoraTexto_(),
    criado_por: usuario.nome
  }, campos);
  inserirLinha_(ABA_REGISTROS, novo);
  registrarLog_(usuario, 'criar', 'registro', novo.id, titulo);
  return publico_(registroDaLinha_(novo));
}

function acaoDeleteRegistro(dados, usuario) {
  var id = texto_(dados.id);
  var atual = lerRegistros_().filter(function (x) { return x.id === id && x.ativo; })[0];
  if (!atual) falha_('Registro não encontrado.');
  atualizarLinha_(ABA_REGISTROS, atual._linha, { ativo: false, atualizado_em: agoraTexto_(), atualizado_por: usuario.nome });
  registrarLog_(usuario, 'excluir', 'registro', id, atual.titulo);
  return { excluido: id };
}
