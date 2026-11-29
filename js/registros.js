'use strict';
/**
 * registros.js — EXEMPLO de tela completa: cards de resumo, filtros, tabela, formulário em modal,
 * exclusão com confirmação e exportação CSV. Copie para cada entidade nova.
 *
 * Regras que a Ana pediu ao longo dos sistemas:
 *  - Ações principais VISÍVEIS (nada escondido em menu de três pontos).
 *  - Tudo que vem do usuário passa por esc() antes de ir para innerHTML.
 *  - Datas e valores sempre no formato brasileiro (dataBr, moeda).
 *  - Tabela com class "tabela-responsiva" + data-rotulo em cada <td>: vira cartões no iPad/iPhone
 *    (a célula principal usa class "principal-cel" e a de botões "acoes").
 */

const STATUS_REGISTRO = ['Aberto', 'Em andamento', 'Concluído'];
const CLASSE_STATUS = { 'Aberto': 'st-vencer', 'Em andamento': 'st-breve', 'Concluído': 'st-pago' };

const telaRegistros = {
  lista: [],
  filtro: { busca: '', status: '' },

  async mostrar() {
    const vista = el('vista-registros');
    vista.innerHTML = `<div class="cartao">${skeleton(5)}</div>`;
    this.lista = await api('listRegistros');
    this.renderizar();
  },

  filtrados() {
    const busca = semAcento(this.filtro.busca);
    return this.lista.filter((r) =>
      (!this.filtro.status || r.status === this.filtro.status) &&
      (!busca || semAcento(`${r.titulo} ${r.categoria} ${r.observacao}`).includes(busca)));
  },

  renderizar() {
    const vista = el('vista-registros');
    const itens = this.filtrados();
    const total = itens.reduce((t, r) => t + (r.valor || 0), 0);
    const abertos = this.lista.filter((r) => r.status !== 'Concluído').length;
    vista.innerHTML = `
      <div class="cards-resumo">
        <div class="card-numero"><span class="rotulo-card">Registros</span><span class="valor-card">${this.lista.length}</span><span class="sub-card">${itens.length} no filtro</span></div>
        <div class="card-numero card-breve"><span class="rotulo-card">Em aberto</span><span class="valor-card">${abertos}</span><span class="sub-card">aberto ou em andamento</span></div>
        <div class="card-numero"><span class="rotulo-card">Valor no filtro</span><span class="valor-card">${moeda(total)}</span><span class="sub-card">soma dos valores</span></div>
      </div>
      <div class="cartao">
        <div class="barra-ferramentas">
          <input id="reg-busca" class="campo" type="search" placeholder="Buscar…" value="${esc(this.filtro.busca)}" aria-label="Buscar">
          <select id="reg-status" class="campo" aria-label="Status">${opcoesSelect(STATUS_REGISTRO, this.filtro.status, 'Todos os status')}</select>
          <span class="espaco"></span>
          <button class="botao botao-secundario" type="button" id="reg-csv">Exportar CSV</button>
          <button class="botao botao-primario" type="button" id="reg-novo">+ Novo</button>
        </div>
        ${itens.length ? this.tabela(itens) : '<p class="vazio">Nenhum registro por aqui ainda.</p>'}
      </div>`;

    el('reg-busca').addEventListener('input', debounce((e) => { this.filtro.busca = e.target.value; this.renderizar(); el('reg-busca').focus(); }, 250));
    el('reg-status').addEventListener('change', (e) => { this.filtro.status = e.target.value; this.renderizar(); });
    el('reg-novo').addEventListener('click', () => this.formulario());
    el('reg-csv').addEventListener('click', () => this.exportar());
    vista.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => this.formulario(this.lista.find((r) => r.id === b.dataset.editar))));
    vista.querySelectorAll('[data-excluir]').forEach((b) => b.addEventListener('click', () => this.excluir(b.dataset.excluir)));
  },

  tabela(itens) {
    return `<div class="tabela-rolagem"><table class="tabela tabela-responsiva">
      <thead><tr><th>Data</th><th>Título</th><th>Status</th><th class="num">Valor</th><th class="acoes"></th></tr></thead>
      <tbody>${itens.map((r) => `
        <tr>
          <td data-rotulo="Data">${dataBr(r.data)}</td>
          <td class="principal-cel"><strong>${esc(r.titulo)}</strong>${r.categoria ? `<small>${esc(r.categoria)}</small>` : ''}</td>
          <td data-rotulo="Status">${pilula(CLASSE_STATUS[r.status] || 'st-neutro', r.status)}</td>
          <td class="num" data-rotulo="Valor">${moeda(r.valor)}</td>
          <td class="acoes"><div class="botoes-linha">
            <button class="botao botao-secundario botao-pequeno" type="button" data-editar="${esc(r.id)}">Editar</button>
            <button class="botao botao-perigo botao-pequeno" type="button" data-excluir="${esc(r.id)}">Excluir</button>
          </div></td>
        </tr>`).join('')}
      </tbody></table></div>`;
  },

  formulario(r = {}) {
    abrirModal(r.id ? 'Editar registro' : 'Novo registro', `
      <form id="form-registro" class="form-grade" novalidate>
        <label class="rotulo col-2">Título<input class="campo" name="titulo" value="${esc(r.titulo || '')}" required></label>
        <label class="rotulo">Data<input class="campo" type="date" name="data" value="${esc(r.data || hojeIso())}" required></label>
        <label class="rotulo">Valor (R$)<input class="campo" name="valor" inputmode="decimal" value="${r.valor == null ? '' : num2(r.valor)}"></label>
        <label class="rotulo">Categoria<input class="campo" name="categoria" value="${esc(r.categoria || '')}"></label>
        <label class="rotulo">Status<select class="campo" name="status">${opcoesSelect(STATUS_REGISTRO, r.status || STATUS_REGISTRO[0])}</select></label>
        <label class="rotulo col-2">Observação<textarea class="campo" name="observacao" rows="3">${esc(r.observacao || '')}</textarea></label>
        <p id="form-registro-erro" class="aviso-erro col-2" hidden></p>
        <div class="modal-botoes col-2">
          <button class="botao botao-secundario" type="button" data-acao="fechar-modal">Cancelar</button>
          <button class="botao botao-primario" type="submit">Salvar</button>
        </div>
      </form>`);
    el('form-registro').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const botao = e.target.querySelector('[type=submit]');
      const aviso = el('form-registro-erro');
      aviso.hidden = true;
      botao.disabled = true; botao.textContent = 'Salvando…';
      try {
        await api('saveRegistro', { registro: {
          id: r.id || '', titulo: f.get('titulo'), data: f.get('data'), valor: lerNumero(f.get('valor')),
          categoria: f.get('categoria'), status: f.get('status'), observacao: f.get('observacao'),
        } });
        fecharModal();
        toast(r.id ? 'Registro atualizado.' : 'Registro criado.');
        await this.mostrar();
      } catch (erro) {
        aviso.textContent = erro.message; aviso.hidden = false;
        botao.disabled = false; botao.textContent = 'Salvar';
      }
    });
  },

  async excluir(id) {
    const r = this.lista.find((x) => x.id === id);
    if (!r || !(await confirmar('Excluir registro?', `"${r.titulo}" sai da lista (fica guardado na planilha).`, { ok: 'Excluir', perigo: true }))) return;
    try {
      await api('deleteRegistro', { id });
      toast('Registro excluído.');
      await this.mostrar();
    } catch (erro) { toast(erro.message, 'erro'); }
  },

  exportar() {
    exportarCsv('registros', [
      { rotulo: 'ID', valor: (r) => r.id },
      { rotulo: 'Data', valor: (r) => dataBr(r.data) },
      { rotulo: 'Título', valor: (r) => r.titulo },
      { rotulo: 'Categoria', valor: (r) => r.categoria },
      { rotulo: 'Status', valor: (r) => r.status },
      { rotulo: 'Valor', valor: (r) => (r.valor == null ? '' : r.valor) },
    ], this.filtrados());
  },
};

/** Histórico: as últimas alterações gravadas em db_log. */
const telaHistorico = {
  async mostrar() {
    const vista = el('vista-historico');
    vista.innerHTML = `<div class="cartao">${skeleton(6)}</div>`;
    const log = await api('listLog', { limite: 300 });
    vista.innerHTML = `<div class="cartao">${log.length ? `<div class="tabela-rolagem"><table class="tabela">
      <thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Registro</th><th>Resumo</th></tr></thead>
      <tbody>${log.map((l) => `<tr><td>${esc(dataHoraBr(l.data_hora))}</td><td>${esc(l.usuario)}</td><td>${esc(l.acao)}</td><td>${esc(l.registro_id)}</td><td class="quebra">${esc(l.resumo_alteracao)}</td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="vazio">Nada registrado ainda.</p>'}</div>`;
  },
};
