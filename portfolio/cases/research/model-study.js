export function studySelection(p, state) {
  const category = ['全部', '插画', '摄影'].includes(state.studyCategory) ? state.studyCategory : '全部';
  return { category, visible: p.study.cases.filter(c => category === '全部' || c.category === category) };
}

export function studyBrowser(p, state, { esc, imageStackView }) {
  const { category, visible } = studySelection(p, state);
  return `<div class="study-browser-heading"><div><p class="eyebrow">PAIRED EVIDENCE</p><h2>同题图像对照</h2></div>
    <div class="case-filters" role="group" aria-label="研究案例类别">${['全部','插画','摄影'].map(c => `<button type="button" data-study-category="${c}" aria-pressed="${category === c}">${c}</button>`).join('')}</div></div>
    <div data-pair-shelf></div>`;
}

const findings = [
  {
    title: '画风还原',
    rule: '按具体画法选模型。柔焦看形体和色阶，像素画看轮廓和细节密度。',
    examples: [
      ['ILL-009', '柔焦渐变', 'Seedream 的形体概括更统一。'],
      ['ILL-015', '像素画', 'GPT 的阶梯轮廓和细节密度更接近要求。']
    ]
  },
  {
    title: '对象与位置',
    rule: '先找到题目指定的物体，再核对它和边框、容器或其他物体的位置关系。',
    examples: [
      ['ILL-166', '船与画框', 'Seedream 主要是海浪越框，GPT 的船头明显越过边框。'],
      ['PHO-143', '标签与杯子', 'Seedream 的标签像是贴在墙上，GPT 的手、标签和杯身接触更清楚。']
    ]
  },
  {
    title: '动作执行',
    rule: '把动作拆成姿态、支撑点和运动方向。换一个动作后，需要重新核对这三项。',
    examples: [
      ['PHO-025', '起跑', 'GPT 的蹲姿更清楚，手脚与跑道的接触也更明确。'],
      ['PHO-288', '跨栏', 'Seedream 呈现腾空跨栏，GPT 更接近用手撑栏翻越。']
    ]
  },
  {
    title: '失败原因',
    rule: '先排查年龄与情节等要求是否冲突，再区分单个模型遗漏的条件和双方共同的问题。',
    examples: [
      ['PHO-259', '角色与黑白成像', 'Seedream 保留了黑白影调，GPT 更容易分清示范者和观看者，但画面为彩色。'],
      ['PHO-285', '多人辨识度', '两个模型都生成了脸型和发型相似的人物，群像中的角色区分仍需复测。']
    ]
  }
];

export function studyMethod(p, { esc, icon, image, sectionLabel }) {
  const cases = new Map(p.study.cases.map(entry => [entry.id, entry]));
  function example([id, title, note]) {
    const entry = cases.get(id);
    return `<button type="button" class="finding-example" data-study-open="${id}" aria-haspopup="dialog">
      <span class="finding-caption"><strong>${title}</strong><span>${id} ↗</span></span>
      <span class="finding-images">${[['seedream','Seedream'],['gpt_image','GPT']].map(([key,label]) =>
        `<span>${image(entry.models[key].file, title + ' · ' + label)}<span>${label}</span></span>`).join('')}</span>
      <span class="finding-note">${note}</span>
    </button>`;
  }
  return `<section class="study-findings" id="study-findings">${sectionLabel('03','模型选型与判断依据')}
    ${findings.map(f => `<article class="finding-row">
      <div><h3>${f.title}</h3><p>${f.rule}</p></div>
      ${f.examples.map(example).join('')}
    </article>`).join('')}</section>
    <section class="study-method" id="study-method">${sectionLabel('04','评测方法与限制')}
      <ol class="method-steps" aria-label="评测流程">
        <li>固定提示词</li><li>拆分要求</li><li>对照两图</li><li>查找反例</li><li>限定结论</li>
      </ol>
      <dl class="method-notes">
        <div><dt>样本核对</dt><dd>按提示词配对原图，核对 Seedream 请求记录。GPT Image 2.5 沿用服务显示名称，无法逐图确认底层型号。</dd></div>
        <div><dt>评阅方式</dt><dd>个人提出研究问题，由 Codex 辅助逐图观察和评分。结果尚待独立人工复评。</dd></div>
        <div><dt>适用范围</dt><dd>两边的画幅、分辨率与质量档位有差异。单次结果只用于分析当前案例，稳定性、失败率、成本和时延仍需另测。</dd></div>
      </dl>
      <details class="study-source-method"><summary>查看完整评测步骤 ${icon('chevron-down')}</summary><ol>${p.study.method.map(t => `<li>${esc(t)}</li>`).join('')}</ol></details>
    </section>`;
}

export function studyDetail(p, state, { esc, icon, imageButton, promptView }) {
  const { visible } = studySelection(p, { studyCategory:state.studyDetailCategory ?? state.studyCategory });
  const entry = p.study.cases.find(c => c.id === state.studySelected);
  if (!entry) return '';
  const entries = visible.includes(entry) ? visible : p.study.cases;
  const index = entries.indexOf(entry);
  return `<div class="detail-heading"><div><p class="eyebrow">${entry.id} / ${entry.category} / ${entry.signal}</p><h2 id="evidence-dialog-title">${esc(entry.title)}</h2></div>
    <div class="evidence-paging"><span class="tiny">${index+1} / ${entries.length}</span>${[[-1,'arrow-left','上一个研究案例'],[1,'arrow-right','下一个研究案例']].map(([step,glyph,label]) => `<button type="button" class="icon-button" data-study-step="${step}" aria-label="${label}" title="${label}" ${index+step < 0 || index+step >= entries.length ? 'disabled' : ''}>${icon(glyph)}</button>`).join('')}</div></div>
    <p class="study-takeaway"><span>${esc(entry.signal)}</span>${esc(entry.takeaway)}</p>
    <div class="comparison study-comparison">${[['seedream','Seedream 5.0 Pro'],['gpt_image','GPT Image 2.5']].map(([key,label]) => `<section class="compare-column"><header><span>${label}</span><span class="tiny">${entry.models[key].dimensions.join(' × ')}</span></header>${imageButton(entry.models[key].file, `${entry.id} · ${label}`, true)}<p class="study-model-note">${esc(entry.notes[key])}</p></section>`).join('')}</div>
    <div class="study-boundary"><h3>本例的判断边界</h3><p>${esc(entry.boundary)}</p></div>
    ${promptView(entry,'完整生成 Prompt · 双模型同文')}
    <p class="quality-note">${entry.id} / ${entry.phase === 'rated' ? '首轮描述性评分样本' : '补充定性观察样本，未新增评分'}。AI 辅助分析，未经独立人工复评。</p>`;
}
