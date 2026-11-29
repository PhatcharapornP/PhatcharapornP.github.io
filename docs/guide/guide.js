/* guide.js — interactive bits for the portfolio caveman guide.
   Plain JavaScript, no libraries. Every storage call is wrapped, so the
   page still works with storage blocked or opened as a file.

   Everything is wired through window.guideInit(root). It runs once when
   the page loads, and can run again on content added later (for example
   a page that is unlocked after it loads). Calling it twice on the same
   content is safe: each widget marks itself as wired. */
(function(){
  'use strict';

  var KEY = 'pfguide:';
  function load(k){ try{ return JSON.parse(localStorage.getItem(KEY + k)); }catch(e){ return null; } }
  function save(k, v){ try{ localStorage.setItem(KEY + k, JSON.stringify(v)); }catch(e){} }
  function pageId(){ return document.body.getAttribute('data-page') || 'page'; }
  function once(el){ if(el.hasAttribute('data-wired')) return false; el.setAttribute('data-wired', ''); return true; }

  /* ---------- 1. quest steps: tick boxes, remembered per page ---------- */
  function initQuests(root){
    var page = pageId();
    var done = load('done:' + page) || {};
    var total = 0;
    root.querySelectorAll('ol.quest').forEach(function(ol, n){
      ol.querySelectorAll(':scope > li').forEach(function(item, i){
        total++;
        if(!once(item)) return;
        var id = (ol.id || ('q' + n)) + '-' + i;
        var box = document.createElement('input');
        box.type = 'checkbox'; box.className = 'tick';
        box.setAttribute('aria-label', 'Mark step ' + (i + 1) + ' done');
        box.checked = !!done[id];
        item.classList.toggle('done', box.checked);
        box.addEventListener('change', function(){
          done[id] = box.checked;
          item.classList.toggle('done', box.checked);
          save('done:' + page, done);
          showProgress();
        });
        // the label is the big square you can hit; clicking anywhere on it ticks the box
        var hit = document.createElement('label');
        hit.className = 'tick-hit';
        hit.appendChild(box);
        item.appendChild(hit);
      });
    });
    function showProgress(){
      var count = 0;
      Object.keys(done).forEach(function(k){ if(done[k]) count++; });
      save('total:' + page, total);
      document.querySelectorAll('.page-prog').forEach(function(el){
        el.innerHTML = 'steps done: <b>' + Math.min(count, total) + ' / ' + total + '</b>';
      });
    }
    if(total) showProgress();
  }

  /* ---------- 2. map cards show the progress of the page they point at ---------- */
  function initCardProgress(root){
    root.querySelectorAll('a.card[data-page]').forEach(function(card){
      var p = card.getAttribute('data-page');
      var d = load('done:' + p) || {}, t = load('total:' + p);
      var n = 0;
      Object.keys(d).forEach(function(k){ if(d[k]) n++; });
      var el = card.querySelector('.prog');
      if(!el){ el = document.createElement('span'); el.className = 'prog'; card.appendChild(el); }
      el.textContent = t ? (n >= t ? 'done ' + t + '/' + t : 'progress ' + n + '/' + t) : 'not started';
    });
  }

  /* ---------- 3. quick checks: click an answer, get told why ---------- */
  function initQuizzes(root){
    root.querySelectorAll('.quiz').forEach(function(q){
      if(!once(q)) return;
      var btns = q.querySelectorAll('.opts button');
      var why = q.querySelector('.why');
      btns.forEach(function(b){
        b.addEventListener('click', function(){
          var right = b.hasAttribute('data-ok');
          b.classList.add(right ? 'right' : 'wrong');
          if(right){
            btns.forEach(function(x){ x.disabled = true; });
            if(why) why.hidden = false;
          } else {
            b.disabled = true;
          }
        });
      });
    });
  }

  /* ---------- 4. reveal cards: one button opens or closes a whole group ---------- */
  function initReveals(root){
    root.querySelectorAll('[data-reveal-all]').forEach(function(btn){
      if(!once(btn)) return;
      var box = document.getElementById(btn.getAttribute('data-reveal-all'));
      if(!box) return;
      var items = box.querySelectorAll('details.reveal');
      // the label always tells the truth: it follows the cards, however they were opened
      function sync(){
        var anyClosed = Array.prototype.some.call(items, function(d){ return !d.open; });
        btn.textContent = anyClosed ? 'open all' : 'close all';
        btn.setAttribute('aria-expanded', anyClosed ? 'false' : 'true');
      }
      items.forEach(function(d){ d.addEventListener('toggle', sync); });
      btn.addEventListener('click', function(){
        var anyClosed = Array.prototype.some.call(items, function(d){ return !d.open; });
        items.forEach(function(d){ d.open = anyClosed; });
        sync();
      });
      sync();
    });
  }

  /* ---------- 5. copy buttons on <pre class="copy"> code blocks ---------- */
  function initCopy(root){
    root.querySelectorAll('pre.copy').forEach(function(pre){
      if(!once(pre)) return;
      var box = document.createElement('div');
      box.className = 'code-box';
      pre.parentNode.insertBefore(box, pre);
      box.appendChild(pre);
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'copy-btn'; btn.textContent = 'copy';
      btn.setAttribute('aria-label', 'Copy this code');
      box.appendChild(btn);
      function selectIt(){
        var r = document.createRange(); r.selectNodeContents(pre);
        var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        btn.textContent = 'press Ctrl+C';
        setTimeout(function(){ btn.textContent = 'copy'; }, 4000);
      }
      btn.addEventListener('click', function(){
        if(!navigator.clipboard){ selectIt(); return; }
        navigator.clipboard.writeText(pre.innerText).then(function(){
          btn.textContent = 'copied'; btn.classList.add('done');
          setTimeout(function(){ btn.textContent = 'copy'; btn.classList.remove('done'); }, 1600);
        }).catch(selectIt);
      });
    });
  }

  /* ---------- 6. a link to a fold opens it ----------
     Arriving at #some-fold (from another page or this one) scrolls to it, but the browser
     leaves it closed. Open it, and any fold around it, so the link lands on the content. */
  function openTarget(){
    var id = decodeURIComponent(location.hash.slice(1));
    var el = id && document.getElementById(id);
    if(!el) return;
    for(var e = el; e; e = e.parentElement){ if(e.tagName === 'DETAILS') e.open = true; }
    el.scrollIntoView();
  }
  function initTargets(){
    if(document.documentElement.hasAttribute('data-targets-wired')) return;
    document.documentElement.setAttribute('data-targets-wired', '');
    window.addEventListener('hashchange', openTarget);
    // clicking a link to the hash you are already on fires no hashchange: handle that too
    document.addEventListener('click', function(e){
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if(a && a.getAttribute('href') === location.hash) setTimeout(openTarget, 0);
    });
    openTarget();
  }

  window.guideInit = function(root){
    root = root || document;
    initQuests(root);
    initCardProgress(root);
    initQuizzes(root);
    initReveals(root);
    initCopy(root);
    initTargets();
  };

  document.addEventListener('DOMContentLoaded', function(){
    // A locked page waits: whatever unlocks it calls guideInit on the new content.
    if(document.body.hasAttribute('data-locked')) return;
    window.guideInit(document);
  });
})();
