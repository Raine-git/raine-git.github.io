(async function () {
    if (window.articlePageReady) await window.articlePageReady;
    const body = document.getElementById('post-body');
    if (!body)
        return;
    const bar = document.getElementById('read-progress');
    function progress() {
        const r = body.getBoundingClientRect(), total = r.height - innerHeight * 0.6;
        const p = total <= 0 ? (r.top < 0 ? 1 : 0) : Math.min(1, Math.max(0, -r.top / total));
        bar.style.width = (p * 100).toFixed(1) + '%';
    }
    addEventListener('scroll', progress, { passive: true });
    addEventListener('resize', progress);
    progress();
    const heads = [...body.querySelectorAll('h2, h3')];
    if (heads.length >= 3) {
        const seen = {};
        document.getElementById('toc-list').innerHTML = heads.map(h => {
            if (!h.id)
                h.id = 'section';
            seen[h.id] = (seen[h.id] || 0) + 1;
            if (seen[h.id] > 1)
                h.id += '-' + seen[h.id];
            return `<li class="${h.tagName === 'H3' ? 'pl-4' : ''}"><a href="#${h.id}" class="text-md-primary hover:underline">${h.textContent.replace(/[<>&]/g, '')}</a></li>`;
        }).join('');
        document.getElementById('toc').classList.remove('hidden');
    }
    body.querySelectorAll('pre').forEach(pre => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'copy-code';
        b.textContent = 'Copy';
        b.addEventListener('click', () => navigator.clipboard.writeText(pre.innerText.replace(/Copy$/, '').trimEnd()).then(() => {
            b.textContent = 'Copied';
            setTimeout(() => b.textContent = 'Copy', 1500);
        }));
        pre.appendChild(b);
    });
    const link = document.getElementById('copy-link');
    if (link)
        link.addEventListener('click', () => navigator.clipboard.writeText(location.href.split('#')[0]).then(() => {
            const s = link.querySelector('span:last-child');
            s.textContent = 'Copied';
            setTimeout(() => s.textContent = 'Copy link', 1500);
        }));
})();
