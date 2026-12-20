// Every page has three fixed poses. Only the page number and the outcome
// choose the art, so a sender can change any question, choice or dare.
function scenePath(index, pose) {
    return `assets/exam/${index + 1}-${pose}.webp`;
}

const examScenes = [
    {
        question: 'The kitten pauses, pencil in paw, as the examiner looks on.',
        hug: 'The kittens give each other a high five.',
        dare: 'The examiner winks and presents a surprise dare card.'
    },
    {
        question: 'The kitten rests a paw on her cheek under a pink question mark.',
        hug: 'The examiner gives her a kiss on the cheek.',
        dare: 'She peeks shyly over her dare card.'
    },
    {
        question: 'The examiner guards a sealed envelope as the kitten sneaks a look.',
        hug: 'She gets a gold star and a squeeze.',
        dare: 'The examiner adjusts his glasses and holds out a dare.'
    },
    {
        question: 'She props her chin on her paws over an open notebook.',
        hug: 'Both kittens jump for joy.',
        dare: 'She topples backwards, laughing, with the dare on her tummy.'
    },
    {
        question: 'The examiner peers at his notes through a magnifying glass.',
        hug: 'He applauds as she shows off her heart medal.',
        dare: 'He sneaks up behind her with a dare card.'
    },
    {
        question: 'The kittens press their heads together as if reading each other’s minds.',
        hug: 'They squeeze a big pink heart together.',
        dare: 'She covers one eye with a paw and grins.'
    },
    {
        question: 'She concentrates hard, tongue out, pencil at the ready.',
        hug: 'She holds up a green tick as the examiner hugs her.',
        dare: 'A dare pops out of their pink envelope.'
    },
    {
        question: 'The kittens raise their paws, ready for the question.',
        hug: 'The kittens beam as she wears a tiny golden crown.',
        dare: 'She salutes, ready for her dare.'
    },
    {
        question: 'She studies a notepad through a magnifying glass.',
        hug: 'She cheers as he presents a little gold trophy.',
        dare: 'He grins over the top of the dare card.'
    },
    {
        question: 'The kittens peek over a pink book together.',
        hug: 'She gently squishes his cheek.',
        dare: 'A little thundercloud appears as she reads her dare.'
    },
    {
        question: 'He covers his eyes while she writes her answer.',
        hug: 'She leaps into his arms.',
        dare: 'They stare at each other in surprise over the dare card.'
    },
    {
        question: 'She balances a pencil on her nose while she thinks.',
        hug: 'He stamps a heart on her paper and she winks.',
        dare: 'She examines her dare through a magnifying glass.'
    },
    {
        question: 'The examiner has his heart stamp ready.',
        hug: 'The kittens cuddle behind a giant gold star.',
        dare: 'He stamps the dare card.'
    },
    {
        question: 'She whispers into the examiner’s ear.',
        hug: 'The kittens touch noses and hold paws.',
        dare: 'She hides her smile behind both paws.'
    },
    {
        question: 'Surrounded by crumpled drafts, she scratches her head.',
        hug: 'They clap paws together with a laugh.',
        dare: 'She squeals as he pulls a dare out of a pink box.'
    },
    {
        question: 'The kittens hold a giant pencil between them.',
        hug: 'She beams through a heart-shaped frame.',
        dare: 'She balances the dare on her head in disbelief.'
    },
    {
        question: 'She raises a paw as a light bulb comes on beside her.',
        hug: 'A pink bow ties the kittens together in a hug.',
        dare: 'She blushes over the dare while he stifles a giggle.'
    },
    {
        question: 'The examiner holds up two cards with matching hearts.',
        hug: 'She proudly displays a gold star on her paper.',
        dare: 'She flops down beside her dare card with a pout.'
    },
    {
        question: 'She squeezes her eyes shut, her thoughts in a tangle.',
        hug: 'She surprises the examiner with a kiss on the cheek.',
        dare: 'The examiner wears a little crown as he hands out a dare.'
    },
    {
        question: 'The kittens wait eagerly with a rolled-up exam paper.',
        hug: 'The kittens cheer under a shower of stars.',
        dare: 'She raises a determined paw as he cheers her on.'
    }
];
