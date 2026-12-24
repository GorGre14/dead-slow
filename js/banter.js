// What is said when the party is on. coach.js says the lines, party.js and company.js ask for them.
// Everybody but the captain speaks without a name: here they go by their id in CREW (cast.js)
const T = 'Toni', I = 'iris', V = 'vida', N = 'fair', B = 'dark', D = 'bun', P = 'red';
export const BANTER = {
  music: [[V, 'Finally. Turn it up!'], [B, 'This one is my song. They are all my song.'], [T, 'Not on the hatch! Fine. On the hatch.'], [N, 'Watch and learn. Mostly watch.'], [I, 'Shoes off, hands up.']],
  musicOff: [[T, 'Ah. I can hear the bilge pump again.'], [V, 'Who touched the speaker?']],
  jump: { iris: ['Last one in washes the dishes!', 'Out of the way!'], vida: ['Three, two, now!', 'Hold my spritz!'], fair: ['Cannonball!', 'Tell my mother I was brave!'], dark: ['It cannot be that cold.', 'Scale of ten, please. Be honest.'] },
  wet: [[T, 'Seven. You bent your knees.'], [N, 'It is warm! It is not warm!'], [I, 'Come in, it is perfect!'], [B, 'I lost my dignity. If anyone finds it, it is blue.'], [T, 'Half the bay is in my cockpit now.']],
  back: [[T, 'Everybody back on board. I count heads, not beers.'], [T, 'Out of the pool! We are sailing.']], aboard: [[V, 'Towel. Drink. In any order.'], [N, 'I feel ten years younger. And very cold.'], [B, 'Who drank my beer?'], [I, 'That ladder gets higher every year.']],
  noneIn: [[T, 'Nobody is in the water. I counted twice.']], fastJump: [[T, 'Not at this speed! Slow her down first.']], shallow: [[T, 'No jumping here. Look over the side first, heroes.']], allIn: [[T, 'Everybody is in already. Somebody has to steer, and it is me.']],
  prop: [[T, 'Neutral! There are people in the water!'], [I, 'Engine off, we are swimming here!']], left: [[N, 'Hey! HEY! You forgot something!'], [V, 'Very funny, Toni. Now come back.']], overboard: [[T, 'Man overboard! Keep pointing at them, turn her round!'], [I, 'Somebody went in! Go back, go back!']],
  cheers: [[T, 'Na zdravje! To two round blue fenders.'], [V, 'Na zdravje! To whoever is not at work.'], [B, 'Na zdravje! To the anchor. Hold, my friend.'], [N, 'Živjo! To the sea, for having us.'], [I, 'Na zdravje! Look me in the eyes, or seven years.']],
  hell: [[T, 'HELL YEAH!'], [B, 'This is it! This is the summer!'], [V, 'Best boat on the coast!'], [N, 'HELL YEAH, Blue Balls!']], surf: [[B, 'She is flying! Woo!'], [T, 'Do not touch anything. This is perfect.']], duck: [[T, 'Heads! HEADS!'], [I, 'Boom! Down!']],
  chat: [
    [[B, 'One cigarette and I quit.'], [I, 'You said that in Koper.'], [B, 'It is a long cigarette.']], [[N, 'I am on a diet.'], [V, 'That is your fourth beer.'], [N, 'It is a liquid diet.']], [[V, 'Did anyone bring food?'], [N, 'Beer is bread.'], [V, 'Then you had a bakery.']], [[I, 'Who is dancing next to me?'], [B, 'I call it dancing.'], [I, 'I call it a cramp.']],
    [[T, 'This wine is from my uncle, near Koper.'], [I, 'It tastes like your uncle.']], [[N, 'Do dolphins get bored?'], [B, 'Not when we are docking.']], [[V, 'Why is my drink salty?'], [B, 'We hit one wave. It was generous.']], [[B, 'I had a dream we won the regatta.'], [T, 'Who was steering?'], [B, 'Not you.']],
    [[I, 'My boss thinks I am ill.'], [V, 'You look terrible, get well soon.'], [I, 'Na zdravje.']], [[N, 'Can we get pizza delivered to a boat?'], [T, 'Once. He never forgave us.']],
  ],
  joke: [
    [[T, 'I know every rock on this coast.'], [B, 'We know. We met them with you.']], [[N, 'What is the difference between Toni and the anchor?'], [V, 'The anchor holds.']], [[T, 'She said she wanted a man with a big yacht.'], [I, 'And?'], [T, 'I told her size is about how you moor it.']], [[B, 'The coast guard called.'], [T, 'What did they want?'], [B, 'Your autograph. For the case file.']],
    [[V, 'Toni, why are you still single?'], [T, 'I am not single. I am at anchor.'], [V, 'You are dragging.']], [[T, 'Ladies love a man in uniform.'], [I, 'Those are swimming shorts.'], [T, 'Captain\'s swimming shorts.']], [[N, 'Blue Balls, this is Izola harbour. Is that your real name?'], [T, 'It is the boat\'s name.'], [N, 'The harbour asked about you.']], [[I, 'How long have you had blue balls, Toni?'], [T, 'Since the spring. I polish them every Sunday.'], [B, 'Nobody ask anything else.']],
  ],
};

