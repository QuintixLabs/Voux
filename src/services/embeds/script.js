/*
  src/services/embeds/script.js

  Builds the JS embed script.
*/

function renderNotFoundScript(id) {
  return `console.warn(${JSON.stringify(`Counter "${String(id || '')}" not found`)});`;
}

function renderCounterScript(data) {
  const payload = JSON.stringify(data);
  // Embed script
  //
  // If you want to pretty-print (deminify) this code:
  // 1. Copy everything inside the template string (remove the starting return ` and the ending `;).
  // 2. Paste the code into a JS formatter such as:
  //    https://beautifier.io/
  //    https://prettier.io/playground
  // 3. After formatting, you can wrap it back in return ` ... `;
  // -------------------------------------------------------------------------------------------------------
  return `(function(){try{var data=${payload};var doc=document;var formatValue=function(v){var str=String(v==null?'0':v);return str.replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',');};var scriptEl=doc.currentScript;if(!scriptEl){return;}var host=scriptEl.parentElement;var wrapper; if(host&&host.classList&&host.classList.contains('counter-widget')){wrapper=host;host.innerHTML='';scriptEl.remove();}else{wrapper=doc.createElement('span');wrapper.className='counter-widget';scriptEl.replaceWith(wrapper);}wrapper.setAttribute('role','status');wrapper.setAttribute('aria-live','polite');if(data.label){var labelEl=doc.createElement('span');labelEl.className='counter-widget__label';labelEl.textContent=data.label;labelEl.setAttribute('aria-hidden','true');wrapper.appendChild(labelEl);wrapper.appendChild(doc.createTextNode(' '));}var valueEl=doc.createElement('span');valueEl.className='counter-widget__value';valueEl.textContent=formatValue(data.value);wrapper.appendChild(valueEl);}catch(err){if(console&&console.warn){console.warn('counter embed failed',err);}}})();`;
}

module.exports = { renderCounterScript, renderNotFoundScript };