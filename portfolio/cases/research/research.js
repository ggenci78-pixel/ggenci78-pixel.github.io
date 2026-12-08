import {mountRibbon} from '../ribbon.js';
import { mountShelf, watchFrames } from '../sample-shelf.js?v=4';
import { studyBrowser, studyMethod, studyDetail, studySelection } from './model-study.js';
import { studyVisuals, studyRadar } from './model-study-charts.js';
import { mountImageStack, stackCategoryName } from './image-stack.js';

const view=document.querySelector('#research-view');
const dialog=document.querySelector('.lightbox');
const evidenceDialog=document.querySelector('.evidence-dialog');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const still=false;
const states=new Map();
let current, lastZoom=null, lastStudyTrigger=null;
let unmountCases=()=>{}, unmountGallery=()=>{};
const sectionIds=view.dataset.sections.split(' ');
async function load(name) {
  const response=await fetch(new URL(name+'.json?v=4',import.meta.url));
  if (!response.ok) throw new Error('Could not load '+name);
  return response.json();
}
const [mediaDimensions,...projects]=await Promise.all(['dimensions',...sectionIds].map(load));
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
const asset = name => `research/img/${name.split('/').map(encodeURIComponent).join('/')}`;
const getState = id => {
  if (!states.has(id)) states.set(id, { filter: '全部', mode: 'gallery', scroll: 0, focus: null, selected: '' });
  return states.get(id);
};
const icons = () => window.lucide?.createIcons({ attrs: { 'stroke-width': 1.5 } });
const pending = '<span class="pending-pill">内容整理中</span>';
const image = (file, alt, eager = false) => `<img src="${asset(mediaDimensions[file]?.preview || file)}" alt="${esc(alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`;
const imageButton = (file, alt, eager = false) => `<button type="button" class="image-button ${mediaDimensions[file] ? 'native-image' : ''}" ${mediaDimensions[file] ? `style="--native-width:${mediaDimensions[file].width}px"` : ''} data-zoom="${esc(file)}" data-caption="${esc(alt)}" aria-label="放大查看：${esc(alt)}">${image(file, alt, eager)}</button>`;
const sectionLabel = (n, text) => `<div class="section-label"><span class="tiny">${n}</span><h2>${esc(text)}</h2></div>`;
function pendingSections(titles, body) {
  return `<div class="pending-sections">${titles.map((title, i) => {
    const item = body?.find(s => s.title === title);
    return `<section><div class="pending-section"><span class="tiny">${String(i+1).padStart(2,'0')}</span><h2>${esc(title)}</h2>${item ? '' : '<span>内容整理中</span>'}</div>${item ? `<p class="description">${esc(item.text)}</p>` : ''}</section>`;
  }).join('')}</div>`;
}

