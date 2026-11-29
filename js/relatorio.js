'use strict';
/**
 * relatorio.js — prestação de contas pronta para imprimir ou "Salvar como PDF" (window.print).
 * O CSS @media print esconde menu, topo e botões; o resto sai em A4.
 */

const telaRelatorio = {
  incluirTelefone: false,

  async mostrar() {
    const vista = el('vista-relatorio');
    if (!dados.festa) vista.innerHTML = `<div class="cartao">${skeleton(8)}</div>`;
    await dados.carregar();
    this.renderizar();
  },

  renderizar() {
    const { config: cfg, resumo: r, convidados, comidas, bebidas, decoracao, gerado_em } = dados.festa;
    const cobrados = convidados.filter((c) => c.devido || c.pago);
    const outros = convidados.filter((c) => !c.devido && !c.pago);
    const tabelaItens = (titulo, lista, total) => `
      <h3>${titulo} <span>${moeda(total)}</span></h3>
      ${lista.length ? `<table class="tabela tabela-relatorio">
        <thead><tr><th>Item</th><th class="num">Qtd.</th><th class="num">Unitário</th><th class="num">Total</th><th class="num">Pago</th><th>Status</th></tr></thead>
        <tbody>${lista.map((i) => `<tr${i.status === 'Cancelado' ? ' class="cancelado"' : ''}><td>${esc(i.item)}${i.fornecedor ? ` <small>· ${esc(i.fornecedor)}</small>` : ''}</td><td class="num">${esc(numCampo(i.quantidade))}${i.unidade ? ' ' + esc(i.unidade) : ''}</td><td class="num">${moeda(i.valor_unitario)}</td><td class="num">${moeda(i.total)}</td><td class="num">${moeda(i.pago)}</td><td>${esc(i.status)}</td></tr>`).join('')}</tbody>
      </table>` : '<p class="nota">Nenhum item.</p>'}`;

    el('vista-relatorio').innerHTML = `
      <div class="barra-ferramentas nao-imprimir">
        <label class="rotulo-check"><input type="checkbox" id="rel-tel"${this.incluirTelefone ? ' checked' : ''}> Mostrar telefones</label>
        <span class="espaco"></span>
        <button class="botao botao-primario" type="button" id="rel-imprimir">Imprimir / salvar PDF</button>
      </div>
      <article class="cartao relatorio">
        <header class="relatorio-topo">
          <div><h2>${esc(cfg.festa_nome)} · Prestação de contas</h2>
            <p>${[cfg.festa_data && dataBr(cfg.festa_data), cfg.festa_local].filter(Boolean).map(esc).join(' · ')}</p></div>
          <p class="nota">Gerado em ${esc(dataHoraBr(gerado_em))}</p>
        </header>

        <section class="relatorio-resumo">
          <div><span>Confirmados</span><strong>${r.convidados.pessoas_confirmadas} pessoas</strong><small>cota ${moeda(cfg.cota)} por pessoa</small></div>
          <div><span>Arrecadado</span><strong>${moeda(r.arrecadacao.recebido)}</strong><small>de ${moeda(r.arrecadacao.a_receber)} · falta ${moeda(r.arrecadacao.falta)}</small></div>
          <div><span>Gastos</span><strong>${moeda(r.gastos.total)}</strong><small>pago ${moeda(r.gastos.pago)} · a pagar ${moeda(r.gastos.a_pagar)}</small></div>
          <div><span>Saldo previsto</span><strong class="${r.caixa.saldo_previsto < 0 ? 'negativo' : 'positivo'}">${moeda(r.caixa.saldo_previsto)}</strong><small>caixa hoje ${moeda(r.caixa.saldo_atual)}</small></div>
        </section>

        <h3>Convidados e cotas <span>${moeda(r.arrecadacao.recebido)} recebido</span></h3>
        ${cobrados.length ? `<table class="tabela tabela-relatorio">
          <thead><tr><th>Convidado</th><th class="num">Pessoas</th><th class="num">Valor</th><th class="num">Pago</th><th class="num">Falta</th><th>Situação</th></tr></thead>
          <tbody>${cobrados.map((c) => `<tr><td>${esc(c.nome)}${this.incluirTelefone && c.telefone ? ` <small>· ${esc(mascaraTelefone(c.telefone))}</small>` : ''}</td><td class="num">${c.pessoas}</td><td class="num">${moeda(c.devido)}</td><td class="num">${moeda(c.pago)}</td><td class="num">${c.saldo > 0 ? moeda(c.saldo) : '—'}</td><td>${esc(c.situacao)}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td>Total</td><td class="num">${cobrados.reduce((t, c) => t + c.pessoas, 0)}</td><td class="num">${moeda(r.arrecadacao.a_receber)}</td><td class="num">${moeda(r.arrecadacao.recebido)}</td><td class="num">${moeda(r.arrecadacao.falta)}</td><td></td></tr></tfoot>
        </table>` : '<p class="nota">Nenhum convidado confirmado ainda.</p>'}
        ${outros.length ? `<p class="nota">Sem cobrança: ${outros.map((c) => `${esc(c.nome)} (${esc(c.status)})`).join(', ')}.</p>` : ''}

        ${tabelaItens('Comidas', comidas, r.gastos.comidas)}
        ${tabelaItens('Bebidas', bebidas, r.gastos.bebidas)}
        ${tabelaItens('Decoração', decoracao, r.gastos.decoracao)}

        ${r.convidados.restricoes.length ? `<h3>Restrições alimentares</h3><p>${r.convidados.restricoes.map((x) => `<strong>${esc(x.nome)}</strong>: ${esc(x.restricao)}`).join(' · ')}</p>` : ''}
      </article>`;

    el('rel-imprimir').addEventListener('click', () => window.print());
    el('rel-tel').addEventListener('change', (e) => { this.incluirTelefone = e.target.checked; this.renderizar(); });
  },
};

// Papel é sempre claro: no tema escuro, troca para o claro só durante a impressão (botão ou Ctrl+P).
(() => {
  let temaAntes = null;
  window.addEventListener('beforeprint', () => {
    temaAntes = document.documentElement.getAttribute('data-theme');
    document.documentElement.setAttribute('data-theme', 'light');
  });
  window.addEventListener('afterprint', () => {
    if (temaAntes) document.documentElement.setAttribute('data-theme', temaAntes);
    temaAntes = null;
  });
})();
