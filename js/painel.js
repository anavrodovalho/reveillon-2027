'use strict';
/**
 * painel.js — visão geral: contagem regressiva, caixa, arrecadação, gastos por categoria,
 * quem falta pagar (com WhatsApp) e o que ainda falta comprar/pagar.
 * As barras usam uma cor só (a da marca): categoria se lê pelo rótulo, não pela cor.
 */

const telaPainel = {
  async mostrar() {
    const vista = el('vista-painel');
    if (!dados.festa) vista.innerHTML = `<div class="cards-resumo">${skeleton(3, 90)}</div><div class="cartao">${skeleton(5)}</div>`;
    await dados.carregar();
    this.renderizar();
  },

  renderizar() {
    const { config: cfg, resumo: r, convidados, comidas, bebidas, decoracao } = dados.festa;
    const dias = diasAteFesta(cfg);
    const contagem = dias == null ? '' : dias > 1 ? `faltam ${dias} dias` : dias === 1 ? 'é amanhã!' : dias === 0 ? 'é hoje! 🥂' : 'já aconteceu';
    const pctRecebido = r.arrecadacao.a_receber ? Math.min(100, Math.round((r.arrecadacao.recebido / r.arrecadacao.a_receber) * 100)) : 0;
    const maiorGasto = Math.max(r.gastos.comidas, r.gastos.bebidas, r.gastos.decoracao, 1);
    const devendo = convidados.filter((c) => c.saldo > 0).sort((a, b) => b.saldo - a.saldo);
    const abertos = [
      ...comidas.filter((i) => i.a_pagar > 0).map((i) => ({ ...i, aba: 'comidas', motivo: `${i.status} · falta pagar ${moeda(i.a_pagar)}`, valor: i.a_pagar })),
      ...bebidas.filter((i) => i.status === 'Pendente').map((i) => ({ ...i, aba: 'bebidas', motivo: `Comprar${i.responsavel ? ' · ' + i.responsavel : ''}`, valor: i.total })),
      ...decoracao.filter((i) => i.status === 'Pendente').map((i) => ({ ...i, aba: 'decoracao', motivo: `Comprar${i.responsavel ? ' · ' + i.responsavel : ''}`, valor: i.total })),
    ].sort((a, b) => b.valor - a.valor);
    const classeSaldo = (v) => (v < 0 ? 'card-atraso' : 'card-recebido');
    const barra = (rotulo, valor, aba) => `
      <li><a class="rotulo-linha" href="#/gastos/${aba}">${rotulo}</a><span class="valor-linha">${moeda(valor)}</span>
        <span class="trilho"><span class="barra-marca" style="width:${Math.round((valor / maiorGasto) * 100)}%"></span></span></li>`;

    el('vista-painel').innerHTML = `
      <div class="painel-cabecalho">
        <div><h2>${esc(cfg.festa_nome)}</h2><p class="nota">${[cfg.festa_data && dataBr(cfg.festa_data), cfg.festa_local].filter(Boolean).map(esc).join(' · ')}</p></div>
        ${contagem ? `<span class="contagem">${esc(contagem)}</span>` : ''}
      </div>
      <div class="cards-resumo">
        <a class="card-numero card-link" href="#/convidados"><span class="rotulo-card">Confirmados</span><span class="valor-card">${r.convidados.pessoas_confirmadas} pessoas</span><span class="sub-card">${r.convidados.confirmados} convite(s) · ${r.convidados.talvez + r.convidados.pendentes} sem resposta</span></a>
        <div class="card-numero card-recebido"><span class="rotulo-card">Recebido</span><span class="valor-card">${moeda(r.arrecadacao.recebido)}</span><span class="sub-card">de ${moeda(r.arrecadacao.a_receber)} (${pctRecebido}%)</span></div>
        <div class="card-numero card-atraso"><span class="rotulo-card">Falta receber</span><span class="valor-card">${moeda(r.arrecadacao.falta)}</span><span class="sub-card">${r.arrecadacao.devendo} pessoa(s)</span></div>
        <a class="card-numero card-link" href="#/gastos"><span class="rotulo-card">Gastos</span><span class="valor-card">${moeda(r.gastos.total)}</span><span class="sub-card">${moeda(r.gastos.a_pagar)} ainda a pagar</span></a>
        <div class="card-numero ${classeSaldo(r.caixa.saldo_atual)}"><span class="rotulo-card">Caixa hoje</span><span class="valor-card">${moeda(r.caixa.saldo_atual)}</span><span class="sub-card">recebido − já pago</span></div>
        <div class="card-numero ${classeSaldo(r.caixa.saldo_previsto)}"><span class="rotulo-card">Saldo previsto</span><span class="valor-card">${moeda(r.caixa.saldo_previsto)}</span><span class="sub-card">${r.caixa.custo_por_pessoa ? `custo ${moeda(r.caixa.custo_por_pessoa)}/pessoa` : 'a receber − gastos'}</span></div>
      </div>
      ${r.caixa.saldo_previsto < 0 ? `<div class="alerta alerta-ambar" style="margin:0 0 16px">A cota de ${moeda(cfg.cota)} não cobre os gastos: falta ${moeda(-r.caixa.saldo_previsto)}. Com ${r.convidados.pessoas_confirmadas} confirmados, o custo é ${moeda(r.caixa.custo_por_pessoa)} por pessoa.</div>` : ''}

      <div class="painel-extras">
        <section class="cartao cartao-extra">
          <div class="cartao-titulo"><h2>Arrecadação</h2><a class="link-pequeno" href="#/convidados">Convidados →</a></div>
          <p class="destaque-extra">${pctRecebido}% <small>recebido</small></p>
          <div class="progresso"><span style="width:${pctRecebido}%"></span></div>
          <ul class="lista-extra" style="margin-top:12px">
            ${Object.entries(r.arrecadacao.por_forma).sort((a, b) => b[1] - a[1]).map(([f, v]) => `<li><span class="rotulo-linha">${esc(f)}</span><span class="valor-linha">${moeda(v)}</span></li>`).join('') || '<li><span class="rotulo-linha nota">Nenhum pagamento ainda.</span></li>'}
          </ul>
        </section>

        <section class="cartao cartao-extra">
          <div class="cartao-titulo"><h2>Gastos por categoria</h2><a class="link-pequeno" href="#/gastos">Gastos →</a></div>
          <ul class="lista-extra lista-barras">
            ${barra('Comidas', r.gastos.comidas, 'comidas')}
            ${barra('Bebidas', r.gastos.bebidas, 'bebidas')}
            ${barra('Decoração', r.gastos.decoracao, 'decoracao')}
          </ul>
          <p class="nota">Já pago ${moeda(r.gastos.pago)} · a pagar ${moeda(r.gastos.a_pagar)}</p>
        </section>

        <section class="cartao cartao-extra">
          <div class="cartao-titulo"><h2>Falta pagar a cota</h2><span class="link-pequeno nota">${devendo.length}</span></div>
          ${devendo.length ? `<ul class="lista-extra">${devendo.slice(0, 8).map((c) => `
            <li><span class="rotulo-linha">${esc(c.nome)}<small>${c.pago ? `pagou ${moeda(c.pago)} de ${moeda(c.devido)}` : `${c.pessoas} pessoa(s)`}</small></span>
              <span class="valor-linha">${moeda(c.saldo)}</span>
              ${botaoWhats(c, cfg) ? `<span class="botoes-linha" style="grid-column:1/-1">${botaoWhats(c, cfg)}</span>` : ''}</li>`).join('')}</ul>
            ${devendo.length > 8 ? `<p class="nota"><a href="#/convidados">Ver os outros ${devendo.length - 8}…</a></p>` : ''}`
            : '<p class="nota">Todo mundo confirmado está em dia. 🎉</p>'}
        </section>

        <section class="cartao cartao-extra">
          <div class="cartao-titulo"><h2>Falta comprar / pagar</h2><span class="link-pequeno nota">${abertos.length}</span></div>
          ${abertos.length ? `<ul class="lista-extra">${abertos.slice(0, 8).map((i) => `
            <li><a class="rotulo-linha" href="#/gastos/${i.aba}">${esc(i.item)}<small>${esc(i.motivo)}</small></a><span class="valor-linha">${moeda(i.valor)}</span></li>`).join('')}</ul>`
            : '<p class="nota">Nada pendente. ✨</p>'}
          ${r.convidados.restricoes.length ? `<h3 class="secao-titulo" style="margin-top:16px">Restrições alimentares</h3>
            <ul class="lista-extra">${r.convidados.restricoes.map((x) => `<li><span class="rotulo-linha">${esc(x.nome)}<small>${esc(x.restricao)}</small></span></li>`).join('')}</ul>` : ''}
        </section>
      </div>`;
  },
};