// those who come along without a post. Whoever is not on board today says nothing (coach.js)
const L = 'lana', Z = 'neza', A = 'rok', G = 'miha', U = 'zala', J = 'big', K = 'buzz', W = 'short', Q = 'sun';
Object.assign(BANTER.jump, { lana: ['Hold my bottle. Do not drink my bottle!', 'Is my hair dry? Not for long!'], neza: ['Straight in, no thinking!', 'If I lose the sunglasses, somebody dives.'], zala: ['Watch this. Everybody, watch this!', 'Move, or come with me!'], rok: ['Mind the hair!', 'Goodbye, cruel deck!'], miha: ['At least the sea wants me.', 'If I am not back in five minutes, wait longer.'], bun: ['Hold my can!', 'Man bun, waterproof, let us find out.'], red: ['Film this! Are you filming this?', 'Selfie from below!'], big: ['Everybody hold on to something!', 'Tsunami!'], buzz: ['Backflip! Or a belly flop!', 'Straight in!'], short: ['For science!', 'Somebody count to three. Three!'], sun: ['Out of my way, boys!', 'It had better be warm!'] });
BANTER.music.push([A, 'These speakers were for a festival. The festival wants them back.'], [L, 'I can feel it in the keel!'], [T, 'They weigh more than the anchor. Worth it.']);
BANTER.cheers.push([Z, 'Na zdravje! Straight from the bottle, like a lady.'], [L, 'Na zdravje! To swimming before washing up.'], [A, 'Živjo! Pass the vodka, not the captain.']);
BANTER.cheers.push([I, 'Na zdravje! To Havana, and to cola!'], [B, 'Na zdravje! The green one. Always the green one.']);
BANTER.tipsy = [[A, 'Is the boat turning, or is it me?'], [B, 'I am not swaying. I am compensating.'], [Z, 'Who moved the mast?'], [T, 'Water for everybody. The other kind, the drinking kind.']];
BANTER.chat.push(
  [[L, 'Who bought six bottles of vodka and one lemon?'], [N, 'It is a big lemon.']], [[A, 'How did the speakers get on board?'], [B, 'With a crane.'], [T, 'With my back.']], [[Z, 'What is in this bottle?'], [B, 'Refošk.'], [Z, 'And before that?'], [B, 'Diesel.']],
  [[L, 'My phone says I walked nine kilometres today.'], [A, 'You were dancing.'], [L, 'On eight metres of boat.']], [[I, 'How much rum is in this cola?'], [N, 'There is some cola in the rum.']], [[N, 'This is real Havana.'], [I, 'The city?'], [N, 'Three more and it will be.']], [[B, 'Laško or Union?'], [T, 'On this boat we do not say the second word.']], [[Z, 'Who put the Laško next to the engine?'], [B, 'It is mulled beer now.']],
  [[Z, 'Nine people on this boat. Is that legal?'], [T, 'Eight. That one is ballast.']],
  [[G, 'I brought three girls. What did you bring?'], [A, 'My hair.'], [G, 'Fair.']], [[A, 'Has anyone seen my sunglasses?'], [L, 'On your head, genius.'], [A, 'And my other sunglasses?']], [[G, 'Whose boat is this, really?'], [T, 'Mine.'], [G, 'And whose balls?'], [T, 'Also mine.']], [[Z, 'Are you steering or posing?'], [G, 'It is called trimming.']],
  [[P, 'Selfie! Everybody look like you can sail.'], [T, 'I am the captain. I always look like this.'], [D, 'That is the problem.']], [[D, 'It is eleven in the morning.'], [T, 'And?'], [D, 'And my can is empty.']], [[D, 'Feels like minus five with this wind.'], [T, 'That is why the beer stays cold.']], [[P, 'Can you see me in the picture?'], [D, 'I can only see you in the picture.']], [[T, 'Red trousers make her a knot faster.'], [D, 'Then buy a second pair.']],
  [[J, 'Is she low in the water, or is it me?'], [T, 'It is you, big man.']], [[K, 'Who has the vape?'], [W, 'Which one of the six?']], [[Q, 'I did not get my hair wet all day.'], [U, 'The day is not over, princess.']], [[W, 'By my calculation we are forty beers short.'], [K, 'Turn her round, captain!']], [[U, 'Why does everybody sit on my towel?'], [J, 'It is the only dry one.']]);
