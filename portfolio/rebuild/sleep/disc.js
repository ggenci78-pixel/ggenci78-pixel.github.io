(() => {
  const tracks = [['溪流','溪畔小憩'],['风声','风的来信'],['炉火','炉边时光'],['小锅','咕嘟小锅']];
  const stage = document.querySelector('.disc-stage');
  const discs = [...stage.querySelectorAll('button')];
  const audio = document.querySelector('#sampler');
  const listen = document.querySelector('#listen');
  const hint = document.querySelector('.disc-hint');
  let selected = 0;
  let origin;
  let ignoreClick = false;
  function draw() {
    const playing = !audio.paused;
    discs.forEach((disc,i) => {
      const delta = (i-selected+4)%4;
      const offset = delta===3 ? -1 : delta;
      disc.style.setProperty('--x',offset*92+'%');
      disc.style.setProperty('--y',-offset*25+'%');
      disc.style.setProperty('--size',offset===0?'1':'.94');
      disc.style.setProperty('--opacity',delta===2?'0':'1');
      disc.style.zIndex=offset===0?'2':'1';
      disc.tabIndex=offset===0?0:-1;
      disc.style.visibility=delta===2?'hidden':'visible';
      disc.dataset.playing=String(offset===0 && playing);
      disc.setAttribute('aria-label',(offset===0?(playing?'暂停':'播放'):'选择')+tracks[i][0]);
    });
    listen.textContent=(playing?'暂停':'播放')+tracks[selected][0];
    document.querySelector('#disc-name').textContent=tracks[selected][1];
    document.querySelector('#disc-count').textContent='0'+(selected+1)+' / 04';
  }
  function select(index) {
    audio.pause();
    selected=(index+discs.length)%discs.length;
    audio.src='../rebuild/sleep/audio/'+discs[selected].dataset.key+'.wav';
    hint.textContent='左右拖动换片，点唱片试听';
    draw();
  }
  async function toggle(){
    if(!audio.paused){audio.pause();return;}
    if(!audio.getAttribute('src'))select(selected);
    const index=selected;
    try{await audio.play()}catch(error){if(selected===index && error.name!=='AbortError') hint.textContent='声音暂时无法播放，请再试一次。'}
  }
  audio.volume=.25;
  audio.addEventListener('playing',draw);
  audio.addEventListener('pause',draw);
  listen.addEventListener('click',toggle);
  document.querySelector('#previous-disc').onclick=()=>select(selected-1);
  document.querySelector('#next-disc').onclick=()=>select(selected+1);
  discs.forEach((disc,i)=>disc.onclick=()=>{if(!ignoreClick){if(i===selected)toggle();else select(i)}});
  stage.onpointerdown=e=>{origin={x:e.clientX,y:e.clientY};ignoreClick=false};
  stage.onpointerup=e=>{
    if(!origin)return;
    const dx=e.clientX-origin.x,dy=e.clientY-origin.y;
    origin=null;
    if(Math.abs(dx)>28 && Math.abs(dx)>Math.abs(dy)){ignoreClick=true;select(selected+(dx<0?1:-1));setTimeout(()=>{ignoreClick=false},0)}
  };
  stage.onpointercancel=()=>{origin=null};
  stage.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();select(selected+(e.key==='ArrowRight'?1:-1));discs[selected].focus()}};
  window.addEventListener('pagehide',()=>audio.pause());
  draw();
})();