const promptView = (entry, label = '原始 Prompt') => `<details class="prompt-panel"><summary><span>${entry.promptComplete === false ? '需求摘要 / 未保存完整 Prompt' : label}</span>${icon('chevron-down')}</summary><div class="prompt-actions"><span class="tiny">${esc(entry.id)} / SOURCE TEXT</span><button class="icon-button" type="button" data-copy-prompt aria-label="${entry.promptComplete === false ? '复制需求摘要' : '复制完整 Prompt'}" title="${entry.promptComplete === false ? '复制需求摘要' : '复制完整 Prompt'}">${icon('copy')}</button><span class="copy-status" role="status"></span></div><pre>${esc(entry.prompt)}</pre></details>`;
const studyHelpers = { esc, icon, image, imageButton, promptView, sectionLabel, imageStackView };
function evidenceSelection(p) {
  const state = getState(`project/${p.id}`);
  const entries = p.template === 'comparison' ? (state.evidenceMode === 'studies' ? p.studies : p.cases) : p.samples;
  const categories = ['全部', ...new Set(entries.map(e => e.category))];
  if (!categories.includes(state.category)) state.category = '全部';
  const visible = state.category === '全部' ? entries : entries.filter(e => e.category === state.category);
  const entry = visible.find(e => e.id === state.selected) || visible[0];
  return { state, entries, categories, visible, entry };
}
function evidenceToolbar(p, selection) {
  const {state, categories, visible, entry} = selection;
  const index = visible.indexOf(entry);
  const comparison = p.template === 'comparison';
  return `<div class="evidence-toolbar">
    <label>品类<select class="case-select" data-evidence-category aria-label="选择案例品类">${categories.map(c => `<option ${c === state.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    <label>${comparison ? '案例' : 'Prompt 样本'}<select class="case-select" ${comparison ? 'data-case' : 'data-sample'} aria-label="${comparison ? '选择对比案例' : '选择数据样本'}">${visible.map(c => `<option value="${esc(c.id)}" ${c.id === entry?.id ? 'selected' : ''}>${esc(c.title || `${c.id} · ${c.category}`)}</option>`).join('')}</select></label>
    <div class="evidence-paging"><span class="tiny">${String(index+1).padStart(2,'0')} / ${String(visible.length).padStart(2,'0')}</span><button class="icon-button" type="button" data-evidence-step="-1" aria-label="上一个案例" title="上一个案例" ${index <= 0 ? 'disabled' : ''}>${icon('arrow-left')}</button><button class="icon-button" type="button" data-evidence-step="1" aria-label="下一个案例" title="下一个案例" ${index >= visible.length-1 ? 'disabled' : ''}>${icon('arrow-right')}</button></div>
  </div>`;
}
function imageStackView(entries, kind) {
  return `<div class="image-stack" data-stack-kind="${kind}">
    <div class="stack-stage"><div class="stack-scroll" tabindex="0" aria-label="滚动浏览叠放作品">
      <ol class="stack-items">${entries.map((entry,i) => `<li><button type="button" data-stack-item="${esc(entry.id)}" data-title="${esc(entry.title)}" data-category="${esc(entry.category)}" data-label="${esc(stackCategoryName(entry.category))}" aria-label="打开作品：${esc(entry.title)}">
        <span class="stack-fallback-title">${esc(stackCategoryName(entry.category))}</span><span class="stack-fallback-images">${entry.images.map(file=>image(file,entry.title)).join('')}</span>
      </button></li>`).join('')}</ol>
    </div></div>
    <div class="stack-caption"><button type="button" class="stack-current" data-stack-current><span></span>${icon('arrow-up-right')}</button><span class="tiny" data-stack-status aria-live="polite"></span></div>
    </div>`;
}
function comparisonView(p) {
  const selection = evidenceSelection(p);
  const {state, visible, categories} = selection;
  const single = state.evidenceMode === 'studies';
  return `<div class="evidence-heading"><div><p class="eyebrow">DESIGN LOOP / CASE ARCHIVE</p><h2>${single ? '单项探索 · Skill 成图' : '案例对照 · 同一份简报的两种结果'}</h2></div><div class="evidence-modes" role="group" aria-label="案例类型"><button type="button" data-evidence-mode="comparison" aria-pressed="${!single}">同题对比</button><button type="button" data-evidence-mode="studies" aria-pressed="${single}">单项探索</button></div></div>
    <div class="case-filters" role="group" aria-label="案例品类">${categories.map(category => `<button type="button" data-case-category="${esc(category)}" aria-pressed="${state.category === category}">${esc(stackCategoryName(category))}</button>`).join('')}</div>
    <div data-pair-shelf></div>`;
}
function comparisonDetail(p) {
  const selection=evidenceSelection(p),{state,entry}=selection;
  const single=state.evidenceMode==='studies';
  return `<div class="detail-heading"><div><p class="eyebrow">${esc(entry.id)}</p><h2 id="evidence-dialog-title">${esc(stackCategoryName(entry.category))}</h2></div><div class="evidence-paging"><button class="icon-button" type="button" data-evidence-step="-1" aria-label="上一个案例" title="上一个案例" ${selection.visible.indexOf(entry) <= 0 ? 'disabled' : ''}>${icon('arrow-left')}</button><button class="icon-button" type="button" data-evidence-step="1" aria-label="下一个案例" title="下一个案例" ${selection.visible.indexOf(entry) >= selection.visible.length-1 ? 'disabled' : ''}>${icon('arrow-right')}</button></div></div>
    <div class="comparison ${single ? 'comparison-single' : ''}">${(single ? [['使用 Skill','WITH SKILL',entry.skillImage]] : [['GPT 直出','DIRECT',entry.directImage],['使用 Skill','WITH SKILL',entry.skillImage]]).map(([label, en, img]) => `<section class="compare-column"><header><span>${label}</span><span class="tiny">${en}</span></header>${imageButton(img, `${entry.title} · ${label}`, true)}</section>`).join('')}</div>
    ${promptView(entry)}
    <div class="case-analysis">${sectionLabel('01',single ? '归档边界' : '比较条件')}<p>${esc(single ? '这条资料只保存了 Skill 成图与原始需求，没有对应直出稿，不计入双图比较。' : entry.conditions)}</p></div>
    ${single ? '' : `<div class="case-analysis">${sectionLabel('02',entry.notes ? '画面观察' : '比较关注')}<p>${esc(entry.notes || '首先核查标题、时间、地点等事实是否完整；再比较主体尺度、阅读顺序、字图关系、留白与任务语气。这里不预设 Skill 在每一项都优于直出。')}</p></div>`}`;
}
function archiveSelection(p) {
  const state=getState(`project/${p.id}/images`);
  const categories=['全部',...new Set(p.gallery.map(entry=>entry.category))];
  if (!categories.includes(state.category)) state.category='全部';
  const indices=p.gallery.map((_,index)=>index).filter(index=>state.category==='全部' || p.gallery[index].category===state.category);
  return {state,categories,indices};
}
function archiveImagesContent(p) {
  const {state,categories,indices}=archiveSelection(p);
  return `${categories.length>2 ? `<div class="case-filters archive-style-filters" role="group" aria-label="图像画风">${categories.map(category=>`<button type="button" data-gallery-category="${esc(category)}" aria-pressed="${state.category===category}">${esc(category)}</button>`).join('')}</div>` : ''}
    <div class="archive-ribbon"><div class="ribbon-scroll" tabindex="0" aria-label="横向浏览作品"><ol>${indices.map(index=>{
      const e=p.gallery[index],d=mediaDimensions[e.file];
      return `<li><button type="button" data-stack-item="${index}" data-label="${esc(e.caption)}"><img loading="lazy" decoding="async" src="${d?.placeholder||asset(d?.preview||e.file)}" data-frame="${asset(d?.preview||e.file)}" ${d?'width="'+d.width+'" height="'+d.height+'"':''} alt="${esc(e.caption)}"></button></li>`;
    }).join('')}</ol></div><div class="ribbon-caption"><button data-stack-current><span></span> ↗</button><span data-stack-status></span></div></div>`;
}
function archiveImagesView(p) {
  return `<section class="image-archive" id="image-archive">${archiveImagesContent(p)}</section>`;
}
function sampleView(p) {
  const selection = evidenceSelection(p);
  const {entry} = selection;
  return `<div class="evidence-heading"><div><p class="eyebrow">PROMPT / TRACEABLE SAMPLES</p><h2>Prompt 样本</h2></div></div>
    ${evidenceToolbar(p, selection)}
    <div class="sample-record"><dl><div><dt>SAMPLE ID</dt><dd>${esc(entry.id)}</dd></div><div><dt>CATEGORY</dt><dd>${esc(entry.category)}</dd></div><div><dt>VERSION</dt><dd>${esc(entry.version)}</dd></div></dl>
    ${promptView(entry, '完整 Prompt')}${entry.image ? imageButton(entry.image, entry.id) : ''}<p class="description">${esc(entry.rules)}</p></div>`;
}
function pipelineView(p) {
  const stages=p.pipelineSteps.map(([title, note], i) => `
    <li><span class="stage-marker" aria-hidden="true">${String(i+1).padStart(2,'0')}</span>
      <div><h3>${esc(title)}</h3><p>${esc(note)}</p></div></li>`).join('');
  const dimensions=p.axes.map(({label,value}) => `
    <tr><th scope="row">${esc(label)}</th><td>${esc(value)}</td></tr>`).join('');
  return `<section class="method-block" id="production-flow" aria-labelledby="flow-heading">
      <h2 id="flow-heading">数据制作流程</h2>
      <ol class="production-stages" role="list">${stages}</ol>
      ${p.id==='photography'?'<p class="dataset-note">本组人像样本均为模型生成图。</p>':''}
    </section>
    <section class="method-block" aria-labelledby="axes-heading"><h2 id="axes-heading">分类维度</h2>
      <table class="method-table axis-matrix" aria-labelledby="axes-heading"><thead><tr><th scope="col">维度</th><th scope="col">编排规则</th></tr></thead><tbody>${dimensions}</tbody></table>
    <details class="taxonomy-panel"><summary>${esc(p.taxonomy.title)}<span class="tiny">${p.taxonomy.rows.length} TYPES</span>${icon('chevron-down')}</summary><p class="quality-note">${esc(p.taxonomy.note)}</p><div class="taxonomy-table"><table><thead><tr>${p.taxonomy.headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${p.taxonomy.rows.map(row=>`<tr>${row.map(cell=>`<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
    <details class="taxonomy-panel"><summary>制作笔记与案例判断</summary>${pendingSections(p.body.map(s=>s.title), p.body)}</details>
    </section>
    <section class="method-block" aria-labelledby="review-heading"><h2 id="review-heading">美学判断与 Badcase</h2>
      <table class="method-table review-matrix" aria-labelledby="review-heading"><thead><tr><th scope="col">判断维度</th><th scope="col">画面中的问题</th><th scope="col">调整方向</th></tr></thead>
      <tbody>${p.reviewChecklist.map(([dimension,signal,action])=>`<tr><th scope="row">${esc(dimension)}</th><td>${esc(signal)}</td><td>${esc(action)}</td></tr>`).join('')}</tbody></table>
    </section>`;
}
function mountCases() {
  const project=projects.find(p=>current===`project/${p.id}`),state=getState(current);
  const shelf=view.querySelector('[data-pair-shelf]');
  if (shelf) {
    const boundary=project.template==='model-study';
    const {visible}=boundary ? studySelection(project,state) : evidenceSelection(project);
    const records=visible.map(e=>{
      const images=boundary ? [[e.models.seedream.file,'Seedream 5.0 Pro'],[e.models.gpt_image.file,'GPT Image 2.5']] :
        [[e.directImage,'GPT 直出'],[e.skillImage,'使用 Skill']].filter(([file])=>file);
      return {title:e.title,meta:e.category+' / '+e.id,note:boundary?e.takeaway:e.displayNote||e.notes,
        prompt:e.prompt,promptLabel:e.promptComplete===false?'需求摘要':'原始 Prompt',
        images:images.map(([file,label])=>({src:asset(mediaDimensions[file]?.preview||file),full:asset(file),placeholder:mediaDimensions[file]?.placeholder,label}))};
    });
    mountShelf(shelf,records,{balanced:boundary,resultStrip:!boundary});
    return;
  }
  if (project?.template==='model-study' && !state.stackCursor) state.stackCursor=studySelection(project,state).visible[0]?.id;
  unmountCases = mountImageStack(view.querySelector('[data-stack-kind="comparison"],[data-stack-kind="boundaries"]'), getState(current), motion.matches || still, id => {
    const state = getState(current);
    state.selected = id;
    const p=projects.find(p=>current===`project/${p.id}`);
    if (p.template === 'model-study') {
      state.studySelected=id; state.studyDetailCategory=state.studyCategory;
      showEvidence(studyDetail(p,state,studyHelpers));
    }
    else showEvidence(comparisonDetail(p));
  });
}
function showEvidence(content) {
  evidenceDialog.querySelector('.evidence-dialog-content').innerHTML=content;
  icons();
  if (!evidenceDialog.open) {
    evidenceDialog.showModal();
    if (!motion.matches && !still) evidenceDialog.animate(
      [{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],
      {duration:240,easing:'cubic-bezier(.22,1,.36,1)'}
    );
  }
  evidenceDialog.scrollTo({top:0,behavior:'instant'});
  document.body.style.overflow='hidden';
}
function openArchiveImage(index) {
  const p=projects.find(p=>current===`project/${p.id}`),entry=p.gallery[index];
  if (!entry) return;
  const {indices}=archiveSelection(p),position=indices.indexOf(index);
  getState(current).archiveIndex=index;
  showEvidence(`<div class="detail-heading"><div><p class="eyebrow">${String(position+1).padStart(2,'0')} OF ${indices.length}</p><h2 id="evidence-dialog-title">${esc(entry.category)}</h2></div><div class="evidence-paging"><button class="icon-button" type="button" data-archive-step="-1" aria-label="上一张原图" title="上一张原图" ${position<=0?'disabled':''}>${icon('arrow-left')}</button><button class="icon-button" type="button" data-archive-step="1" aria-label="下一张原图" title="下一张原图" ${position===indices.length-1?'disabled':''}>${icon('arrow-right')}</button></div></div>
    <div class="archive-prompt-pair"><div class="archive-detail-image">${imageButton(entry.file,entry.caption,true)}</div><aside>
    ${entry.promptRecord ? promptView(entry.promptRecord,'生成提示词') : ''}</aside></div>
`);
}
function mountGallery() {
  const gallery=view.querySelector('.archive-ribbon');
  const stopFrames=watchFrames(gallery);
  const stopRibbon=mountRibbon(gallery,(_,id)=>openArchiveImage(Number(id)));
  unmountGallery=()=>{stopFrames();stopRibbon();};
}
function updateEvidence(focusSelector) {
  const p = projects.find(p => current === `project/${p.id}`);
  const panel = view.querySelector('[data-project-content]');
  if (!p || !panel) return;
  const top = panel.getBoundingClientRect().top;
  unmountCases();
  panel.innerHTML = p.template === 'comparison' ? comparisonView(p) : sampleView(p);
  icons();
  mountCases();
  window.scrollBy({ top:panel.getBoundingClientRect().top-top, behavior:'instant' });
  const focus = panel.querySelector(focusSelector);
  if (focus && !focus.disabled) focus.focus({preventScroll:true});
  else panel.querySelector('[data-stack-current],[data-sample]')?.focus({preventScroll:true});
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-close-evidence]')) {evidenceDialog.close();return;}
  const studyAxis=e.target.closest('[data-study-axis]');
  if (studyAxis) {
    const p=projects.find(p=>current===`project/${p.id}`);
    if (p?.template !== 'model-study') return;
    const [category,id]=studyAxis.dataset.studyAxis.split('/');
    if (!p.study.scoring.groups[category]?.axes.some(a=>a.id===id)) return;
    const state=getState(current);
    state[`axis_${category}`]=id;
    const chart=studyAxis.closest('[data-study-chart]');
    chart.innerHTML=studyRadar(p,category,id,studyHelpers);
    icons();
    chart.querySelector(`[data-study-axis="${category}/${id}"]`)?.focus({preventScroll:true});
    return;
  }
  const studyCategory=e.target.closest('[data-study-category]');
  const studyOpen=e.target.closest('[data-study-open]');
  const studyStep=e.target.closest('[data-study-step]');
  if (studyCategory || studyOpen || studyStep) {
    const p=projects.find(p=>current===`project/${p.id}`),state=getState(current);
    if (p?.template !== 'model-study') return;
    if (studyCategory) {
      state.studyCategory=studyCategory.dataset.studyCategory;
      state.stackCursor=''; state.stackPosition=undefined;
      unmountCases();
      const panel=view.querySelector('[data-study-browser]');
      panel.innerHTML=studyBrowser(p,state,studyHelpers);
      icons(); mountCases();
      panel.querySelector(`[data-study-category="${state.studyCategory}"]`)?.focus({preventScroll:true});
    } else {
      if (studyOpen) {
        lastStudyTrigger=studyOpen;
        state.studySelected=studyOpen.dataset.studyOpen;
        state.studyDetailCategory=studySelection(p,state).visible.some(c=>c.id===state.studySelected) ? state.studyCategory : '全部';
      }
      else {
        const {visible}=studySelection(p,{studyCategory:state.studyDetailCategory}),entry=p.study.cases.find(c=>c.id===state.studySelected);
        const entries=visible.includes(entry)?visible:p.study.cases;
        const next=entries[entries.indexOf(entry)+Number(studyStep.dataset.studyStep)];
        if (!next) return;
        state.studySelected=next.id;
      }
      showEvidence(studyDetail(p,state,studyHelpers));
    }
    return;
  }
  const archiveStep=e.target.closest('[data-archive-step]');
  if (archiveStep) {
    const p=projects.find(p=>current===`project/${p.id}`),{indices}=archiveSelection(p);
    openArchiveImage(indices[indices.indexOf(getState(current).archiveIndex)+Number(archiveStep.dataset.archiveStep)]);
    return;
  }
  const galleryCategory=e.target.closest('[data-gallery-category]');
  if (galleryCategory) {
    const p=projects.find(p=>current===`project/${p.id}`),{state}=archiveSelection(p);
    state.category=galleryCategory.dataset.galleryCategory;
    state.stackCursor=''; state.stackPosition=undefined;
    const panel=view.querySelector('#image-archive'),top=panel.getBoundingClientRect().top;
    unmountGallery();
    panel.innerHTML=archiveImagesContent(p);
    icons(); mountGallery();
    window.scrollBy({top:panel.getBoundingClientRect().top-top,behavior:'instant'});
    panel.querySelector(`[data-gallery-category="${CSS.escape(state.category)}"]`)?.focus({preventScroll:true});
    return;
  }
  const categoryButton = e.target.closest('[data-case-category]');
  const closeCase = e.target.closest('[data-case-close]');
  if (categoryButton || closeCase) {
    const state = getState(current);
    state.caseOpen = false;
    if (categoryButton) {
      state.category = categoryButton.dataset.caseCategory;
      state.selected = '';
      state.caseCursor = '';
      state.stackCursor = '';
      state.stackPosition = undefined;
    }
    updateEvidence(categoryButton ? `[data-case-category="${CSS.escape(state.category)}"]` : `[data-case-open="${CSS.escape(state.selected)}"]`);
    if (closeCase) view.querySelector('#evidence-records')?.scrollIntoView({behavior:motion.matches || still ? 'instant' : 'smooth',block:'start'});
    return;
  }
  const chapterLink = e.target.closest('[data-chapter]');
  if (chapterLink) {
    e.preventDefault();
    const target = document.getElementById(chapterLink.dataset.chapter);
    if (evidenceDialog.open) evidenceDialog.close();
    target?.scrollIntoView({behavior:motion.matches ? 'instant' : 'smooth', block:'start'});
    return;
  }
  const evidenceMode = e.target.closest('[data-evidence-mode]');
  const evidenceStep = e.target.closest('[data-evidence-step]');
  if (evidenceMode || evidenceStep) {
    const state = getState(current);
    if (evidenceMode) {
      state.evidenceMode = evidenceMode.dataset.evidenceMode;
      state.category = '全部';
      state.selected = '';
      state.caseOpen = false;
      state.caseCursor = '';
      state.stackCursor = '';
      state.stackPosition = undefined;
    } else {
      const p = projects.find(p => current === `project/${p.id}`);
      const {visible,entry} = evidenceSelection(p);
      const next = visible[visible.indexOf(entry) + Number(evidenceStep.dataset.evidenceStep)];
      if (!next) return;
      state.selected = next.id;
      state.caseCursor = next.id;
    }
    const p=projects.find(p=>current===`project/${p.id}`);
    if (evidenceStep && evidenceDialog.open && p.template==='comparison') showEvidence(comparisonDetail(p));
    else updateEvidence(evidenceMode ? `[data-evidence-mode="${state.evidenceMode}"]` : `[data-evidence-step="${evidenceStep.dataset.evidenceStep}"]`);
    return;
  }
  const zoom = e.target.closest('[data-zoom]');
  if (zoom) {
    lastZoom = zoom;
    const enlarged = dialog.querySelector('img');
    const original = new Image();
    enlarged.src = zoom.querySelector('img').src;
    original.src = asset(zoom.dataset.zoom);
    enlarged.dataset.request = original.src;
    original.decode().then(() => {
      if (enlarged.dataset.request === original.src) enlarged.src = original.src;
    }).catch(() => { enlarged.title = '高清图加载失败，可打开原图重试'; });
    dialog.querySelector('img').alt = zoom.dataset.caption;
    dialog.querySelector('#lightbox-caption').textContent = zoom.dataset.caption;
    dialog.querySelector('[data-open-original]').href = asset(zoom.dataset.zoom);
    const dimensions = mediaDimensions[zoom.dataset.zoom];
    dialog.querySelector('[data-image-resolution]').textContent = dimensions ? `${dimensions.width} × ${dimensions.height}` : '';
    dialog.showModal();
    document.body.style.overflow = 'hidden';
  }
});
view.addEventListener('change', e => {
  if (e.target.matches('[data-evidence-category]')) {
    getState(current).category = e.target.value;
    getState(current).selected = '';
    updateEvidence('[data-evidence-category]');
    return;
  }
  if (!e.target.matches('[data-case],[data-sample]')) return;
  const selector = e.target.matches('[data-case]') ? '[data-case]' : '[data-sample]';
  getState(current).selected = e.target.value;
  updateEvidence(selector);
});
document.addEventListener('click', async e => {
  const button = e.target.closest('[data-copy-prompt]');
  if (!button) return;
  const status = button.parentElement.querySelector('[role="status"]');
  try {
    const prompt = button.closest('.prompt-panel').querySelector('pre');
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(prompt.textContent);
      status.textContent = '已复制';
    } else {
      const range = document.createRange();
      range.selectNodeContents(prompt);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = '已选中文本，请手动复制';
    }
  } catch {
    status.textContent = '复制失败';
  }
});
dialog.querySelector('[data-native-zoom]').addEventListener('click', e => {
  const zoomed = dialog.classList.toggle('is-zoomed');
  e.currentTarget.setAttribute('aria-pressed', String(zoomed));
});
dialog.querySelector('[data-close-lightbox]').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => {
  dialog.classList.remove('is-zoomed');
  dialog.querySelector('[data-native-zoom]').setAttribute('aria-pressed','false');
  document.body.style.overflow = evidenceDialog.open ? 'hidden' : '';
  if (lastZoom?.isConnected) lastZoom.focus({ preventScroll:true });
});
evidenceDialog.addEventListener('click',e=>{if(e.target===evidenceDialog)evidenceDialog.close();});
evidenceDialog.addEventListener('close',()=>{
  document.body.style.overflow=dialog.open?'hidden':'';
  const trigger=lastStudyTrigger?.isConnected ? lastStudyTrigger : view.querySelector('[data-stack-current]');
  trigger?.focus({preventScroll:true});
  lastStudyTrigger=null;
});

function renderSection(id) {
  unmountCases();
  unmountGallery();
  const p=projects.find(project=>project.id===id);
  current='project/'+id;
  view.className='research '+(p.template==='model-study'?'study-project':p.template==='pipeline'?'pipeline-project':'loop-project');
  const state=getState(current);
  if(p.template==='comparison'){
    view.innerHTML='<section class="evidence-browser" id="evidence-records" data-project-content>'+comparisonView(p)+'</section>'+pendingSections(p.body.map(row=>row.title),p.body);
    mountCases();
  }else if(p.template==='pipeline'){
    view.innerHTML='<h2 class="gallery-heading">'+(id==='illustration'?'插画':'摄影')+'精选图库 <small>'+p.gallery.length+' 张</small></h2>'+archiveImagesView(p)+pipelineView(p);
    mountGallery();
  }else{
    view.innerHTML='<section id="study-cases" data-study-browser>'+studyBrowser(p,state,studyHelpers)+'</section>'+studyVisuals(p,state,studyHelpers)+studyMethod(p,studyHelpers);
    mountCases();
  }
  document.querySelectorAll('[data-dataset]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.dataset===id)));
  icons();
}
document.querySelectorAll('[data-dataset]').forEach(button=>button.addEventListener('click',()=>renderSection(button.dataset.dataset)));
document.querySelectorAll('[data-jump-dataset]').forEach(button=>button.addEventListener('click',()=>{
  const id=button.dataset.jumpDataset;
  if(current!=='project/'+id) renderSection(id);
  const target=view.querySelector('#review-heading') || view.querySelector('#production-flow');
  if(target){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}
}));
document.querySelectorAll('[data-loop-kind]').forEach(button=>button.addEventListener('click',()=>{
  const state=getState(current);
  Object.assign(state,{evidenceMode:'comparison',category:button.dataset.loopKind,selected:'',caseOpen:false});
  updateEvidence('[data-case-category][aria-pressed="true"]');
  view.querySelector('[data-project-content]').scrollIntoView({block:'start'});
}));
renderSection(sectionIds[0]);
