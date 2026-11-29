'use strict';
/**
 * Testes do backend (Apps Script) no simulador. Rodar: node tests/testes-backend.js
 * Cada entidade nova ganha seu bloco de testes aqui ANTES de ir para o site.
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

const amb = criarAmbiente({ agora: '2026-11-17T10:00:00-03:00', silencioso: true });
const { ss } = amb;

console.log('Instalação');
teste('setupPlanilha cria as abas do sistema', () => {
  amb.rodar('setupPlanilha');
  ['db_registros', 'db_usuarios', 'db_log'].forEach((n) => assert.ok(ss.getSheetByName(n), 'falta ' + n));
});
teste('rodar de novo não duplica nada', () => {
  const antes = ss.sheets.length;
  amb.rodar('setupPlanilha');
  assert.strictEqual(ss.sheets.length, antes);
});
teste('coluna nova no cabeçalho é acrescentada sem apagar dados', () => {
  const aba = ss.getSheetByName('db_registros');
  aba.rows[0] = aba.rows[0].filter((c) => c !== 'observacao');
  amb.rodar('setupPlanilha');
  assert.ok(aba.rows[0].includes('observacao'));
});

console.log('Login');
teste('primeiro usuário é admin, o segundo não', () => {
  amb.rodar('criarUsuario', 'ana', 'Ana Laura', 'teste123');
  amb.rodar('criarUsuario', 'maria', 'Maria', 'teste123');
  const linhas = ss.getSheetByName('db_usuarios').rows;
  assert.strictEqual(linhas[1][3], 'admin');
  assert.strictEqual(linhas[2][3], 'usuario');
  assert.ok(!String(linhas[1][2]).includes('teste123'), 'senha não pode ficar em texto puro');
});
teste('senha errada falha com mensagem amigável', () => erro(amb.chamar('login', { usuario: 'ana', senha: 'x' }), 'incorretos'));
teste('sem token → code SESSAO', () => erro(amb.chamar('listRegistros', {}), 'SESSAO'));
const token = ok(amb.chamar('login', { usuario: 'Ana', senha: 'teste123' })).token;

console.log('Registros');
let criado;
teste('cria registro com id sequencial e log', () => {
  criado = ok(amb.chamar('saveRegistro', { registro: { titulo: 'Teste', data: '17/11/2026', valor: '1.234,50' } }, token));
  assert.strictEqual(criado.id, 'R00001');
  assert.strictEqual(criado.data, '2026-11-17');
  assert.strictEqual(criado.valor, 1234.5);
  assert.ok(ss.getSheetByName('db_log').rows.some((l) => l[2] === 'criar' && l[4] === 'R00001'));
});
teste('data fica como texto na planilha (não vira Date)', () => {
  const aba = ss.getSheetByName('db_registros');
  const col = aba.rows[0].indexOf('data');
  assert.strictEqual(typeof aba.rows[1][col], 'string');
});
teste('validação: título obrigatório e status da lista', () => {
  erro(amb.chamar('saveRegistro', { registro: { data: '2026-11-17' } }, token), 'título');
  erro(amb.chamar('saveRegistro', { registro: { titulo: 'x', data: '2026-11-17', status: 'Qualquer' } }, token), 'Status');
});
teste('edita sem criar linha nova', () => {
  ok(amb.chamar('saveRegistro', { registro: { id: 'R00001', titulo: 'Teste editado', data: '2026-11-17' } }, token));
  const lista = ok(amb.chamar('listRegistros', {}, token));
  assert.strictEqual(lista.length, 1);
  assert.strictEqual(lista[0].titulo, 'Teste editado');
});
teste('excluir é suave: some da lista e fica na planilha', () => {
  ok(amb.chamar('deleteRegistro', { id: 'R00001' }, token));
  assert.strictEqual(ok(amb.chamar('listRegistros', {}, token)).length, 0);
  assert.strictEqual(ss.getSheetByName('db_registros').getLastRow(), 2);
});

console.log(`\n${passaram} passaram, ${falharam} falharam`);
process.exit(falharam ? 1 : 0);
