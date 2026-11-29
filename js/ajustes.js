'use strict';
/**
 * ajustes.js — dados da festa, cota por pessoa, Pix e a mensagem de cobrança do WhatsApp.
 * E o Histórico (db_log), aberto a partir daqui no celular.
 */

const telaAjustes = {
  async mostrar() {
    const vista = el('vista-ajustes');
    if (!dados.festa) vista.innerHTML = `<div class="cartao">${skeleton(6)}</div>`;
    await dados.carregar();
    this.renderizar();
  },

  renderizar() {
    const c = dados.festa.config;
    el('vista-ajustes').innerHTML = `
      <form id="form-ajustes" class="cartao" novalidate>
        <div class="cartao-titulo"><h2>Festa</h2></div>
        <div class="form-grade">
          <label class="rotulo col-2">Nome da festa<input class="campo" name="festa_nome" value="${esc(c.festa_nome)}"></label>
          <label class="rotulo">Data<input class="campo" type="date" name="festa_data" value="${esc(c.festa_data)}"></label>
          <label class="rotulo">Local<input class="campo" name="festa_local" value="${esc(c.festa_local)}"></label>
          <label class="rotulo">Cota por pessoa (R$)<input class="campo" name="cota" inputmode="decimal" value="${esc(num2(c.cota))}" required></label>
        </div>
        <p class="nota">Mudar a cota recalcula na hora o valor de todos os convidados (menos os que têm cota especial).</p>

        <div class="cartao-titulo" style="margin-top:20px"><h2>Pix e cobrança</h2></div>
        <div class="form-grade">
          <label class="rotulo">Chave Pix<input class="campo" name="pix_chave" value="${esc(c.pix_chave)}" placeholder="telefone, e-mail, CPF…"></label>
          <label class="rotulo">Nome do recebedor<input class="campo" name="pix_nome" value="${esc(c.pix_nome)}"></label>
          <label class="rotulo col-2">Mensagem do WhatsApp<textarea class="campo" name="mensagem_cobranca" rows="4">${esc(c.mensagem_cobranca)}</textarea></label>
        </div>
        <p class="nota">Use: <code>{nome}</code> <code>{festa}</code> <code>{pessoas}</code> <code>{devido}</code> <code>{pago}</code> <code>{falta}</code> <code>{pix}</code> <code>{pix_nome}</code></p>
        <div class="previa-mensagem" id="aj-previa"></div>
        <p id="form-ajustes-erro" class="aviso-erro" hidden></p>
        <div class="modal-botoes"><button class="botao botao-primario" type="submit">Salvar ajustes</button></div>
      </form>

      <div class="cartao">
        <div class="cartao-titulo"><h2>Mais</h2></div>
        <div class="botoes-linha">
          <a class="botao botao-secundario" href="#/historico">Histórico de alterações</a>
          <a class="botao botao-secundario" href="#/relatorio">Relatório para imprimir</a>
        </div>
        <p class="nota">Os dados ficam na planilha do Google. Para incluir outra pessoa no login, use o menu “Réveillon” da planilha.</p>
      </div>`;

    const form = el('form-ajustes');
    const previa = () => {
      const f = lerFormulario(form);
      const exemplo = { nome: 'Maria Exemplo', telefone: '64999990000', pessoas: 2, devido: (lerNumero(f.cota) || 0) * 2, pago: 100, saldo: (lerNumero(f.cota) || 0) * 2 - 100 };
      const link = linkCobranca(exemplo, { ...c, ...f });
      const texto = link ? decodeURIComponent(link.split('?text=')[1]) : '';
      el('aj-previa').innerHTML = `<span class="rotulo-card">Prévia (exemplo)</span><p>${esc(texto)}</p>`;
    };
    form.addEventListener('input', previa); previa();
    enviarFormulario(form, 'form-ajustes-erro', async (f) => {
      await api('saveConfig', { config: { ...f, cota: lerNumero(f.cota) } });
      await dados.carregar(true);
      toast('Ajustes salvos.');
      this.renderizar();
    });
  },
};

/** Histórico: as últimas alterações gravadas em db_log. */
const NOMES_ENTIDADE = { convidado: 'Convidado', pagamento: 'Pagamento', comida: 'Comida', bebida: 'Bebida', decoracao: 'Decoração', ajustes: 'Ajustes' };
const telaHistorico = {
  async mostrar() {
    const vista = el('vista-historico');
    vista.innerHTML = `<div class="cartao">${skeleton(6)}</div>`;
    const log = await api('listLog', { limite: 300 });
    vista.innerHTML = `<a class="voltar" href="#/ajustes">← Ajustes</a><div class="cartao">${log.length ? `<div class="tabela-rolagem"><table class="tabela tabela-responsiva">
      <thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>O quê</th></tr></thead>
      <tbody>${log.map((l) => `<tr>
        <td class="principal-cel"><strong>${esc(l.resumo_alteracao || l.registro_id)}</strong><small>${esc(NOMES_ENTIDADE[l.entidade] || l.entidade || '')}</small></td>
        <td data-rotulo="Quando">${esc(dataHoraBr(l.data_hora))}</td><td data-rotulo="Quem">${esc(l.usuario)}</td><td data-rotulo="Ação">${esc(l.acao)}</td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="vazio">Nada registrado ainda.</p>'}</div>`;
  },
};
