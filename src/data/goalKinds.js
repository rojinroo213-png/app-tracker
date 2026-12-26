/** What a goal can measure in each category. Choosing one sets how it is counted. */
import { CAT } from './categories';

const kind = (id, label, type, unit, frame, example, extra) => ({ id, label, type, unit, frame, example, ...extra });
const hours = (example, label = 'Hours spent') => kind('hours', label, 'total', 'hours', 'month', example);
const times = (example, label = 'Times a week') => kind('times', label, 'times', 'times', 'week', example);

const KINDS = {
  sport: () => [kind('km', 'Distance', 'total', 'km', 'long', 'Run 50 km'), times('Train 3 times a week', 'Sessions a week'), hours('Train 20 hours', 'Training hours')],
  books: () => [kind('books', 'Books finished', 'total', 'books', 'long', 'Read 12 books'), kind('pages', 'Pages read', 'total', 'pages', 'month', 'Read 300 pages'), hours('Read 10 hours', 'Reading hours')],
  learning: () => [hours('Study Italian for 40 hours', 'Study hours'), kind('lessons', 'Lessons done', 'total', 'lessons', 'long', 'Finish 30 lessons'), times('Study 4 times a week', 'Sessions a week'), kind('pages', 'Pages studied', 'total', 'pages', 'month', 'Study 100 pages')],
  finance: () => [kind('save', 'Money saved', 'total', '€', 'long', 'Save 5,000'), kind('spend', 'Spending limit', 'under', '€', 'month', 'Spend under 900')],
  health: (p) => [kind('weight', 'Reach a weight', 'reach', p.weightUnit, 'long', 'Reach my target weight'), kind('steps', 'Steps', 'total', 'steps', 'week', 'Walk 50,000 steps'), times('Check in 3 times a week', 'Records a week')],
  sleep: () => [kind('sleep', 'Hours a night', 'maintain', 'hours', 'long', 'Sleep 8 hours a night'), times('Log 7 nights', 'Nights logged')],
  social: () => [times('See friends twice a week', 'Moments a week'), hours('10 hours with family', 'Hours together')],
  work: () => [hours('60 hours of deep work', 'Work hours'), times('5 work blocks a week', 'Sessions a week')],
  podcast: () => [kind('episodes', 'Episodes', 'total', 'episodes', 'month', 'Listen to 8 episodes'), hours('Listen 10 hours', 'Listening hours'), times('Listen 3 times a week')],
  food: () => [kind('meals', 'Meals logged', 'total', 'meals', 'week', 'Log 14 meals'), kind('water', 'Water', 'total', 'ml', 'week', 'Drink 14,000 ml')],
  home: () => [times('Clean twice a week'), hours('8 hours on the home')],
};

export function goalKinds(cat, profile) {
  if (KINDS[cat]) return KINDS[cat](profile);
  const unit = CAT[cat]?.unit;
  return [
    ...(unit ? [kind('count', `${unit[0].toUpperCase()}${unit.slice(1)}`, 'total', unit, 'month', `12 ${unit} this month`, { key: 'count' })] : []),
    times('3 times a week'), hours('10 hours this month'),
  ];
}
