'use strict';
/**
 * Testes do backend (Apps Script) no simulador. Rodar: node tests/testes-backend.js
 * Só dados fictícios. O caso "golden" reproduz a linha de exemplo da planilha Controle_Reveillon.
 */
const assert = require('assert');
const { criarAmbiente } = require('./simulador');

let passaram = 0, falharam = 0;
function teste(nome, fn) {
  try { fn(); passaram++; console.log('  ok ', nome); }
  catch (e) { falharam++; console.log('  FALHOU', nome, '\n      ', e.message); }
}
const ok = (r, msg) => { assert.strictEqual(r.ok, true, (msg || 'resposta') + ': ' + r.error); return r.data; };
const erro = (r, trecho) => {
  assert.strictEqual(r.ok, false, 'esperava erro');
  if (trecho) assert.ok(r.error.includes(trecho) || r.code === trecho, `erro "${r.error}" (code ${r.code}) não contém "${trecho}"`);
};

const amb = criarAmbiente({ agora: '2026-11-29T10:00:00-03:00', silencioso: true });
const { ss } = amb;
const ABAS = ['db_convidados', 'db_pagamentos', 'db_comidas', 'db_bebidas', 'db_decoracao', 'db_config', 'db_usuarios', 'db_log'];

console.log('Instalação');
teste('setupPlanilha cria as abas do sistema', () => {
  amb.rodar('setupPlanilha');
  ABAS.forEach((n) => assert.ok(ss.getSheetByName(n), 'falta ' + n));
});
teste('rodar de novo não duplica abas nem ajustes', () => {
  const antes = ss.sheets.length;
  const cfgAntes = ss.getSheetByName('db_config').getLastRow();
  amb.rodar('setupPlanilha');
  assert.strictEqual(ss.sheets.length, antes);
  assert.strictEqual(ss.getSheetByName('db_config').getLastRow(), cfgAntes);
});
teste('coluna nova no cabeçalho é acrescentada sem apagar dados', () => {
  const aba = ss.getSheetByName('db_convidados');
  aba.rows[0] = aba.rows[0].filter((c) => c !== 'restricao');
  amb.rodar('setupPlanilha');
  assert.ok(aba.rows[0].includes('restricao'));
});

console.log('Login');
teste('primeiro usuário é admin, o segundo não; senha em hash', () => {
  amb.rodar('criarUsuario', 'ana', 'Ana Laura', 'teste123');
  amb.rodar('criarUsuario', 'marcos', 'Marcos', 'teste123');
  const linhas = ss.getSheetByName('db_usuarios').rows;
  assert.strictEqual(linhas[1][3], 'admin');
  assert.strictEqual(linhas[2][3], 'usuario');
  assert.ok(!String(linhas[1][2]).includes('teste123'));
});
teste('senha errada falha com mensagem amigável', () => erro(amb.chamar('login', { usuario: 'ana', senha: 'x' }), 'incorretos'));
teste('sem token → code SESSAO', () => erro(amb.chamar('listTudo', {}), 'SESSAO'));
const token = ok(amb.chamar('login', { usuario: 'Ana', senha: 'teste123' })).token;
const salvar = (entidade, registro) => amb.chamar('salvar', { entidade, registro }, token);
const tudo = () => ok(amb.chamar('listTudo', {}, token));

