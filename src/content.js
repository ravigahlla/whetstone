// Words, facts, arguments and lessons.
import { codeSounds } from './core.js';

export const SKILLS = {
  memory: 'Memory', calculation: 'Calculation', focus: 'Focus',
};
// Optional exercises, kept out of daily sessions, the monthly check and the year plan.
export const EXTRA_SKILLS = { logic: 'Logic', discernment: 'Discernment' };

export const WORDS = `anchor apple arrow axe balloon banjo barrel basket bell bicycle blanket bottle bread bridge broom bucket butterfly cactus camel camera candle cannon canoe carpet castle cherry chimney clock coin compass crown cushion diamond dolphin donkey dragon drum eagle elephant envelope feather fiddle flag flute fork fountain frog giraffe glove goat guitar hammer harp hat helmet honey horse icicle jacket jug kettle key kite ladder lamp lemon lion lobster magnet mask mirror monkey moon mushroom needle octopus onion orange owl paintbrush parrot peach peacock pencil penguin piano pillow pineapple pirate pumpkin rabbit rainbow ribbon robot rocket rope saddle sandwich scarf scissors shell shield skeleton snail snake spider spoon statue suitcase sword telescope tent tiger toaster tomato torch tractor train trumpet turtle umbrella vase violin volcano wagon walnut whale whistle wizard zebra`.split(' ');

export const DEFAULT_PALACE = ['Front door', 'Hallway', 'Coat hooks', 'Sofa', 'Television', 'Window', 'Dining table', 'Fridge', 'Kitchen sink', 'Oven', 'Stairs', 'Bathroom mirror', 'Shower', 'Bedroom door', 'Bed', 'Bedside lamp', 'Wardrobe', 'Desk', 'Bookshelf', 'Back door'];

export const NAMES = ['Ada', 'Bram', 'Cleo', 'Dev', 'Esme', 'Femi', 'Gus', 'Hana', 'Ivo', 'June', 'Kofi', 'Lena'];

export const TERM_SETS = [
  ['blims', 'corvs', 'dalps', 'fents'], ['gorps', 'hesks', 'jolts', 'kivvers'], ['morps', 'nields', 'ospers', 'prunts'],
  ['poets', 'swimmers', 'liars', 'bakers'], ['dogs', 'swimmers', 'pets', 'good listeners'],
  ['doctors', 'cyclists', 'rich people', 'optimists'], ['novels', 'classics', 'long books', 'boring things'],
  ['birds', 'fliers', 'egg-layers', 'singers'], ['honest people', 'politicians', 'popular people', 'lawyers'],
];

export const PROPOSITIONS = [
  ['the alarm is on', 'the alarm is off'], ['the door is locked', 'the door is unlocked'],
  ['it is raining', 'it is not raining'], ['Mara is at work', 'Mara is not at work'],
  ['the light is green', 'the light is not green'], ['the shop is open', 'the shop is closed'],
  ['the train is late', 'the train is not late'], ['the contract is signed', 'the contract is not signed'],
  ['the server is running', 'the server is down'], ['Theo passed the exam', 'Theo did not pass the exam'],
  ['the oven is hot', 'the oven is not hot'], ['the package has arrived', 'the package has not arrived'],
];

export const EVIDENCE = [
  { base: (p) => `${p} of people in a group have a condition.`, hit: (p) => `A test catches ${p} of those who have it`, fa: (p) => `and wrongly flags ${p} of those who don’t.`, ask: 'Someone tests positive. How likely is it that they have it?' },
  { base: (p) => `${p} of card payments are fraudulent.`, hit: (p) => `A detector flags ${p} of fraudulent payments`, fa: (p) => `and also flags ${p} of honest ones.`, ask: 'A payment is flagged. How likely is it to be fraud?' },
  { base: (p) => `${p} of the parts from a factory are cracked.`, hit: (p) => `A scanner beeps for ${p} of cracked parts`, fa: (p) => `and for ${p} of sound parts.`, ask: 'The scanner beeps. How likely is it that the part is cracked?' },
  { base: (p) => `${p} of job applicants would excel in a role.`, hit: (p) => `${p} of those who would excel pass a screening task`, fa: (p) => `and so do ${p} of everyone else.`, ask: 'An applicant passes. How likely are they to excel?' },
  { base: (p) => `${p} of incoming messages are scams.`, hit: (p) => `A filter catches ${p} of scams`, fa: (p) => `and mislabels ${p} of genuine messages.`, ask: 'A message is labelled a scam. How likely is it to be one?' },
];

