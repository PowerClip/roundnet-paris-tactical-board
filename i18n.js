/* Display translations keep control values, state keys and user-authored text intact. */
(() => {
  const normalize = value => String(value).replace(/\s+/g, ' ').trim();
  const dictionary = new Map(Object.entries(globalThis.DEMO_FR || {}).map(([en, fr]) => [normalize(en).toLowerCase(), fr]));
  const proper = /^(?:Alex(?: Morgan)?|Jamie(?: Carter)?|Jules(?: Laurent)?|Sara Kim|Noah Wilson|Kai|Sam|Mia|Enzo Stevens|CRUX|PACE|ORBIT|HYROX|SkiErg|Concept2|Dave MacLeod|Bloc District|Parc des Sports|AM|JC|JL|SK|NW|A[12]|B[12]|OCT|REC|SOLO|SKI|WALL BALL|kg|km|min|sec|s|h|pts|minutes|crux↗|pace↗|orbit↗)$/i;
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const frenchMonths = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  function translate(value, depth = 0) {
    const text = normalize(value); if (!text || depth > 7) return text;
    const exact = dictionary.get(text.toLowerCase());
    if (exact) return text === text.toUpperCase() && /[A-Z]{3}/.test(text) ? exact.toUpperCase() : exact;
    if (/^Ball \d+$/.test(text)) return text.replace('Ball ', 'Balle ');
    if (proper.test(text) || !/[A-Za-z]/.test(text)) return text;
    const rec = s => translate(s, depth + 1);
    let match;
    if ((match = text.match(/^([←↗→↓●✓−+“«]+\s*)(.+)$/))) return match[1] + rec(match[2]);
    if ((match = text.match(/^(.+?)(\s*[→↗↺✓]+)$/))) return rec(match[1]) + match[2];
    if ((match = text.match(/^(\d{2}\s*\/\s*)(.+)$/))) return match[1] + rec(match[2]);
    if ((match=text.match(/^(.+) layout saved in this browser$/)))return rec(match[1])+' : placement enregistré dans ce navigateur';
    if ((match=text.match(/^:(.*)$/)))return ': '+rec(match[1]);
    if ((match = text.match(/^(View|Read|Review|Log|Select|Move|Open) (.+)$/i))) return ({view:'Voir',read:'Lire',review:'Analyser',log:'Noter',select:'Sélectionner',move:'Déplacer',open:'Ouvrir'})[match[1].toLowerCase()] + ' ' + rec(match[2]);
    if ((match = text.match(/^Use (\d+)s(?: rest)? timer$/))) return `Utiliser le chrono de ${match[1]} s`;
    if ((match = text.match(/^Explore race plan, station (\d+): (.+)$/))) return `Explorer le plan, atelier ${match[1]} : ${rec(match[2])}`;
    if ((match = text.match(/^Public reference video: (.+?) — (.+?)\. Not produced by the fictional (CRUX|PACE) coach\.$/))) return `Vidéo publique de référence : ${rec(match[1])} — ${match[2]}. Non produite par le coach fictif ${match[3]}.`;
    if ((match = text.match(/^Planned: (.+?)\. Record what you actually completed\.$/))) return `Prévu : ${rec(match[1])}. Notez ce que vous avez réellement réalisé.`;
    if ((match = text.match(/^Showing drills for (\d+) players or fewer, outside the current plan\.$/))) return `Exercices pour ${match[1]} joueurs ou moins, absents de la séance actuelle.`;
    if ((match = text.match(/^(\d+) \/ (\d+) complete$/))) return `${match[1]} / ${match[2]} réalisés`;
    if ((match = text.match(/^(\d+) drills · (\d+) min$/))) return `${match[1]} exercices · ${match[2]} min`;
    if ((match = text.match(/^(\d+) min planned · plus transitions$/))) return `${match[1]} min prévues · hors transitions`;
    if ((match = text.match(/^(\d+) min read$/))) return `${match[1]} min de lecture`;
    if ((match = text.match(/^(\d+)s rest$/))) return `${match[1]} s de repos`;
    if ((match = text.match(/^(\d+) (player|players|attempts|reviews|chapters|sets|serves|feeds|reps|attacks|easy climbs)$/))) return match[1] + ' ' + ({player:'joueur',players:'joueurs',attempts:'essais',reviews:'analyses',chapters:'chapitres',sets:'séries',serves:'services',feeds:'balles reçues',reps:'répétitions',attacks:'attaques','easy climbs':'blocs faciles'})[match[2]];
    if ((match = text.match(/^(\d+) min (easy movement|easy preparation)$/))) return `${match[1]} min de préparation douce`;
    if ((match = text.match(/^(\d+ × )(.+)$/))) return match[1] + rec(match[2]);
    if ((match = text.match(/^SESSION (\d+)$/))) return `SÉANCE ${match[1]}`;
    if ((match = text.match(/^W(\d+)(.*)$/))) return `S${match[1]}${rec(match[2])}`;
    if ((match = text.match(/^(.+?): (W\d.+)$/))) return rec(match[1]) + ' : ' + match[2].replace(/\bW(\d)/g,'S$1');
    if ((match = text.match(/^(\d+(?:\.\d+)?) (training hours|kg added load)$/))) return match[1].replace('.',',') + ' ' + (match[2]==='training hours'?'heures d’entraînement':'kg de lest');
    if ((match = text.match(/^(\d+ \/ \d+) (kg added load|seconds|attempts)$/))) return match[1] + ' ' + ({'kg added load':'kg de lest',seconds:'secondes',attempts:'essais'})[match[2]];
    if ((match = text.match(/^(\d+ \/ \d+%?) · (example training goal|personal demo goal)$/))) return match[1] + ' · objectif fictif';
    if ((match = text.match(/^vs (.+)$/))) return 'contre ' + match[1];
    if ((match = text.match(/^(MON|TUE|WED|THU|FRI|SAT|SUN)$/))) return ({MON:'LUN',TUE:'MAR',WED:'MER',THU:'JEU',FRI:'VEN',SAT:'SAM',SUN:'DIM'})[match[1]];
    if ((match = text.match(/^([A-Za-z]+) (\d{4})$/)) && months.includes(match[1])) return frenchMonths[months.indexOf(match[1])] + ' ' + match[2];
    if ((match = text.match(/^Run (\d+) target$/))) return `Objectif course ${match[1]}`;
    if ((match = text.match(/^(.+) target$/))) return 'Objectif : ' + rec(match[1]);
    if (text.endsWith(' ·')) return rec(text.slice(0,-2))+' ·';
    if (text.includes(' · ')) return text.split(' · ').map(rec).join(' · ');
    if (text.includes(' / ')) return text.split(' / ').map(rec).join(' / ');
    if (text.startsWith('· ')) return '· ' + rec(text.slice(2));
    if ((match = text.match(/^(.+?)([.!?])$/)) && dictionary.has(match[1].toLowerCase())) return rec(match[1]) + match[2];
    return text;
  }
  const isPortfolio = typeof location !== 'undefined' && !location.pathname.includes('/demos/');
  const portfolio = new Map(Object.entries(globalThis.PORTFOLIO_EN||{}).map(([fr,en])=>[normalize(fr),en]));
  const portfolioReverse = new Map([...portfolio].map(([fr,en])=>[en,fr]));
  function portfolioText(value, english, depth=0) {
    const text=normalize(value); if(depth>5)return text;
    const map=english?portfolio:portfolioReverse;
    if(map.has(text))return map.get(text);
    let m;
    if((m=text.match(/^(.+?)(\s*[↗→↓]+)$/)))return portfolioText(m[1],english,depth+1)+m[2];
    if(english&&(m=text.match(/^Agrandir la capture de (.+)$/)))return 'Enlarge screenshot of '+m[1];
    if(english&&(m=text.match(/^Interface du site (.+)$/)))return m[1]+' website interface';
    if(!english&&(m=text.match(/^Enlarge screenshot of (.+)$/)))return 'Agrandir la capture de '+m[1];
    return english?text:translate(text);
  }
  const requested = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lang');
  let saved; try { saved = localStorage.getItem('enzo-demo-language'); } catch {}
  let language = ['fr','en'].includes(requested) ? requested : ['fr','en'].includes(saved) ? saved : typeof navigator !== 'undefined' && navigator.language.startsWith('fr') ? 'fr' : 'en';
  if(requested&&['fr','en'].includes(requested)){try{localStorage.setItem('enzo-demo-language',language)}catch{}}
  const originals = new WeakMap();
  const attributes = new WeakMap();
  let protectedText = new Set();
  function protect(values) { protectedText = new Set(values.filter(v=>typeof v==='string'&&v.trim()).map(normalize)); }
  globalThis.DemoI18n = { translate, get language(){return language}, get locale(){return language==='fr'?'fr-FR':'en-GB'}, protect, apply:()=>apply(), setLanguage };
  if (typeof document === 'undefined') return;
  const skip = 'script,style,code,pre,textarea,[contenteditable="true"],[data-i18n-skip],.language-switch';
  function translateNode(node) {
    if (node.parentElement?.closest(skip)) return;
    const current = node.nodeValue, previous = originals.get(node);
    const original = previous && current === previous.output ? previous.original : current;
    const normalized = normalize(original);
    const shouldProtect=[...protectedText].some(t=>normalized===t||(t.length>8&&normalized.includes(t)));
    const translated=isPortfolio?portfolioText(original,language==='en'):language==='fr'?translate(original):original;
    const output=shouldProtect?original:original.replace(/\S[\s\S]*\S|\S/,()=>translated);
    originals.set(node, {original,output});
    if (current !== output) node.nodeValue = output;
  }
  function apply() {
    if (!document.body) return;
    observer.disconnect();
    document.documentElement.lang = language;
    const mount=document.querySelector(isPortfolio?'header.nav nav':'.top-actions');
    if (!document.querySelector('.language-switch') && mount) {
      const control=document.createElement('div');control.className='language-switch';control.setAttribute('role','group');control.setAttribute('aria-label','Language / Langue');
      control.innerHTML='<button type="button" data-language="fr" lang="fr" aria-label="Français">FR</button><button type="button" data-language="en" lang="en" aria-label="English">EN</button>';
      mount.prepend(control);
    }
    document.querySelectorAll('[data-language]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.language===language)));
    // Options without explicit values would otherwise change submitted values when translated.
    document.querySelectorAll('option:not([value])').forEach(option=>option.setAttribute('value',option.textContent));
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
    while(node=walker.nextNode()) translateNode(node);
    document.querySelectorAll('[aria-label],[title],[placeholder],[alt]').forEach(element=>{
      if(element.closest(skip))return;
      const saved=attributes.get(element)||{};
      for(const name of ['aria-label','title','placeholder','alt']){
        if(!element.hasAttribute(name))continue;
        const current=element.getAttribute(name),old=saved[name];const original=old&&old.output===current?old.original:current;
        const output=isPortfolio?portfolioText(original,language==='en'):language==='fr'?translate(original):original;saved[name]={original,output};if(output!==current)element.setAttribute(name,output);
      }
      attributes.set(element,saved);
    });
    document.querySelectorAll('audio[src*="coach-note"]').forEach(audio=>{const next='assets/coach-note'+(language==='fr'?'-fr':'')+'.m4a';if(audio.getAttribute('src')!==next){audio.pause();audio.setAttribute('src',next);audio.load()}});
    const demo=location.pathname.includes('climbing')?'CRUX':location.pathname.includes('hyrox')?'PACE':'ORBIT';
    document.title='Orbit · Tableau tactique';
    const description=document.querySelector('meta[name="description"]');if(description){description.content=isPortfolio?(language==='fr'?'Portfolio d’Enzo Stevens. Sites, applications, data, IA et plateformes de coaching.':'Enzo Stevens’ portfolio. Websites, apps, data, AI and custom coaching platforms.'):(language==='fr'?'Une plateforme de coaching sur mesure : entraînements, échanges, rendez-vous et progression. Démo interactive par Enzo Stevens.':'A custom coaching platform: training, conversations, appointments and progress. Interactive demo by Enzo Stevens.')}
    document.querySelectorAll('a[href]').forEach(a=>{if(/\/demos\/(climbing|hyrox|roundnet)\//.test(a.getAttribute('href'))){const u=new URL(a.href);u.searchParams.set('lang',language);a.href=u.href}});
    observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','placeholder','alt']});
  }
  function setLanguage(next) {
    if(!['en','fr'].includes(next))return;
    language=next;try{localStorage.setItem('enzo-demo-language',next)}catch{}
    const url=new URL(location.href);url.searchParams.set('lang',next);history.replaceState(null,'',url);
    apply();
  }
  const observer=new MutationObserver(apply);
  document.addEventListener('click',event=>{const button=event.target.closest('[data-language]');if(button){event.preventDefault();setLanguage(button.dataset.language)}});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',apply);else apply();
})();