console.log('Ajustes');
teste('ajustes padrão: cota 250', () => {
  const d = tudo();
  assert.strictEqual(d.config.cota, 250);
  assert.strictEqual(d.config.festa_data, '2026-12-31');
});
teste('salvar ajustes e validar cota', () => {
  erro(amb.chamar('saveConfig', { config: { cota: 'abc' } }, token), 'cota');
  const c = ok(amb.chamar('saveConfig', { config: { cota: '250,00', pix_chave: 'pix@exemplo.com', pix_nome: 'Fulana', festa_data: '31/12/2026' } }, token));
  assert.strictEqual(c.cota, 250);
  assert.strictEqual(c.pix_chave, 'pix@exemplo.com');
  assert.strictEqual(c.festa_data, '2026-12-31');
});
teste('salvar só um ajuste não apaga os outros', () => {
  const c = ok(amb.chamar('saveConfig', { config: { festa_local: 'Chácara Exemplo' } }, token));
  assert.strictEqual(c.festa_local, 'Chácara Exemplo');
  assert.strictEqual(c.festa_data, '2026-12-31');
  assert.strictEqual(c.pix_chave, 'pix@exemplo.com');
  assert.strictEqual(c.cota, 250);
  const limpo = ok(amb.chamar('saveConfig', { config: { festa_local: '' } }, token));
  assert.strictEqual(limpo.festa_local, '');
});

console.log('Golden: linha de exemplo da planilha Controle_Reveillon');
let maria;
teste('cria os exemplos com ids sequenciais', () => {
  maria = ok(salvar('convidado', { nome: 'Convidada Exemplo', telefone: '(64) 99999-0000', acompanhantes: 1, status: 'Confirmado', restricao: 'Vegetariana' }));
  assert.strictEqual(maria.id, 'C0001');
  const p = ok(salvar('pagamento', { convidado_id: 'C0001', valor: '300', data: '01/12/2026', forma: 'Pix' }));
  assert.strictEqual(p.id, 'P0001');
  assert.strictEqual(p.data, '2026-12-01');
  assert.strictEqual(ok(salvar('comida', { item: 'Salgados sortidos', fornecedor: 'Buffet Exemplo', contato: '(64) 98888-0000', quantidade: 300, unidade: 'un', valor_unitario: '1,20', valor_pago: 100, data_entrega: '2026-12-31', status: 'Encomendado' })).id, 'CM0001');
  assert.strictEqual(ok(salvar('bebida', { item: 'Espumante Brut', tipo: 'Espumante', quantidade: 24, unidade: 'garrafa', valor_unitario: 45, local: 'Atacadão', responsavel: 'Ana Laura', status: 'Pendente' })).id, 'B0001');
  assert.strictEqual(ok(salvar('decoracao', { item: 'Balões dourados', categoria: 'Balões', quantidade: 50, valor_unitario: '0,80', local: 'Loja de festas', responsavel: 'Ana Laura' })).id, 'D0001');
});
teste('resumo bate com a aba Resumo da planilha', () => {
  const r = tudo().resumo;
  assert.deepStrictEqual(
    [r.convidados.nomes, r.convidados.confirmados, r.convidados.pessoas_confirmadas, r.convidados.talvez + r.convidados.pendentes],
    [1, 1, 2, 0]);
  assert.strictEqual(r.arrecadacao.a_receber, 500);
  assert.strictEqual(r.arrecadacao.recebido, 300);
  assert.strictEqual(r.arrecadacao.falta, 200);
  assert.strictEqual(r.gastos.comidas, 360);
  assert.strictEqual(r.gastos.bebidas, 1080);
  assert.strictEqual(r.gastos.decoracao, 40);
  assert.strictEqual(r.gastos.total, 1480);
  assert.strictEqual(r.gastos.a_pagar_comida, 260);
});
teste('linha do convidado bate com a aba Pagamentos (devido 500, saldo 200, Parcial)', () => {
  const c = tudo().convidados[0];
  assert.deepStrictEqual([c.pessoas, c.cota, c.devido, c.pago, c.saldo, c.situacao], [2, 250, 500, 300, 200, 'Parcial']);
});
teste('caixa: saldo atual e previsto', () => {
  const r = tudo().resumo;
  assert.strictEqual(r.gastos.pago, 100);           // só o sinal da comida
  assert.strictEqual(r.caixa.saldo_atual, 200);     // 300 recebido − 100 pago
  assert.strictEqual(r.caixa.saldo_previsto, -980); // 500 − 1480
  assert.strictEqual(r.caixa.custo_por_pessoa, 740);
  assert.deepStrictEqual(r.convidados.restricoes, [{ nome: 'Convidada Exemplo', restricao: 'Vegetariana' }]);
});