export const SOUND = 'No major flaw';
// [argument, flaw, why, other flaws that could fairly be argued (never offered as wrong answers)]
export const ARGUMENTS = [
  ['Towns with more ice cream sales have more drownings. Ice cream must be dangerous for swimmers.', 'Correlation taken as cause', 'Hot weather drives both. Two things moving together may share a cause.', ['Cherry-picking']],
  ['Children with more books at home get better grades, so posting every family a box of books will raise grades.', 'Correlation taken as cause', 'Book-filled homes differ in many other ways, such as parents’ education and time.', []],
  ['People who own running shoes live longer. Buying a pair will add years to your life.', 'Correlation taken as cause', 'Owning the shoes marks people who already exercise. The shoes aren’t doing the work.', ['Selection bias']],
  ['Every billionaire I’ve read about dropped out or took huge risks. Taking huge risks is how you get rich.', 'Survivorship bias', 'You never read about the many who took the same risks and lost.', ['Selection bias', 'Cherry-picking', 'Correlation taken as cause', 'Sample too small']],
  ['Buildings from the 1800s are still standing, so builders were better back then.', 'Survivorship bias', 'The badly built ones fell down long ago. Only the best remain to be seen.', ['Selection bias']],
  ['Returning planes had bullet holes in the wings but none in the engines, so we should armour the wings.', 'Survivorship bias', 'Planes hit in the engines didn’t return. The missing holes show where armour is needed.', ['Selection bias']],
  ['We surveyed people in the gym at 6 a.m. and 90% said exercise is easy to fit in. Most people clearly have time.', 'Selection bias', 'The survey only reached people who had already managed to fit it in.', ['Cherry-picking', 'Sample too small', 'Survivorship bias']],
  ['Our online poll, open to anyone who clicked, shows 95% of the country cares deeply about this issue.', 'Selection bias', 'People who care are the ones who click. The sample chose itself.', ['Appeal to popularity', 'Cherry-picking']],
  ['Ninety percent of customers who stayed for ten years say they love our service, so customers love our service.', 'Selection bias', 'Anyone unhappy left before ten years and wasn’t asked.', ['Cherry-picking', 'Survivorship bias', 'Appeal to popularity']],
  ['My two colleagues from Oslo are both brilliant chess players. People from Oslo must be great at chess.', 'Sample too small', 'Two people can’t tell you about a city.', ['Selection bias', 'Cherry-picking']],
  ['The new layout got 3 sales from 5 visitors and the old one got 2 from 5. The new layout is 50% better.', 'Sample too small', 'One customer’s mood flips the result. The difference is well within chance.', ['Correlation taken as cause']],
  ['My grandfather smoked every day and lived to 96, so smoking can’t be that harmful.', 'Sample too small', 'A single case can’t outweigh studies of millions. Risk is not certainty.', ['Survivorship bias', 'Cherry-picking']],
  ['Don’t listen to her case for a new budget. She was late with her own taxes last year.', 'Attacking the person', 'Her taxes don’t bear on whether the budget argument is right.', []],
  ['He says the bridge needs repairs, but he’s an arrogant man nobody likes. The bridge is fine.', 'Attacking the person', 'Unpleasant people can be right about bridges. Check the bridge.', []],
  ['You think cities should have more cycle lanes? So you want to ban cars and make everyone late.', 'Straw man', 'More cycle lanes is not a car ban. The claim was swapped for an easier target.', ['Slippery slope']],
  ['She suggested reviewing the holiday policy. Apparently she thinks nobody here should ever do any work.', 'Straw man', 'Reviewing a policy was exaggerated into something she never said.', []],
  ['Either we launch on Friday or we may as well shut the company down.', 'False dilemma', 'Launching the following week, or launching a smaller version, are both left out.', ['Slippery slope']],
  ['You’re either with this plan or you don’t care about our customers.', 'False dilemma', 'Someone can care about customers and think the plan is poor.', ['Attacking the person', 'Straw man']],
  ['This adviser is trustworthy. How do I know? He told me he never lies.', 'Circular reasoning', 'His word only counts if he is already trustworthy, which is what needed showing.', []],
  ['The policy is right because it is the correct thing to do.', 'Circular reasoning', '“Right” and “the correct thing to do” are the same claim. No reason was given.', []],
  ['The book is accurate because it says, on page one, that everything in it is true.', 'Circular reasoning', 'The book’s truth is being used to prove the book’s truth.', []],
  ['If we let staff work from home one day a week, soon nobody will come in, and then the business will collapse.', 'Slippery slope', 'Each step is asserted without evidence that it follows from the last.', []],
  ['If I let you hand this in late, I’ll have to accept everything late, and grades will mean nothing.', 'Slippery slope', 'One exception with a reason doesn’t force every other exception.', ['False dilemma']],
  ['A famous actor takes this supplement every day, so it must work.', 'Weak authority', 'Fame in acting gives no expertise in medicine.', ['Sample too small', 'Appeal to popularity']],
  ['A Nobel-winning physicist says this diet is best, so the question is settled.', 'Weak authority', 'Expertise doesn’t transfer between fields, and one voice doesn’t settle a question.', ['Sample too small']],
  ['Ten million people use this horoscope app. They can’t all be wrong.', 'Appeal to popularity', 'Popularity shows appeal, not accuracy.', []],
  ['Everyone in the office is buying this share, so it’s a safe investment.', 'Appeal to popularity', 'Other people buying doesn’t make something safe.', ['Sample too small', 'Weak authority']],
  ['We’ve already spent two years on this project, so we can’t stop now.', 'Sunk cost', 'The two years are gone either way. Only future costs and benefits should count.', []],
  ['The film is awful, but I paid for the ticket, so I’ll stay to the end.', 'Sunk cost', 'The money is spent whether you stay or leave. The remaining hour is still yours.', []],
  ['The coach shouted after the team’s worst game ever, and they played better next time. Shouting works.', 'Regression to the mean', 'After an extreme low, the next result is usually nearer average whatever you do.', ['Correlation taken as cause', 'Sample too small']],
  ['We put cameras at the ten junctions with the most crashes last year. Crashes there fell, so the cameras work.', 'Regression to the mean', 'Picking the worst year’s worst spots nearly guarantees a fall. Compare with similar junctions without cameras.', ['Correlation taken as cause', 'Selection bias', 'Sample too small']],
  ['The rookie of the year had a weaker second season. Awards must make players complacent.', 'Regression to the mean', 'An award-winning season is partly luck, and luck rarely repeats at the same level.', ['Correlation taken as cause', 'Sample too small']],
  ['The coin has landed heads six times in a row, so tails is due.', 'Gambler’s fallacy', 'A fair coin has no memory. The next toss is still 50/50.', []],
  ['We’ve had three girls, so the next baby will almost certainly be a boy.', 'Gambler’s fallacy', 'Earlier births don’t push the next one towards balance.', ['Sample too small']],
  ['Our product is a hit: here are five glowing reviews out of the four hundred we received.', 'Cherry-picking', 'Five chosen reviews say nothing about the other 395.', ['Selection bias', 'Sample too small']],
  ['Sales rose between March and April, which proves the strategy works. (The chart leaves out the ten falling months.)', 'Cherry-picking', 'The window was chosen to fit the story.', ['Correlation taken as cause', 'Sample too small']],
  ['My psychic powers are real. They only fail when a doubter is nearby, even one I don’t know about.', 'Can’t be tested', 'Every failure is explained away, so no result could ever count against it.', ['Circular reasoning']],
  ['The conspiracy is so good at hiding that the lack of evidence proves how powerful it is.', 'Can’t be tested', 'If both evidence and its absence count in favour, the claim rules nothing out.', ['Circular reasoning']],
  ['This remedy is safe because it’s completely natural.', 'Appeal to nature', 'Arsenic and deadly mushrooms are natural too. Safety needs its own evidence.', []],
  ['Humans didn’t evolve using glasses, so wearing them must be bad for your eyes.', 'Appeal to nature', 'Being new or artificial doesn’t make something harmful.', []],
  ['In a trial, 2,000 people were randomly given a drug or a placebo. The drug group recovered faster, and a second trial agreed. The drug probably speeds recovery.', SOUND, 'Random assignment, a decent sample, a replication and a claim of “probably”. That is how it should look.', []],
  ['The lights are out in our house and in every house on the street. The cause is probably outside our house.', SOUND, 'A shared failure points to a shared cause, and the claim is suitably modest.', []],
  ['This road was icy at −5° on each of the last twenty clear nights. It’s −5° and clear tonight, so I’ll drive as if it’s icy.', SOUND, 'A consistent pattern, the same conditions and a cheap precaution.', []],
  ['The engineer who designed this bridge, and two independent inspectors, all say it needs repair. We should take that seriously.', SOUND, 'Relevant experts, independently agreeing, are good evidence. Trusting experts isn’t always a fallacy.', []],
  ['He has been caught forging three receipts, so we should verify the fourth one he submitted.', SOUND, 'Past forgery is relevant to a receipt’s reliability, and checking isn’t the same as condemning.', []],
  ['We’ve spent a lot on this project, but finishing costs £5,000 and should bring in £50,000. We should finish.', SOUND, 'The decision rests on future cost and benefit, not on what has already been spent.', []],
  ['Only members can enter the archive. Priya is in the archive and followed the rules, so Priya is a member.', SOUND, 'If only members can enter by the rules, being inside by the rules implies membership.', []],
  ['Our sample was 40 people, so this result is only a hint. We should run a larger study before changing anything.', SOUND, 'A small sample is named as a limit, and the conclusion fits it.', []],
];
export const FLAWS = [...new Set(ARGUMENTS.map((a) => a[1]))];
export const FLAW_MEANINGS = {
  'Correlation taken as cause': 'Two things happen together, so one is assumed to cause the other.',
  'Survivorship bias': 'Only the successes are counted, because the failures are out of sight.',
  'Selection bias': 'The people or cases looked at aren’t typical of the group being described.',
  'Sample too small': 'A broad claim rests on very few cases.',
  'Attacking the person': 'It criticises who is speaking instead of what they said.',
  'Straw man': 'It swaps someone’s claim for a weaker or more extreme one, then attacks that.',
  'False dilemma': 'It offers only two choices when there are others.',
  'Circular reasoning': 'The conclusion is used as its own support.',
  'Slippery slope': 'One step is said to lead to disaster, with no evidence for the steps between.',
  'Weak authority': 'It relies on someone with no real expertise in the subject.',
  'Appeal to popularity': 'It says something is true or good because many people believe or use it.',
  'Sunk cost': 'Past spending is used as the reason to carry on.',
  'Regression to the mean': 'An extreme result drifts back towards average, and something else gets the credit.',
  'Gambler’s fallacy': 'It expects independent chance events to even out.',
  'Cherry-picking': 'It shows only the evidence that fits.',
  'Can’t be tested': 'No possible result could count against the claim.',
  'Appeal to nature': 'It says something is good or safe because it is natural.',
  [SOUND]: 'The conclusion fits the reasons given.',
};

