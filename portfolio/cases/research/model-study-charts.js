const names = { illustration:'插画', photography:'摄影' };
const series = [['seedream','Seedream 5.0 Pro'],['gpt_image','GPT Image 2.5']];
const point = (index, radius) => {
  const angle = index * Math.PI / 3 - Math.PI / 2;
  return [260 + Math.cos(angle) * radius, 203 + Math.sin(angle) * radius];
};
const polygon = radii => radii.map((radius,i) => point(i,radius).map(n=>n.toFixed(2)).join(',')).join(' ');
export const radarCoordinates = values => polygon(values.map(value => value / 5 * 128));

export function studyRadar(p, category, selectedId, { esc, icon }) {
  const group = p.study.scoring.groups[category];
  const selected = group.axes.find(a=>a.id===selectedId) || group.axes[0];
  const selectedIndex = group.axes.indexOf(selected);
  const related = p.study.cases.filter(c => selected.caseIds.includes(c.id));
  return `<header class="study-chart-heading"><h3>${names[category]}<small>${group.n} 组首轮评分</small></h3><span class="tiny">均值 · 1–5 级</span></header>
    <div class="study-model-legend study-chart-legend">${series.map(([key,label])=>`<span class="legend-${key}">${label}</span>`).join('')}</div>
    <svg class="study-radar" viewBox="0 0 520 414" role="img" aria-labelledby="radar-title-${category} radar-desc-${category}">
      <title id="radar-title-${category}">${names[category]}双模型六维雷达图</title>
      <desc id="radar-desc-${category}">首轮 ${group.n} 组的描述性评分均值；仅辅助阅读，不代表整体能力排名。${group.axes.map(a=>`${a.label}：Seedream ${a.seedream.toFixed(1)}，GPT ${a.gpt_image.toFixed(1)}，${a.n} 组。`).join('')}</desc>
      ${[1,2,3,4,5].map(level=>`<polygon class="radar-grid" points="${polygon(Array(6).fill(level/5*128))}"/><text class="radar-tick" x="266" y="${203-level/5*128+4}">${level}</text>`).join('')}
      ${group.axes.map((a,i)=>{ const [x,y]=point(i,128),[lx,ly]=point(i,174);
        return `<line class="radar-spoke" x1="260" y1="203" x2="${x}" y2="${y}"/><text class="radar-axis-label ${a.id===selected.id?'is-active':''}" x="${lx}" y="${ly-3}" text-anchor="middle">${esc(a.short)}<tspan class="radar-axis-n" x="${lx}" dy="17">n = ${a.n}</tspan></text>`; }).join('')}
      ${series.map(([key,label])=>`<polygon class="radar-shape radar-${key}" points="${radarCoordinates(group.axes.map(a=>a[key]))}"><title>${esc(label)}：${group.axes.map(a=>`${a.short} ${a[key].toFixed(1)}`).join(' / ')}</title></polygon>
        ${group.axes.map((a,i)=>{const [x,y]=point(i,a[key]/5*128);return `<circle class="radar-dot radar-${key} ${i===selectedIndex?'is-active':''}" cx="${x}" cy="${y}" r="${i===selectedIndex?5:3}"><title>${esc(label)} / ${esc(a.label)} ${a[key].toFixed(1)} / n=${a.n}</title></circle>`;}).join('')}`).join('')}
    </svg>
    <div class="score-columns" aria-hidden="true"><span>维度</span><span>Seedream</span><span>GPT</span></div>
    <div class="study-axis-buttons" role="group" aria-label="${names[category]}评分维度">
      ${group.axes.map(a=>`<button type="button" data-study-axis="${category}/${a.id}" aria-pressed="${a.id===selected.id}">
        <span>${esc(a.short)}</span>
        ${series.map(([key,label])=>`<span class="score-cell score-${key}" style="--score:${a[key]*20}%"><span class="sr-only">${esc(label)}</span>${a[key].toFixed(1)}</span>`).join('')}
      </button>`).join('')}
    </div>
    <div class="study-axis-detail" aria-live="polite"><header><h4>${esc(selected.label)}</h4><span>同组样本 n = ${selected.n}</span></header><p>${esc(selected.definition)}</p>
      <div class="study-references">${related.length ? related.map(c=>`<button class="study-evidence-link" type="button" data-study-open="${c.id}">${esc(c.title)} <small>${c.id}</small>${icon('arrow-up-right')}</button>`).join('') : '<span class="study-no-selection">本页未选入该维度的评分样本；完整编号见下方原始数据。</span>'}</div></div>`;
}

export function studyVisuals(p, state, h) {
  const { esc, icon } = h, { scoring, scope } = p.study;
  return `<section class="study-visuals" id="study-visuals"><div class="study-section-heading"><div><p class="eyebrow">01 / RESEARCH AT A GLANCE</p><h2>双模型分项评分</h2></div><span class="tiny">${esc(p.study.snapshotDate)} / HISTORICAL PAIRS</span></div>
    <section class="study-coverage" aria-label="配对样本覆盖"><header><h3>分品类评分覆盖</h3></header>
      <div class="study-coverage-legend"><span class="coverage-rated">有评分 42</span><span class="coverage-qualitative">仅定性 36</span><span class="coverage-unreviewed">未观察 522</span></div>
      ${scoring.coverage.map(row=>`<div class="study-coverage-row"><span>${names[row.category]}<small>${row.total} 组</small></span><div class="study-coverage-track" role="img" aria-label="${names[row.category]} ${row.total} 组：评分 ${row.rated}，仅定性 ${row.qualitative}，未观察 ${row.unreviewed}">${['rated','qualitative','unreviewed'].map(key=>`<span class="coverage-${key}" style="width:${row[key]/row.total*100}%"><span class="coverage-tooltip">${row[key]} 组</span></span>`).join('')}</div><span class="study-coverage-count">${row.rated} / ${row.qualitative} / ${row.unreviewed}</span></div>`).join('')}
    </section>
    <div class="study-radar-intro"><div><h3>各维度评分</h3><p>点选维度查看评分依据和对应案例。均值仅统计首轮评分样本。</p></div></div>
    <div class="study-radars">${Object.keys(names).map(category=>`<section class="study-chart" data-study-chart="${category}">${studyRadar(p,category,state[`axis_${category}`],h)}</section>`).join('')}</div>
    <details class="study-score-source"><summary>评分口径与逐项数据 ${icon('chevron-down')}</summary>
      <p>同一 AI 按 1–5 级逐项评分。各项只计算双方均可评的样本。插画与摄影采用不同维度，雷达图面积和分差不能换算为胜率或提升比例。</p>
      <div class="study-score-scale">${scoring.scale.map(s=>`<div><strong>${s.value??'—'}</strong><span>${esc(s.label)}</span></div>`).join('')}</div>
      ${Object.entries(scoring.groups).map(([category,group])=>`<h4>${names[category]} / 首轮 ${group.n} 组</h4><div class="study-data-table"><table><caption class="sr-only">${names[category]}六维描述性均值与样本数</caption><thead><tr><th scope="col">维度</th><th scope="col">Seedream</th><th scope="col">GPT</th><th scope="col">配对数</th></tr></thead><tbody>${group.axes.map(a=>`<tr><th scope="row">${esc(a.label)}</th><td>${a.seedream.toFixed(3)}</td><td>${a.gpt_image.toFixed(3)}</td><td>${a.n}</td></tr>`).join('')}</tbody></table></div>`).join('')}
      </details>
  </section>`;
}
