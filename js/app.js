let marketData = [];

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function makeCoinBadgeSvg(symbol) {
  const sym = String(symbol || '?').toUpperCase().slice(0, 4);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="16" fill="#fa520f"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Inter,sans-serif" font-weight="700" font-size="10">${sym}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

async function fetchFromCoinPaprika() {
  const res = await fetch('https://api.coinpaprika.com/v1/tickers?limit=25', {
    signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) throw new Error('CoinPaprika HTTP ' + res.status);
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('CoinPaprika boş veri');

  const markets = rows.map(c => {
    const q = (c.quotes && c.quotes.USD) || {};
    const price = Number(q.price) || 0;
    const chg = Number(q.percent_change_24h) || 0;
    const estHigh = chg < 0 ? price / (1 + Math.max(chg, -95) / 100) : price;
    return {
      id: c.id,
      symbol: String(c.symbol || '').toUpperCase(),
      name: c.name || c.symbol,
      image: `https://static.coinpaprika.com/coin/${encodeURIComponent(c.id)}/logo.png`,
      fallbackImage: makeCoinBadgeSvg(c.symbol),
      current_price: price,
      market_cap: Number(q.market_cap) || 0,
      market_cap_rank: c.rank || 0,
      price_change_percentage_24h: chg,
      high_24h: Math.max(price, estHigh)
    };
  });

  const trending = [...markets]
    .sort((a, b) => (b.price_change_percentage_24h || 0) - (a.price_change_percentage_24h || 0))
    .slice(0, 6)
    .map(m => ({
      id: m.id,
      name: m.name,
      symbol: m.symbol,
      thumb: m.image,
      fallbackImage: m.fallbackImage,
      market_cap_rank: m.market_cap_rank
    }));

  return { source: 'CoinPaprika API', markets, trending };
}

async function fetchFromCoinLore() {
  const res = await fetch('https://api.coinlore.net/api/tickers/?start=0&limit=25', {
    signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) throw new Error('CoinLore HTTP ' + res.status);
  const payload = await res.json();
  const rows = (payload && payload.data) || [];
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('CoinLore boş veri');

  const markets = rows.map(c => {
    const price = parseFloat(c.price_usd) || 0;
    const chg = parseFloat(c.percent_change_24h) || 0;
    const badge = makeCoinBadgeSvg(c.symbol);
    return {
      id: String(c.nameid || c.id),
      symbol: String(c.symbol || '').toUpperCase(),
      name: c.name || c.symbol,
      image: badge,
      fallbackImage: badge,
      current_price: price,
      market_cap: parseFloat(c.market_cap_usd) || 0,
      market_cap_rank: parseInt(c.rank, 10) || 0,
      price_change_percentage_24h: chg,
      high_24h: price
    };
  });

  const trending = [...markets]
    .sort((a, b) => (b.price_change_percentage_24h || 0) - (a.price_change_percentage_24h || 0))
    .slice(0, 6)
    .map(m => ({
      id: m.id,
      name: m.name,
      symbol: m.symbol,
      thumb: m.image,
      fallbackImage: m.fallbackImage,
      market_cap_rank: m.market_cap_rank
    }));

  return { source: 'CoinLore API', markets, trending };
}

async function loadKripto() {
  let result = null;
  try {
    result = await fetchFromCoinPaprika();
  } catch (err1) {
    try {
      result = await fetchFromCoinLore();
    } catch (err2) {
      document.getElementById('market-tbody').innerHTML =
        '<tr><td colspan="5" class="py-8 text-center text-rose-500">Piyasa verisi alınamadı: ' +
        escapeHtml(err2.message || err1.message) + '</td></tr>';
      return;
    }
  }

  marketData = result.markets || [];
  document.getElementById('kripto-update-time').innerText =
    `Güncellendi (${result.source}): ` + new Date().toLocaleTimeString('tr-TR');

  renderTrending(result.trending || []);
  renderMarketTable();
  populateCalculator();
}

function renderTrending(trending) {
  const box = document.getElementById('trending-container');
  if (trending.length === 0) {
    box.innerHTML = '<span class="text-mistral-stone">Trend bulunamadı</span>';
    return;
  }

  box.innerHTML = trending.map(t => `
    <span class="px-2.5 py-1 rounded-md bg-white border border-mistral-beige-deep text-mistral-ink font-semibold flex items-center gap-1.5 shadow-2xs">
      <img src="${escapeHtml(t.thumb)}" onerror="this.onerror=null;this.src='${escapeHtml(t.fallbackImage || makeCoinBadgeSvg(t.symbol))}'" alt="${escapeHtml(t.name)}" class="w-3.5 h-3.5 rounded-full">
      ${escapeHtml(t.name)} (${escapeHtml(t.symbol)})
      <span class="text-mistral-stone text-[10px]">#${escapeHtml(t.market_cap_rank || '-')}</span>
    </span>
  `).join('');
}

function renderMarketTable() {
  const tbody = document.getElementById('market-tbody');
  const q = (document.getElementById('search-kripto').value || '').trim().toLowerCase();

  const list = marketData.filter(m =>
    !q || m.name.toLowerCase().includes(q) || m.symbol.toLowerCase().includes(q)
  );

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-mistral-stone">Eşleşen coin bulunamadı.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(m => {
    const chg = m.price_change_percentage_24h || 0;
    const isPos = chg >= 0;
    return `
      <tr class="hover:bg-mistral-cream-light/60 transition">
        <td class="py-3 flex items-center gap-2.5">
          <img src="${escapeHtml(m.image)}" onerror="this.onerror=null;this.src='${escapeHtml(m.fallbackImage || makeCoinBadgeSvg(m.symbol))}'" alt="${escapeHtml(m.name)}" class="w-6 h-6 rounded-full shrink-0">
          <div>
            <span class="font-bold text-mistral-ink block">${escapeHtml(m.name)}</span>
            <span class="text-[10px] text-mistral-stone uppercase">${escapeHtml(m.symbol)}</span>
          </div>
        </td>
        <td class="py-3 text-right font-bold text-mistral-ink">
          $${Number(m.current_price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}
        </td>
        <td class="py-3 text-right font-bold ${isPos ? 'text-emerald-600' : 'text-rose-600'}">
          ${isPos ? '+' : ''}${chg.toFixed(2)}%
        </td>
        <td class="py-3 text-right text-mistral-stone hidden sm:table-cell">
          $${Number(m.high_24h || 0).toLocaleString('en-US', { maximumFractionDigits: 4 })}
        </td>
        <td class="py-3 text-right font-bold text-mistral-ink">
          $${Number(m.market_cap || 0).toLocaleString('en-US')}
        </td>
      </tr>
    `;
  }).join('');
}

function populateCalculator() {
  const select = document.getElementById('calc-select');
  select.innerHTML = '';
  marketData.forEach(m => {
    const opt = document.createElement('option');
    opt.value = String(m.current_price);
    opt.textContent = `${m.name} (${m.symbol})`;
    select.appendChild(opt);
  });
  calculateKripto();
}

function calculateKripto() {
  const amount = parseFloat(document.getElementById('calc-amount').value) || 0;
  const price = parseFloat(document.getElementById('calc-select').value) || 0;
  const total = amount * price;

  document.getElementById('calc-result').innerText =
    '$' + total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

document.addEventListener('DOMContentLoaded', loadKripto);