const card = (front, back) => ({ front, back });
export const STARTER_CARDS = [
  card('Major System: which sounds stand for 0?', 's, z, soft c (zero starts with z)'),
  card('Major System: which sounds stand for 1?', 't, d (one downstroke)'),
  card('Major System: which sound stands for 2?', 'n (two downstrokes)'),
  card('Major System: which sound stands for 3?', 'm (three downstrokes)'),
  card('Major System: which sound stands for 4?', 'r (the last sound of “four”)'),
  card('Major System: which sound stands for 5?', 'l (L is the Roman 50)'),
  card('Major System: which sounds stand for 6?', 'sh, ch, soft g, j'),
  card('Major System: which sounds stand for 7?', 'k, hard c, hard g'),
  card('Major System: which sounds stand for 8?', 'f, v (a script f has two loops)'),
  card('Major System: which sounds stand for 9?', 'p, b (a flipped 9 looks like P or b)'),
  ...[['1', 'tie'], ['2', 'Noah'], ['3', 'ma'], ['4', 'rye'], ['5', 'law'], ['6', 'shoe'], ['7', 'cow'], ['8', 'ivy'], ['9', 'bee'], ['10', 'toes'], ['11', 'tot'], ['12', 'tin'], ['13', 'tomb'], ['14', 'tyre'], ['15', 'towel'], ['16', 'dish'], ['17', 'tack'], ['18', 'dove'], ['19', 'tub'], ['20', 'nose']]
    .map(([n, w]) => card(`Picture for ${n}?`, `${w[0].toUpperCase()}${w.slice(1)}`)),
];

