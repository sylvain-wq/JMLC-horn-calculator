document.addEventListener('DOMContentLoaded', () => {
    const open = document.getElementById('guide_open');
    const panel = document.getElementById('guide_panel');
    const arrow = document.getElementById('guide_arrow');
    const line = document.getElementById('guide_line');
    const steps = [...panel.querySelectorAll('.guide-step')];
    const previous = document.getElementById('guide_previous');
    const next = document.getElementById('guide_next');
    const close = document.getElementById('guide_close');
    const targets = [
        document.querySelector('.configurator h2'),
        document.getElementById('wall_thickness'),
        document.querySelector('.visualizer .tabs'),
        null
    ];
    let index = 0;
    let target = null;

    function updateArrow() {
        if (panel.hidden || !target) {
            arrow.hidden = true;
            return;
        }
        const box = target.getBoundingClientRect();
        const card = panel.getBoundingClientRect();
        if (box.bottom <= 0 || box.top >= window.innerHeight ||
            box.right <= 0 || box.left >= window.innerWidth) {
            arrow.hidden = true;
            return;
        }
        const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
        line.setAttribute('x1', clamp(box.left + box.width / 2, card.left + 15, card.right - 15));
        line.setAttribute('y1', card.top);
        line.setAttribute('x2', clamp(box.left + box.width / 2, 8, window.innerWidth - 8));
        line.setAttribute('y2', clamp(box.top + box.height / 2, 8, window.innerHeight - 8));
        arrow.hidden = false;
    }

    function showStep() {
        target?.classList.remove('guide-target');
        target = targets[index];
        steps.forEach((step, i) => { step.hidden = i !== index; });
        previous.disabled = index === 0;
        document.getElementById('guide_next_label').hidden = index === steps.length - 1;
        document.getElementById('guide_finish_label').hidden = index !== steps.length - 1;
        if (target) {
            target.classList.add('guide-target');
            target.scrollIntoView({ block: 'center', inline: 'nearest' });
        }
        updateArrow();
        requestAnimationFrame(updateArrow);
    }

    function closeGuide() {
        target?.classList.remove('guide-target');
        target = null;
        panel.hidden = true;
        arrow.hidden = true;
        open.setAttribute('aria-expanded', 'false');
        open.focus();
    }

    open.addEventListener('click', () => {
        if (!panel.hidden) {
            closeGuide();
            return;
        }
        index = 0;
        panel.hidden = false;
        open.setAttribute('aria-expanded', 'true');
        showStep();
        next.focus({ preventScroll: true });
    });
    previous.addEventListener('click', () => {
        if (index > 0) {
            index--;
            showStep();
        }
    });
    next.addEventListener('click', () => {
        if (index === steps.length - 1) closeGuide();
        else {
            index++;
            showStep();
        }
    });
    close.addEventListener('click', closeGuide);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !panel.hidden) {
            event.preventDefault();
            closeGuide();
        }
    });
    window.addEventListener('scroll', updateArrow, true);
    window.addEventListener('resize', updateArrow);
});