console.log('Regras');
teste('bebida comprada conta como paga; cancelada sai dos gastos', () => {
  ok(salvar('bebida', { id: 'B0001', item: 'Espumante Brut', quantidade: 24, valor_unitario: 45, status: 'Comprado' }));
  ok(salvar('decoracao', { id: 'D0001', item: 'Balões dourados', quantidade: 50, valor_unitario: 0.8, status: 'Cancelado' }));
  const r = tudo().resumo;
  assert.strictEqual(r.gastos.pago, 1180);
  assert.strictEqual(r.gastos.decoracao, 0);
  assert.strictEqual(r.gastos.total, 1440);
});
teste('cota especial e segundo pagamento quitam o convidado', () => {
  ok(salvar('convidado', { id: 'C0001', nome: 'Convidada Exemplo', acompanhantes: 1, status: 'Confirmado', valor_pessoa: '200' }));
  ok(salvar('pagamento', { convidado_id: 'C0001', valor: 100, forma: 'Dinheiro' }));
  const d = tudo();
  const c = d.convidados[0];
  assert.deepStrictEqual([c.devido, c.pago, c.saldo, c.situacao], [400, 400, 0, 'Pago']);
  assert.strictEqual(d.pagamentos.find((p) => p.forma === 'Dinheiro').data, '2026-11-29', 'pagamento sem data usa hoje');
  assert.strictEqual(d.pagamentos[0].data, '2026-12-01', 'mais recente primeiro');
  assert.deepStrictEqual(d.resumo.arrecadacao.por_forma, { Pix: 300, Dinheiro: 100 });
});
teste('talvez sem pagamento não entra no a receber; talvez que pagou entra', () => {
  ok(salvar('convidado', { nome: 'João Exemplo', status: 'Talvez' }));
  let c = tudo().convidados.find((x) => x.nome === 'João Exemplo');
  assert.deepStrictEqual([c.devido, c.situacao], [0, 'Sem cobrança']);
  ok(salvar('pagamento', { convidado_id: c.id, valor: 50 }));
  c = tudo().convidados.find((x) => x.nome === 'João Exemplo');
  assert.deepStrictEqual([c.devido, c.saldo, c.situacao], [250, 200, 'Parcial']);
});
teste('validações amigáveis', () => {
  erro(salvar('convidado', { nome: '' }), 'nome');
  erro(salvar('convidado', { nome: 'X', acompanhantes: -1 }), 'menor');
  erro(salvar('convidado', { nome: 'X', status: 'Qualquer' }), 'inválida');
  erro(salvar('pagamento', { convidado_id: 'C9999', valor: 10 }), 'não existe');
  erro(salvar('pagamento', { convidado_id: 'C0001', valor: 0 }), 'valor');
  erro(salvar('comida', { item: 'X', data_entrega: '32/13/2026' }), 'data');
  erro(salvar('comida', { item: 'X', data_entrega: '31/02/2026' }), 'data');
  erro(amb.chamar('salvar', { entidade: 'hack', registro: {} }, token), 'desconhecida');
});
teste('datas, ids e telefone ficam como texto na planilha', () => {
  const aba = ss.getSheetByName('db_pagamentos');
  assert.strictEqual(typeof aba.rows[1][aba.rows[0].indexOf('data')], 'string');
  const conv = ss.getSheetByName('db_convidados');
  assert.strictEqual(typeof conv.rows[1][conv.rows[0].indexOf('telefone')], 'string');
});
teste('não exclui convidado com pagamento; exclusão é suave', () => {
  erro(amb.chamar('excluir', { entidade: 'convidado', id: 'C0001' }, token), 'pagamentos');
  ok(amb.chamar('excluir', { entidade: 'pagamento', id: 'P0001' }, token));
  assert.strictEqual(tudo().pagamentos.length, 2);
  assert.strictEqual(ss.getSheetByName('db_pagamentos').getLastRow(), 4);
});
teste('toda escrita vai para o histórico', () => {
  const log = ok(amb.chamar('listLog', {}, token));
  assert.ok(log.some((l) => l.acao === 'excluir' && l.registro_id === 'P0001'));
  assert.ok(log.some((l) => l.acao === 'criar' && l.entidade === 'comida' && l.resumo_alteracao === 'Salgados sortidos'));
});