// The number code behind the starter cards: [sounds, why, hint that doesn't give the answer].
export const NUMBER_CODE = [
  ['s, z', '“Zero” starts with z, and s is almost the same sound.', 'Say “zero”. What sound does it start with?'],
  ['t, d', 'A t has one downstroke, like the digit 1. Say t, then d: your mouth barely changes.', 'Which letter has just one downstroke? Then find its close cousin.'],
  ['n', 'A small n has two downstrokes.', 'Which small letter has two downstrokes?'],
  ['m', 'A small m has three downstrokes.', 'Which small letter has three downstrokes?'],
  ['r', '“Four” ends with the letter r.', 'Which letter does “four” end with?'],
  ['l', 'L is the Roman numeral for 50.', 'Which letter is the Roman numeral for 50?'],
  ['sh, ch, j', 'A 6 in a mirror looks a little like a curly j. The others are made in the same part of the mouth.', 'Picture a 6 in a mirror. Which letter with a curved tail does it look like?'],
  ['k, g', 'You can draw a K from two 7s. Hard c, as in “cow”, is the same sound, and hard g is close to it.', 'Put two 7s together. Which letter could they make?'],
  ['f, v', 'A handwritten f can have two loops, like an 8. Say f, then v: your mouth barely changes.', 'Which handwritten letter can have two loops, like an 8?'],
  ['p, b', 'A 9 in a mirror looks like a P. Turned upside down, it looks like a b.', 'Picture a 9 in a mirror, then upside down. Which letters do you see?'],
];
// Extra help for a starter card, found from its text so nothing new is stored. Your own cards have none.
export function cardHelp({ id, front, back }) {
  if (!/^s\d+$/.test(id)) return null;
  const sound = front.match(/^Major System: .* for (\d)\?$/);
  if (sound) { const [, why, hint] = NUMBER_CODE[sound[1]]; return { kind: 'sound', why, hint }; }
  const picture = front.match(/^Picture for (\d+)\?$/);
  if (!picture) return null;
  return {
    kind: 'picture',
    why: `${codeSounds(back).map(([x, d]) => `${x} is ${d}`).join(' and ')}, so “${back}” means ${picture[1]}. Other letters don’t count.`,
    hint: `${[...picture[1]].map((d) => `${d} is ${NUMBER_CODE[d][0].replace(/, (?=[^,]*$)/, ' or ')}`).join('. ')}. Add vowels to make a word.`,
  };
}

