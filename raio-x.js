{
  const $ = id => document.getElementById(id);
  // [id, rótulo, valor do exemplo, é porcentagem]
  const GRUPOS = {
    mes: [['vendas', 'Vendas (R$)', 18400], ['mercadoria', 'Mercadoria (R$)', 9200], ['aluguel', 'Aluguel (R$)', 2600],
      ['equipe', 'Equipe (R$)', 3900], ['taxas', 'Taxas de venda (R$)', 1840], ['outras', 'Outras despesas e impostos (R$)', 0],
      ['metaTaxa', 'Taxa que você quer pagar (%)', 8, true]],
    preco: [['custo', 'Custo por peça (R$)', 50], ['precoAtual', 'Preço atual (R$)', 70], ['precoTaxa', 'Taxa da venda (%)', 10, true],
      ['precoMargem', 'Margem desejada (%)', 25, true], ['quantidade', 'Vendas por mês (peças)', 40]],
    caixa: [['receberDepois', 'Vendeu agora, recebe depois (R$)', 4000], ['recebidoAntes', 'Recebeu agora de vendas antigas (R$)', 0],
      ['pagarDepois', 'Gastou agora, paga depois (R$)', 0], ['pagoAntes', 'Pagou agora de gastos antigos (R$)', 0]]
  };
  const CAMPOS = Object.values(GRUPOS).flat();
  const num = (n, casas = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const rs = n => { const v = Math.abs(n) < 0.005 ? 0 : n; return (v < 0 ? '-' : '') + 'R$ ' + num(Math.abs(v)); };
  const pc = n => num(n * 100, 1) + '%';
  const mostra = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

  for (const [g, lista] of Object.entries(GRUPOS))
    document.querySelector(`[data-grupo=${g}]`).innerHTML = lista.map(([id, r]) =>
      `<label for="${id}">${r}<input id="${id}" inputmode="decimal" aria-describedby="e-${id}"><span class="erro" id="e-${id}"></span></label>`).join('');

  function ler() {
    const d = {}; let ok = true;
    for (const [id, , , pct] of CAMPOS) {
      const v = RaioX.lerNumero($(id).value);
      const erro = v === null ? 'Digite um número, como 1.234,50' : pct && v >= 100 ? 'Use menos de 100%' : '';
      $('e-' + id).textContent = erro;
      $(id).setAttribute('aria-invalid', erro ? 'true' : 'false');
      if (erro) ok = false;
      d[id] = v;
    }
    return ok ? d : null;
  }

  const REDUZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CORES = { mercadoria: '#7f988b', aluguel: '#b9c5b8', equipe: '#587668', taxas: '#e7915f', outras: '#a48f63', sobra: '#5fcf9f' };
  const NOMES = { mercadoria: 'Mercadoria', aluguel: 'Aluguel', equipe: 'Equipe', taxas: 'Taxas', outras: 'Outras', sobra: 'Sobra' };

  // Número que corre até o valor novo.
  const atual = {};
  function contar(id, valor, forma = rs) {
    const el = $(id), de = atual[id] === undefined ? 0 : atual[id];
    atual[id] = valor;
    const marca = el.dataset.t = String(Math.random());
    if (REDUZ || document.hidden) { el.textContent = forma(valor); return; }
    const t0 = performance.now();
    const passo = t => {
      if (el.dataset.t !== marca) return;
      const k = Math.min(1, (t - t0) / 500), e = 1 - Math.pow(1 - k, 3);
      el.textContent = forma(k < 1 ? de + (valor - de) * e : valor);
      if (k < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
    setTimeout(() => { if (el.dataset.t === marca) { el.dataset.t = ''; el.textContent = forma(valor); } }, 700);
  }
  const tom = (id, v) => { $(id).className = v < -0.004 ? 'mal' : v > 0.004 ? 'bem' : ''; };

  // Rio do dinheiro: cada fita sai das vendas e chega ao seu destino; a espessura é o valor.
  const tela = $('rio'), ctx = tela.getContext('2d');
  const ORDEM = ['sobra', 'taxas', 'mercadoria', 'equipe', 'aluguel', 'outras'];
  const fitas = Object.fromEntries(ORDEM.map(c => [c, { a: 0, b: 0, e: 0, alvo: { a: 0, b: 0, e: 0 }, luz: 1 }]));
  let filtro = '', larg = 0, alt = 0, partes = [], pecas = [], visivel = true, rodando = false, ultimo = 0;

  function filtrar(c) {
    filtro = c;
    for (const b of $('legenda').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.c === c));
    acordar();
  }
  function medir() {
    const r = tela.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    larg = r.width; alt = r.height;
    tela.width = Math.round(larg * dpr); tela.height = Math.round(alt * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    arrumar();
  }
  function arrumar() {
    const total = partes.reduce((s, p) => s + p[1], 0), passo = innerWidth > 700 ? 46 : 8;
    let util = alt * 0.6, slots;
    for (;;) {
      slots = partes.map(p => Math.max(passo, p[1] / (total || 1) * util + 8));
      if (slots.reduce((s, v) => s + v, 0) <= alt || util < 20) break;
      util -= 4;
    }
    const folga = partes.length ? (alt - slots.reduce((s, v) => s + v, 0)) / partes.length : 0;
    slots = slots.map(v => v + folga);
    let y = 0, o = (alt - util) / 2;
    for (const c of ORDEM) fitas[c].alvo.e = 0;
    partes.forEach(([c, v], n) => {
      const e = v / (total || 1) * util;
      fitas[c].alvo = { a: o + e / 2, b: y + slots[n] / 2, e };
      o += e; y += slots[n];
      const li = $('legenda').querySelector(`[data-c=${c}]`);
      if (li) li.parentNode.style.top = fitas[c].alvo.b / (alt || 1) * 100 + '%';
    });
    // Cem partículas, uma para cada R$ 1 de R$ 100.
    const novas = partes.flatMap(([c, v]) => Array(Math.round(v / (total || 1) * 100)).fill(c));
    pecas = novas.map((c, n) => Object.assign(pecas[n] || { t: Math.random(), v: 0.09 + Math.random() * 0.09, d: Math.random() - 0.5, r: 1.1 + Math.random() * 1.5 }, { c }));
    if (REDUZ) for (const c of ORDEM) Object.assign(fitas[c], fitas[c].alvo);
    acordar();
  }
  const curva = t => t * t * (3 - 2 * t);
  function pintar(dt, particulas = !REDUZ) {
    const k = REDUZ ? 1 : 1 - Math.exp(-dt * 7);
    ctx.clearRect(0, 0, larg, alt);
    let mexendo = false;
    for (const c of ORDEM) {
      const f = fitas[c], luz = !filtro || filtro === c ? 1 : 0.16;
      for (const q of ['a', 'b', 'e']) { f[q] += (f.alvo[q] - f[q]) * k; if (Math.abs(f.alvo[q] - f[q]) > 0.2) mexendo = true; }
      f.luz += (luz - f.luz) * k; if (Math.abs(luz - f.luz) > 0.02) mexendo = true;
      if (f.e < 0.15) continue;
      const e = Math.max(f.e, 1.5), g = ctx.createLinearGradient(0, 0, larg, 0);
      const forte = c === 'sobra' || c === 'taxas';
      g.addColorStop(0, CORES[c] + '30'); g.addColorStop(1, CORES[c] + (forte ? 'd0' : '8c'));
      ctx.globalAlpha = f.luz; ctx.fillStyle = g; ctx.beginPath();
      for (let n = 0; n <= 40; n++) { const t = n / 40; ctx.lineTo(t * larg, f.a + (f.b - f.a) * curva(t) - e / 2); }
      for (let n = 40; n >= 0; n--) { const t = n / 40; ctx.lineTo(t * larg, f.a + (f.b - f.a) * curva(t) + e / 2); }
      ctx.fill();
    }
    if (particulas) for (const p of pecas) {
      p.t += p.v * dt; if (p.t > 1) { p.t -= 1; p.d = Math.random() - 0.5; }
      const f = fitas[p.c], x = p.t * larg, y = f.a + (f.b - f.a) * curva(p.t) + p.d * Math.max(f.e - 4, 1);
      ctx.globalAlpha = f.luz * Math.min(1, p.t * 8, (1 - p.t) * 10);
      ctx.fillStyle = CORES[p.c] + '44'; ctx.beginPath(); ctx.arc(x, y, p.r * 3, 0, 7); ctx.fill();
      ctx.fillStyle = p.c === 'taxas' ? '#ffd9bd' : p.c === 'sobra' ? '#eafff4' : '#f6e7c3'; ctx.beginPath(); ctx.arc(x, y, p.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    return mexendo;
  }
  function quadro(t) {
    const dt = Math.min(0.05, (t - ultimo) / 1000 || 0.016); ultimo = t;
    const mexe = pintar(dt);
    rodando = visivel && !document.hidden && (mexe || (!REDUZ && pecas.length > 0));
    if (rodando) requestAnimationFrame(quadro);
  }
  function acordar() { if (!rodando) { rodando = true; ultimo = performance.now(); requestAnimationFrame(quadro); } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) acordar(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) acordar(); }).observe(tela);
  addEventListener('beforeprint', () => { for (const c of ORDEM) { Object.assign(fitas[c], fitas[c].alvo); fitas[c].luz = 1; } pintar(0, false); rodando = false; });
  addEventListener('afterprint', acordar);

  function desenharRio(d, taxas, sobra) {
    const v = { ...d, taxas, sobra: Math.max(0, sobra) };
    partes = ORDEM.filter(c => v[c] > 0).map(c => [c, v[c]]);
    $('o-vendas').textContent = rs(d.vendas);
    $('o-falta').textContent = sobra < -0.004 ? 'Faltam ' + rs(-sobra) : '';
    // Reaproveita os botões para não perder o foco do teclado enquanto o valor muda.
    const ul = $('legenda');
    for (const li of [...ul.children]) if (!partes.some(p => p[0] === li.dataset.li)) li.remove();
    for (const [c, valor] of partes) {
      let li = ul.querySelector(`[data-li=${c}]`);
      if (!li) { li = document.createElement('li'); li.dataset.li = c; li.innerHTML = `<button type="button" data-c="${c}" aria-pressed="false"><i style="background:${CORES[c]}"></i>${NOMES[c]}<b></b></button>`; }
      li.querySelector('b').textContent = rs(valor);
      if (ul.lastElementChild !== li) ul.append(li);
    }
    filtrar(partes.some(p => p[0] === filtro) ? filtro : '');
    arrumar();
  }
  $('legenda').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) filtrar(filtro === b.dataset.c ? '' : b.dataset.c);
  });
  if ('ResizeObserver' in window) new ResizeObserver(medir).observe(tela.parentNode); else addEventListener('resize', medir);
  function passarFeixe() { const f = $('feixe'); f.classList.remove('passa'); void f.offsetWidth; f.classList.add('passa'); }

  const lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const faixa = (w, c) => `<i class="${c}" style="width:${lim(w, 0, 100)}%"></i>`;
  const trilho = (nome, dentro, valor, classe = '') => `<div class="tr ${classe}"><span>${nome}</span><span class="trilho">${dentro}</span><span>${valor}</span></div>`;

  function visuais(d, r) {
    const m = r.mes, p = r.preco;
    // Taxas: hoje e meta na mesma escala.
    if (m.pesoTaxas === null) $('v-taxas').innerHTML = '';
    else {
      const hoje = m.pesoTaxas * 100, max = Math.max(hoje, d.metaTaxa, 1) * 1.15;
      $('v-taxas').innerHTML = trilho('Hoje', faixa(hoje / max * 100, 'tx'), pc(hoje / 100)) + trilho('Sua meta', faixa(d.metaTaxa / max * 100, 'sob'), pc(d.metaTaxa / 100));
    }
    // Preço: do que é feito o preço de hoje e o da meta.
    if (!(d.precoAtual > 0)) $('v-preco').innerHTML = '';
    else {
      const max = Math.max(d.precoAtual, p.ideal || 0, d.custo + d.precoAtual * d.precoTaxa / 100);
      const barra = (preco, sobra) => faixa(d.custo / max * 100, 'custo') + faixa(preco * d.precoTaxa / 100 / max * 100, 'tx') + faixa(sobra / max * 100, 'sob');
      $('v-preco').innerHTML = trilho('Hoje', barra(d.precoAtual, p.porPeca), rs(d.precoAtual)) +
        (p.possivel ? trilho('Para a meta', barra(p.ideal, p.porPecaIdeal), rs(p.ideal)) : '') +
        '<div class="chaves"><span style="--c:#7f988b">Custo</span><span style="--c:#e7915f">Taxa</span><span style="--c:#5fcf9f">Sobra</span></div>';
    }
    // Caixa: da sobra ao dinheiro no banco, com zero no mesmo lugar em todas as linhas.
    const passos = [['Sobra', m.sobra], ['Recebe depois', -d.receberDepois], ['Recebeu de antes', d.recebidoAntes], ['Paga depois', d.pagarDepois], ['Pagou de antes', -d.pagoAntes]].filter((x, n) => !n || x[1]);
    let soma = 0; const pos = passos.map(([n, v]) => { const a = soma; soma += v; return [n, v, a, soma]; });
    const ext = pos.flatMap(x => [x[2], x[3]]).concat(0), lo = Math.min(...ext), hi = Math.max(...ext), vao = hi - lo || 1;
    const px = v => (v - lo) / vao * 100;
    const eixo = (nome, a, b, v, cl = '') => `<div class="tr ${cl}"><span>${nome}</span><span class="trilho eixo" style="--z:${lim(px(0), 0, 99.7)}%"><i class="${v < 0 ? 'tx' : 'sob'}" style="left:${px(Math.min(a, b))}%;width:${Math.max(0.6, Math.abs(px(b) - px(a)))}%"></i></span><span class="${v < 0 ? 'mal' : ''}">${rs(v)}</span></div>`;
    $('v-caixa').innerHTML = pos.map(x => eixo(x[0], x[2], x[3], x[1])).join('') + eixo('Caixa', 0, r.caixa, r.caixa, 'final');
  }

  function desliza(d) {
    for (const s of document.querySelectorAll('.desliza input')) {
      const id = s.dataset.campo, pct = id !== 'receberDepois';
      if (!pct) s.max = Math.max(100, Math.ceil(Math.max(d.vendas, d[id]) / 10) * 10);
      else s.max = Math.max(id === 'metaTaxa' ? 20 : 80, Math.ceil(d[id]));
      s.value = d[id];
      s.previousElementSibling.textContent = pct ? mostra(d[id]) + '%' : rs(d[id]);
    }
  }

  let naMeta = false;
  $('virar').addEventListener('click', () => { naMeta = !naMeta; atualizar(); passarFeixe(); });

  function atualizar() {
    const d = ler();
    $('imprimir').disabled = !d;
    $('cartoes').hidden = !d;
    $('painel').classList.toggle('pausa', !d);
    for (const g of Object.keys(GRUPOS)) $('aba-' + g).classList.toggle('tem-erro', GRUPOS[g].some(([id]) => $(id).getAttribute('aria-invalid') === 'true'));
    if (!d) { $('foco').textContent = 'Há um campo com valor inválido. Corrija o que está marcado.'; return; }
    const r = RaioX.raioX(d), m = r.mes, p = r.preco;
    const vazio = CAMPOS.every(([id, , , pct]) => pct || d[id] === 0);
    // "Com a meta": o mesmo mês, pagando a taxa que a pessoa quer.
    const pode = m.excessoTaxas > 0.005;
    if (!pode) naMeta = false;
    const ganho = naMeta ? m.excessoTaxas : 0, sobra = m.sobra + ganho, cx = r.caixa + ganho;
    $('virar').hidden = !pode; $('virar').setAttribute('aria-pressed', String(naMeta));
    $('virar').textContent = naMeta ? 'Voltar ao mês de hoje' : 'Ver com a taxa da meta';
    $('r-sobra').textContent = naMeta ? 'Sobra com a meta' : 'Sobra do mês'; $('r-caixa').textContent = naMeta ? 'Caixa com a meta' : 'Caixa do mês';
    contar('n-sobra', sobra); contar('n-caixa', cx); contar('n-taxas', d.vendas > 0 ? (d.taxas - ganho) / d.vendas * 100 : 0);
    tom('n-sobra', sobra); tom('n-caixa', cx); tom('n-taxas', pode && !naMeta ? -1 : 0);
    $('m-sobra').textContent = rs(sobra); $('m-caixa').textContent = rs(cx); tom('m-sobra', sobra); tom('m-caixa', cx);
    desenharRio(d, d.taxas - ganho, sobra); visuais(d, r); desliza(d);

    const alvo = r.foco !== 'nenhum' ? r.foco : !vazio && m.sobra >= 0 && r.caixa < 0 ? 'caixa' : '';
    for (const c of ['taxas', 'preco', 'caixa']) $('c-' + c).classList.toggle('alvo', c === alvo);

    $('foco').textContent = vazio ? 'Preencha os campos para ver seu raio-x.'
      : naMeta ? `Com a taxa na meta, voltam ${rs(m.excessoTaxas)} por mês para você.`
      : r.foco === 'taxas' ? `Confira primeiro as taxas: ${rs(m.excessoTaxas)} por mês acima da sua meta.`
      : r.foco === 'preco' ? `Confira primeiro o preço: até ${rs(p.perda)} por mês abaixo da sua meta.`
      : m.sobra < 0 ? 'O mês fechou no vermelho. Confira os custos, linha por linha.'
      : r.caixa < 0 ? 'Há lucro, mas o caixa está negativo. Confira primeiro o prazo.'
      : m.pesoTaxas === null || !d.precoAtual || !d.custo || !d.quantidade || !p.possivel ? 'Nada fora da meta até aqui. Complete o mês e o produto para ver o raio-x inteiro.'
      : 'Taxas e preço estão dentro das metas que você definiu.';

    $('t-taxas').textContent = m.pesoTaxas === null ? 'Preencha as vendas do mês.' : `De cada R$ 100 vendidos, ${rs(m.pesoTaxas * 100)} vão para taxas. ` +
      (m.excessoTaxas > 0.005 ? `Chegar a ${mostra(d.metaTaxa)}% deixaria a sobra em ${rs(m.sobra + m.excessoTaxas)}.` : 'Está dentro da sua meta.');
    let t = 'Preencha um produto.';
    if (d.precoAtual > 0 || d.custo > 0) {
      if (!p.possivel) t = 'Taxa e margem somam 100% ou mais. Não existe preço que feche; reduza uma delas.';
      else {
        t = p.margem === null ? '' : `Hoje a margem é ${pc(p.margem)}, ou ${rs(p.porPeca)} por peça. `;
        t += `Para ${mostra(d.precoMargem)}%, o preço é ${rs(p.ideal)}. `;
        if (p.empate !== null && d.quantidade > 0) t += `Nesse preço, ${mostra(p.empate)} vendas rendem o mesmo que ${mostra(d.quantidade)} hoje. `;
      }
      t += ' A margem é antes de aluguel, equipe e impostos.';
    }
    $('t-preco').textContent = t;
    $('t-caixa').textContent = vazio ? 'Preencha o mês e os prazos.'
      : r.caixa < 0 && m.sobra >= 0 ? `Há lucro, mas faltam ${rs(-r.caixa)} no caixa do mês. Negocie datas antes do vencimento.`
      : r.caixa < 0 ? `Faltam ${rs(-r.caixa)} no caixa do mês, e o mês também não deu lucro.`
      : `O mês fecha com ${rs(r.caixa)} em caixa.` + (d.pagarDepois > 0 ? ` Lembre: ${rs(d.pagarDepois)} vencem depois.` : '');
  }

  // Abas
  const ABAS = ['mes', 'preco', 'caixa'], ROTULOS = { mes: 'o mês', preco: 'um produto', caixa: 'o prazo' };
  let aba = 'mes';
  function abrir(g, foco) {
    aba = g;
    for (const x of ABAS) {
      const b = $('aba-' + x), on = x === g;
      b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $('p-' + x).hidden = !on;
    }
    if (foco) $('aba-' + g).focus();
    const prox = ABAS[ABAS.indexOf(g) + 1];
    $('proximo').textContent = prox ? 'Próximo: ' + ROTULOS[prox] : 'Ver o resultado';
  }
  ABAS.forEach((g, n) => {
    $('aba-' + g).addEventListener('click', () => abrir(g));
    $('aba-' + g).addEventListener('keydown', e => {
      const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (passo) { e.preventDefault(); abrir(ABAS[(n + passo + 3) % 3], true); }
    });
  });
  $('proximo').addEventListener('click', () => {
    const prox = ABAS[ABAS.indexOf(aba) + 1];
    if (prox) { abrir(prox); $(GRUPOS[prox][0][0]).focus(); }
    else { passarFeixe(); $('painel').scrollIntoView({ behavior: REDUZ ? 'auto' : 'smooth' }); }
  });

  function preencher(exemplo) {
    for (const [id, , v, pct] of CAMPOS) $(id).value = exemplo || pct ? mostra(v) : '';
    $('aviso').textContent = exemplo ? 'Você está vendo a loja-exemplo do vídeo.' : 'Seus números. As porcentagens são sugestões: ajuste.';
    naMeta = false; filtro = ''; atualizar(); abrir('mes'); passarFeixe();
    if (!exemplo) $('vendas').focus();
  }

  $('form').addEventListener('submit', e => e.preventDefault());
  $('form').addEventListener('input', () => { $('aviso').textContent = 'Simulação com os seus valores.'; atualizar(); });
  for (const s of document.querySelectorAll('.desliza input')) s.addEventListener('input', () => {
    $(s.dataset.campo).value = mostra(Number(s.value)); $('aviso').textContent = 'Simulação com os seus valores.'; atualizar();
  });
  $('limpar').addEventListener('click', () => preencher(false));
  $('exemplo').addEventListener('click', () => preencher(true));
  $('imprimir').addEventListener('click', () => window.print());

  const cfg = window.RAIOX_CONFIG || {};
  for (const [url, nome] of [[cfg.kitUrl, 'Baixar o kit'], [cfg.erpUrl, 'Conhecer o SysOrdem ERP']]) {
    const ok = /^https:\/\//.test(url || '');
    const el = document.createElement(ok ? 'a' : 'button');
    if (ok) { el.className = 'bt'; el.href = url; el.textContent = nome; } else { el.type = 'button'; el.disabled = true; el.textContent = nome + ' (em breve)'; }
    $('links').append(el);
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => $('mini').classList.toggle('on', !e.isIntersecting)).observe($('painel'));
  preencher(true);
}
