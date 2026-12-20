'use strict';

// Measure the dares before sizing the paper. Long entries continue onto the
// next line, even when a personalised word has no spaces.
function wrapDare(context, text, width) {
    const lines = [];
    for (const paragraph of text.trim().split(/\r?\n/)) {
        let line = '';
        for (const word of paragraph.trim().split(/\s+/)) {
            const next = line ? line + ' ' + word : word;
            if (context.measureText(next).width <= width) {
                line = next;
                continue;
            }
            if (line) lines.push(line);
            line = '';
            for (const letter of word) {
                if (context.measureText(line + letter).width > width) {
                    lines.push(line);
                    line = '';
                }
                line += letter;
            }
        }
        lines.push(line);
    }
    return lines;
}

async function resultImage({ recipient, sender, marks, grade, date, verdict, hugs, dares, graduates }) {
    await Promise.all([document.fonts.ready, graduates.decode().catch(() => {})]);

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const title = 'Boyfriend Board Exam';
    const ink = '#29364f';
    const blue = '#34558a';
    const berry = '#bf2e56';
    const gold = '#d29a63';
    const bodyFont = '700 40px Nunito, sans-serif';
    ctx.font = bodyFont;
    const entries = dares.map(dare => wrapDare(ctx, dare.replace(/\s+/g, ' '), 792));
    const rowHeight = lines => lines.length * 50 + 36;
    const listTop = 724;
    const footer = listTop + (entries.length
        ? entries.reduce((sum, lines) => sum + rowHeight(lines), 0)
        : 164);
    const height = footer + 233;
    // Keep even a 20-question card within a phone-sized canvas budget.
    const scale = Math.min(1, 4096 / height);
    canvas.width = Math.round(1080 * scale);
    canvas.height = Math.round(height * scale);
    ctx.scale(scale, scale);

    function text(value, x, y, font, color = ink, width = 880, align = 'center') {
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.fillText(value, x, y, width);
    }

    // Use the spare line above a long name instead of squeezing it into one.
    function writeName(value, x, baseline, width, size, lineHeight) {
        const font = px => '700 ' + px + 'px Caveat, cursive';
        ctx.font = font(size);
        if (ctx.measureText(value).width <= width * 1.25) {
            text(value, x, baseline, ctx.font, ink, width);
            return;
        }
        const chars = typeof Intl.Segmenter === 'function'
            ? Array.from(new Intl.Segmenter().segment(value), part => part.segment)
            : Array.from(value);
        let split = Math.ceil(chars.length / 2);
        const middle = split;
        for (let i = 1; i < chars.length; i++) {
            if (chars[i] === ' ' && Math.abs(i - middle) <= chars.length / 5 &&
                (chars[split] !== ' ' || Math.abs(i - middle) < Math.abs(split - middle))) split = i;
        }
        text(chars.slice(0, split).join('').trim(), x, baseline - lineHeight, font(lineHeight), ink, width);
        text(chars.slice(split).join('').trim(), x, baseline, font(lineHeight), ink, width);
    }

    function rule(y, color, start = 102, end = 978) {
        ctx.fillStyle = color;
        ctx.fillRect(start, y, end - start, 2);
    }

    function circle(x, y, radius, color, stroke = 0) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        if (stroke) {
            ctx.lineWidth = stroke;
            ctx.strokeStyle = color;
            ctx.stroke();
        } else {
            ctx.fillStyle = color;
            ctx.fill();
        }
    }

    // Blue graph paper and the same double gold frame as the certificate.
    ctx.fillStyle = '#e0ebfa';
    ctx.fillRect(0, 0, 1080, height);
    ctx.fillStyle = '#ffffff85';
    for (let i = 0; i < height; i += 54) {
        ctx.fillRect(0, i, 1080, 2);
        ctx.fillRect(i, 0, 2, height);
    }
    ctx.fillStyle = '#fffaf2';
    ctx.fillRect(32, 32, 1016, height - 64);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 4;
    ctx.strokeRect(51, 51, 978, height - 102);
    ctx.lineWidth = 2;
    ctx.strokeRect(63, 63, 954, height - 126);
    for (const x of [63, 1017]) {
        for (const y of [63, height - 63]) text('♥', x, y + 14, '42px sans-serif', berry);
    }

    text(title, 540, 181, '800 76px Fraunces, serif', blue);
    writeName(recipient, 540, 313, 856, 130, 62);
    if (graduates.naturalWidth) {
        const height = 278 * graduates.naturalHeight / graduates.naturalWidth;
        ctx.drawImage(graduates, 401, 470 - height / 2, 278, height);
    } else text('♥', 540, 535, '188px sans-serif', berry);
    text(marks, 235, 495, '800 106px Fraunces, serif', ink, 253);
    text('M A R K S', 235, 549, '900 30px Nunito, sans-serif', '#89594c');

    ctx.save();
    ctx.translate(844, 473);
    ctx.rotate(-.15);
    circle(0, 0, 112, berry, 3);
    ctx.setLineDash([12, 8]);
    circle(0, 0, 100, berry, 5);
    text(grade, 0, 19, '800 102px Fraunces, serif', berry, 156);
    text('G R A D E', 0, 61, '900 23px Nunito, sans-serif', berry);
    ctx.restore();

    text(hugs + ' earned  ·  ' + countText(dares.length, 'dare'), 540, 681,
        '800 53px Fraunces, serif', blue);
    rule(listTop, '#e9b799');
    let y = listTop;
    entries.forEach((lines, i) => {
        if (i) rule(y, '#dbe3f1', 182);
        circle(131, y + 46, 29, '#e0ebfa');
        text(i + 1, 131, y + 58, '900 33px Nunito, sans-serif', blue);
        lines.forEach((line, index) => text(line, 182, y + 60 + index * 50, bodyFont, ink, 792, 'left'));
        y += rowHeight(lines);
    });
    if (!entries.length) text(verdict, 540, listTop + 99, '700 51px Caveat, cursive');

    rule(footer, '#e9b799');
    writeName(sender, 312, footer + 88, 366, 64, 38);
    text(date, 768, footer + 88, '700 58px Caveat, cursive', ink, 366);
    for (const x of [312, 768]) rule(footer + 107, gold, x - 182, x + 182);
    text('EXAMINER', 312, footer + 148, '900 28px Nunito, sans-serif', '#89594c');
    text('DATE', 768, footer + 148, '900 28px Nunito, sans-serif', '#89594c');

    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Unable to encode the result image.');
    return new File([blob], title + '.png', { type: 'image/png' });
}
