/** Starting text for the Yes Check page. Prince can change all of it at /admin/yes-check/page. */
export const YES_CHECK_PAGE = {
  title: 'The Yes Check',
  tagline: 'Not every idea deserves your yes.',
  introHeading: 'Find out which idea deserves yours',
  intro:
    'You probably have more ideas than you have room for, and each one feels urgent while it’s new.\n\nThe Yes Check is a free workbook that takes one idea through five honest questions. By the last page you’ll know what to do with it.',
  formHeading: 'Get the free workbook',
  formNote: 'You’ll also get our weekly newsletter. You can unsubscribe any time.',
  button: 'Send me the workbook',
  thanksHeading: 'Check your inbox',
  thanksText:
    'Your workbook is on its way. If you can’t see it in a few minutes, look in your spam or promotions folder for an email from Juice It Out.',
  questionsHeading: 'Five questions for one idea',
  questions: [
    'Why does this idea keep coming back to me?',
    'Who would it help, and what would change for them?',
    'Is it mine to carry, or am I only excited by it?',
    'Do I have the time, skill and room for it in this season?',
    'What would I put down to give it proper attention?',
  ],
  decisionsHeading: 'Then you make one decision',
  decisions: ['Develop now', 'Research', 'Revisit later', 'Let it go'],
  popupOn: true,
  popupHeading: 'Too many ideas? Pick the right one.',
  popupText: 'Get The Yes Check, a free workbook that takes one idea through five honest questions.',
  homeHeading: 'Not sure which idea deserves your yes?',
  homeText: 'Take one idea through five honest questions with The Yes Check, our free workbook, and decide what to do with it.',
  homeButton: 'Get The Yes Check',
};
export type YesCheckPage = typeof YES_CHECK_PAGE;
