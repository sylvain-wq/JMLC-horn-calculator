document.addEventListener('DOMContentLoaded', () => {
    const audio = document.getElementById('ambient_audio');
    const button = document.getElementById('ambient_toggle');
    const volume = document.getElementById('ambient_volume');
    const volumeValue = document.getElementById('ambient_volume_value');

    function updateVolume() {
        volume.value = String(Math.round(audio.volume * 100));
        volumeValue.value = `${volume.value} %`;
    }

    volume.addEventListener('input', () => {
        if (!volume.reportValidity()) return;
        audio.volume = volume.valueAsNumber / 100;
        updateVolume();
    });
    audio.addEventListener('volumechange', updateVolume);
    updateVolume();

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
