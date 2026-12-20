// Sample details. Use local calendar dates (YYYY-MM-DD). Leave dates empty
// for the sample counters. The story runs locally. No messages are sent.
window.gift = window.frameElement?.milesGift || {
  heading: 'I Miss You',
  to: 'Riya',
  from: 'Aarav',
  distanceKm: 1150,
  togetherSince: '',
  meetingOn: '',
  sampleDaysTogether: 1762,
  sampleDaysToGo: 46,
  opening: 'Every day feels a little too long without you.',
  // Optionally set photo to a relative file path, e.g. 'assets/date.jpg'.
  memories: [
    { scene: 'date', title: 'Our first date', photo: '', note: 'You were so nervous you ordered for both of us. I’ve loved you since.' },
    { scene: 'car', title: 'Late-night drives', photo: '', note: 'Windows down, our song on repeat, your hand in mine.' },
    { scene: 'goodbye', title: 'The airport goodbye', photo: '', note: 'Hardest hug of my life. Worth every mile since.' },
    { scene: 'last', title: 'Our last meet', photo: '', note: 'Ten days that felt like ten minutes.' }
  ],
  // Optional local train ticket, e.g. 'assets/ticket.pdf' or 'assets/ticket.jpg'.
  // Leave blank to use the sample ticket with the couple’s names.
  ticket: '',
  hello: ['suno', 'kya kar rahi ho?'],
  // Each reply leads to a list of messages, then another choice or the ticket caption.
  chat: [
    {
      reply: 'tumhari hoodie pehen ke baithi hoon 🤭',
      answer: ['achhaaa', 'ye wohi hoodie hai na jo “mil hi nahi rahi thi” 👀'],
      choices: [
        {
          reply: 'ab toh meri hai sorry 😌',
          answer: ['achha ji 😂', 'aur mujhe wapas chahiye toh?'],
          choices: [
            {
              reply: 'khud aake le jao 😏',
              answer: ['theek hai', 'ab apni baat se palatna mat 😂'],
              caption: 'aa raha hoon ❤️ waise hoodie tum hi rakh lo'
            },
            {
              reply: 'badle mein tumhari black wali chahiye',
              answer: ['aur main kya pehnu 😭', 'chalo done'],
              caption: 'black wali pack kar raha hoon. aur kuch madam? 😂❤️'
            }
          ]
        },
        {
          reply: 'usme abhi bhi tumhara perfume hai 🥹',
          answer: ['tumhe pata hai maine uss din extra lagaya tha?'],
          choices: [
            {
              reply: 'achhaaa jaan ke kiya tha??',
              answer: ['haan 😂', 'aur ek cheez chupayi thi tumse'],
              caption: 'iss baar mujhe bhi rakh lena apne paas ❤️'
            },
            {
              reply: 'ab toh bilkul dhone nahi wali main 😭',
              answer: ['arey dho lo 😂', 'refill ka jugaad ho gaya hai'],
              caption: 'perfume bhi aa raha hai aur main bhi 🤭❤️'
            }
          ]
        }
      ]
    },
    {
      reply: 'bas tumhari yaad aa rahi thi',
      answer: ['call karu baby?'],
      choices: [
        {
          reply: 'aaj call se kaam nahi chalega 🥺',
          answer: ['kya chahiye phir?'],
          choices: [
            {
              reply: 'tum.',
              answer: ['ek sec'],
              caption: 'aa raha hoon meri jaan ❤️'
            },
            {
              reply: 'ek bohot lamba sa hug',
              answer: ['woh “bas 2 min aur” wala? 🥹'],
              caption: 'iss baar tum pehle chhodna. main toh nahi chhod raha ❤️'
            }
          ]
        },
        {
          reply: 'haan par so mat jaana phir se 😭',
          answer: ['yaar ek baar soya tha 😭'],
          choices: [
            {
              reply: 'TEEN baar {from}',
              answer: ['achha sorry madam 😭', 'ek cheez bheju?'],
              caption: 'ab paas baith ke jaga lena mujhe ❤️'
            },
            {
              reply: 'kharraaton ki recording bheju? 😂',
              answer: ['ruko pehle main kuch bhejta hoon'],
              caption: 'ab live concert milega tumhe 😂❤️'
            }
          ]
        }
      ]
    },
    {
      reply: 'momos khaane ka mann kar raha hai 🥲',
      answer: ['apne wale bhaiya ke?'],
      choices: [
        {
          reply: 'haan. kal pooch rahe the “bhaiya nahi aaye?” 🥹',
          answer: ['sach mein??', 'kya bola tumne?'],
          choices: [
            {
              reply: 'bola unki plate bhi mujhe de do 😌',
              answer: ['tumhari nazar bas meri plate pe hai 😂'],
              caption: 'iss baar apni plate khud khaunga 😌❤️'
            },
            {
              reply: 'kya bolti yaar. mujhe khud nahi pata tum kab aaoge',
              answer: ['achha suno', 'agli baar unko ye dikha dena'],
              caption: 'aur unse bolna bhaiya ko extra chutney chahiye ❤️'
            }
          ]
        },
        {
          reply: 'haan par pls order mat kar dena',
          answer: ['kyuuu 😭'],
          choices: [
            {
              reply: 'akele nahi khaane yaar',
              answer: ['toh saath mein khaate hain na'],
              caption: 'aa raha hoon ❤️ station se seedha momos?'
            },
            {
              reply: 'last time mummy ne receive kiya tha 😭',
              answer: ['toh iss baar gate pe tum aana 😂'],
              caption: 'momos leke main khud aa raha hoon ❤️'
            }
          ]
        }
      ]
    },
    {
      reply: 'movie dhoondh rahi hoon 🍿',
      answer: ['woh wali toh nahi dekh li na?', 'jo humne saath dekhne ke liye save ki thi'],
      choices: [
        {
          reply: 'nahi baba tumhara wait kar rahi hoon',
          answer: ['toh movie date pakki? 🤍'],
          choices: [
            {
              reply: 'phir se “3 2 1 play” karna padega? 😭',
              answer: ['nahi 😂', 'iss baar ek hi laptop se kaam chal jayega'],
              caption: 'aur haan, pause ka button tumhare paas ❤️'
            },
            {
              reply: 'haan bas iss baar beech mein call na kate 🥲',
              answer: ['iss baar phone hi silent pe rakh denge'],
              caption: 'tumhare bagal mein baith ke dekhunga na 🥹❤️'
            }
          ]
        },
        {
          reply: 'bas shuru ke 10 min dekhe the 🙈',
          answer: ['achha toh end mein dono mile ya nahi? 👀'],
          choices: [
            {
              reply: 'haan shaadi bhi ho gayi unki… oh 😭',
              answer: ['10 minute mein shaadi bhi ho gayi? 😂'],
              caption: 'ab mere saath dobara dekhna padega madam ❤️'
            },
            {
              reply: 'nice try 😂 mujhe kaise pata hoga',
              answer: ['achha chalo unka pata nahi', 'apna bataun?'],
              caption: 'hum toh mil rahe hain ❤️'
            }
          ]
        }
      ]
    }
  ],
  promises: [
    'A hug that lasts at least 5 minutes',
    'Coffee at our favourite café',
    'Watch the sunset together',
    'Cook (and burn) dinner together',
    'Take 100 selfies, keep all of them'
  ],
  greeting: 'My love,',
  paragraphs: [
    'The distance is hard, but loving you is the easiest thing I’ve ever done. Every call, every text, every “good morning” across time zones reminds me why you’re worth every mile.',
    'Soon there won’t be any kilometres between us, just you and me and a very long hug.',
    'Until then, I’m sending all my love your way. Always yours'
  ],
  closing: 'See you soon, my love'
}
