const cards=document.querySelector('.public-cards');
cards.addEventListener('click',event=>{
 const chosen=event.target.closest('[data-family]');
 if(!chosen)return;
 cards.querySelectorAll('[data-family]').forEach(button=>{
  button.setAttribute('aria-pressed',String(button===chosen));
  document.getElementById(button.getAttribute('aria-controls')).hidden=button!==chosen;
 });
 cards.querySelector('.cardfamily:not([hidden]) details').open=true;
});
cards.querySelector('.cardfamily:not([hidden]) details').open=true;
