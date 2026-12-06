/**
 * Convite.gs — ações PÚBLICAS (sem login) usadas pela página do convite (convite/index.html).
 *
 *  - conviteInfo: cota e Pix dos Ajustes + quantas pessoas já confirmaram (sem nomes).
 *  - conviteConfirmar: o convidado responde (Vou / Talvez / Não vou). Procura pelo WhatsApp
 *    (só dígitos) e, se não achar, pelo nome. Achou → atualiza; não achou → cria em Convidados.
 *    Nunca mexe em pagamentos nem na cota especial. Tudo vai para o histórico como "convite".
 */

var RESPOSTAS_CONVITE = { vou: 'Confirmado', talvez: 'Talvez', nao: 'Não vai' };
var MAX_ACOMPANHANTES_CONVITE = 10;

function soDigitos_(v) {
  var d = String(v == null ? '' : v).replace(/\D/g, '');
  if (d.length > 11 && d.indexOf('55') === 0) d = d.slice(2);   // tira o +55
  return d;
}

function mesmoTelefone_(a, b) {
  var x = soDigitos_(a), y = soDigitos_(b);
  if (x.length < 10 || y.length < 10) return false;
  // Compara DDD + 8 últimos dígitos: (64) 9 9999-0001 e (64) 9999-0001 são a mesma pessoa.
  return x.slice(0, 2) === y.slice(0, 2) && x.slice(-8) === y.slice(-8);
}

function acaoConviteInfo() {
  var cfg = lerConfig_();
  var pessoas = ativos_('convidado')
    .filter(function (c) { return c.status === 'Confirmado'; })
    .reduce(function (t, c) { return t + 1 + (c.acompanhantes || 0); }, 0);
  return {
    festa_nome: cfg.festa_nome,
    cota: cfg.cota,
    pix_chave: cfg.pix_chave,
    pix_nome: cfg.pix_nome,
    pessoas_confirmadas: pessoas
  };
}

function acaoConviteConfirmar(dados) {
  var nome = texto_(dados.nome, 120);
  if (nome.length < 3) falha_('Informe seu nome completo.');
  var tel = soDigitos_(dados.telefone);
  if (tel.length < 10 || tel.length > 11) falha_('Informe seu WhatsApp com DDD, ex.: (64) 99999-0000.');
  var status = RESPOSTAS_CONVITE[texto_(dados.resposta)];
  if (!status) falha_('Escolha se você vai, talvez ou não vai.');
  var acomp = status === 'Não vai' ? 0 : inteiro_(dados.acompanhantes || 0);
  if (acomp === null || acomp < 0 || acomp > MAX_ACOMPANHANTES_CONVITE) falha_('Número de acompanhantes inválido.');
  var nomesAcomp = texto_(dados.acompanhantes_nomes, 300);
  var restricao = texto_(dados.restricao, 120);
  var recado = texto_(dados.recado, 500);

  var todos = ativos_('convidado');
  var atual = todos.filter(function (c) { return mesmoTelefone_(c.telefone, tel); })[0] ||
    // Pelo nome só quando o cadastro ainda não tem telefone (evita um homônimo sobrescrever outro).
    todos.filter(function (c) { return !soDigitos_(c.telefone) && normalizar_(c.nome) === normalizar_(nome); })[0];

  var hoje = hojeIso_();
  var dia = hoje.slice(8, 10) + '/' + hoje.slice(5, 7);
  var nota = '[Convite ' + dia + '] ' + status +
    (acomp ? ' +' + acomp + (nomesAcomp ? ' (' + nomesAcomp + ')' : '') : '') +
    (recado ? ' — ' + recado : '');
  var telFormatado = tel.length === 11
    ? '(' + tel.slice(0, 2) + ') ' + tel.slice(2, 7) + '-' + tel.slice(7)
    : '(' + tel.slice(0, 2) + ') ' + tel.slice(2, 6) + '-' + tel.slice(6);

  var registro;
  if (atual) {
    var mudar = {
      status: status,
      acompanhantes: acomp,
      telefone: atual.telefone || telFormatado,
      observacao: texto_((atual.observacao ? atual.observacao + '\n' : '') + nota, 1000),
      atualizado_em: agoraTexto_(),
      atualizado_por: 'convite'
    };
    if (restricao) mudar.restricao = restricao;
    atualizarLinha_(ABA_CONVIDADOS, atual._linha, mudar);
    registro = Object.assign({}, atual, mudar);
    registrarLog_('convite', 'editar', 'convidado', atual.id, atual.nome + ' respondeu: ' + status);
  } else {
    registro = {
      id: proximoId_('C', 4, lerEntidade_('convidado')),
      nome: nome,
      telefone: telFormatado,
      acompanhantes: acomp,
      status: status,
      restricao: restricao,
      observacao: nota,
      ativo: true,
      criado_em: agoraTexto_(),
      criado_por: 'convite',
      atualizado_em: agoraTexto_(),
      atualizado_por: 'convite'
    };
    inserirLinha_(ABA_CONVIDADOS, registro);
    registrarLog_('convite', 'criar', 'convidado', registro.id, nome + ' respondeu: ' + status);
  }

  var cfg = lerConfig_();
  var pessoas = 1 + acomp;
  var cota = registro.valor_pessoa != null ? registro.valor_pessoa : cfg.cota;   // cota especial vale
  var pago = ativos_('pagamento')
    .filter(function (p) { return p.convidado_id === registro.id; })
    .reduce(function (t, p) { return t + (p.valor || 0); }, 0);
  var total = status === 'Não vai' ? 0 : r2_(pessoas * cota);
  return {
    nome: atual ? atual.nome : nome,
    status: status,
    pessoas: pessoas,
    cota: cota,
    total: total,
    pago: r2_(pago),
    falta: r2_(Math.max(total - pago, 0)),
    pix_chave: cfg.pix_chave,
    pix_nome: cfg.pix_nome,
    ja_existia: !!atual
  };
}