export const LESSONS = [
  { title: 'Build a memory palace', skill: 'memory', body: [
    'Choose a place you know well, such as your home. Walk through it in your mind and fix a route of 10 to 20 stops, always in the same order.',
    'To memorise a list, put one item at each stop. Make the picture physical and strange: a penguin wedged in the letterbox beats a penguin near the door.',
    'To recall, walk the route again. The order comes free, because you already know your home.',
    'Use your own route in the Memory Palace exercise. You can edit its stops from the Progress tab.',
  ] },
  { title: 'Turn numbers into pictures', skill: 'memory', body: [
    'Digits are hard to picture, so give each one a consonant sound: 0 s/z, 1 t/d, 2 n, 3 m, 4 r, 5 l, 6 sh/ch/j, 7 k/g, 8 f/v, 9 p/b. This is the Major System.',
    'Add any vowels you like to make words. 32 is m-n, so “moon”. 14 is t-r, so “tyre”. 95 is b-l, so “ball”.',
    'Now 321495 is a moon with a tyre round it, hit by a ball. Three pictures instead of six digits.',
    'The starter cards teach the code. Once it is automatic, longer numbers in Number Vault become much easier.',
  ] },
  { title: 'Remember names', skill: 'memory', body: [
    'Most forgotten names were never taken in. Listen for the name, then say it back: “Nice to meet you, Rosa.”',
    'Link it to something you can see. Rosa: roses growing round her glasses.',
    'Test yourself a minute later, at the end of the conversation, and that evening. Add a card for anyone who matters.',
  ] },
  { title: 'Why testing beats rereading', skill: 'memory', body: [
    'Pulling something out of memory strengthens it far more than reading it again. The effort is the point.',
    'Space the tests out. A card you know returns after days, then weeks, then months. One you miss returns today.',
    'Put real material in Cards: names, vocabulary, work facts, ideas from books. This is where training pays off most directly in daily life.',
  ] },
  { title: 'Calculate from left to right', skill: 'calculation', body: [
    'Start with the biggest part. 47 × 6: 40 × 6 = 240, then 7 × 6 = 42, so 282. You hold one running total and have a good estimate at once.',
    'For addition, 368 + 247: 568, 608, 615.',
    'For subtraction, overshoot and correct. 532 − 198 is 532 − 200 + 2 = 334.',
  ] },
  { title: 'Multiplication shortcuts', skill: 'calculation', body: [
    '× 5: halve it and multiply by 10. 86 × 5 = 430.',
    '× 11: add the digits and put the sum in the middle. 63 × 11 = 693. Carry if the sum passes 9: 78 × 11 = 858.',
    'Near a round number: 49 × 23 = 50 × 23 − 23 = 1,127.',
    'Squares: 43² = 40 × 46 + 3² = 1,849. Move one factor down and the other up by the same amount, then add that amount squared.',
    'Percentages swap: 16% of 25 is 25% of 16, which is 4.',
  ] },
  { title: 'The four conditional moves', skill: 'logic', body: [
    'Take “If it is raining, the ground is wet.”',
    'Valid: it is raining, so the ground is wet. Also valid: the ground is dry, so it is not raining.',
    'Invalid: the ground is wet, so it is raining (a sprinkler could have done it). Also invalid: it is not raining, so the ground is dry.',
    '“P only if Q” means “if P, then Q”. “Q unless P” means “if not P, then Q”.',
  ] },
  { title: 'Hunt for the counterexample', skill: 'logic', body: [
    'An argument is valid if the conclusion can’t be false while the premises are true. So try to make it false.',
    'Sketch circles for each group. If you can draw a case where the premises hold and the conclusion fails, it is invalid.',
    'Don’t ask whether the conclusion sounds true. Valid arguments can have silly conclusions, and invalid ones can end in truths.',
  ] },
  { title: 'Think in 10,000 people', skill: 'discernment', body: [
    'Percentages of percentages mislead almost everyone. Counting people doesn’t.',
    '1% have a condition; a test catches 90% and wrongly flags 9%. Of 10,000 people, 100 have it and 90 are caught. Of the 9,900 without it, 891 are flagged.',
    'So 90 of 981 positives are real: about 9%. When something is rare, most alarms are false.',
  ] },
  { title: 'Five questions for any claim', skill: 'discernment', body: [
    '1. Compared with what? A number means little without a baseline.',
    '2. Who is missing from the sample?',
    '3. What else could explain it: chance, a shared cause, or the reverse direction?',
    '4. What would I expect to see if it were false?',
    '5. Would I accept this evidence if I disliked the conclusion?',
  ] },
  { title: 'Train your attention with your breath', skill: 'focus', body: [
    'Sit upright and comfortable. Breathe normally and put your attention on the feeling of each breath.',
    'Count each breath out, from 1 to 10, then start again at 1.',
    'Your mind will wander. When you notice, tap the button and go back to 1. That moment of noticing is the exercise, so a wandering mind is not a failure.',
    'Start with 5 minutes a day. One trial used 13 minutes a day and saw gains at eight weeks, not four, so give it time.',
    'If it makes you anxious or distressed, stop. Deep Focus is a fine alternative.',
  ] },
  { title: 'Protect your attention', skill: 'focus', body: [
    'Put the phone face down or in another room, close spare tabs, and choose one task with a clear finish line.',
    'When an unrelated thought appears, note it and go back. Noticing and returning is the skill, so a wandering mind is not a failure.',
    'Plan the return in advance: “If I reach for my phone, then I will take one breath and read the next line.”',
    'Deep Focus suggests 10 minutes at first, then 25, then 50 as you complete the shorter blocks.',
  ] },
  { title: 'What training can and can’t do', skill: 'focus', body: [
    'You get better at what you practise. Scores in Pairs Back or number sprints will climb, but research finds that such gains mostly stay close to the task. They are not proof of a higher IQ.',
    'What carries over best is technique: memory palaces, spaced recall and mental arithmetic methods. Whetstone is built around these.',
    'Use them on real things. Memorise a talk, estimate the bill, learn the names in the room.',
    'Regular physical exercise gives small gains in memory and thinking in pooled trials, and sleep matters too. Don’t trade either for screen time here.',
  ] },
];

