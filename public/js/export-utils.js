window.ExportUtils = (function () {
    const enc = new TextEncoder();
    const ascii = s => enc.encode(s);
    const concat = parts => {
        const n = parts.reduce((a, b) => a + b.length, 0), out = new Uint8Array(n);
        let o = 0;
        for (const p of parts) {
            out.set(p, o);
            o += p.length;
        }
        return out;
    };
    function downloadBlob(blob, name) {
        const u = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = u;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 1000);
    }
    function downloadText(text, name, type = 'text/plain;charset=utf-8') {
        downloadBlob(new Blob([text], { type }), name);
    }
    function canvasImage(canvas, mime, name, quality) {
        mime = mime || 'image/png';
        quality = quality == null ? .94 : quality;
        function fallback() {
            try {
                const data = canvas.toDataURL(mime, quality), bin = atob(data.split(',')[1]), out = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i++)
                    out[i] = bin.charCodeAt(i);
                downloadBlob(new Blob([out], { type: mime }), name);
            }
            catch (e) {
                console.error(e);
            }
        }
        if (typeof canvas.toBlob === 'function')
            canvas.toBlob(function (b) {
                if (b)
                    downloadBlob(b, name);
                else
                    fallback();
            }, mime, quality);
        else
            fallback();
    }
    function canvasPng(canvas, name) {
        canvasImage(canvas, 'image/png', name);
    }
    function jpegBytes(canvas, quality) {
        const data = atob(canvas.toDataURL('image/jpeg', quality || .94).split(',')[1]), out = new Uint8Array(data.length);
        for (let i = 0; i < data.length; i++)
            out[i] = data.charCodeAt(i);
        return out;
    }
    function canvasPdf(canvas, name, paper) {
        const pageW = paper ? paper.width * 72 / 25.4 : 595.28;
        const pageH = paper ? paper.height * 72 / 25.4 : 841.89;
        const drawW = paper ? pageW * paper.fraction : pageW - 72;
        const margin = (pageW - drawW) / 2;
        const drawH = paper ? pageH : pageH - 72;
        const slicePx = Math.max(1, Math.floor(canvas.width * drawH / drawW)), pages = Math.max(1, Math.ceil(canvas.height / slicePx));
        const objs = [], pageIds = [], imageIds = [], contentIds = [];
        for (let i = 0; i < pages; i++) {
            pageIds.push(3 + i);
            imageIds.push(3 + pages + i);
            contentIds.push(3 + pages * 2 + i);
        }
        objs[1] = ascii('<< /Type /Catalog /Pages 2 0 R >>');
        objs[2] = ascii(`<< /Type /Pages /Kids [${pageIds.map(id => id + ' 0 R').join(' ')}] /Count ${pages} >>`);
        for (let i = 0; i < pages; i++) {
            const y0 = i * slicePx, hpx = Math.min(slicePx, canvas.height - y0), slice = document.createElement('canvas');
            slice.width = canvas.width;
            slice.height = hpx;
            const ctx = slice.getContext('2d');
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, slice.width, slice.height);
            ctx.drawImage(canvas, 0, y0, canvas.width, hpx, 0, 0, canvas.width, hpx);
            const jpg = jpegBytes(slice, .94), hpt = drawW * (hpx / canvas.width);
            const x = paper ? (pageW - drawW) * (paper.horizontal ?? .5) : margin;
            const y = paper ? (pageH - hpt) * (1 - (paper.vertical ?? .5)) : pageH - margin - hpt;
            objs[pageIds[i]] = ascii(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im${i} ${imageIds[i]} 0 R >> >> /Contents ${contentIds[i]} 0 R >>`);
            objs[imageIds[i]] = concat([ascii(`<< /Type /XObject /Subtype /Image /Width ${slice.width} /Height ${slice.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`), jpg, ascii('\nendstream')]);
            const content = ascii(`q\n${drawW.toFixed(2)} 0 0 ${hpt.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm\n/Im${i} Do\nQ`);
            objs[contentIds[i]] = concat([ascii(`<< /Length ${content.length} >>\nstream\n`), content, ascii('\nendstream')]);
        }
        const total = 2 + pages * 3, parts = [ascii('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')], offsets = [0];
        let length = parts[0].length;
        for (let i = 1; i <= total; i++) {
            offsets[i] = length;
            const o = concat([ascii(`${i} 0 obj\n`), objs[i], ascii('\nendobj\n')]);
            parts.push(o);
            length += o.length;
        }
        const xref = length;
        let xs = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
        for (let i = 1; i <= total; i++)
            xs += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
        parts.push(ascii(xs + `trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`));
        downloadBlob(new Blob([concat(parts)], { type: 'application/pdf' }), name);
    }
    return { downloadBlob, downloadText, canvasImage, canvasPng, canvasPdf };
})();
