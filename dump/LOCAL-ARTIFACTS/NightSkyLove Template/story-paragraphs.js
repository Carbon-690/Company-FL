const wordsPerParagraph = 64;
const breakWindow = 30;
const minParagraphWords = 28;
const maxParagraphWords = 108;

const storyTransition = /^(?:later|eventually|after that|from then on|looking back|in the end|the (?:next|following) (?:day|morning|night|week|month|year)|(?:days|weeks|months|years) later)\b/iu;
const continuation = /^(?:and|because|which|for example|in other words|that['’]s why)\b/iu;

function sentenceStarts(paragraph) {
    if (typeof Intl.Segmenter === 'function') {
        const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' });
        return new Set(Array.from(segmenter.segment(paragraph), ({ index }) => index));
    }

    const endings = paragraph.matchAll(/[.!?…।！？。]["'”’»)]*\s+/gu);
    return new Set(Array.from(endings, match => match.index + match[0].length));
}

function breakPenalty(paragraph, words, starts, end) {
    if (end === words.length) return 0;

    const offset = words[end].index;
    const previousWord = words[end - 1];
    const gap = paragraph.slice(previousWord.index + previousWord[0].length, offset);
    if (gap.includes('\n')) return -5;

    if (starts.has(offset)) {
        const next = paragraph.slice(offset, offset + 40).replace(/^["'“‘(]+/u, '');
        if (storyTransition.test(next)) return -4;
        if (continuation.test(next)) return 5;
        return 0;
    }

    if (/[;:—；：]["'”’»)]*$/u.test(previousWord[0])) return 10;
    if (/[,，]["'”’»)]*$/u.test(previousWord[0])) return 15;
    return 24;
}

function chooseBreaks(paragraph, words, paragraphCount) {
    const starts = sentenceStarts(paragraph);
    const targetSize = words.length / paragraphCount;
    let paths = [{ end: 0, cost: 0, previous: null }];

    // Keep the best path to each possible break so an early choice accounts for the later paragraphs.
    for (let section = 1; section <= paragraphCount; section++) {
        const targetEnd = Math.round(section * targetSize);
        const isLast = section === paragraphCount;
        const firstEnd = isLast ? words.length : targetEnd - breakWindow;
        const lastEnd = isLast ? words.length : targetEnd + breakWindow;
        const nextPaths = [];

        for (let end = firstEnd; end <= lastEnd; end++) {
            const penalty = breakPenalty(paragraph, words, starts, end);
            let bestCost = Infinity;
            let bestPrevious = null;
            for (const previous of paths) {
                const length = end - previous.end;
                if (length < minParagraphWords || length > maxParagraphWords) continue;
                const cost = previous.cost + penalty + ((length - targetSize) / 8) ** 2;
                if (cost < bestCost) {
                    bestCost = cost;
                    bestPrevious = previous;
                }
            }
            if (bestPrevious) nextPaths.push({ end, cost: bestCost, previous: bestPrevious });
        }
        paths = nextPaths;
    }

    const result = [];
    for (let path = paths[0]; path.previous; path = path.previous) {
        const startOffset = words[path.previous.end].index;
        const endOffset = words[path.end]?.index;
        result.push(paragraph.slice(startOffset, endOffset).trimEnd());
    }
    return result.reverse();
}

export function formatStoryParagraphs(story) {
    const paragraphs = story.trim().split(/\n\s*\n/u).map(paragraph => paragraph.trim()).filter(Boolean);
    if (paragraphs.length !== 1) return paragraphs;

    const [paragraph] = paragraphs;
    const words = Array.from(paragraph.matchAll(/\S+/gu));
    const paragraphCount = Math.round(words.length / wordsPerParagraph);
    return paragraphCount < 2 ? paragraphs : chooseBreaks(paragraph, words, paragraphCount);
}
