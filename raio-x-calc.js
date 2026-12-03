/* Contas do Raio-X do Lucro. Sem tela, sem rede, sem armazenamento. */
(function (root) {
  // Aceita "18400", "18.400", "18.400,50" e "R$ 18.400". Devolve null se não for um número válido.
  function lerNumero(texto) {
    let s = String(texto).replace(/R\$|%|\s/g, '');
    if (s === '') return 0;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
    s = s.replace(',', '.');
    return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null;
  }

  function mes(d) {
    const sobra = d.vendas - d.mercadoria - d.aluguel - d.equipe - d.taxas - d.outras;
    const pesoTaxas = d.vendas > 0 ? d.taxas / d.vendas : null;
    const excessoTaxas = pesoTaxas === null ? 0 : Math.max(0, d.taxas - d.vendas * d.metaTaxa / 100);
    return { sobra, pesoTaxas, excessoTaxas };
  }

  // Margem sobre o preço, depois do custo e da taxa, antes de imposto e aluguel.
  function preco(d) {
    const taxa = d.precoTaxa / 100, alvo = d.precoMargem / 100;
    const possivel = taxa + alvo < 1;
    const porPeca = d.precoAtual * (1 - taxa) - d.custo;
    const margem = d.precoAtual > 0 ? porPeca / d.precoAtual : null;
    const ideal = possivel ? d.custo / (1 - taxa - alvo) : null;
    const porPecaIdeal = possivel ? ideal * (1 - taxa) - d.custo : null;
    const abaixo = possivel && d.precoAtual > 0 && ideal > d.precoAtual;
    const perda = abaixo ? (porPecaIdeal - porPeca) * d.quantidade : 0;
    // Menor quantidade que, no preço novo, rende o mesmo que hoje.
    const empate = abaixo && porPeca > 0 && porPecaIdeal > 0
      ? Math.ceil(d.quantidade * porPeca / porPecaIdeal - 1e-9) : null;
    return { possivel, porPeca, margem, ideal, porPecaIdeal, abaixo, perda, empate };
  }

  function caixa(d, sobra) {
    return sobra - d.receberDepois + d.recebidoAntes + d.pagarDepois - d.pagoAntes;
  }

  function raioX(d) {
    const m = mes(d), p = preco(d), c = caixa(d, m.sobra);
    let foco = 'nenhum';
    if (m.excessoTaxas > 0.005 || p.perda > 0.005) foco = m.excessoTaxas >= p.perda ? 'taxas' : 'preco';
    return { mes: m, preco: p, caixa: c, foco };
  }

  const api = { lerNumero, mes, preco, caixa, raioX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RaioX = api;
})(typeof window !== 'undefined' ? window : globalThis);
