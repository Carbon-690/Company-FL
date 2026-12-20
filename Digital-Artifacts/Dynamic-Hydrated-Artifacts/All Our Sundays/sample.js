// Sample copy. All picture numbers below start at 1 and follow the order of the chapters.
window.storySample = {
  music: 'assets/waltz.mp3',
  recipient: 'Aditi',
  sender: 'Arnav',
  title: ['All Our', 'Sundays'],
  coverPhoto: 4,
  loosePrints: [12, 22],
  dedication: 'We met for a quick coffee.\n\nThree hours later, I still wanted five more minutes with you.',
  chapters: [
    {
      name: 'You and me',
      date: '',
      // Each row is [image, handwritten caption, description for screen readers].
      photos: [
        ['assets/photos/cafe-0.webp', 'I got here twenty minutes early.', 'A bicycle outside a café with green doors'],
        ['assets/photos/cafe-1.webp', 'We talked until our coffee went cold.', 'A white flower between two cups of coffee'],
        ['assets/photos/cafe-2.webp', 'I still love that laugh.', 'Aditi laughing across the café table'],
        ['assets/photos/cafe-3.webp', 'Our first selfie. My favourite one.', 'Both of us laughing with our cheeks together'],
        ['assets/photos/cafe-5.webp', 'We went in to buy just one book.', 'The two of us looking at a book in a bookshop'],
        ['assets/photos/cafe-4.webp', 'I had an umbrella in my bag too.', 'The two of us sharing a red umbrella in the rain']
      ]
    },
    {
      name: 'Reasons to smile',
      date: '',
      photos: [
        ['assets/photos/trip-0.webp', 'I saved you the window seat.', 'Aditi looking out of a train window'],
        ['assets/photos/trip-1.webp', 'You gave directions. We got lost.', 'The two of us on a blue scooter under palm trees'],
        ['assets/photos/trip-2.webp', 'We ran so fast to save our slippers.', 'Two pairs of slippers close to the waves'],
        ['assets/photos/trip-4.webp', 'We took the same photo of each other.', 'Arnav holding a camera on the beach'],
        ['assets/photos/trip-5.webp', 'You fell asleep on my shoulder.', 'The two of us sitting by the sea under fairy lights'],
        ['assets/photos/trip-3.webp', 'Neither of us wanted to go back.', 'The two of us walking hand in hand at sunset']
      ]
    },
    {
      name: 'Days I’d live again',
      date: '',
      photos: [
        ['assets/photos/hills-0.webp', 'You played the same song all the way.', 'A blue car on a road through the hills'],
        ['assets/photos/hills-1.webp', 'You said my chai tasted better.', 'Two glasses of hot chai overlooking the hills'],
        ['assets/photos/hills-2.webp', 'Remember the flower on our first date?', 'Aditi holding a bunch of white flowers'],
        ['assets/photos/hills-3.webp', 'We sat here without saying a word.', 'The two of us sitting together by a lake'],
        ['assets/photos/hills-4.webp', 'Your nose was so cold!', 'Our noses touching as we smile in the sun'],
        ['assets/photos/hills-5.webp', 'We stayed up talking till 2 am.', 'A small wooden house with lights on among the trees']
      ]
    },
    {
      name: 'What I love about us',
      date: '',
      photos: [
        ['assets/photos/home-0.webp', 'We forgot the time again.', 'The two of us sitting on the floor by a sunny window'],
        ['assets/photos/home-1.webp', 'I said, “I know how to make these.”', 'Arnav making pancakes in the kitchen'],
        ['assets/photos/home-2.webp', 'We ordered breakfast.', 'A stack of burnt pancakes'],
        ['assets/photos/home-3.webp', 'Our song came on while we waited.', 'Aditi dancing with me in the kitchen'],
        ['assets/photos/home-4.webp', 'You took ten photos. I kept them all.', 'The two of us on a balcony lit up for Diwali'],
        ['assets/photos/home-5.webp', 'Look what I found in my book.', 'A small white flower pressed between two pages'],
        ['assets/photos/home-6.webp', 'You asked where to put it.', 'Aditi holding a white daisy over one eye and laughing'],
        ['assets/photos/home-7.webp', 'I said, “Right here.”', 'Arnav kissing Aditi on the forehead with the daisy tucked behind her ear']
      ]
    }
  ],
  signoff: 'Love,',
  ending: 'Can I have five more minutes with you?',
  invite: {
    title: 'A coffee date',
    when: 'This Sunday at 10 am',
    where: 'The café from our first date',
    note: 'I’ve kept the whole day free.',
    photo: 2
  },
  sound: true,
  playSeconds: 6
};

// The Store demo and editor use public examples. An authorised frame always gets
// a complete object from storyConfig, never a merge with this fictional story.
window.ALBUM = window.frameElement?.storyData || window.storySample;
{
  const sample = window.storySample;
  const prints = sample.chapters.flatMap(chapter => chapter.photos);
  // The first upload becomes the cover, so show the sample portrait first.
  prints.unshift(...prints.splice(sample.coverPhoto - 1, 1));
  window.storyFields = {
    recipient: sample.recipient,
    sender: sample.sender,
    message: sample.dedication,
    photos: prints.slice(0, 12).map(row => row[0]),
    captions: prints.slice(0, 12).map(row => row[1]),
    dates: ['Our first Sunday', 'A day away', 'Last summer', 'Home'],
    ending: sample.ending,
    sign: sample.signoff,
    invite_title: sample.invite.title,
    invite_when: sample.invite.when,
    invite_where: sample.invite.where,
    invite_note: sample.invite.note,
    music: [],
  };
}
