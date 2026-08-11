/**
 * Layer 2 of the model: PERSON → **LIFE AREAS** → TRACKERS → LOGS → GOALS.
 *
 * Every area is available to everyone; the user activates the ones they want to
 * understand better. Nothing is tracked until an area is activated *and* a tracker
 * inside it is chosen.
 *
 * Colour note: there are sixteen areas and only eight validated categorical slots,
 * so an area's identity is carried by its **icon and name**, never by hue alone.
 * A slot is assigned when the user activates the area and then stored — colour
 * follows the entity, never its current rank. Past eight active areas, later ones
 * carry no slot and fold into "Other" in any multi-series chart.
 */

export const AREAS = [
  {
    id: 'health',
    name: 'Body & Health',
    icon: 'body',
    blurb: 'Weight, movement, sleep, food and how well you feel',
    subAreas: ['Body', 'Movement', 'Sleep', 'Nutrition', 'Medication', 'Health'],
  },
  {
    id: 'mind',
    name: 'Mind & Wellbeing',
    icon: 'mind',
    blurb: 'Mood, stress, energy and mental health',
    subAreas: ['Mood', 'Stress', 'Energy', 'Mental wellbeing'],
  },
  {
    id: 'relationships',
    name: 'Relationships',
    icon: 'relationship',
    blurb: 'Your relationship status, dating life and partner',
    subAreas: ['Status', 'Dating', 'Partner', 'Quality'],
  },
  {
    id: 'social',
    name: 'Friends & Social',
    icon: 'social',
    blurb: 'The people you see and how those hours feel',
    subAreas: ['Friends', 'Social activities', 'Quality'],
  },
  {
    id: 'family',
    name: 'Family',
    icon: 'family',
    blurb: 'Contact, visits and how family life is going',
    subAreas: ['Contact', 'Interactions', 'Quality'],
  },
  {
    id: 'work',
    name: 'Work & Job',
    icon: 'job',
    blurb: 'Your current employment, workload and satisfaction',
    subAreas: ['Job', 'Job search', 'Applications', 'Satisfaction'],
  },
  {
    id: 'career',
    name: 'Career',
    icon: 'career',
    blurb: 'The long game — skills, projects and achievements',
    subAreas: ['Skills', 'Projects', 'Achievements', 'Networking'],
  },
  {
    id: 'money',
    name: 'Money',
    icon: 'money',
    blurb: 'What comes in, what goes out, what stays',
    subAreas: ['Income', 'Expenses', 'Savings', 'Debts', 'Investments'],
  },
  {
    id: 'learning',
    name: 'Learning & Skills',
    icon: 'learning',
    blurb: 'Languages, courses and anything you are getting better at',
    subAreas: ['Languages', 'Skills', 'Courses', 'Reading'],
  },
  {
    id: 'habits',
    name: 'Habits & Routines',
    icon: 'habits',
    blurb: 'The small things you want to do consistently',
    subAreas: ['Habits', 'Routines', 'Consistency'],
  },
  {
    id: 'lifestyle',
    name: 'Lifestyle',
    icon: 'lifestyle',
    blurb: 'Leisure, screen time and how you spend free hours',
    subAreas: ['Leisure', 'Screen time', 'Substances', 'Daily life'],
  },
  {
    id: 'hobbies',
    name: 'Hobbies & Creativity',
    icon: 'hobbies',
    blurb: 'Making things, playing things, practising things',
    subAreas: ['Practice', 'Creating', 'Playing'],
  },
  {
    id: 'home',
    name: 'Home & Living',
    icon: 'home',
    blurb: 'Where you live and how it is holding up',
    subAreas: ['Living situation', 'Household', 'Maintenance'],
  },
  {
    id: 'digital',
    name: 'Digital Life',
    icon: 'digital',
    blurb: 'Screens, social media and attention',
    subAreas: ['Screen time', 'Social media', 'Focus'],
  },
  {
    id: 'growth',
    name: 'Personal Growth',
    icon: 'growth',
    blurb: 'Reflection, values and the things you are working on in yourself',
    subAreas: ['Reflection', 'Values', 'Milestones'],
  },
  {
    id: 'travel',
    name: 'Travel & Experiences',
    icon: 'travel',
    blurb: 'Trips, places and the experiences worth remembering',
    subAreas: ['Trips', 'Experiences', 'Places'],
  },
];

export const AREA_BY_ID = Object.fromEntries(AREAS.map((a) => [a.id, a]));

/** Areas most people want first — surfaced above the rest during onboarding. */
export const SUGGESTED_AREAS = ['health', 'mind', 'money', 'learning', 'work', 'relationships'];

export const MAX_COLOUR_SLOTS = 8;

/** The next free validated colour slot, or null once all eight are spoken for. */
export const nextSlot = (areaState) => {
  const taken = new Set(Object.values(areaState).map((a) => a.slot).filter(Boolean));
  for (let i = 1; i <= MAX_COLOUR_SLOTS; i += 1) if (!taken.has(i)) return i;
  return null;
};