BANTER.selfie = [[P, 'Closer. Closer! Now everybody smile.'], [P, 'This one is for the group chat.'], [P, 'Wait, wait, my good side.']];
BANTER.cheers.push([G, 'Na zdravje! To the gang, all of us!'], [D, 'Na zdravje! Mine is still cold. Everything is still cold.'], [P, 'Na zdravje! Hold it, look at the camera!'], [J, 'Na zdravje! Big sips.'], [Q, 'Na zdravje, my heroes!']);

// ---- five men and no girls
const R = A, M = G;
export const BLUE = {
  music: [[B, 'Fine. But I am not going to enjoy it.'], [M, 'This one? This one is for dancing. With whom?'], [R, 'All right. Louder.']],
  sad: [[M, 'Leave it. This song understands me.'], [N, 'He says "baby" and I think of nobody.']],
  cheers: [[N, 'Na zdravje. To the girls who nearly came.'], [M, 'To the group chat. Read by all, answered by none.'], [B, 'To the good weather. What a waste of it.'], [R, 'To us. Somebody has to.'], [T, 'To the boat. She has never left me.']],
  up: [[B, 'You know what? Who needs girls? We have speakers the size of a fridge!'], [R, 'I am dancing. Nobody film this.'], [M, 'I feel something. I think it is joy. Or the vodka.']],
  end: [[T, 'No girls, no regrets. Same time next week?'], [M, 'Next time I make the group chat bigger.'], [N, 'Best night of the summer. Tell nobody how it started.']],
  down: [[M, 'And now I am sad again.'], [N, 'It is very quiet without girls, no?'], [B, 'Pass the bottle. No, the other bottle.']],
  wet: [[N, 'Ten out of ten. There is no jury.'], [R, 'It is warm! Tell someone it is warm!'], [T, 'Beautiful dive. Shame about the audience.']], aboard: [[M, 'One towel for five men. This is what it has come to.'], [B, 'Who drank my bottle? Good. Who has another?']],
  chat: [
    [[N, 'Did you invite anyone?'], [M, 'I put it in the group chat.'], [N, 'Which group chat?'], [M, 'Ours.']], [[M, 'They said they would come if the weather was nice.'], [B, 'It is perfect.'], [M, 'I know.']], [[R, 'Is that a boat full of girls?'], [B, 'It is a buoy.'], [R, 'It was nodding at me.']],
    [[M, 'I bought little umbrellas for the drinks.'], [N, 'Pass the bottle.']], [[B, 'We could call somebody.'], [N, 'Whom?'], [B, 'My mother says hello.']], [[R, 'I shaved for this.'], [T, 'It shows. The gulls are impressed.']],
  ],
  joke: [
    [[T, 'I told her the name of the boat.'], [N, 'And?'], [T, 'She asked if it was a medical question.']], [[R, 'My profile says I have a boat.'], [T, 'It is my boat.'], [R, 'That is what she said too.']], [[B, 'Five men, one boat, no girls.'], [T, 'And they ask where the name comes from.']], [[N, 'Toni, how do you talk to women?'], [T, 'On channel sixteen. Nobody answers.']], [[M, 'She said she needed space.'], [T, 'Eight metres was not enough?']],
  ],
};
