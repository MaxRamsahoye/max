// Sound wiring for the All Writings page (the piano itself is in piano.js).
// --- Wiring for the All Writings page ---
// Hovering a link or button wanders up the scale; clicking one plays the soft two-note chord;
// the theme button (and 't') rolls the theme chord; a click anywhere else plays a single low note.
const SOUND_TARGETS = 'a, button';
document.addEventListener('mouseover', (e) => {
    const el = e.target.closest(SOUND_TARGETS);
    if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return;
    playHoverSound();
});
function playThemeSoundForCurrent() {
    // read the theme after the page's own handler has switched it
    setTimeout(() => {
        const light = document.body.classList.contains('theme-light') || document.body.classList.contains('theme-pure-white');
        playThemeSound(!light);
    }, 0);
}
document.addEventListener('click', (e) => {
    if (e.target.closest('#theme-toggle-btn')) { initAudio(); playThemeSoundForCurrent(); return; }
    if (e.target.closest(SOUND_TARGETS)) { playClickSound(); return; }
    playGroundSound();
});
document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea, [contenteditable]')) return;
    if (e.key === 't' || e.key === 'T') playThemeSoundForCurrent();
});
