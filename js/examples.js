/* ==========================================================================
   Prompt Forge - 25 worked examples.
   Each `raw` is deliberately rough: that is the input the engine is for.
   `why` explains the transformation so the pattern is learnable, not magical.
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && module.exports) { module.exports = api; }
  root.PromptExamples = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return [
    {
      id: 1,
      category: 'Email',
      title: 'Telling your boss you will be late',
      raw: 'email my boss i will be late',
      why: 'The rough version hides the three things a good email needs: the reason, the new arrival time, and what happens to anything already scheduled. The engine forces a subject line, a front-loaded ask, a concrete next step, a shorter mobile variant, and bracketed placeholders for the facts only you know.'
    },
    {
      id: 2,
      category: 'Email',
      title: 'Chasing a client who went quiet',
      raw: 'follow up with client who ghosted me, dont sound desperate',
      preset: { tone: 'warm but unhurried', length: '70 words' },
      why: '"Don\'t sound desperate" is a tone instruction most models miss because it is negative. The engine converts it into a positive register, a hard word budget, and a rule that the message must contain one easy way for the client to reply - which is what actually restarts stalled threads.'
    },
    {
      id: 3,
      category: 'Code',
      title: 'A file-renaming script',
      raw: 'python script to rename all files in a folder',
      why: 'Bare code asks produce code that works on the lucky path only. The engine demands the runtime version, collision handling, a dry-run mode, real error handling instead of silent passes, and the exact command to run it - the four things that separate a demo from a tool.'
    },
    {
      id: 4,
      category: 'Code',
      title: 'Chasing a re-render bug',
      raw: 'my react app keeps re rendering and i dont know why',
      why: 'Debug requests fail when the model guesses. The engine switches to an evidence template: symptom, ranked root causes with the evidence for each, a minimal diff, one command that proves the fix, plus a ban on inventing file names or line numbers you never provided.'
    },
    {
      id: 5,
      category: 'Code',
      title: 'Reviewing a slow query',
      raw: 'review my sql query for problems, its slow',
      why: 'Slow-query reviews drift into style opinions. This template forces severity ranking, an execution-plan check, and a "what is already fine" section, so effort lands on the index or join that is actually costing the seconds.'
    },
    {
      id: 6,
      category: 'Writing',
      title: 'Making a message sound professional',
      raw: 'make this sound more professional: "hey just checking if you got my last email maybe"',
      why: 'A single rewrite gets one taste. The engine asks for three variants (light polish, confident rewrite, maximum brevity), requires every original fact to survive, and demands the reasons for each change so your own writing improves too.'
    },
    {
      id: 7,
      category: 'Writing',
      title: 'Cutting a paragraph in half',
      raw: 'shorten this paragraph, keep the meaning',
      preset: { length: 'half the original length' },
      why: '"Keep the meaning" is the whole difficulty, so the engine makes it testable: the shortened version must retain every fact, number and claim, and must list anything ambiguous in the source instead of smoothing it away.'
    },
    {
      id: 8,
      category: 'Writing',
      title: 'Grammar cleanup without a rewrite',
      raw: 'fix the grammar in this paragraph but keep my voice',
      preset: { avoid: 'changing vocabulary, adding new sentences' },
      why: 'Most models "fix grammar" by rewriting you into a stranger. Here the constraints carry the weight: correct errors, preserve word choice and rhythm, and report each correction instead of applying it invisibly.'
    },
    {
      id: 9,
      category: 'Learning',
      title: 'Summarising a long report',
      raw: 'summarize this report for me',
      why: 'Summaries go wrong by adding meaning. The engine separates stated facts from implications, caps quotations at two, and adds the section nobody asks for but everybody needs: what the source does not cover that a reader will assume it does.'
    },
    {
      id: 10,
      category: 'Learning',
      title: 'Explaining a hard topic',
      raw: 'explain quantum computing',
      why: 'Two words, infinite possible answers. The engine insists on a one-sentence answer first, one analogy plus where that analogy breaks, a worked micro-example, and the top misconception dismantled on purpose - which is what turns recognition into understanding.'
    },
    {
      id: 11,
      category: 'Learning',
      title: 'Translating for a real reader',
      raw: 'translate this into spanish for our mexican customers',
      preset: { tone: 'neutral professional', outputFormat: 'translation, then notes, then one alternative' },
      why: 'Region and register are what make a translation usable. The engine captures es-419 and a professional register, keeps names and product terms untranslated, and asks for a back-translation so you can verify nothing drifted.'
    },
    {
      id: 12,
      category: 'Decisions',
      title: 'Choosing between two frameworks',
      raw: 'compare react and vue for my project',
      why: '"For my project" is doing no work yet. The engine forces weighted criteria before any comparison, scores with a stated basis, and requires the flip condition - the specific circumstance under which the recommendation should change.'
    },
    {
      id: 13,
      category: 'Decisions',
      title: 'Deciding on a job offer',
      raw: 'should i take the new job offer',
      preset: { audience: 'me, deciding this week' },
      why: 'Advice usually hedges. This template demands a recommendation with a confidence level, separates reversible from irreversible costs, and specifies the next physical action and its date - so the answer ends in motion, not in a mood.'
    },
    {
      id: 14,
      category: 'Decisions',
      title: 'Is this purchase worth it',
      raw: 'is it worth buying a thicker yoga mat, i get wrist pain',
      why: 'Small decisions still benefit from structure: what is being optimised (comfort, cost, portability), what evidence exists, and what to try first for free. The engine keeps the answer short but forces the trade-off into the open.'
    },
    {
      id: 15,
      category: 'Planning',
      title: 'Exam study plan',
      raw: 'study plan for the ielts exam',
      preset: { audience: 'me, working full time', context: '6 weeks until the exam, currently around B2, target 7.0, 90 minutes a day' },
      why: 'A plan without a time budget is a wish list. The supplied context becomes explicit assumptions, every task gets a "done when" criterion, and the critical path - the external feedback loop - is named instead of hidden.'
    },
    {
      id: 16,
      category: 'Planning',
      title: 'Launch roadmap',
      raw: 'roadmap to launch a mobile app in 3 months',
      why: 'Deadlines fail silently. The engine works backwards from the date, sizes tasks in hours, puts the buffer where it is visible, and requires a pre-agreed scope cut so slippage becomes a decision instead of a surprise.'
    },
    {
      id: 17,
      category: 'Planning',
      title: 'A weekend trip itinerary',
      raw: 'plan 3 days in lisbon in october, medium budget, we like food and walking',
      why: 'Travel plans need ordering logic, not a list of attractions. The template groups by geography to cut travel time, states the assumed budget in a currency, and flags anything that needs booking ahead.'
    },
    {
      id: 18,
      category: 'Marketing',
      title: 'Instagram caption for a bakery',
      raw: 'write an instagram caption for my bakery',
      preset: { audience: 'locals within 3 km who buy bread weekly' },
      why: 'Social copy dies from adjectives. The engine requires five hooks, one call to action phrased as the reader\'s benefit, verifiable specifics instead of "fresh and delicious", and a ban on invented claims, awards or fake urgency.'
    },
    {
      id: 19,
      category: 'Marketing',
      title: 'Landing page copy',
      raw: 'landing page copy for a budgeting app',
      preset: { outputFormat: 'hero headline, subhead, 3 feature blocks, FAQ, closing CTA' },
      why: 'Naming the page structure up front stops the model writing a wall of prose. The engine also enforces one action per screen and turns every vague benefit into either a specific or a bracketed placeholder you must fill with a real number.'
    },
    {
      id: 20,
      category: 'Marketing',
      title: 'A blog post that ranks and reads',
      raw: 'blog post about remote work',
      preset: { audience: 'managers of teams of 5-30 people', length: '900 words', tone: 'practical, no hype' },
      why: '"Blog post about X" produces 700 words of nothing. The engine pins audience, length, heading structure, one concrete example per section, and a rule against invented statistics - which is where most AI blog posts get caught out.'
    },
    {
      id: 21,
      category: 'Data',
      title: 'Cleaning a messy address list',
      raw: 'turn this messy address list into a table',
      preset: { outputFormat: 'markdown table with columns: name, street, city, postcode, country' },
      why: 'Data jobs need a schema declared before any row is touched. The engine fixes the columns and types, states the null and duplicate rules, requires row counts before and after, and forbids inventing anything to fill a gap.'
    },
    {
      id: 22,
      category: 'Data',
      title: 'A retention query',
      raw: 'sql query to find customers who did not order in 90 days',
      why: 'The ambiguity in this request is in the definition, not the syntax: does "no orders in 90 days" include customers who never ordered? The engine forces the definition, the date basis, and the row counts, so the query is checkable rather than plausible.'
    },
    {
      id: 23,
      category: 'Career',
      title: 'Stronger resume bullets',
      raw: 'improve my resume bullet points',
      preset: { audience: 'a recruiter screening for 6 seconds', avoid: 'buzzwords, inflated claims' },
      why: 'Resume rewrites usually invent numbers. This template rewrites each bullet as action + scope + result, brackets every metric you still have to supply, and lists which claims you must be able to defend in an interview.'
    },
    {
      id: 24,
      category: 'Productivity',
      title: 'Meeting notes into minutes',
      raw: 'turn these notes into minutes with action items',
      why: 'Minutes fail when discussion is recorded as decision. The engine separates the two, gives every action an owner and a due date or an honest bracket, and adds a distribution line you can paste straight into email or Slack.'
    },
    {
      id: 25,
      category: 'Image',
      title: 'An image prompt with direction',
      raw: 'make an image of a cyberpunk city in the rain',
      preset: { outputFormat: 'main prompt, negative prompt, parameters, two variants' },
      why: 'Image models obey physical detail, not praise. The engine rewrites mood words into subject, lens, light direction, colour temperature and palette, sets the aspect ratio, adds negatives, and flags likeness or copyright risk before you render.'
    }
  ];
});