// One emphasis a month. "expect" describes what is typical, never a promise.
const m = (title, skill, work, real, expect) => ({ title, skill, work, real, expect });
export const YEAR = [
  m('Lay the foundations', 'memory', 'Train daily, learn the ten Major System sounds in Cards, and fix your own palace route in Progress.', 'Memorise a 10-item shopping list with your palace.', 'Scores jump quickly. Much of that is getting used to the tasks, so don’t read too much into it yet.'),
  m('Numbers into pictures', 'memory', 'Learn the picture cards for 1 to 20 and use them in Number Vault.', 'Learn three phone numbers by heart.', 'It may feel slower than repeating digits in your head. That dip is normal, and it passes as the pictures become automatic.'),
  m('Fluent arithmetic', 'calculation', 'Work left to right in every Number Sprint. Read the two calculation lessons and use one shortcut a day.', 'Work out every bill and discount before you see the total.', 'Everyday sums start to feel quick, and you reach for the calculator less.'),
  m('Steady attention', 'focus', 'Do Steady Breath every day and move to 10 minutes once 5 feels settled.', 'Once a day, do one routine task with your full attention and no phone.', 'Your mind will still wander. You should start to notice it sooner, which is the skill.'),
  m('Names and people', 'memory', 'Make a card for everyone you meet, using a picture that links name and face.', 'Learn the names of ten people you see but don’t know.', 'Names stick because you now pay attention at the moment you hear them.'),
  m('Guard your attention', 'focus', 'Add three Deep Focus sessions a week. Use the suggested length, which grows as you do.', 'Keep your phone in another room for one work block a day.', 'Halfway: progress is slower now and scores vary by day. Compare monthly checks, not single sessions.'),
  m('Bigger numbers', 'calculation', 'Clear your missed sums every time they come back. Practise the shortcut behind each one.', 'Work out percentages, tips and unit prices in your head while you shop.', 'Two-digit multiplication stops feeling out of reach, even if it stays slow.'),
  m('Remember what you read', 'memory', 'After each article or chapter, close it and make three cards from memory.', 'Tell someone the main points of something you read a week ago.', 'You keep far more of what you read, because you now recall it instead of rereading it.'),
  m('Speak without notes', 'memory', 'Fill your whole 20-stop route. Walk back through old palaces the next day.', 'Give a five-minute talk from memory, one idea per stop.', 'Twenty items in order becomes realistic if you’ve used your palace regularly.'),
  m('Speed under pressure', 'calculation', 'Chase accuracy first, then pace, in Number Sprint and Quick Estimate.', 'Estimate five real quantities a week, then look them up.', 'Gains come in small steps. Holding accuracy as problems get harder is real progress.'),
  m('Longer, deeper focus', 'focus', 'Build up to 13 minutes of Steady Breath and one 50-minute Deep Focus session a week.', 'Finish one demanding task a week in a single sitting.', 'Long sessions feel less daunting. Tired days will still be harder.'),
  m('Put it all together', 'memory', 'Use all three skills on one project: cards and a palace to learn it, focus sessions to practise it.', 'Learn a subject in 30 days and explain it to someone without notes.', 'Compare your final check with your baseline. The techniques are yours to keep if you go on using them.'),
];

