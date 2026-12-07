document.addEventListener('DOMContentLoaded', () => {
    const audio = document.getElementById('ambient_audio');
    const button = document.getElementById('ambient_toggle');

    function update() {
        const playing = !audio.paused;
        button.textContent = playing ? tr('❚❚ Pause', '❚❚ Pause') : tr('▶ Lecture', '▶ Play');
        button.setAttribute('aria-pressed', String(playing));
        button.setAttribute('aria-label', playing
            ? tr("Mettre la musique d'ambiance en pause", 'Pause the background music')
            : tr("Lire la musique d'ambiance", 'Play the background music'));
    }

    button.addEventListener('click', async () => {
        if (!audio.paused) {
            audio.pause();
            return;
        }
        try {
            await audio.play();
        } catch (error) {
            console.warn('Lecture audio impossible :', error);
        }
        update();
    });
    audio.addEventListener('play', update);
    audio.addEventListener('pause', update);
    document.getElementById('language_toggle').addEventListener('click', update);
    update();
});
