'use strict';
/**
 * convidados.js — lista de convidados com a situação de pagamento de cada um.
 * Os pagamentos ficam DENTRO do convidado (modal "Pagamentos"): vários parciais por pessoa.
 * Ações visíveis na linha: Pagamentos, Cobrar (WhatsApp, só quando falta pagar), Editar, Excluir.
 */

const telaConvidados = {
  filtro: { busca: '', status: '', situacao: '' },

  async mostrar() {
    const vista = el('vista-convidados');
    if (!dados.festa) vista.innerHTML = `<div class="cartao">${skeleton(6)}</div>`;
    await dados.carregar();
    this.renderizar();
  },

  filtrados() {
    const busca = semAcento(this.filtro.busca);
    const f = this.filtro;
    return dados.festa.convidados.filter((c) =>
      (!f.status || c.status === f.status) &&
      (!f.situacao || (f.situacao === 'devendo' ? c.saldo > 0 : c.situacao === f.situacao)) &&
      (!busca || semAcento(`${c.nome} ${c.telefone} ${c.restricao} ${c.observacao}`).includes(busca)));
  },

  renderizar() {
    const vista = el('vista-convidados');
    const { resumo, opcoes } = dados.festa;
    const rc = resumo.convidados, ra = resumo.arrecadacao;
    const itens = this.filtrados();
    const situacoes = [{ valor: 'devendo', rotulo: 'Falta pagar' }, 'Pago', 'Parcial', 'Pendente', 'Pagou a mais', 'Sem cobrança'];
    vista.innerHTML = `
      <div class="cards-resumo cards-4">
        <div class="card-numero"><span class="rotulo-card">Confirmados</span><span class="valor-card">${rc.pessoas_confirmadas}</span><span class="sub-card">pessoas em ${rc.confirmados} convite(s)</span></div>
        <div class="card-numero card-breve"><span class="rotulo-card">Sem resposta</span><span class="valor-card">${rc.talvez + rc.pendentes}</span><span class="sub-card">${rc.talvez} talvez · ${rc.pendentes} pendente(s)</span></div>
        <div class="card-numero card-recebido"><span class="rotulo-card">Recebido</span><span class="valor-card">${moeda(ra.recebido)}</span><span class="sub-card">${ra.pagos} quitado(s)</span></div>
        <div class="card-numero card-atraso"><span class="rotulo-card">Falta receber</span><span class="valor-card">${moeda(ra.falta)}</span><span class="sub-card">${ra.devendo} pessoa(s) devendo</span></div>
      </div>
      <div class="cartao">
        <div class="barra-ferramentas">
          <input id="cv-busca" class="campo" type="search" placeholder="Buscar nome, telefone…" value="${esc(this.filtro.busca)}" aria-label="Buscar">
          <select id="cv-status" class="campo" aria-label="Presença">${opcoesSelect(opcoes.status_convidado, this.filtro.status, 'Toda presença')}</select>
          <select id="cv-situacao" class="campo" aria-label="Pagamento">${opcoesSelect(situacoes, this.filtro.situacao, 'Todo pagamento')}</select>
          <span class="espaco"></span>
          <button class="botao botao-secundario" type="button" id="cv-csv">Exportar CSV</button>
          <button class="botao botao-primario" type="button" id="cv-novo">+ Convidado</button>
        </div>
        ${itens.length ? this.tabela(itens) : `<p class="vazio">${dados.festa.convidados.length ? 'Ninguém neste filtro.' : 'Nenhum convidado ainda. Comece pelo botão “+ Convidado”.'}</p>`}
      </div>`;

    el('cv-busca').addEventListener('input', debounce((e) => { this.filtro.busca = e.target.value; this.renderizar(); const b = el('cv-busca'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 250));
    el('cv-status').addEventListener('change', (e) => { this.filtro.status = e.target.value; this.renderizar(); });
    el('cv-situacao').addEventListener('change', (e) => { this.filtro.situacao = e.target.value; this.renderizar(); });
    el('cv-novo').addEventListener('click', () => this.formulario());
    el('cv-csv').addEventListener('click', () => this.exportar());
    qa('[data-pagamentos]', vista).forEach((b) => b.addEventListener('click', () => this.pagamentos(b.dataset.pagamentos)));
    qa('[data-editar]', vista).forEach((b) => b.addEventListener('click', () => this.formulario(dados.convidado(b.dataset.editar))));
    qa('[data-excluir]', vista).forEach((b) => b.addEventListener('click', () => this.excluir(b.dataset.excluir)));
  },

  tabela(itens) {
    const cfg = dados.festa.config;
    return `<div class="tabela-rolagem"><table class="tabela tabela-responsiva">
      <thead><tr><th>Convidado</th><th>Presença</th><th class="num">Pessoas</th><th class="num">Valor</th><th class="num">Pago</th><th class="num">Falta</th><th>Pagamento</th><th class="acoes"></th></tr></thead>
      <tbody>${itens.map((c) => `
        <tr>
          <td class="principal-cel"><strong>${esc(c.nome)}</strong><small>${esc([c.telefone && mascaraTelefone(c.telefone), c.restricao && '🍽 ' + c.restricao].filter(Boolean).join(' · '))}</small></td>
          <td data-rotulo="Presença">${pilula(CLASSE_STATUS_CONVIDADO[c.status] || 'st-neutro', c.status)}</td>
          <td class="num" data-rotulo="Pessoas">${c.pessoas}${c.valor_pessoa != null ? ` <small class="nota" title="Cota especial">· ${moeda(c.cota)}</small>` : ''}</td>
          <td class="num" data-rotulo="Valor">${c.devido ? moeda(c.devido) : '—'}</td>
          <td class="num" data-rotulo="Pago">${c.pago ? moeda(c.pago) : '—'}</td>
          <td class="num" data-rotulo="Falta">${c.saldo > 0 ? `<strong>${moeda(c.saldo)}</strong>` : c.saldo < 0 ? `+${moeda(-c.saldo)}` : '—'}</td>
          <td data-rotulo="Pagamento">${pilula(CLASSE_SITUACAO[c.situacao] || 'st-neutro', c.situacao)}</td>
          <td class="acoes"><div class="botoes-linha">
            <button class="botao botao-primario botao-pequeno" type="button" data-pagamentos="${esc(c.id)}">Pagamentos</button>
            ${c.saldo > 0 ? botaoWhats(c, cfg) : ''}
            <button class="botao botao-secundario botao-pequeno" type="button" data-editar="${esc(c.id)}">Editar</button>
            <button class="botao botao-perigo botao-pequeno" type="button" data-excluir="${esc(c.id)}">Excluir</button>
          </div></td>
        </tr>`).join('')}
      </tbody></table></div>`;
  },

  formulario(c = {}) {
    const { opcoes, config } = dados.festa;
    abrirModal(c.id ? 'Editar convidado' : 'Novo convidado', `
      <form id="form-convidado" class="form-grade" novalidate>
        <label class="rotulo col-2">Nome<input class="campo" name="nome" value="${esc(c.nome || '')}" required></label>
        <label class="rotulo">Telefone (WhatsApp)<input class="campo" name="telefone" inputmode="tel" value="${esc(mascaraTelefone(c.telefone))}" placeholder="(64) 99999-9999"></label>
        <label class="rotulo">Presença<select class="campo" name="status">${opcoesSelect(opcoes.status_convidado, c.status || 'Pendente')}</select></label>
        <label class="rotulo">Acompanhantes<input class="campo" name="acompanhantes" type="number" min="0" step="1" inputmode="numeric" value="${c.acompanhantes ?? 0}"></label>
        <label class="rotulo">Cota especial (R$ por pessoa)<input class="campo" name="valor_pessoa" inputmode="decimal" value="${c.valor_pessoa == null ? '' : num2(c.valor_pessoa)}" placeholder="Vazio = ${esc(moeda(config.cota))}"></label>
        <label class="rotulo col-2">Restrição alimentar<input class="campo" name="restricao" value="${esc(c.restricao || '')}" placeholder="Ex.: vegetariana, sem glúten"></label>
        <label class="rotulo col-2">Observação<textarea class="campo" name="observacao" rows="2">${esc(c.observacao || '')}</textarea></label>
        <p id="form-convidado-erro" class="aviso-erro col-2" hidden></p>
        <div class="modal-botoes col-2">
          <button class="botao botao-secundario" type="button" data-acao="fechar-modal">Cancelar</button>
          <button class="botao botao-primario" type="submit">Salvar</button>
        </div>
      </form>`);
    const tel = q('#form-convidado [name=telefone]');
    tel.addEventListener('input', () => { tel.value = mascaraTelefone(tel.value); });
    enviarFormulario(el('form-convidado'), 'form-convidado-erro', async (f) => {
      await dados.salvar('convidado', { ...f, id: c.id || '', valor_pessoa: lerNumero(f.valor_pessoa) ?? '' });
      fecharModal();
      toast(c.id ? 'Convidado atualizado.' : 'Convidado incluído.');
      this.renderizar();
    });
  },

  /** Modal com o extrato do convidado e o lançamento de um novo pagamento. */
  pagamentos(id) {
    const c = dados.convidado(id);
    if (!c) return;
    const { opcoes, config } = dados.festa;
    const lista = dados.pagamentosDe(id);
    const pct = c.devido ? Math.min(100, Math.round((c.pago / c.devido) * 100)) : 0;
    abrirModal(`Pagamentos · ${c.nome}`, `
      <div class="resumo-financeiro">
        <div><span class="rotulo-card">Valor</span><div class="valor-card">${moeda(c.devido)}</div></div>
        <div><span class="rotulo-card">Pago</span><div class="valor-card">${moeda(c.pago)}</div></div>
        <div><span class="rotulo-card">${c.saldo < 0 ? 'Pagou a mais' : 'Falta'}</span><div class="valor-card">${moeda(Math.abs(c.saldo))}</div></div>
      </div>
      ${c.devido ? `<div class="progresso" aria-label="${pct}% pago"><span style="width:${pct}%"></span></div>` : ''}
      <p class="nota">${c.pessoas} pessoa(s) × ${moeda(c.cota)}${c.valor_pessoa != null ? ' (cota especial)' : ''} · ${esc(c.status)}${c.devido ? '' : ' · só entra na cobrança quando confirmar'}</p>
      ${c.saldo > 0 && botaoWhats(c, config) ? `<div class="botoes-linha" style="margin-top:10px">${botaoWhats(c, config, 'Cobrar no WhatsApp')}</div>` : ''}

      <h3 class="secao-titulo" style="margin-top:18px">Lançados</h3>
      ${lista.length ? `<ul class="lista-extra">${lista.map((p) => `
        <li><span class="rotulo-linha">${moeda(p.valor)} <small>${dataBr(p.data)} · ${esc(p.forma)}${p.observacao ? ' · ' + esc(p.observacao) : ''}</small></span>
          <button class="botao botao-perigo botao-pequeno" type="button" data-excluir-pag="${esc(p.id)}">Excluir</button></li>`).join('')}</ul>`
        : '<p class="nota">Nenhum pagamento lançado.</p>'}

      <h3 class="secao-titulo" style="margin-top:18px">Novo pagamento</h3>
      <form id="form-pagamento" class="form-grade" novalidate>
        <label class="rotulo">Valor (R$)<input class="campo" name="valor" inputmode="decimal" value="${c.saldo > 0 ? num2(c.saldo) : ''}" required></label>
        <label class="rotulo">Data<input class="campo" type="date" name="data" value="${hojeIso()}"></label>
        <label class="rotulo">Forma<select class="campo" name="forma">${opcoesSelect(opcoes.formas, 'Pix')}</select></label>
        <label class="rotulo">Observação<input class="campo" name="observacao"></label>
        <p id="form-pagamento-erro" class="aviso-erro col-2" hidden></p>
        <div class="modal-botoes col-2">
          <button class="botao botao-secundario" type="button" data-acao="fechar-modal">Fechar</button>
          <button class="botao botao-primario" type="submit">Lançar pagamento</button>
        </div>
      </form>`);
    enviarFormulario(el('form-pagamento'), 'form-pagamento-erro', async (f) => {
      await dados.salvar('pagamento', { ...f, convidado_id: id, valor: lerNumero(f.valor) ?? '' });
      toast('Pagamento lançado.');
      this.renderizar();
      this.pagamentos(id);
    });
    qa('[data-excluir-pag]', el('modal-corpo')).forEach((b) => b.addEventListener('click', async () => {
      const p = lista.find((x) => x.id === b.dataset.excluirPag);
      if (!(await confirmar('Excluir pagamento?', `${moeda(p.valor)} de ${dataBr(p.data)} sai da conta de ${c.nome} (fica guardado na planilha).`, { ok: 'Excluir', perigo: true }))) return;
      try {
        await dados.excluir('pagamento', p.id);
        toast('Pagamento excluído.');
        this.renderizar();
        this.pagamentos(id);
      } catch (erro) { toast(erro.message, 'erro'); }
    }));
  },

  async excluir(id) {
    const c = dados.convidado(id);
    if (!c || !(await confirmar('Excluir convidado?', `"${c.nome}" sai da lista (fica guardado na planilha).`, { ok: 'Excluir', perigo: true }))) return;
    try {
      await dados.excluir('convidado', id);
      toast('Convidado excluído.');
      this.renderizar();
    } catch (erro) { toast(erro.message, 'erro', 6000); }
  },

  exportar() {
    exportarCsv('convidados', [
      { rotulo: 'Nome', valor: (c) => c.nome },
      { rotulo: 'Telefone', valor: (c) => c.telefone },
      { rotulo: 'Presença', valor: (c) => c.status },
      { rotulo: 'Pessoas', valor: (c) => c.pessoas },
      { rotulo: 'Cota', valor: (c) => c.cota },
      { rotulo: 'Valor', valor: (c) => c.devido },
      { rotulo: 'Pago', valor: (c) => c.pago },
      { rotulo: 'Falta', valor: (c) => c.saldo },
      { rotulo: 'Situação', valor: (c) => c.situacao },
      { rotulo: 'Restrição', valor: (c) => c.restricao },
      { rotulo: 'Observação', valor: (c) => c.observacao },
    ], this.filtrados());
  },
};
