'use strict';
/**
 * gastos.js — Comidas (fornecedores), Bebidas e Decoração numa tela só, em abas (#/gastos/<aba>).
 * Cada aba é descrita em ABAS_GASTOS: campos do formulário, colunas extras e a ação rápida visível.
 */

const ABAS_GASTOS = {
  comidas: {
    entidade: 'comida', titulo: 'Comidas', novo: 'Comida', singular: 'item de comida', lista: 'comidas', opcoes: 'status_comida',
    detalhe: (i) => [i.fornecedor, i.contato].filter(Boolean).join(' · '),
    extra: { rotulo: 'Entrega', valor: (i) => dataBr(i.data_entrega) },
    campos: [
      { n: 'item', r: 'Item', col2: true, obrig: true },
      { n: 'fornecedor', r: 'Fornecedor' },
      { n: 'contato', r: 'Contato', tel: true },
      { n: 'quantidade', r: 'Quantidade', num: true },
      { n: 'unidade', r: 'Unidade', dica: 'un, kg, bandeja…' },
      { n: 'valor_unitario', r: 'Valor unitário (R$)', num: true },
      { n: 'valor_pago', r: 'Sinal / valor pago (R$)', num: true },
      { n: 'data_entrega', r: 'Data de entrega', data: true },
      { n: 'status', r: 'Status', lista: true },
    ],
    rapida: (i) => (i.status === 'Encomendado' ? { rotulo: 'Entregue', muda: { status: 'Entregue' } } : null),
  },
  bebidas: {
    entidade: 'bebida', titulo: 'Bebidas', novo: 'Bebida', singular: 'bebida', lista: 'bebidas', opcoes: 'status_compra',
    detalhe: (i) => [i.tipo, i.local].filter(Boolean).join(' · '),
    extra: { rotulo: 'Responsável', valor: (i) => esc(i.responsavel || '—') },
    campos: [
      { n: 'item', r: 'Bebida', col2: true, obrig: true },
      { n: 'tipo', r: 'Tipo', dica: 'Espumante, cerveja, água…' },
      { n: 'quantidade', r: 'Quantidade', num: true },
      { n: 'unidade', r: 'Unidade', dica: 'garrafa, fardo, saco…' },
      { n: 'valor_unitario', r: 'Valor unitário (R$)', num: true },
      { n: 'local', r: 'Onde comprar' },
      { n: 'responsavel', r: 'Responsável' },
      { n: 'status', r: 'Status', lista: true },
    ],
    rapida: (i) => (i.status === 'Pendente' ? { rotulo: 'Comprado', muda: { status: 'Comprado' } } : null),
  },
  decoracao: {
    entidade: 'decoracao', titulo: 'Decoração', novo: 'Item', singular: 'item de decoração', lista: 'decoracao', opcoes: 'status_compra',
    detalhe: (i) => [i.categoria, i.local].filter(Boolean).join(' · '),
    extra: { rotulo: 'Responsável', valor: (i) => esc(i.responsavel || '—') },
    campos: [
      { n: 'item', r: 'Item', col2: true, obrig: true },
      { n: 'categoria', r: 'Categoria', dica: 'Balões, mesa, luzes…' },
      { n: 'quantidade', r: 'Quantidade', num: true },
      { n: 'valor_unitario', r: 'Valor unitário (R$)', num: true },
      { n: 'local', r: 'Onde comprar' },
      { n: 'responsavel', r: 'Responsável' },
      { n: 'status', r: 'Status', lista: true },
    ],
    rapida: (i) => (i.status === 'Pendente' ? { rotulo: 'Comprado', muda: { status: 'Comprado' } } : null),
  },
};

