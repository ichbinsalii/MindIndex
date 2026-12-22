import type { GuideContent } from './types';

/**
 * English guide content (source locale). Every claim is tied to verified references listed
 * below; see docs/GUIDE_SOURCES.md for what each reference supports and how it was checked.
 */
export const guideEn: GuideContent = {
  domains: {
    reaction: {
      domain: 'reaction',
      intro: 'Shows how quickly you respond to a signal.',
      measures:
        'How quickly you tap when a simple signal appears after an unpredictable wait. Your result is the median of your valid responses in a session.',
      doesNotMeasure:
        'It is not a measure of intelligence, health or general ability. It reflects this task, on this phone, compared with your own earlier sessions.',
      factors: [
        {
          id: 'reaction-sleep',
          title: 'Sleep loss',
          body: 'In many laboratory studies, a short or missed night of sleep reliably slowed simple responses. It shows up most as occasional very slow taps, and several short nights in a row added up.',
          evidence: 'strong',
          refs: ['lim2010', 'vandongen2003', 'basner2011'],
          relatedVariable: 'sleepHours',
        },
        {
          id: 'reaction-time-of-day',
          title: 'Time of day',
          body: 'Alertness rises and falls across the day, and studies find response speed follows it. How much depends on whether you are more of a morning or an evening person.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'reaction-caffeine',
          title: 'Caffeine',
          body: 'In studies, moderate amounts of caffeine tended to speed up responses and raise alertness for a while. Caffeine later in the day was also linked to shorter, lighter sleep that night.',
          evidence: 'moderate',
          refs: ['mclellan2016', 'gardiner2023'],

        },
        {
          id: 'reaction-alcohol',
          title: 'Alcohol the evening before',
          body: 'Studies of the day after heavy drinking found slower psychomotor speed, when blood alcohol was close to zero. The number of studies is small and results varied.',
          evidence: 'limited',
          refs: ['gunn2018'],
        },
        {
          id: 'reaction-illness',
          title: 'A cold or similar illness',
          body: 'In one study that tested people before and during a common cold, responses were slower while they were ill. This is a single study, so treat it as a hint rather than a rule.',
          evidence: 'limited',
          refs: ['smith2012'],
        },
        {
          id: 'reaction-practice',
          title: 'Practice and familiarity',
          body: 'Repeating a speed task tends to make people a little faster, especially in the early sessions. For simple tasks like this one the gain is usually smaller than for more complex ones.',
          evidence: 'strong',
          refs: ['scharfenBlum2018', 'bartels2010'],
        },
      ],
      actions: [
        {
          id: 'reaction-protect-sleep',
          title: 'Protect your sleep',
          body: 'Aim for enough sleep on most nights. In one study, two weeks of four or six hours in bed each night added up to steadily slower responses, and people underrated how much it showed.',
          evidence: 'moderate',
          refs: ['vandongen2003', 'lim2010'],
          experimentKind: 'consistent_sleep',
        },
        {
          id: 'reaction-consistent-time',
          title: 'Test at a similar time each day',
          body: 'Because speed shifts across the day, testing at about the same time makes your sessions easier to compare with each other.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'reaction-late-screens',
          title: 'Wind down screens before bed',
          body: 'In one controlled study, reading on a light-emitting screen before bed made people take longer to fall asleep and left them less alert the next morning than reading a printed book.',
          evidence: 'limited',
          refs: ['chang2015'],
          experimentKind: 'less_late_screen',
        },
        {
          id: 'reaction-move',
          title: 'Move during the day',
          body: 'A single bout of exercise was followed by slightly better task performance on average, though the effect was small. Whether regular exercise improves tasks like this over months is still debated.',
          evidence: 'mixed',
          refs: ['chang2012', 'ludyga2020', 'ciria2023'],
        },
      ],
      weakEvidence:
        'Reaction-time games make you faster at those games, but there is little evidence that this carries over to everyday life. This guide does not recommend supplements or "focus" products.',
    },

    attention: {
      domain: 'attention',
      intro: 'Shows how well you distinguish targets from other signals.',
      measures:
        'How well you keep responding to frequent circles while holding back on the rarer diamonds. The app shows the number of mistakes. The day comparisons use a score (d′) that separates telling the two apart from simply tapping more or less often.',
      doesNotMeasure:
        'It does not measure how attentive you are in daily life, and it says nothing about any condition. It reflects this task compared with your own earlier sessions.',
      factors: [
        {
          id: 'attention-sleep',
          title: 'Sleep loss',
          body: 'Two large meta-analyses found that both a missed night and several short nights lowered sustained-attention performance. This is one of the most consistent findings in the field.',
          evidence: 'strong',
          refs: ['lim2010', 'lowe2017'],
          relatedVariable: 'sleepHours',
        },
        {
          id: 'attention-time-of-day',
          title: 'Time of day',
          body: 'Attention tasks are among those that vary with the body clock in studies. The best time differs between people, partly with whether you are a morning or an evening type.',
          evidence: 'moderate',
          refs: ['schmidt2007'],
        },
        {
          id: 'attention-tiredness',
          title: 'Feeling worn out',
          body: 'Watching for rare events is effortful, and in studies performance tends to drift down the longer it goes on. Starting a session already tired may leave less room for that effort.',
          evidence: 'limited',
          refs: ['warm2008'],
          relatedVariable: 'fatigue',
        },
        {
          id: 'attention-notifications',
          title: 'Notifications and interruptions',
          body: 'In one experiment, simply hearing or feeling a phone notification during an attention task lowered performance, even without picking up the phone.',
          evidence: 'limited',
          refs: ['stothart2015'],
        },
        {
          id: 'attention-hydration',
          title: 'Being quite dehydrated',
          body: 'A meta-analysis found that attention tasks were among those most affected by dehydration, mainly when people had lost more than about 2% of body weight in fluid, for example after heavy sweating.',
          evidence: 'moderate',
          refs: ['wittbrodt2018'],
        },
        {
          id: 'attention-alcohol',
          title: 'Alcohol the evening before',
          body: 'Studies of the day after heavy drinking found lower sustained attention, when blood alcohol was close to zero. The studies are few and their estimates are wide.',
          evidence: 'moderate',
          refs: ['gunn2018'],
        },
      ],
      actions: [
        {
          id: 'attention-protect-sleep',
          title: 'Protect your sleep',
          body: 'Getting enough sleep is the most direct way to avoid the sleep-loss effects seen in research. Several short nights tend to add up.',
          evidence: 'moderate',
          refs: ['lowe2017', 'vandongen2003'],
          experimentKind: 'consistent_sleep',
        },
        {
          id: 'attention-silence',
          title: 'Silence notifications and do one thing',
          body: 'Put the phone on silent during the session and, if you like, during focused work. Notifications alone disrupted an attention task in one study.',
          evidence: 'limited',
          refs: ['stothart2015'],
          experimentKind: 'focused_work',
        },
        {
          id: 'attention-consistent-time',
          title: 'Test at a similar time each day',
          body: 'Attention shifts with the body clock, so a regular testing time makes day-to-day comparisons fairer.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'attention-pause',
          title: 'Pause before testing after long focus',
          body: 'Short breaks reliably helped people feel less tired in a meta-analysis. Their effect on task performance was small and inconsistent, so see it as a comfort rather than a fix.',
          evidence: 'mixed',
          refs: ['albulescu2022', 'ariga2011'],
        },
      ],
      weakEvidence:
        'Training on attention games improves those games, but the research so far shows little transfer to everyday attention. This guide does not recommend supplements or "focus" products.',
    },

    working_memory: {
      domain: 'working_memory',
      intro: 'Shows how well you recognise the letter from two steps back.',
      measures:
        'How well you notice when a letter matches the one shown two steps earlier, while the sequence keeps moving. The app shows the number of mistakes. The day comparisons use a score (d′) that balances matches caught against false alarms.',
      doesNotMeasure:
        'It is not a measure of memory in general, intelligence or any condition. It reflects this 2-back task compared with your own earlier sessions.',
      factors: [
        {
          id: 'wm-sleep',
          title: 'Sleep loss',
          body: 'In a meta-analysis of sleep-deprivation studies, working-memory tasks showed moderate drops after a missed night. Several short nights also lowered performance on related tasks.',
          evidence: 'moderate',
          refs: ['lim2010', 'lowe2017'],
          relatedVariable: 'sleepHours',
        },
        {
          id: 'wm-stress',
          title: 'Acute stress',
          body: 'A meta-analysis found that a stressful experience shortly before testing tended to lower working-memory performance. The size of this varied between studies and groups.',
          evidence: 'moderate',
          refs: ['shields2016'],
          relatedVariable: 'stress',
        },
        {
          id: 'wm-time-of-day',
          title: 'Time of day',
          body: 'Tasks that hold and update information vary with the body clock in studies. Your own best time may differ from someone else’s.',
          evidence: 'moderate',
          refs: ['schmidt2007'],
        },
        {
          id: 'wm-phone',
          title: 'A phone within reach',
          body: 'A meta-analysis found a small drop in working-memory scores when a phone was simply nearby, but no statistically significant differences on the other measures. The studies were often small, so the finding is uncertain.',
          evidence: 'mixed',
          refs: ['parry2024'],
        },
        {
          id: 'wm-alcohol',
          title: 'Alcohol the evening before',
          body: 'Studies of the day after heavy drinking found lower short-term memory performance. The number of studies is small and the estimates are wide.',
          evidence: 'limited',
          refs: ['gunn2018'],
        },
        {
          id: 'wm-practice',
          title: 'Practice and familiarity',
          body: 'Repeating a working-memory task reliably improves results on that task and sometimes on closely related tasks. Early gains are often familiarity with the task rather than a change in memory.',
          evidence: 'strong',
          refs: ['simons2016', 'melbyLervag2016', 'scharfen2018'],
        },
      ],
      actions: [
        {
          id: 'wm-protect-sleep',
          title: 'Protect your sleep',
          body: 'Getting enough sleep avoids the sleep-loss effects seen in research on tasks like this one.',
          evidence: 'moderate',
          refs: ['lim2010', 'lowe2017'],
          experimentKind: 'consistent_sleep',
        },
        {
          id: 'wm-phone-away',
          title: 'Phone silent and out of sight',
          body: 'Silencing notifications removes a known interruption. Putting the phone out of sight costs nothing, though the evidence that its mere presence matters is mixed.',
          evidence: 'mixed',
          refs: ['stothart2015', 'parry2024'],
          experimentKind: 'focused_work',
        },
        {
          id: 'wm-consistent-time',
          title: 'Test at a similar time each day',
          body: 'A regular testing time keeps the body clock from adding its own ups and downs to your results.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'wm-move',
          title: 'Move during the day',
          body: 'A single bout of exercise was followed by slightly better task performance on average. Evidence that regular exercise improves tasks like this over months is mixed.',
          evidence: 'mixed',
          refs: ['chang2012', 'ludyga2020', 'ciria2023'],
        },
      ],
      weakEvidence:
        'Working-memory training improves the trained task, but a large meta-analysis found no convincing transfer to reasoning, reading or arithmetic. This guide does not recommend supplements or "focus" products.',
    },

    processing_speed: {
      domain: 'processing_speed',
      intro: 'Shows how many correct matching decisions you make per minute.',
      measures:
        'How many symbol–digit pairs you correctly judge as matching the key or not, per minute. It mixes visual search, quick decisions and tapping.',
      doesNotMeasure:
        'It is not a measure of intelligence or how quickly you think in general, and it says nothing about any condition. It reflects this task compared with your own earlier sessions.',
      factors: [
        {
          id: 'ps-sleep',
          title: 'Sleep loss',
          body: 'After a missed night, speed on symbol–digit style tasks dropped in studies, though less than on simple attention tasks. Accuracy on these tasks changed little.',
          evidence: 'moderate',
          refs: ['lim2010'],
          relatedVariable: 'sleepHours',
        },
        {
          id: 'ps-practice',
          title: 'Practice and familiarity',
          body: 'Speed tasks get faster with repetition, and more so for complex ones like this than for simple reaction tasks. In a meta-analysis the gains had not levelled off by the fourth session.',
          evidence: 'strong',
          refs: ['scharfenBlum2018', 'bartels2010'],
        },
        {
          id: 'ps-time-of-day',
          title: 'Time of day',
          body: 'Performance on many timed tasks moves with the body clock, and the best time differs between people.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'ps-illness',
          title: 'A cold or similar illness',
          body: 'In one study, people with a cold were slower on reaction-time tests and at taking in new information than when they were well. This is a single study.',
          evidence: 'limited',
          refs: ['smith2012'],
        },
        {
          id: 'ps-alcohol',
          title: 'Alcohol the evening before',
          body: 'Studies of the day after heavy drinking found slower psychomotor speed. The number of studies is small and results varied.',
          evidence: 'limited',
          refs: ['gunn2018'],
        },
      ],
      actions: [
        {
          id: 'ps-protect-sleep',
          title: 'Protect your sleep',
          body: 'Getting enough sleep avoids the slowing seen after sleep loss in research.',
          evidence: 'moderate',
          refs: ['lim2010', 'vandongen2003'],
          experimentKind: 'consistent_sleep',
        },
        {
          id: 'ps-consistent-time',
          title: 'Test at a similar time each day',
          body: 'A regular testing time makes your sessions easier to compare.',
          evidence: 'moderate',
          refs: ['schmidt2007', 'blatter2007'],
        },
        {
          id: 'ps-quiet',
          title: 'Test somewhere quiet, phone silent',
          body: 'Notifications disrupted performance on a demanding task in one study. A quiet moment also makes sessions more alike.',
          evidence: 'limited',
          refs: ['stothart2015'],
          experimentKind: 'focused_work',
        },
        {
          id: 'ps-move',
          title: 'Move during the day',
          body: 'A single bout of exercise was followed by slightly better task performance on average. Evidence for longer-term gains is mixed.',
          evidence: 'mixed',
          refs: ['chang2012', 'ludyga2020', 'ciria2023'],
        },
      ],
      weakEvidence:
        'Speed games make you faster at those games, with little evidence of transfer to everyday tasks. This guide does not recommend supplements or "focus" products.',
    },
  },

  cards: [
    {
      id: 'one-day',
      title: 'Why one day says little',
      body: 'In a study with 100 daily sessions per person, true good and bad days were small; most variation was moment to moment. Averaging many short sessions gives a much steadier picture than any single one.',
      refs: ['schmiedek2013', 'sliwinski2018'],
    },
    {
      id: 'baseline',
      title: 'What your baseline is',
      body: 'Your baseline is the middle of your early sessions, after a first practice session that is set aside because scores rise quickly at the start. It is the zero point of the day comparisons in Insights. It is made only from your own sessions, never from other people’s.',
      refs: ['bartels2010', 'leys2013'],
    },
    {
      id: 'practice',
      title: 'Practice effects',
      body: 'Scores on repeated tests tend to rise for a while simply because the task becomes familiar. A rising line early on is expected and is not by itself a change in ability.',
      refs: ['scharfen2018', 'scharfenBlum2018', 'bartels2010'],
    },
    {
      id: 'sleep-reaction',
      title: 'Sleep and reaction time',
      body: 'Simple reaction tasks are among the most sleep-sensitive measures studied. Short nights mainly add occasional very slow responses, and people tend to underrate how much this shows.',
      refs: ['lim2010', 'basner2011', 'vandongen2003'],
    },
    {
      id: 'time-of-day',
      title: 'Time of day',
      body: 'Performance on attention, memory and speed tasks moves with the body clock, and morning and evening types peak at different times. Testing at a similar time each day may reduce variation linked to the time of testing.',
      refs: ['schmidt2007', 'blatter2007'],
    },
    {
      id: 'associations',
      title: 'Associations are not causes',
      body: 'A pattern between a habit and your results can run in either direction, or both can follow something else. Even in large research literatures on media use and attention, the direction is still unsettled.',
      refs: ['uncapher2018', 'parryLeRoux2021'],
    },
    {
      id: 'brain-games',
      title: 'Why brain games rarely transfer',
      body: 'Practising a task reliably improves that task and sometimes closely related tasks. Reviews find little evidence that the gains reach different tasks or everyday life, which is why this app tracks rather than trains.',
      refs: ['simons2016', 'melbyLervag2016'],
    },
    {
      id: 'screens-attention',
      title: 'Screens, multitasking and attention',
      body: 'People who juggle many media at once sometimes do worse on attention tasks, but many studies find no difference and the pooled association is small. It is not known which comes first, and a phone merely lying nearby showed only a small, uncertain effect.',
      refs: ['uncapher2018', 'parryLeRoux2021', 'parry2024'],
    },
  ],

  references: [
    {
      id: 'lim2010',
      citation:
        'Lim, J., & Dinges, D. F. (2010). A meta-analysis of the impact of short-term sleep deprivation on cognitive variables. Psychological Bulletin, 136(3), 375–389.',
      url: 'https://doi.org/10.1037/a0018883',
    },
    {
      id: 'vandongen2003',
      citation:
        'Van Dongen, H. P. A., Maislin, G., Mullington, J. M., & Dinges, D. F. (2003). The cumulative cost of additional wakefulness: Dose-response effects on neurobehavioral functions and sleep physiology from chronic sleep restriction and total sleep deprivation. Sleep, 26(2), 117–126.',
      url: 'https://doi.org/10.1093/sleep/26.2.117',
    },
    {
      id: 'basner2011',
      citation:
        'Basner, M., & Dinges, D. F. (2011). Maximizing sensitivity of the psychomotor vigilance test (PVT) to sleep loss. Sleep, 34(5), 581–591.',
      url: 'https://doi.org/10.1093/sleep/34.5.581',
    },
    {
      id: 'lowe2017',
      citation:
        'Lowe, C. J., Safati, A., & Hall, P. A. (2017). The neurocognitive consequences of sleep restriction: A meta-analytic review. Neuroscience & Biobehavioral Reviews, 80, 586–604.',
      url: 'https://doi.org/10.1016/j.neubiorev.2017.07.010',
    },
    {
      id: 'schmidt2007',
      citation:
        'Schmidt, C., Collette, F., Cajochen, C., & Peigneux, P. (2007). A time to think: Circadian rhythms in human cognition. Cognitive Neuropsychology, 24(7), 755–789.',
      url: 'https://doi.org/10.1080/02643290701754158',
    },
    {
      id: 'blatter2007',
      citation:
        'Blatter, K., & Cajochen, C. (2007). Circadian rhythms in cognitive performance: Methodological constraints, protocols, theoretical underpinnings. Physiology & Behavior, 90(2–3), 196–208.',
      url: 'https://doi.org/10.1016/j.physbeh.2006.09.009',
    },
    {
      id: 'mclellan2016',
      citation:
        'McLellan, T. M., Caldwell, J. A., & Lieberman, H. R. (2016). A review of caffeine’s effects on cognitive, physical and occupational performance. Neuroscience & Biobehavioral Reviews, 71, 294–312.',
      url: 'https://doi.org/10.1016/j.neubiorev.2016.09.001',
    },
    {
      id: 'gardiner2023',
      citation:
        'Gardiner, C., Weakley, J., Burke, L. M., Roach, G. D., Sargent, C., Maniar, N., Townshend, A., & Halson, S. L. (2023). The effect of caffeine on subsequent sleep: A systematic review and meta-analysis. Sleep Medicine Reviews, 69, 101764.',
      url: 'https://doi.org/10.1016/j.smrv.2023.101764',
    },
    {
      id: 'gunn2018',
      citation:
        'Gunn, C., Mackus, M., Griffin, C., Munafò, M. R., & Adams, S. (2018). A systematic review of the next-day effects of heavy alcohol consumption on cognitive performance. Addiction, 113(12), 2182–2193.',
      url: 'https://doi.org/10.1111/add.14404',
    },
    {
      id: 'smith2012',
      citation:
        'Smith, A. P. (2012). Effects of the common cold on mood, psychomotor performance, the encoding of new information, speed of working memory and semantic processing. Brain, Behavior, and Immunity, 26(7), 1072–1076.',
      url: 'https://doi.org/10.1016/j.bbi.2012.06.012',
    },
    {
      id: 'wittbrodt2018',
      citation:
        'Wittbrodt, M. T., & Millard-Stafford, M. (2018). Dehydration impairs cognitive performance: A meta-analysis. Medicine & Science in Sports & Exercise, 50(11), 2360–2368.',
      url: 'https://doi.org/10.1249/MSS.0000000000001682',
    },
    {
      id: 'warm2008',
      citation:
        'Warm, J. S., Parasuraman, R., & Matthews, G. (2008). Vigilance requires hard mental work and is stressful. Human Factors, 50(3), 433–441.',
      url: 'https://doi.org/10.1518/001872008X312152',
    },
    {
      id: 'stothart2015',
      citation:
        'Stothart, C., Mitchum, A., & Yehnert, C. (2015). The attentional cost of receiving a cell phone notification. Journal of Experimental Psychology: Human Perception and Performance, 41(4), 893–897.',
      url: 'https://doi.org/10.1037/xhp0000100',
    },
    {
      id: 'shields2016',
      citation:
        'Shields, G. S., Sazma, M. A., & Yonelinas, A. P. (2016). The effects of acute stress on core executive functions: A meta-analysis and comparison with cortisol. Neuroscience & Biobehavioral Reviews, 68, 651–668.',
      url: 'https://doi.org/10.1016/j.neubiorev.2016.06.038',
    },
    {
      id: 'parry2024',
      citation:
        'Parry, D. A. (2024). Does the mere presence of a smartphone impact cognitive performance? A meta-analysis of the “brain drain effect”. Media Psychology, 27(5), 737–762.',
      url: 'https://doi.org/10.1080/15213269.2023.2286647',
    },
    {
      id: 'uncapher2018',
      citation:
        'Uncapher, M. R., & Wagner, A. D. (2018). Minds and brains of media multitaskers: Current findings and future directions. Proceedings of the National Academy of Sciences, 115(40), 9889–9896.',
      url: 'https://doi.org/10.1073/pnas.1611612115',
    },
    {
      id: 'parryLeRoux2021',
      citation:
        'Parry, D. A., & le Roux, D. B. (2021). “Cognitive control in media multitaskers” ten years on: A meta-analysis. Cyberpsychology: Journal of Psychosocial Research on Cyberspace, 15(2), Article 7.',
      url: 'https://doi.org/10.5817/CP2021-2-7',
    },
    {
      id: 'scharfen2018',
      citation:
        'Scharfen, J., Peters, J. M., & Holling, H. (2018). Retest effects in cognitive ability tests: A meta-analysis. Intelligence, 67, 44–66.',
      url: 'https://doi.org/10.1016/j.intell.2018.01.003',
    },
    {
      id: 'scharfenBlum2018',
      citation:
        'Scharfen, J., Blum, D., & Holling, H. (2018). Response time reduction due to retesting in mental speed tests: A meta-analysis. Journal of Intelligence, 6(1), 6.',
      url: 'https://doi.org/10.3390/jintelligence6010006',
    },
    {
      id: 'bartels2010',
      citation:
        'Bartels, C., Wegrzyn, M., Wiedl, A., Ackermann, V., & Ehrenreich, H. (2010). Practice effects in healthy adults: A longitudinal study on frequent repetitive cognitive testing. BMC Neuroscience, 11, 118.',
      url: 'https://doi.org/10.1186/1471-2202-11-118',
    },
    {
      id: 'simons2016',
      citation:
        'Simons, D. J., Boot, W. R., Charness, N., Gathercole, S. E., Chabris, C. F., Hambrick, D. Z., & Stine-Morrow, E. A. L. (2016). Do “brain-training” programs work? Psychological Science in the Public Interest, 17(3), 103–186.',
      url: 'https://doi.org/10.1177/1529100616661983',
    },
    {
      id: 'melbyLervag2016',
      citation:
        'Melby-Lervåg, M., Redick, T. S., & Hulme, C. (2016). Working memory training does not improve performance on measures of intelligence or other measures of “far transfer”: Evidence from a meta-analytic review. Perspectives on Psychological Science, 11(4), 512–534.',
      url: 'https://doi.org/10.1177/1745691616635612',
    },
    {
      id: 'chang2012',
      citation:
        'Chang, Y. K., Labban, J. D., Gapin, J. I., & Etnier, J. L. (2012). The effects of acute exercise on cognitive performance: A meta-analysis. Brain Research, 1453, 87–101.',
      url: 'https://doi.org/10.1016/j.brainres.2012.02.068',
    },
    {
      id: 'ludyga2020',
      citation:
        'Ludyga, S., Gerber, M., Pühse, U., Looser, V. N., & Kamijo, K. (2020). Systematic review and meta-analysis investigating moderators of long-term effects of exercise on cognition in healthy individuals. Nature Human Behaviour, 4(6), 603–612.',
      url: 'https://doi.org/10.1038/s41562-020-0851-8',
    },
    {
      id: 'ciria2023',
      citation:
        'Ciria, L. F., Román-Caballero, R., Vadillo, M. A., Holgado, D., Luque-Casado, A., Perakakis, P., & Sanabria, D. (2023). An umbrella review of randomized control trials on the effects of physical exercise on cognition. Nature Human Behaviour, 7(6), 928–941.',
      url: 'https://doi.org/10.1038/s41562-023-01554-4',
    },
    {
      id: 'chang2015',
      citation:
        'Chang, A.-M., Aeschbach, D., Duffy, J. F., & Czeisler, C. A. (2015). Evening use of light-emitting eReaders negatively affects sleep, circadian timing, and next-morning alertness. Proceedings of the National Academy of Sciences, 112(4), 1232–1237.',
      url: 'https://doi.org/10.1073/pnas.1418490112',
    },
    {
      id: 'albulescu2022',
      citation:
        'Albulescu, P., Macsinga, I., Rusu, A., Sulea, C., Bodnaru, A., & Tulbure, B. T. (2022). “Give me a break!” A systematic review and meta-analysis on the efficacy of micro-breaks for increasing well-being and performance. PLOS ONE, 17(8), e0272460.',
      url: 'https://doi.org/10.1371/journal.pone.0272460',
    },
    {
      id: 'ariga2011',
      citation:
        'Ariga, A., & Lleras, A. (2011). Brief and rare mental “breaks” keep you focused: Deactivation and reactivation of task goals preempt vigilance decrements. Cognition, 118(3), 439–443.',
      url: 'https://doi.org/10.1016/j.cognition.2010.12.007',
    },
    {
      id: 'schmiedek2013',
      citation:
        'Schmiedek, F., Lövdén, M., & Lindenberger, U. (2013). Keeping it steady: Older adults perform more consistently on cognitive tasks than younger adults. Psychological Science, 24(9), 1747–1754.',
      url: 'https://doi.org/10.1177/0956797613479611',
    },
    {
      id: 'sliwinski2018',
      citation:
        'Sliwinski, M. J., Mogle, J. A., Hyun, J., Munoz, E., Smyth, J. M., & Lipton, R. B. (2018). Reliability and validity of ambulatory cognitive assessments. Assessment, 25(1), 14–30.',
      url: 'https://doi.org/10.1177/1073191116643164',
    },
    {
      id: 'leys2013',
      citation:
        'Leys, C., Ley, C., Klein, O., Bernard, P., & Licata, L. (2013). Detecting outliers: Do not use standard deviation around the mean, use absolute deviation around the median. Journal of Experimental Social Psychology, 49(4), 764–766.',
      url: 'https://doi.org/10.1016/j.jesp.2013.03.013',
    },
  ],
};
