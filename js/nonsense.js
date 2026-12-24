// What gets said to you and by you when you are one of the crew. 'me' is you, 'you' is the friend you talk to; an id (tony, iris, vida, fair, dark) is that person.
// Everything you say is slurred by drunk.js on the way out, so write it sober.
export const TALK = {
  any: [
    [['you', 'Laško or Union?'], ['me', 'Laško.'], ['you', 'Good. You may stay on the boat.']],
    [['me', 'Why is there a goat on the beer?'], ['you', 'That is Zlatorog. He has golden horns.'], ['me', 'After six of these, so do I.']],
    [['me', 'What is in this?'], ['you', 'Havana and cola.'], ['me', 'Where is the cola?'], ['you', 'It was here a minute ago.']],
    [['me', 'Serious question. Does a fish know it is wet?'], ['you', 'Do you know you are drunk?'], ['me', 'Fair.']],
    [['me', 'We should buy a bigger boat.'], ['you', 'We should pay for this one first.']],
    [['me', 'What time is it?'], ['you', 'Summer.']],
    [['me', 'I am thinking of quitting my job.'], ['you', 'You said that yesterday.'], ['me', 'And I was right yesterday.']],
    [['you', 'If you could live anywhere in the world, where?'], ['me', 'About four metres from this cool box.']],
    [['me', 'I could swim to Croatia from here.'], ['you', 'You could not swim to the ladder from here.']],
    [['you', 'You have something on your face.'], ['me', 'Where?'], ['you', 'Happiness. Disgusting.']],
    [['me', 'Whose turn is it to steer?'], ['you', 'I thought you were steering.'], ['me', 'I thought it was the wind.']],
    [['me', 'Is that Venice over there?'], ['you', 'That is Koper. Those are cranes.'], ['me', 'Beautiful, though.']],
    [['you', 'Promise me we do this every summer.'], ['me', 'Every summer. Until the boat sinks.'], ['you', 'And then?'], ['me', 'Then we do it lower.']],
  ],
  late: [
    [['me', 'I love you. I love this boat. I love that seagull.'], ['you', 'That is a fender.']],
    [['me', 'There are two of you and both of you are great.'], ['you', 'Which one owes you money?'], ['me', 'The left one.']],
    [['me', 'I am not drunk. The sea is drunk.'], ['you', 'Stand on one leg.'], ['me', 'Which one?']],
    [['me', 'Shhh. Listen. Do you hear that?'], ['you', 'That is the sea.'], ['me', 'It has been doing it all day.']],
    [['me', 'I want to call somebody.'], ['you', 'Who?'], ['me', 'Everybody.'], ['you', 'Give me the phone.']],
    [['me', 'I have a very important thing to say.'], ['you', 'Yes?'], ['me', 'It was here a minute ago.']],
  ],
  iris: [
    [['iris', 'My boss called.'], ['me', 'What did you say?'], ['iris', 'I held the phone up to the speaker.']],
    [['me', 'Your drink is empty.'], ['iris', 'My drink is resting.']],
    [['iris', 'You dance like you moor.'], ['me', 'Slowly and with feeling?'], ['iris', 'Into everybody.']],
  ],
  vida: [
    [['vida', 'I read that wine is good for the heart.'], ['me', 'Where did you read that?'], ['vida', 'On the bottle.']],
    [['me', 'Did you bring sun cream?'], ['vida', 'I brought spritz. It is the same colour as you.']],
    [['vida', 'Rate my jump from before.'], ['me', 'Nine.'], ['vida', 'Out of?'], ['me', 'Do not ruin it.']],
  ],
  fair: [
    [['fair', 'I have invented a sport.'], ['me', 'Tell me.'], ['fair', 'You sit, and you win.']],
    [['me', 'How many beers is that?'], ['fair', 'One. It keeps getting replaced.']],
    [['fair', 'I once caught a fish this big.'], ['me', 'You have no hands free.'], ['fair', 'Exactly. That big.']],
  ],
  dark: [
    [['dark', 'This is my last cigarette.'], ['me', 'Ever?'], ['dark', 'In this packet.']],
    [['me', 'What are you thinking about?'], ['dark', 'Anchors. They have a simple life.']],
    [['dark', 'I wrote a song.'], ['me', 'Sing it.'], ['dark', 'It is instrumental.']],
  ],
  tony: [
    [['me', 'Tony, do you know where we are?'], ['tony', 'On the boat.'], ['me', 'And the boat?'], ['tony', 'Under us. So far.']],
    [['tony', 'A captain never leaves the helm.'], ['me', 'You left it twice for a sandwich.'], ['tony', 'The sandwich was in distress.']],
  ],
};
// only lads on board
export const ALONE = [
  [['you', 'Five men, one boat, zero phone numbers.'], ['me', 'I got a number.'], ['you', 'That was the harbour office.']],
  [['me', 'They said they would come.'], ['you', 'They said maybe.'], ['me', 'It was a warm maybe.']],
  [['you', 'It is nicer like this. Just us.'], ['me', 'Yes.'], ['you', 'Nobody believes us, do they?'], ['me', 'No.']],
  [['me', 'Should we dance anyway?'], ['you', 'With whom?'], ['me', 'With dignity.'], ['you', 'She did not come either.']],
];
export const SELF = { awake: ['Did we win?', 'I was resting my eyes.', 'Who moved the sun?', 'I dreamed I was on a boat.'] };
export const OFFER = {
  cheers: ['Come here. A toast, you and me.', 'Glass up! We have not had one together yet.', 'To us. Come on, properly this time.'],
  vodka: ['Here. It is water. It is not water.', 'From the bottle, like our grandfathers.', 'One for courage. What for? We will find out.'],
  havana: ['Havana and cola. The cola is for the vitamins.', 'I mixed it by eye. The eye was closed.', 'Half and half. Half Havana, and then the other half Havana.'],
  rum: ['We are out of cola. We are not out of Havana.', 'Straight from Cuba. By way of the shop in Izola.'],
  beer: ['A Laško. It was the last cold one. They are all the last cold one.', 'Here, a Laško. Hold it, it calms the boat.'],
  cig: ['Want one? They are bad for you.', 'Cigarette? I am quitting, help me.', 'Here, keep my hands company.'],
  dance: ['This song! You cannot stand still to this song.', 'Dance with me before I sit down for good.', 'Come on, show us the sprinkler.'],
  no: ['Fine. More for me.', 'Suit yourself, professor.', 'Your loss. I will ask the seagull.'],
};
// what is said as you pass from one stage to the next: by you, or about you
export const STAGE = [null,
  { me: ['Oh, that is nice. That is very nice.', 'I can feel the sun on the inside.'], you: ['There it is. There is the smile.', 'You have stopped looking at your phone. Good.'] },
  { me: ['Everybody on this boat is beautiful.', 'Turn it up! Up! Is it up?'], you: ['You are talking louder than the music.', 'Somebody has found the good mood.'] },
  { me: ['Who is moving the boat? Stop moving the boat.', 'I am fine. The floor is not fine.'], you: ['Hold on to something. Not to me.', 'You are holding that bottle like a handrail.'] },
  { me: ['I am going to lie down standing up.', 'There were four of you a minute ago. Now eight.'], you: ['Give me that bottle. No? All right, keep it.', 'Water! Somebody bring some water. Or a mattress.'] },
];
export const EYES = ['In the eyes! That is how it is done.', 'Na zdravje! Seven good years for you.', 'Živjo! I saw that look. Respect.'];
export const NOEYES = ['You did not look me in the eyes. Seven years. You know which seven years.', 'The eyes! The eyes! Now we are both cursed.'];
export const WAKE = ['Good morning, captain. We drew on you. It will wash off.', 'Alive! Pay up, I said five minutes.', 'You were telling a story and then you were a carpet.'];