const telaGastos = {
  aba: 'comidas',
  filtro: { busca: '', status: '' },

  async mostrar(param) {
    const nova = ABAS_GASTOS[param] ? param : this.aba;
    if (nova !== this.aba) this.filtro = { busca: '', status: '' };
    this.aba = nova;
    const vista = el('vista-gastos');
    if (!dados.festa) vista.innerHTML = `<div class="cartao">${skeleton(6)}</div>`;
    await dados.carregar();
    this.renderizar();
  },

  def() { return ABAS_GASTOS[this.aba]; },
  itens() { return dados.festa[this.def().lista]; },

  filtrados() {
    const busca = semAcento(this.filtro.busca);
    return this.itens().filter((i) =>
      (!this.filtro.status || i.status === this.filtro.status) &&
      (!busca || semAcento(Object.values(i).join(' ')).includes(busca)));
  },

  renderizar() {
    const vista = el('vista-gastos');
    const d = this.def();
    const g = dados.festa.resumo.gastos;
    const todos = this.itens();
    const itens = this.filtrados();
    const soma = (lista, campo) => lista.reduce((t, x) => t + (x[campo] || 0), 0);
    const pendentes = todos.filter((i) => i.status === 'Pendente' || i.status === 'Orçado' || i.status === 'Encomendado').length;
    const abas = Object.entries(ABAS_GASTOS).map(([k, a]) =>
      `<a href="#/gastos/${k}" class="aba${k === this.aba ? ' ativa' : ''}" role="tab" aria-selected="${k === this.aba}">${a.titulo}<small>${moeda(g[a.lista])}</small></a>`).join('');

    vista.innerHTML = `
      <nav class="abas" role="tablist">${abas}</nav>
      <div class="cards-resumo cards-4">
        <div class="card-numero"><span class="rotulo-card">Total ${esc(d.titulo.toLowerCase())}</span><span class="valor-card">${moeda(soma(todos, 'total'))}</span><span class="sub-card">${todos.length} item(ns)</span></div>
        <div class="card-numero card-recebido"><span class="rotulo-card">Já pago</span><span class="valor-card">${moeda(soma(todos, 'pago'))}</span><span class="sub-card">${this.aba === 'comidas' ? 'sinais e pagamentos' : 'itens comprados'}</span></div>
        <div class="card-numero card-atraso"><span class="rotulo-card">A pagar</span><span class="valor-card">${moeda(soma(todos, 'a_pagar'))}</span><span class="sub-card">nesta aba</span></div>
        <div class="card-numero card-breve"><span class="rotulo-card">Em aberto</span><span class="valor-card">${pendentes}</span><span class="sub-card">${this.aba === 'comidas' ? 'orçado ou encomendado' : 'falta comprar'}</span></div>
      </div>
      <div class="cartao">
        <div class="barra-ferramentas">
          <input id="gs-busca" class="campo" type="search" placeholder="Buscar…" value="${esc(this.filtro.busca)}" aria-label="Buscar">
          <select id="gs-status" class="campo" aria-label="Status">${opcoesSelect(dados.festa.opcoes[d.opcoes], this.filtro.status, 'Todos os status')}</select>
          <span class="espaco"></span>
          <button class="botao botao-secundario" type="button" id="gs-csv">Exportar CSV</button>
          <button class="botao botao-primario" type="button" id="gs-novo">+ ${esc(d.novo)}</button>
        </div>
        ${itens.length ? this.tabela(itens) : `<p class="vazio">${todos.length ? 'Nada neste filtro.' : `Nenhum ${esc(d.singular)} ainda.`}</p>`}
      </div>`;

    el('gs-busca').addEventListener('input', debounce((e) => { this.filtro.busca = e.target.value; this.renderizar(); const b = el('gs-busca'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 250));
    el('gs-status').addEventListener('change', (e) => { this.filtro.status = e.target.value; this.renderizar(); });
    el('gs-novo').addEventListener('click', () => this.formulario());
    el('gs-csv').addEventListener('click', () => this.exportar());
    const achar = (id) => this.itens().find((x) => x.id === id);
    qa('[data-editar]', vista).forEach((b) => b.addEventListener('click', () => this.formulario(achar(b.dataset.editar))));
    qa('[data-excluir]', vista).forEach((b) => b.addEventListener('click', () => this.excluir(achar(b.dataset.excluir))));
    qa('[data-rapida]', vista).forEach((b) => b.addEventListener('click', () => this.acaoRapida(achar(b.dataset.rapida), b)));
  },

  tabela(itens) {
    const d = this.def();
    return `<div class="tabela-rolagem"><table class="tabela tabela-responsiva">
      <thead><tr><th>Item</th><th class="num">Qtd.</th><th class="num">Unitário</th><th class="num">Total</th><th class="num">Pago</th><th>${d.extra.rotulo}</th><th>Status</th><th class="acoes"></th></tr></thead>
      <tbody>${itens.map((i) => {
        const rapida = d.rapida(i);
        return `<tr>
          <td class="principal-cel"><strong>${esc(i.item)}</strong>${d.detalhe(i) ? `<small>${esc(d.detalhe(i))}</small>` : ''}</td>
          <td class="num" data-rotulo="Quantidade">${esc(numCampo(i.quantidade) || '—')}${i.unidade ? ' ' + esc(i.unidade) : ''}</td>
          <td class="num" data-rotulo="Unitário">${moeda(i.valor_unitario)}</td>
          <td class="num" data-rotulo="Total"><strong>${moeda(i.total)}</strong></td>
          <td class="num" data-rotulo="Pago">${i.pago ? moeda(i.pago) : '—'}${i.a_pagar > 0 && i.pago ? `<small class="nota" style="display:block">falta ${moeda(i.a_pagar)}</small>` : ''}</td>
          <td data-rotulo="${d.extra.rotulo}">${d.extra.valor(i)}</td>
          <td data-rotulo="Status">${pilula(CLASSE_STATUS_ITEM[i.status] || 'st-neutro', i.status)}</td>
          <td class="acoes"><div class="botoes-linha">
            ${rapida ? `<button class="botao botao-primario botao-pequeno" type="button" data-rapida="${esc(i.id)}">✓ ${esc(rapida.rotulo)}</button>` : ''}
            <button class="botao botao-secundario botao-pequeno" type="button" data-editar="${esc(i.id)}">Editar</button>
            <button class="botao botao-perigo botao-pequeno" type="button" data-excluir="${esc(i.id)}">Excluir</button>
          </div></td>
        </tr>`;
      }).join('')}
      </tbody></table></div>`;
  },

  formulario(i = {}) {
    const d = this.def();
    const opcoes = dados.festa.opcoes[d.opcoes];
    const campo = (c) => {
      const v = i[c.n];
      let entrada;
      if (c.lista) entrada = `<select class="campo" name="${c.n}">${opcoesSelect(opcoes, v || opcoes[0])}</select>`;
      else if (c.data) entrada = `<input class="campo" type="date" name="${c.n}" value="${esc(v || '')}">`;
      else if (c.num) entrada = `<input class="campo" name="${c.n}" inputmode="decimal" value="${v == null ? (c.n === 'quantidade' ? '1' : '') : esc(numCampo(v))}">`;
      else entrada = `<input class="campo" name="${c.n}" value="${esc(v || '')}"${c.tel ? ' inputmode="tel"' : ''}${c.dica ? ` placeholder="${esc(c.dica)}"` : ''}${c.obrig ? ' required' : ''}>`;
      return `<label class="rotulo${c.col2 ? ' col-2' : ''}">${esc(c.r)}${entrada}</label>`;
    };
    abrirModal(i.id ? `Editar ${d.singular}` : `Novo ${d.singular}`, `
      <form id="form-gasto" class="form-grade" novalidate>
        ${d.campos.map(campo).join('')}
        <p class="nota col-2" id="gs-total-previa"></p>
        <label class="rotulo col-2">Observação<textarea class="campo" name="observacao" rows="2">${esc(i.observacao || '')}</textarea></label>
        <p id="form-gasto-erro" class="aviso-erro col-2" hidden></p>
        <div class="modal-botoes col-2">
          <button class="botao botao-secundario" type="button" data-acao="fechar-modal">Cancelar</button>
          <button class="botao botao-primario" type="submit">Salvar</button>
        </div>
      </form>`);
    const form = el('form-gasto');
    const previa = () => {
      const qtd = lerNumero(form.quantidade.value) || 0, vu = lerNumero(form.valor_unitario.value) || 0;
      el('gs-total-previa').textContent = qtd && vu ? `Total: ${moeda(Math.round(qtd * vu * 100) / 100)}` : '';
    };
    form.addEventListener('input', previa); previa();
    qa('[inputmode=tel]', form).forEach((t) => t.addEventListener('input', () => { t.value = mascaraTelefone(t.value); }));
    enviarFormulario(form, 'form-gasto-erro', async (f) => {
      d.campos.filter((c) => c.num).forEach((c) => { f[c.n] = lerNumero(f[c.n]) ?? ''; });
      await dados.salvar(d.entidade, { ...f, id: i.id || '' });
      fecharModal();
      toast(i.id ? 'Item atualizado.' : 'Item incluído.');
      this.renderizar();
    });
  },

  /** Botão visível na linha: "✓ Comprado" / "✓ Entregue" sem abrir o formulário. */
  async acaoRapida(i, botao) {
    const r = this.def().rapida(i);
    if (!r) return;
    botao.disabled = true;
    try {
      const registro = {};
      this.def().campos.forEach((c) => { registro[c.n] = i[c.n] ?? ''; });
      await dados.salvar(this.def().entidade, { ...registro, observacao: i.observacao, ...r.muda, id: i.id });
      toast(`${i.item}: ${r.rotulo.toLowerCase()}.`);
      this.renderizar();
    } catch (erro) { botao.disabled = false; toast(erro.message, 'erro'); }
  },

  async excluir(i) {
    if (!i || !(await confirmar('Excluir item?', `"${i.item}" sai da lista (fica guardado na planilha).`, { ok: 'Excluir', perigo: true }))) return;
    try {
      await dados.excluir(this.def().entidade, i.id);
      toast('Item excluído.');
      this.renderizar();
    } catch (erro) { toast(erro.message, 'erro'); }
  },

  exportar() {
    const d = this.def();
    exportarCsv(d.lista, d.campos.map((c) => ({ rotulo: c.r.replace(' (R$)', ''), valor: (i) => (c.data ? dataBr(i[c.n]) : i[c.n] ?? '') }))
      .concat([{ rotulo: 'Total', valor: (i) => i.total }, { rotulo: 'Pago', valor: (i) => i.pago }, { rotulo: 'A pagar', valor: (i) => i.a_pagar }, { rotulo: 'Observação', valor: (i) => i.observacao }]),
    this.filtrados());
  },
};
