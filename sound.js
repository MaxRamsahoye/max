// Sound effects for the All Writings page, wired as on The Metacrisis Defined (the piano itself is in piano.js):
// hovering a link or button steps through the hover scale, clicking one (the theme button and 't' included)
// plays the open fifth, and a click anywhere else plays one low note.
(function(){
  var CLICKABLE = 'a[href], button, [role="button"], summary, label, select, input:not([type="hidden"]), [data-sound]';
  document.addEventListener('pointerdown', Piano.unlock, true);
  document.addEventListener('keydown', Piano.unlock, true);
  document.addEventListener('pointerover', function(e){
    if (e.pointerType === 'touch') return;
    var el = e.target.closest && e.target.closest(CLICKABLE);
    if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return;
    Piano.hover();
  });
  document.addEventListener('click', function(e){
    if (e.target.closest && e.target.closest(CLICKABLE)) Piano.click();
    else Piano.ground();
  });
  document.addEventListener('keydown', function(e){
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key !== 't' && e.key !== 'T') return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    Piano.click();
  });
})();
