'use strict';

// The artwork follows the exam, so every sender can use their own words.
function examIllustration(index, pose) {
    return {
        src: `assets/exam/${index + 1}-${pose}.webp`,
        alt: examScenes[index][pose]
    };
}

const examScenes = [
    {
        question: 'The orange kitten pauses with his pencil as the examiner watches through her glasses.',
        hug: 'The kittens hug under a little red heart.',
        dare: 'He gasps as she winks and offers him a dare card.'
    },
    {
        question: 'He rests his chin on one paw under a question mark.',
        hug: 'She gives him a kiss on the cheek.',
        dare: 'He peeks over his dare card with wide eyes.'
    },
    {
        question: 'He tries to peek at the examiner’s notepad.',
        hug: 'They high-five beneath a gold star.',
        dare: 'He flops back laughing with the dare on his tummy.'
    },
    {
        question: 'He props his chin on his paws over an open book.',
        hug: 'She pins a gold star on his chest.',
        dare: 'He inspects his dare through a magnifying glass as she giggles.'
    },
    {
        question: 'He balances a pencil on his nose.',
        hug: 'He jumps for joy while she applauds.',
        dare: 'He jumps back as she pulls a dare from a pink box.'
    },
    {
        question: 'He squints in concentration as she watches with her notepad.',
        hug: 'They squeeze a big red heart together.',
        dare: 'He salutes with his dare card in one paw.'
    },
    {
        question: 'He concentrates on his paper, tongue sticking out.',
        hug: 'He cheers as she holds up a green tick.',
        dare: 'He covers his eyes as she shows him the dare.'
    },
    {
        question: 'He raises a paw while she waits with her notepad.',
        hug: 'She crowns him and he grins.',
        dare: 'He looks up at the dare balanced on his head.'
    },
    {
        question: 'He studies his paper through a magnifying glass.',
        hug: 'She presents him with a gold trophy.',
        dare: 'She pulls a dare from behind his ear.'
    },
    {
        question: 'They peek over a blue exam booklet together.',
        hug: 'She sticks a little red heart on his forehead.',
        dare: 'He pops out of a blue envelope with his dare card.'
    },
    {
        question: 'He clutches his paper as she peeks through her paws.',
        hug: 'He leaps into her arms.',
        dare: 'Both kittens stare at the dare in surprise.'
    },
    {
        question: 'He squeezes his eyes shut, his thoughts in a tangle.',
        hug: 'She stamps a red heart on his paper and he winks.',
        dare: 'He taps the dare card with a mischievous smile.'
    },
    {
        question: 'He holds his paper up as she gets her stamp ready.',
        hug: 'They cuddle behind a smiling gold star.',
        dare: 'He covers his mouth as she stamps his dare card.'
    },
    {
        question: 'He whispers into the examiner’s ear.',
        hug: 'They touch noses and hold paws.',
        dare: 'He grins nervously over his dare card.'
    },
    {
        question: 'He scratches his head amid crumpled drafts.',
        hug: 'They clap paws together.',
        dare: 'He pulls a dare from a blue envelope as she laughs.'
    },
    {
        question: 'They hold a giant yellow pencil between them.',
        hug: 'She frames his smiling face in a red heart.',
        dare: 'He covers one eye and giggles as he holds up his dare.'
    },
    {
        question: 'He raises a paw as a light bulb comes on beside him.',
        hug: 'A pink ribbon ties them together in a hug.',
        dare: 'He blushes at his dare while she stifles a giggle.'
    },
    {
        question: 'He puzzles over two matching cards she holds up.',
        hug: 'She hugs him as he shows off a gold star on his paper.',
        dare: 'He flops face down beside his dare card.'
    },
    {
        question: 'He wears his open notebook like a hat.',
        hug: 'He surprises her with a kiss on the cheek.',
        dare: 'He reaches out to accept his dare from her.'
    },
    {
        question: 'He hands in his rolled-up paper with a grin.',
        hug: 'The kittens cheer beneath a shower of stars.',
        dare: 'He raises his paw, ready for the dare, as she cheers him on.'
    }
];
