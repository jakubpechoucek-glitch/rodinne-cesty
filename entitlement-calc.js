/* Flight entitlement – výpočty bez práce se stránkou (jdou testovat v Node).
   Žádná skutečná data: vše se předává jako parametry. */
(function (root) {
  'use strict';

  /* Kurz: rates = [{date:'YYYY-MM-DD', currency:'PHP', czk_per_unit:0.4}], platí poslední kurz k danému dni (nebo dřívější).
     Pokud k dni není žádný dřívější kurz, použije se nejstarší dostupný a ukáže se to ve výsledku (estimated). */
  function rateFor(rates, currency, date) {
    if (currency === 'CZK') return {czk_per_unit: 1, estimated: false};
    const list = rates.filter(r => r.currency === currency).sort((a, b) => a.date.localeCompare(b.date));
    if (!list.length) return null;
    let hit = null;
    for (const r of list) if (r.date <= date) hit = r;
    if (hit) return {czk_per_unit: hit.czk_per_unit, estimated: false};
    return {czk_per_unit: list[0].czk_per_unit, estimated: true};
  }
  function convert(rates, amount, from, to, date) {
    if (from === to) return {amount, estimated: false};
    const a = rateFor(rates, from, date), b = rateFor(rates, to, date);
    if (!a || !b) return null;
    return {amount: amount * a.czk_per_unit / b.czk_per_unit, estimated: a.estimated || b.estimated};
  }

  /* Limit platný v daný den: rule = {valid_from, valid_to|null, amount, currency}. Při překryvu vyhrává pozdější začátek. */
  function limitAt(limits, date) {
    let hit = null;
    for (const l of limits) {
      if (l.valid_from <= date && (!l.valid_to || date <= l.valid_to) && (!hit || l.valid_from > hit.valid_from)) hit = l;
    }
    return hit;
  }

  /* Cena jedné letenky.
     t = {purchase_date, price_amount, price_currency, business_surcharge_amount, payment_source:'benefit'|'family', status} */
  function ticketCost(t, rates, limits) {
    const out = {total: null, totalCzk: null, totalPhp: null, limitCzk: null, overCzk: 0, overPhp: 0,
      level: 'none', estimated: false, problems: []};
    if (t.status === 'summary') {out.level = 'summary'; return out;}
    const price = Number(t.price_amount), sur = Number(t.business_surcharge_amount || 0);
    if (!isFinite(price)) {out.problems.push('missing price'); out.level = 'bad'; return out;}
    out.total = price + sur;
    const date = t.purchase_date || t.outbound_date;
    if (!date) {out.problems.push('missing purchase date'); out.level = 'bad'; return out;}
    const czk = convert(rates, out.total, t.price_currency, 'CZK', date);
    const php = convert(rates, out.total, t.price_currency, 'PHP', date);
    if (!czk || !php) {out.problems.push('missing exchange rate ' + t.price_currency); out.level = 'bad'; return out;}
    out.totalCzk = czk.amount; out.totalPhp = php.amount; out.estimated = czk.estimated || php.estimated;
    if (t.payment_source !== 'benefit') {out.level = 'family'; return out;}
    const lim = limitAt(limits, date);
    if (!lim) {out.problems.push('no limit valid on purchase date'); out.level = 'bad'; return out;}
    const limCzk = convert(rates, lim.amount, lim.currency, 'CZK', date);
    if (!limCzk) {out.problems.push('missing exchange rate ' + lim.currency); out.level = 'bad'; return out;}
    out.limitCzk = limCzk.amount;
    out.overCzk = Math.max(0, out.totalCzk - out.limitCzk);
    const overPhp = convert(rates, out.overCzk, 'CZK', 'PHP', date);
    out.overPhp = overPhp ? overPhp.amount : 0;
    out.level = out.overCzk > 0 ? 'over' : 'ok';
    return out;
  }

  /* Počet čerpaných letenek jednoho záznamu: souhrnný záznam má count, běžná letenka 1.
     Z benefitu se čerpá jen payment_source === 'benefit'. Zrušené letenky (status 'cancelled') se nepočítají. */
  function used(t) {
    if (t.status === 'cancelled' || t.payment_source !== 'benefit') return 0;
    return t.status === 'summary' ? Number(t.count || 0) : 1;
  }

  /* Společná zásoba rodiny: součet dávek − čerpáno. Osoba u letenky je jen informace, kdo letěl. */
  function pool(grants, tickets) {
    const granted = grants.reduce((s, g) => s + Number(g.tickets), 0);
    const u = tickets.reduce((s, t) => s + used(t), 0);
    const booked = tickets.filter(t => t.status === 'booked' && used(t) > 0).length;
    return {granted, used: u, remaining: granted - u, booked};
  }

  /* Tempo do konce smlouvy: kolik letenek zbývá na rok, aby se do konce smlouvy vyčerpaly.
     endDate = nejpozdější konec dávky, today = 'YYYY-MM-DD'. */
  function pace(remaining, endDate, today) {
    if (!endDate) return null;
    const months = (Number(endDate.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + (Number(endDate.slice(5, 7)) - Number(today.slice(5, 7))) + 1;
    if (months <= 0) return {months: 0, perYear: null, ended: true};
    return {months, perYear: remaining / (months / 12), ended: false};
  }

  /* Kdo s kým letěl: ostatní osoby se stejnou trasou a stejným datem odletu (jen běžné letenky). */
  function companions(t, tickets) {
    if (t.status === 'summary') return [];
    return tickets.filter(o => o.id !== t.id && o.status !== 'summary' && o.status !== 'cancelled' &&
      o.from === t.from && o.to === t.to && o.outbound_date === t.outbound_date).map(o => o.person_id);
  }

  /* Čerpání po kalendářních letech podle data odletu (souhrnné záznamy mají vlastní rok `year`).
     Vrací {rok: {benefit: n, family: m}}; z benefitu se počítají jen platné letenky, rodinné platby zvlášť. */
  function usedByYear(tickets) {
    const m = {};
    for (const t of tickets) {
      if (t.status === 'cancelled' || t.status === 'summary' && t.payment_source !== 'benefit') continue;
      const y = (t.status === 'summary' ? String(t.year || '') : (t.outbound_date || '').slice(0, 4)) || 'unknown';
      const e = m[y] || (m[y] = {benefit: 0, family: 0});
      if (t.payment_source === 'benefit') e.benefit += used(t); else e.family += 1;
    }
    return m;
  }

  /* Přehled ve tvaru tabulky zaměstnavatele: po kalendářních letech a po osobách, měsíce odletu,
     Tickets (k dispozici = přenesený zůstatek + nové dávky roku), Used a Remaining.
     Dávky jsou za rodinu a dělí se rovným dílem mezi osoby. Nová dávka se přičte v roce svého začátku,
     dávky začínající v prvním roce nebo dříve už v prvním bloku. Letenky bez měsíce (např. zpětně uplatněné)
     se počítají do Used a do poznámky. Zrušené a rodinou zaplacené letenky se nepočítají.
     Každý blok má i `items`: započítané letenky roku (podle měsíce a pořadí osob) pro poznámky pod tabulkou. */
  /* plans = [{person_id, tickets}] – předpokládané budoucí čerpání (nečerpá nárok); u osob přidá Planned a Available = Remaining − Planned. */
  function hrReport(people, grants, tickets, today, plans) {
    const n = people.length || 1, round = x => Math.round(x * 100) / 100;
    const ids = new Set(people.map(p => p.id));
    const usage = [];
    let unassigned = 0;
    for (const t of tickets) {
      const cnt = used(t); if (!cnt) continue;
      if (!ids.has(t.person_id)) {unassigned += cnt; continue;}
      const y = t.status === 'summary' ? Number(t.year) : Number((t.outbound_date || '').slice(0, 4));
      if (!y) {unassigned += cnt; continue;}
      const m = t.outbound_date ? Number(t.outbound_date.slice(5, 7)) - 1 : -1;
      usage.push({person_id: t.person_id, year: y, month: m, count: cnt, ticket: t});
    }
    const thisYear = Number(today.slice(0, 4));
    const years0 = usage.map(u => u.year);
    const first = years0.length ? Math.min(...years0) : thisYear;
    const last = Math.max(thisYear, ...years0);
    const gy = g => Number(g.valid_from.slice(0, 4));
    const carry = {}; for (const p of people) carry[p.id] = 0;
    const blocks = [];
    for (let y = first; y <= last; y++) {
      const added = grants.filter(g => y === first ? gy(g) <= y : gy(g) === y).reduce((s, g) => s + Number(g.tickets), 0) / n;
      const rows = people.map(p => {
        const months = Array(12).fill(0); let unmonthed = 0, usedY = 0;
        for (const u of usage) if (u.person_id === p.id && u.year === y) {usedY += u.count; if (u.month >= 0) months[u.month] += u.count; else unmonthed += u.count;}
        const tickets = round(carry[p.id] + added);
        const row = {person_id: p.id, name: p.display_name, months, tickets, used: usedY, remaining: round(tickets - usedY), unmonthed};
        carry[p.id] = row.remaining;
        return row;
      });
      const order = new Map(people.map((p, i) => [p.id, i]));
      const items = usage.filter(u => u.year === y).sort((a, b) => a.month - b.month || order.get(a.person_id) - order.get(b.person_id))
        .map(u => ({person_id: u.person_id, month: u.month, count: u.count, ticket: u.ticket}));
      blocks.push({year: y, rows, items, unmonthed: rows.reduce((s, r) => s + r.unmonthed, 0)});
    }
    const planned = {}; for (const pl of plans || []) planned[pl.person_id] = (planned[pl.person_id] || 0) + Number(pl.tickets || 0);
    const remainingNow = people.map(p => ({person_id: p.id, name: p.display_name, remaining: carry[p.id], planned: planned[p.id] || 0,
      available: round(carry[p.id] - (planned[p.id] || 0))}));
    const sum = k => round(remainingNow.reduce((s, r) => s + r[k], 0));
    return {blocks, unassigned, remainingNow, totalRemaining: sum('remaining'), totalPlanned: sum('planned'), totalAvailable: sum('available')};
  }

  /* Součty srážek ze mzdy (jen letenky z benefitu nad limitem, bez zrušených). */
  function deductions(tickets, rates, limits) {
    let czk = 0, php = 0, n = 0;
    for (const t of tickets) {
      if (t.status === 'cancelled') continue;
      const c = ticketCost(t, rates, limits);
      if (c.overCzk > 0) {czk += c.overCzk; php += c.overPhp; n++;}
    }
    return {czk, php, count: n};
  }

  /* CSV pro kolegyni (anglicky). Hodnota začínající = + - @ se uvozuje apostrofem proti vložení vzorce v Excelu. */
  function csvCell(v) {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCsv(rows) {return rows.map(r => r.map(csvCell).join(',')).join('\r\n');}

  const api = {rateFor, convert, limitAt, ticketCost, used, pool, pace, hrReport, companions, usedByYear, deductions, toCsv, csvCell};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.EntitlementCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
