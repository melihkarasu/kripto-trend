/* Standalone Runtime Shim (kripto-trend) — zero-backend, zero-login, localStorage-only via VibeRuntime */
window.__VIBE_STANDALONE__ = true;
window.__VIBE_APP_ID__ = "kripto-trend";
if (typeof window.isLoggedIn !== 'function') window.isLoggedIn = function () { return false; };
if (typeof window.getCurrentUser !== 'function') window.getCurrentUser = function () { return null; };
if (typeof window.syncAppUserData !== 'function') window.syncAppUserData = async function () { return null; };
if (typeof window.saveAppUserData !== 'function') window.saveAppUserData = async function (aid, k, v) {
  return window.VibeRuntime ? window.VibeRuntime.storage.set(aid, k, v) : false;
};

function isKriptoStandalone() {
  if (typeof window !== 'undefined' && window.__VIBE_STANDALONE__ === true) return true;
  if (typeof window !== 'undefined' && window.VibeRuntime && window.VibeRuntime.isStandalone === true) return true;
  try {
    const h = (window.location && window.location.hostname) || '';
    const p = (window.location && window.location.protocol) || '';
    return p === 'file:' || h.endsWith('.github.io');
  } catch (_) { return false; }
}

const KRIPTO_FALLBACK = {
  success: true,
  markets: [
    { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', image: 'https://assets.coingecko.com/coins/images/1/large/bitcoin.png', current_price: 64250, market_cap: 1260000000000, market_cap_rank: 1, price_change_percentage_24h: 1.25, high_24h: 64800, low_24h: 63500, sparkline: [63500, 63800, 64100, 64250] },
    { id: 'ethereum', symbol: 'ETH', name: 'Ethereum', image: 'https://assets.coingecko.com/coins/images/279/large/ethereum.png', current_price: 3450, market_cap: 415000000000, market_cap_rank: 2, price_change_percentage_24h: -0.45, high_24h: 3520, low_24h: 3410, sparkline: [3410, 3440, 3480, 3450] },
    { id: 'solana', symbol: 'SOL', name: 'Solana', image: 'https://assets.coingecko.com/coins/images/4128/large/solana.png', current_price: 152, market_cap: 71000000000, market_cap_rank: 5, price_change_percentage_24h: 3.12, high_24h: 155, low_24h: 147, sparkline: [147, 149, 151, 152] }
  ],
  trending: [
    { id: 'bitcoin', name: 'Bitcoin', symbol: 'BTC', thumb: 'https://assets.coingecko.com/coins/images/1/thumb/bitcoin.png', market_cap_rank: 1 },
    { id: 'solana', name: 'Solana', symbol: 'SOL', thumb: 'https://assets.coingecko.com/coins/images/4128/thumb/solana.png', market_cap_rank: 5 }
  ]
};

async function fetchKriptoStandalone() {
  try {
    const [mRes, tRes] = await Promise.all([
      fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=25&page=1&sparkline=true&price_change_percentage=24h,7d'),
      fetch('https://api.coingecko.com/api/v3/search/trending')
    ]);
    if (!mRes.ok) throw new Error('CoinGecko HTTP ' + mRes.status);
    const markets = await mRes.json();
    const trending = tRes.ok ? await tRes.json() : { coins: [] };
    return {
      success: true,
      markets: (Array.isArray(markets) ? markets : []).map(m => ({
        id: m.id, symbol: String(m.symbol || '').toUpperCase(), name: m.name, image: m.image,
        current_price: m.current_price, market_cap: m.market_cap, market_cap_rank: m.market_cap_rank,
        price_change_percentage_24h: m.price_change_percentage_24h, high_24h: m.high_24h, low_24h: m.low_24h,
        sparkline: (m.sparkline_in_7d && m.sparkline_in_7d.price ? m.sparkline_in_7d.price.filter((_, i) => i % 6 === 0) : [])
      })),
      trending: (trending.coins || []).slice(0, 6).map(c => ({
        id: c.item.id, name: c.item.name, symbol: c.item.symbol, thumb: c.item.thumb, market_cap_rank: c.item.market_cap_rank
      }))
    };
  } catch (_) {
    if (window.showToast) window.showToast('Canlı CoinGecko hız limiti nedeniyle önbellek verisi gösteriliyor.');
    return KRIPTO_FALLBACK;
  }
}

let marketData = [];

// XSS Prevention: HTML escape utility
function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

        async function loadKripto() {
          try {
            const data = isKriptoStandalone()
              ? await fetchKriptoStandalone()
              : await (await fetch('/api/kripto/trend')).json();
            if (!data.success) throw new Error(data.error);

            marketData = data.markets || [];
            document.getElementById('kripto-update-time').innerText = 'Güncellendi: ' + new Date().toLocaleTimeString('tr-TR');

            renderTrending(data.trending || []);
            renderMarketTable();
            populateCalculator();
          } catch(err) {
            window.vibeSetHTML(document.getElementById('market-tbody'), '<tr><td colspan="5" class="py-8 text-center text-rose-500">Piyasa verisi alınamadı: ' + escapeHtml(err.message) + '</td></tr>');
          }
        }

        function renderTrending(trending) {
          const box = document.getElementById('trending-container');
          if (trending.length === 0) {
            box.textContent = "Trend verisi bulunamadı.";
            return;
          }

          window.vibeSetHTML(box, trending.map(t => `
            <span class="px-2.5 py-1 rounded-md bg-white border border-mistral-beige-deep text-mistral-ink font-semibold flex items-center gap-1.5 shadow-2xs">
              <img src="${/^https?:\/\//i.test(String(t.thumb || '')) ? escapeHtml(t.thumb) : ''}" alt="${escapeHtml(t.name)}" class="w-3.5 h-3.5 rounded-full">
              ${escapeHtml(t.name)} (${escapeHtml(t.symbol)})
              <span class="text-mistral-stone text-[10px]">#${escapeHtml(t.market_cap_rank || '-')}</span>
            </span>
          `).join(''));
        }

        function renderMarketTable() {
          const tbody = document.getElementById('market-tbody');
          const q = (document.getElementById('search-kripto').value || '').trim().toLowerCase();

          const list = marketData.filter(m => !q || m.name.toLowerCase().includes(q) || m.symbol.toLowerCase().includes(q));

          if (list.length === 0) {
            window.vibeSetHTML(tbody, '<tr><td colspan="5" class="py-8 text-center text-mistral-stone">Eşleşen coin bulunamadı.</td></tr>');
            return;
          }

          window.vibeSetHTML(tbody, list.map(m => {
            const chg = m.price_change_percentage_24h || 0;
            const isPos = chg >= 0;
            return `
              <tr class="hover:bg-mistral-cream-light/60 transition">
                <td class="py-3 flex items-center gap-2.5">
                  <img src="${/^https?:\/\//i.test(String(m.image || '')) ? escapeHtml(m.image) : ''}" alt="${escapeHtml(m.name)}" class="w-6 h-6 rounded-full shrink-0">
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
                  $${Number(m.high_24h || 0).toLocaleString('en-US')}
                </td>
                <td class="py-3 text-right font-bold text-mistral-ink">
                  $${Number(m.market_cap || 0).toLocaleString('en-US')}
                </td>
              </tr>
            `;
          }).join(''));
        }

        function populateCalculator() {
          const select = document.getElementById('calc-select');
          window.vibeSetHTML(select, marketData.map(m => `
            <option value="${Number(m.current_price) || 0}">${escapeHtml(m.name)} (${escapeHtml(m.symbol)})</option>
          `).join(''));
          calculateKripto();
        }

        function calculateKripto() {
          const amount = parseFloat(document.getElementById('calc-amount').value) || 0;
          const price = parseFloat(document.getElementById('calc-select').value) || 0;
          const total = amount * price;

          document.getElementById('calc-result').innerText = '$' + total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }

        document.addEventListener('DOMContentLoaded', loadKripto);
