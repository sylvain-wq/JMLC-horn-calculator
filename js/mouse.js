document.addEventListener('DOMContentLoaded', () => {
    const template = document.getElementById('mouse_template');
    const targets = document.querySelectorAll(
        '.configurator > h2, .visualizer > h2, #config_form legend, .calculated-params > summary'
    );
    const spots = [...targets].map(target => {
        const spot = document.createElement('span');
        const mouse = document.createElement('button');
        const bubble = document.createElement('span');
        spot.className = 'mouse-spot';
        mouse.className = 'mouse-button';
        mouse.type = 'button';
        mouse.appendChild(template.content.firstElementChild.cloneNode(true));
        bubble.className = 'mouse-bubble';
        bubble.setAttribute('role', 'status');
        bubble.hidden = true;
        spot.appendChild(mouse);
        spot.appendChild(bubble);
        target.appendChild(spot);
        return { spot, mouse, bubble };
    });
    let previous = null;
    let hideTimer = null;
    let waitingForBlur = false;

    function translate() {
        for (const { mouse, bubble } of spots) {
            mouse.setAttribute('aria-label', tr('Petite souris verte', 'Little green mouse'));
            if (!bubble.hidden) bubble.textContent = tr("Tu m'as trouvé !", 'You found me!');
        }
    }

    function schedule() {
        setTimeout(appear, 15000 + Math.random() * 25000);
    }

    function hide(entry) {
        entry.spot.classList.remove('visible');
        entry.bubble.hidden = true;
        entry.bubble.textContent = '';
        waitingForBlur = false;
        schedule();
    }

    function hideWhenReady(entry) {
        if (document.activeElement === entry.mouse) {
            waitingForBlur = true;
        } else {
            hide(entry);
        }
    }

    for (const entry of spots) {
        entry.mouse.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            entry.bubble.hidden = false;
            translate();
            waitingForBlur = false;
            clearTimeout(hideTimer);
            hideTimer = setTimeout(() => hideWhenReady(entry), 6000);
        });
        entry.mouse.addEventListener('keydown', event => event.stopPropagation());
        entry.mouse.addEventListener('blur', () => {
            if (waitingForBlur) hide(entry);
        });
    }

    function appear() {
        const visible = spots.filter(({ spot }) => {
            const box = spot.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && box.top >= 0 && box.bottom <= window.innerHeight &&
                box.left >= 0 && box.right <= window.innerWidth;
        });
        if (document.hidden || !visible.length) {
            schedule();
            return;
        }
        const candidates = visible.length > 1 ? visible.filter(entry => entry !== previous) : visible;
        const entry = candidates[Math.floor(Math.random() * candidates.length)];
        previous = entry;
        entry.spot.classList.add('visible');
        hideTimer = setTimeout(() => hideWhenReady(entry), 6000);
    }

    document.getElementById('language_toggle').addEventListener('click', translate);
    translate();
    schedule();
});