console.log('Convite (público, sem login)');
teste('conviteInfo funciona sem token e não expõe nomes', () => {
  const d = ok(amb.chamar('conviteInfo', {}));
  assert.ok(typeof d.cota === 'number');
  assert.ok('pix_chave' in d && 'pessoas_confirmadas' in d);
  assert.ok(!JSON.stringify(d).includes('Exemplo'));
});
teste('ações internas continuam exigindo login', () => erro(amb.chamar('listTudo', {}), 'SESSAO'));
teste('convidado novo é criado como Confirmado com total = pessoas × cota', () => {
  const cota = ok(amb.chamar('conviteInfo', {})).cota;
  const d = ok(amb.chamar('conviteConfirmar', { nome: 'Novo Convidado', telefone: '64 99111-2222', resposta: 'vou', acompanhantes: 1, acompanhantes_nomes: 'Par Fictício', restricao: 'Vegano' }));
  assert.strictEqual(d.ja_existia, false);
  assert.strictEqual(d.total, 2 * cota);
  const c = tudo().convidados.find((x) => x.nome === 'Novo Convidado');
  assert.strictEqual(c.status, 'Confirmado');
  assert.strictEqual(c.telefone, '(64) 99111-2222');
  assert.ok(c.observacao.includes('Par Fictício'));
});
teste('mesmo WhatsApp (outro formato) atualiza em vez de duplicar', () => {
  const antes = tudo().convidados.length;
  const d = ok(amb.chamar('conviteConfirmar', { nome: 'Outro Nome', telefone: '+55 (64) 99111-2222', resposta: 'talvez', acompanhantes: 0 }));
  assert.strictEqual(d.ja_existia, true);
  assert.strictEqual(d.nome, 'Novo Convidado');
  assert.strictEqual(tudo().convidados.length, antes);
  const c = tudo().convidados.find((x) => x.nome === 'Novo Convidado');
  assert.strictEqual(c.status, 'Talvez');
  assert.strictEqual(c.restricao, 'Vegano');
});
teste('"Não vou" zera acompanhantes e total', () => {
  const d = ok(amb.chamar('conviteConfirmar', { nome: 'Novo Convidado', telefone: '64991112222', resposta: 'nao', acompanhantes: 3 }));
  assert.strictEqual(d.total, 0);
  assert.strictEqual(tudo().convidados.find((x) => x.nome === 'Novo Convidado').acompanhantes, 0);
});
teste('validações do convite', () => {
  erro(amb.chamar('conviteConfirmar', { nome: 'X', telefone: '64991112222', resposta: 'vou' }), 'nome');
  erro(amb.chamar('conviteConfirmar', { nome: 'Fulano', telefone: '123', resposta: 'vou' }), 'WhatsApp');
  erro(amb.chamar('conviteConfirmar', { nome: 'Fulano', telefone: '64991112222', resposta: 'sim' }), 'Escolha');
  erro(amb.chamar('conviteConfirmar', { nome: 'Fulano', telefone: '64991113333', resposta: 'vou', acompanhantes: 50 }), 'acompanhantes');
});
teste('resposta do convite vai para o histórico como "convite"', () => {
  const log = ok(amb.chamar('listLog', {}, token));
  assert.ok(log.some((l) => l.usuario === 'convite' && l.resumo_alteracao.includes('Não vai')));
});

console.log(`\n${passaram} passaram, ${falharam} falharam`);
process.exit(falharam ? 1 : 0);
