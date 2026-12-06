'use strict';
/**
 * Servidor local para testar o site com o backend simulado (sem Apps Script).
 *   AGORA=2026-11-17T10:00:00-03:00 fixa a data (útil para vencimentos/atrasos).
 *   node tests/servidor-dev.js [porta]
 * Serve os arquivos do projeto e responde POST /api como se fosse o doPost.
 * O js/config.js servido aponta para /api. Nada disso vai para o GitHub Pages.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { criarAmbiente } = require('./simulador');

const porta = Number(process.argv[2]) || 8788;
const raiz = path.join(__dirname, '..');
const agora = process.env.AGORA || null;
const amb = criarAmbiente({ agora, silencioso: true });
amb.rodar('setupPlanilha');
amb.rodar('criarUsuario', 'ana', 'Ana Laura', 'teste123');
// Dados de exemplo (fictícios) para a tela não abrir vazia. Nunca use dados reais aqui.
{
  amb.rodar('criarUsuario', 'marcos', 'Marcos', 'teste123');
  const tk = amb.chamar('login', { usuario: 'ana', senha: 'teste123' }).data.token;
  const s = (entidade, registro) => {
    const r = amb.chamar('salvar', { entidade, registro }, tk);
    if (!r.ok) throw new Error(entidade + ': ' + r.error);
    return r.data;
  };
  amb.chamar('saveConfig', { config: { cota: 250, festa_local: 'Chácara Exemplo', pix_chave: 'pix@exemplo.com', pix_nome: 'Fulana Exemplo' } }, tk);
  const conv = [
    ['Maria Exemplo', '(64) 99999-0001', 1, 'Confirmado', '', 'Vegetariana'],
    ['João Fictício', '(64) 99999-0002', 0, 'Confirmado', '', ''],
    ['Carla Teste', '(64) 99999-0003', 2, 'Confirmado', '', 'Sem lactose'],
    ['Pedro Modelo', '(64) 99999-0004', 1, 'Talvez', '', ''],
    ['Bia Amostra', '(64) 99999-0005', 0, 'Pendente', '', ''],
    ['Rafa Simulado', '(64) 99999-0006', 1, 'Confirmado', 200, ''],
    ['Lu Imaginária', '', 0, 'Não vai', '', '']
  ].map(([nome, telefone, acompanhantes, status, valor_pessoa, restricao]) => s('convidado', { nome, telefone, acompanhantes, status, valor_pessoa, restricao }));
  [[0, 300, '2026-11-20', 'Pix'], [1, 250, '2026-11-22', 'Pix'], [2, 400, '2026-11-25', 'Dinheiro'], [5, 400, '2026-11-26', 'Pix']]
    .forEach(([i, valor, data, forma]) => s('pagamento', { convidado_id: conv[i].id, valor, data, forma }));
  s('comida', { item: 'Salgados sortidos', fornecedor: 'Buffet Exemplo', contato: '(64) 98888-0001', quantidade: 300, unidade: 'un', valor_unitario: 1.2, valor_pago: 100, data_entrega: '2026-12-31', status: 'Encomendado' });
  s('comida', { item: 'Torta salgada', fornecedor: 'Doceria Fictícia', quantidade: 3, unidade: 'un', valor_unitario: 85, data_entrega: '2026-12-31', status: 'Orçado' });
  s('comida', { item: 'Mesa de frutas', fornecedor: 'Hortifruti Modelo', quantidade: 1, unidade: 'mesa', valor_unitario: 280, valor_pago: 280, data_entrega: '2026-12-31', status: 'Entregue' });
  s('bebida', { item: 'Espumante Brut', tipo: 'Espumante', quantidade: 24, unidade: 'garrafa', valor_unitario: 45, local: 'Atacadão', responsavel: 'Ana Laura', status: 'Pendente' });
  s('bebida', { item: 'Cerveja lata', tipo: 'Cerveja', quantidade: 10, unidade: 'fardo', valor_unitario: 38, local: 'Mercado', responsavel: 'Marcos', status: 'Comprado' });
  s('bebida', { item: 'Gelo', tipo: 'Gelo', quantidade: 15, unidade: 'saco', valor_unitario: 12, responsavel: 'Marcos', status: 'Pendente' });
  s('decoracao', { item: 'Balões dourados', categoria: 'Balões', quantidade: 50, valor_unitario: 0.8, local: 'Loja de festas', responsavel: 'Ana Laura', status: 'Comprado' });
  s('decoracao', { item: 'Toalhas brancas', categoria: 'Mesa', quantidade: 6, valor_unitario: 25, local: 'Aluguel', responsavel: 'Ana Laura', status: 'Pendente' });
}

const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon' };

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url.startsWith('/api')) {
    let corpo = '';
    req.on('data', (c) => { corpo += c; });
    req.on('end', () => {
      const saida = amb.sandbox.doPost({ postData: { contents: corpo } });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(saida.getContent());
    });
    return;
  }
  if (req.url.startsWith('/js/config.js')) {
    res.writeHead(200, { 'Content-Type': tipos['.js'] });
    res.end(`window.API_URL = 'http://localhost:${porta}/api';`);
    return;
  }
  const urlLimpa = decodeURIComponent(req.url.split('?')[0]);
  let arquivo = path.join(raiz, urlLimpa === '/' ? 'index.html' : urlLimpa);
  if (urlLimpa.endsWith('/')) arquivo = path.join(arquivo, 'index.html');   // /convite/ → convite/index.html
  if (!arquivo.startsWith(raiz) || !fs.existsSync(arquivo) || fs.statSync(arquivo).isDirectory()) {
    res.writeHead(404); res.end('não encontrado'); return;
  }
  res.writeHead(200, { 'Content-Type': tipos[path.extname(arquivo)] || 'application/octet-stream' });
  fs.createReadStream(arquivo).pipe(res);
}).listen(porta, () => console.log(`Site de teste em http://localhost:${porta}  (usuário ana, senha teste123)`));