// What published research says about each method, checked on 25 December 2026. Keep the limits in.
const paper = (name, url) => ({ name, url });
export const RESEARCH = {
  recall: { strength: 'Strong', text: 'Testing yourself and spacing it out were the two techniques rated most useful in a major review of ten. Pooled studies agree that spreading practice out beats cramming.', sources: [paper('Dunlosky and colleagues, summary', 'https://www.psychologicalscience.org/news/releases/which-study-strategies-make-the-grade.html')] },
  palace: { strength: 'Good', text: 'Pooled trials find that people using this method recall clearly more than people who repeat the words. In one study, beginners did 40 half-hour sessions over six weeks and kept their gains four months later. Many of the trials are small or poorly controlled.', sources: [paper('Pooled trials, 2025', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12514325/'), paper('Six-week training study, 2017', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5439266')] },
  vault: { strength: 'Promising', text: 'Small studies have trained people to remember long numbers by turning digits into words. We couldn’t confirm how well the number code works on its own, so treat it as promising, not proven.', sources: [paper('Training study, 1987', 'https://publishup.uni-potsdam.de/files/3846/1987_mnemonic.pdf')] },
  sprint: { strength: 'Moderate', text: 'Mixing problem types and spacing out practice both help people learn maths. Most of these studies are with school pupils and students, not adults training mental arithmetic. That is why sums are mixed here and missed ones come back days later.', sources: [paper('Pooled studies of mixed practice, 2019', 'https://pubmed.ncbi.nlm.nih.gov/31556629/')] },
  estimate: { strength: 'Limited', text: 'We found no good trials of estimation training in adults. It is here because it is useful, and because it catches slips in exact answers.', sources: [] },
  breath: { strength: 'Small but real', text: 'Across 111 trials, mindfulness training improved sustained attention, and studies of healthy adults find small gains. In one trial of 42 beginners, 13 minutes a day improved attention and memory after eight weeks, but not after four.', sources: [paper('111 pooled trials', 'https://pubmed.ncbi.nlm.nih.gov/37578065/'), paper('13 minutes a day trial', 'https://pubmed.ncbi.nlm.nih.gov/30153464/')] },
  nback: { strength: 'Mostly this task', text: 'People get better at this task and ones like it. Reviews that compare it with other activities find no convincing gains in intelligence or everyday thinking, so it isn’t part of the Short or Standard session.', sources: [paper('Review of 87 publications, 2016', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4968033')] },
  hold: { strength: 'A test, not a treatment', text: 'Researchers use this task to measure attention. We found no good evidence that practising it improves attention elsewhere.', sources: [] },
  deep: { strength: 'Practical', text: 'This is real work with fewer distractions, not a proven treatment. Its value is the work you get done and the habit of returning to it.', sources: [] },
};

// The lesson that helps most with each exercise.
export const LESSON_FOR = {
  vault: 'Turn numbers into pictures', palace: 'Build a memory palace', sprint: 'Multiplication shortcuts', estimate: 'Calculate from left to right',
  deduction: 'The four conditional moves', ordering: 'Hunt for the counterexample', flaws: 'Five questions for any claim',
  breath: 'Train your attention with your breath', evidence: 'Think in 10,000 people', nback: 'Protect your attention', hold: 'Protect your attention', deep: 'Protect your attention',
};
