// What is said when the party is on. coach.js says the lines, party.js and company.js ask for them.
const T = 'Tony', I = 'Iris', V = 'Vida', N = 'Nace', B = 'Bine';
export const BANTER = {
  music: [[V, 'Finally. Turn it up!'], [B, 'This one is my song. They are all my song.'], [T, 'Not on the hatch! Fine. On the hatch.'], [N, 'Watch and learn. Mostly watch.'], [I, 'Shoes off, hands up.']],
  musicOff: [[T, 'Ah. I can hear the bilge pump again.'], [V, 'Who touched the speaker?']],
  jump: { iris: ['Last one in washes the dishes!', 'Out of the way!'], vida: ['Three, two, now!', 'Hold my spritz!'], fair: ['Cannonball!', 'Tell my mother I was brave!'], dark: ['It cannot be that cold.', 'Scale of ten, please. Be honest.'] },
  wet: [[T, 'Seven. You bent your knees.'], [N, 'It is warm! It is not warm!'], [I, 'Come in, it is perfect!'], [B, 'I lost my dignity. If anyone finds it, it is blue.'], [T, 'Half the bay is in my cockpit now.']],
  back: [[T, 'Everybody back on board. I count heads, not beers.'], [T, 'Out of the pool! We are sailing.']], aboard: [[V, 'Towel. Drink. In any order.'], [N, 'I feel ten years younger. And very cold.'], [B, 'Who drank my beer?'], [I, 'That ladder gets higher every year.']],
  noneIn: [[T, 'Nobody is in the water. I counted twice.']], fastJump: [[T, 'Not at this speed! Slow her down first.']], shallow: [[T, 'No jumping here. Look over the side first, heroes.']], allIn: [[T, 'Everybody is in already. Somebody has to steer, and it is me.']],
  prop: [[T, 'Neutral! There are people in the water!'], [I, 'Engine off, we are swimming here!']], left: [[N, 'Hey! HEY! You forgot something!'], [V, 'Very funny, Tony. Now come back.']], overboard: [[T, 'Man overboard! Keep pointing at them, turn her round!'], [I, 'Somebody went in! Go back, go back!']],
  cheers: [[T, 'Na zdravje! To two round blue fenders.'], [V, 'Na zdravje! To whoever is not at work.'], [B, 'Na zdravje! To the anchor. Hold, my friend.'], [N, 'Živjo! To the sea, for having us.'], [I, 'Na zdravje! Look me in the eyes, or seven years.']],
  hell: [[T, 'HELL YEAH!'], [B, 'This is it! This is the summer!'], [V, 'Best boat on the coast!'], [N, 'HELL YEAH, Blue Balls!']], surf: [[B, 'She is flying! Woo!'], [T, 'Do not touch anything. This is perfect.']], duck: [[T, 'Heads! HEADS!'], [I, 'Boom! Down!']],
  chat: [
    [[B, 'One cigarette and I quit.'], [I, 'You said that in Koper.'], [B, 'It is a long cigarette.']], [[N, 'I am on a diet.'], [V, 'That is your fourth beer.'], [N, 'It is a liquid diet.']], [[V, 'Did anyone bring food?'], [N, 'Beer is bread.'], [V, 'Then you had a bakery.']], [[I, 'Who is dancing next to me?'], [B, 'I call it dancing.'], [I, 'I call it a cramp.']],
    [[T, 'This wine is from my uncle, near Koper.'], [I, 'It tastes like your uncle.']], [[N, 'Do dolphins get bored?'], [B, 'Not when we are docking.']], [[V, 'Why is my drink salty?'], [B, 'We hit one wave. It was generous.']], [[B, 'I had a dream we won the regatta.'], [T, 'Who was steering?'], [B, 'Not you.']],
    [[I, 'My boss thinks I am ill.'], [V, 'You look terrible, get well soon.'], [I, 'Na zdravje.']], [[N, 'Can we get pizza delivered to a boat?'], [T, 'Once. He never forgave us.']],
  ],
  joke: [
    [[T, 'I know every rock on this coast.'], [B, 'We know. We met them with you.']], [[N, 'What is the difference between Tony and the anchor?'], [V, 'The anchor holds.']], [[T, 'She said she wanted a man with a big yacht.'], [I, 'And?'], [T, 'I told her size is about how you moor it.']], [[B, 'The coast guard called.'], [T, 'What did they want?'], [B, 'Your autograph. For the case file.']],
    [[V, 'Tony, why are you still single?'], [T, 'I am not single. I am at anchor.'], [V, 'You are dragging.']], [[T, 'Ladies love a man in uniform.'], [I, 'Those are swimming shorts.'], [T, 'Captain\'s swimming shorts.']], [[N, 'Blue Balls, this is Izola harbour. Is that your real name?'], [T, 'It is the boat\'s name.'], [N, 'The harbour asked about you.']], [[I, 'How long have you had blue balls, Tony?'], [T, 'Since the spring. I polish them every Sunday.'], [B, 'Nobody ask anything else.']],
  ],
};
