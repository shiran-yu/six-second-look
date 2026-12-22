// Everyday English words by what they do in a sentence, for finding the noun phrases of a job posting.
// Data only. None of these words is a requirement by itself: names of tools and skills live in lexicon.ts.

function words(...lines: string[]): ReadonlySet<string> {
  return new Set(lines.join(" ").split(" "));
}

// Words that never stand inside a term: a noun phrase ends in front of them.
export const functionWords = words(
  "a an the this that these those there here it its itself he she his her him they them their theirs we us our ours",
  "you your yours yourself i me my mine who whom whose which what when where why how whether if then than so because",
  "since until unless while although though however also too very just only even still yet already again once ever",
  "never always often sometimes usually in on at to for from by with without within into onto of off out up down over",
  "under above below between among across through throughout during before after around about against toward towards",
  "upon via per along alongside beyond behind beside besides near as like is are was were be been being am do does",
  "did done doing have has had having will would shall should can could may might must cannot can't won't don't not isn't aren't wasn't weren't doesn't didn't hasn't haven't wouldn't couldn't shouldn't",
  "no nor or and but both either neither each every any all some none such much many more most less least few several",
  "enough another other others same own etc eg ie e.g i.e vs versus plus well one two three four five six seven eight",
  "nine ten first second third you'll you're you've we're we'll we've they're it's that's let's who's what's yes",
  "please rather instead together apart ahead away back forward wherever whenever whatever whichever anything",
  "something everything nothing anyone someone everyone everybody anybody somebody nobody according due regarding",
  "concerning including include includes included excluding except despite amongst whilst onwards today tomorrow now",
  "later soon ago maybe perhaps indeed thus therefore hence otherwise meanwhile especially particularly namely",
  "specifically whoever lieu behalf amid amidst",
);

// Verbs of duties that are hardly ever nouns. Other forms ("manages", "managing") are found by rule.
export const plainVerbs = words(
  "accelerate accept accommodate accompany accomplish achieve acquire act adapt add address adhere adjust administer",
  "adopt advance advise advocate align allocate allow amplify analyse analyze anticipate apply appreciate approve",
  "arrange articulate assemble assert assess assign assist assume assure attain attend attract authorise authorize",
  "balance become begin belong bring build calculate carry catch celebrate champion clarify close collaborate collect",
  "combine come commit communicate compile complete comply compose comprehend conceive conduct configure confirm",
  "connect consider consolidate construct consult contribute convert convey cooperate coordinate co-ordinate correct",
  "correspond counsel create cultivate customise customize decide dedicate define delegate deliver demonstrate deploy",
  "derive describe detect determine develop devise diagnose differentiate direct discover discuss display dispose",
  "disseminate distribute diversify drive earn educate elevate eliminate embed embody embrace empower enable",
  "encourage enforce engage enhance enjoy enrich ensure enter entertain establish evaluate evolve examine exceed",
  "excel execute exercise exhibit expand expect expedite explain explore express extend extract facilitate",
  "familiarise familiarize feel find finish fit fix follow formulate foster fulfil fulfill gain gather generate get",
  "give go govern greet grow guarantee guide handle happen hear help hire hold identify illustrate implement improve",
  "incorporate increase influence inform initiate innovate inspect inspire install instruct integrate interact",
  "interface interpret introduce investigate invite involve join keep know lead learn leverage liaise listen live",
  "locate look love maintain make manage maximise maximize mediate meet mentor migrate minimise minimize mitigate",
  "modify monitor motivate move navigate negotiate nurture observe obtain offer operate optimise optimize organise",
  "organize originate outline overcome oversee own participate perform persuade pioneer possess prepare present",
  "preserve prevent prioritise prioritize proactively proceed procure produce promote propose protect prove provide",
  "publish pursue put reach read realise realize receive recognise recognize recommend reconcile recruit refine",
  "reflect refuse reinforce relate rely remain remove renew replace replenish reply represent require resolve respond",
  "restore retain retrieve run safeguard satisfy say see seek select sell send serve set shape share show simplify",
  "size solve speak specialise specialize specify spend spearhead stand start stay strengthen streamline strive",
  "structure submit succeed suggest supervise supply sustain synthesise synthesize tackle tailor take teach tell",
  "think thrive track transform translate troubleshoot turn understand undertake unlock update uphold use utilise",
  "utilize validate verify visit want welcome win work write deepen iterate surface unify unblock steer scale roll",
  "ideate conceptualise conceptualize contact bridge escalate evangelise evangelize embark empathise interview ship",
  "vary differ tie exist affect reduce decrease insure refer believe sit walk climb bend stoop kneel crouch stretch",
  "twist crawl conform depend mean qualify made brought seen built shown known drove led ran held kept met taught",
  "sold sent spent gave given gone went came took taken wrote chosen drawn grown thrown arise emerge occur redefine",
  "foresee forge harness hone ignite invest juggle mobilise mobilize multitask onboard persevere pertain pivot raise",
  "reimagine reinvent reside revamp revise stabilise stabilize strategise strategize synchronise synchronize touch",
  "vet worry disclose encounter restart automate architect query quantify instrument prescribe settle span outlast",
  "outperform withstand undergo surpass accrue amend annotate append arrive ask avoid await borrow browse buy",
  "chase circulate decorate deduct depart deter dig disassemble dismantle dispatch divide enlist enrol enroll enquire equip",
  "erect evacuate exploit fasten fetch fold fry grab hang interrogate isolate itemise itemize lay lend let loosen",
  "lubricate memorise memorize mend modernise modernize notify obey outfit peel polish pour prohibit propel pull push",
  "react reassure rebuild redesign regulate rehearse reimburse remind render reopen repay reuse revisit rewrite ride",
  "rinse roast scrape scrub sharpen shorten slice spread sterilise sterilize stir strip summon swap sweep tidy tighten",
  "transcribe uncover unload unpack wash wear weigh widen wipe wrap yield continue",
);

// Verbs that are nouns just as often: "test plans" and "a test plan". A verb only where a verb can stand.
export const nounVerbs = words(
  "answer audit brief budget chair change check clean coach control cook cost cover debug design document draft edit",
  "estimate file forecast fund grade host label launch load log map mark market measure mix model order pack paint",
  "partner patch pick pilot plan position practise process program project prototype purchase question rank record",
  "refactor release repair report request research restock review schedule scope score screen script source staff",
  "stock store study support survey target test time trade train transfer transport treat trial weld wire benchmark",
  "ticket triage tune fabricate flag influence shadow advise rotate engineer code sign name care need focus result",
  "balance state benefit experience lift reach respond issue return deal travel search call scan seal trace upgrade",
  "trim punch patrol post book invoice",
);

// "Testing", "planning": forms that name a kind of work and may start a term.
export const workNouns = words(
  "accounting advertising auditing banking baking bidding billing bookkeeping branding brazing broadcasting budgeting",
  "building casting catering cleaning climbing clothing coding computing consulting cooking copywriting coating",
  "cutting debugging drafting drawing dressing drilling driving editing engineering farming filing filming fencing",
  "fishing forecasting framing gardening grinding grouting hosting housekeeping invoicing joining kitting knitting",
  "landscaping lending licensing lighting machining manufacturing marketing measuring merchandising messaging milling",
  "mining modeling modelling moulding molding networking nursing onboarding operating packaging packing painting",
  "pipelining planning plastering plating plumbing pricing printing processing profiling programming prototyping",
  "publishing purchasing recruiting reporting restocking rigging roofing sampling scaffolding scheduling scripting",
  "sewing shipping soldering sourcing spraying stocking storytelling streaming surveying tailoring teaching ticketing",
  "tiling trading training troubleshooting tutoring underwriting warehousing wayfinding welding wiring writing",
  "testing learning monitoring positioning ranking targeting receiving outsourcing upholstering turning",
  "decision-making problem-solving",
);

// Adjectives that praise, count or place. They are cut from the front of a phrase.
export const vagueAdjectives = words(
  "able above-average accurate active actual actionable additional adequate advanced agile-minded aligned alternative",
  "amazing ambitious annual applicable appropriate approved assertive assigned attractive authentic autonomous",
  "available average aware awesome bad basic beautiful beneficial best better big bonus bold brand-new brilliant",
  "broad broader busy calm capable careful certain challenging clean clear close cohesive collaborative comfortable",
  "common compelling competent competitive complete complex comprehensive concise confident confidential consistent",
  "constant constructive contemporary continued continuous cool core correct creative critical cross-functional",
  "curious current customary customer-focused customer-facing cutting-edge daily day-to-day decent dedicated deep",
  "deeper deepest defined demanding demonstrable demonstrated dependable desirable desired detailed detail-oriented",
  "different difficult direct disciplined distinct diverse dynamic eager early easy effective efficient elegant",
  "eligible emerging empathetic end-to-end engaging enjoyable enough enthusiastic entire equal equivalent essential",
  "established everyday evident exact excellent exceptional exciting existing expert expected experienced extensive",
  "external extra extraordinary fair familiar fantastic fast fast-moving fast-paced favourable favorable final fine",
  "firm fit flexible fluent focused formal former foundational free frequent fresh friendly full full-time fun",
  "functional fundamental future general genuine given global good great greater greatest growing half hands-on happy",
  "hard hard-working healthy helpful high high-growth high-impact high-performing high-quality higher highest highly",
  "holistic honest ideal immediate impactful important impressive in-depth incoming incredible independent individual",
  "informal informed initial innovative insightful inspiring intellectual intelligent intense interested interesting",
  "intermediate internal international intuitive joint key large large-scale larger largest last late latest leading",
  "limited little live local long long-term loving low lower main major manageable mandatory massive meaningful",
  "measurable mid-level minimal minimum minor missing mission-critical mission-driven modern motivated",
  "multi-functional multiple mutual national native natural nearby neat necessary next new nice nice-to-have normal",
  "notable numerous obvious on-site ongoing open open-minded operational-minded optimal optional ordinary organised",
  "organized original outstanding overall particular part-time passionate past perfect permanent personable personal",
  "physical plain pleasant polished poor popular positive possible potential powerful practical pragmatic precise",
  "preferred present prestigious previous primary prior proactive professional proficient progressive prompt proper",
  "proud proven punctual qualified quick rapid rare ready real real-world reasonable recent recognised recognized",
  "recurring regional regular related relevant reliable remarkable remote repeatable reputable required resilient",
  "resourceful respected respectful responsible responsive rewarding rich right rigorous robust routine safe",
  "satisfactory scalable seamless seasonal seasoned self-motivated senior sensitive separate serious sharp short",
  "short-term sick significant similar simple single skilled slow small smaller smart smooth solid sound special",
  "specialised specialist specialized specific stable standard state-of-the-art steady straightforward strategic",
  "strong structured successful suitable super superb superior supportive sure tactical talented tangible",
  "team-oriented temporary thorough thoughtful tight timely tough traditional transferable transparent trusted",
  "typical ultimate unique unrivalled up-to-date upcoming urgent useful usual valid valuable varied various vast",
  "verbal versatile viable vibrant vital warm weekly monthly quarterly well-organised well-organized whole wide",
  "wide-ranging wider willing wonderful working world-class wrong young written first-class top top-tier",
  "best-in-class example sample late-night front post-launch in-house medium company-wide day-one next-generation",
  "bachelor's master's ever-changing fast-growing worldwide nationwide innate must-have added applied based combined",
  "continuing developed driven extended increasing increased leading-edge listed preferable proposed selected shared",
  "stated thriving understanding unified minded emotional overarching unparalleled unmatched substantial sustained",
  "hourly overnight adjacent underlying corresponding respective subsequent principal chief junior mid like-minded",
  "data-driven results-driven purpose-driven goal-oriented results-oriented customer-centric customer-obsessed",
  "user-centric people-first ambiguous nuanced completed tidy accredited paced associated needed",
);

// Adjectives that are vague alone but part of the term in front of a noun: "open source", "functional testing".
export const bindingAdjectives = words(
  "open general internal external physical special critical creative functional natural native continuous remote",
  "personal actual live",
);

// Nouns too wide, too personal or too much about the vacancy to end a term.
export const vagueNouns = words(
  "ability access accordance account accountability accuracy achievement action activity addition advantage age",
  "agreement aim ambition amount applicant application appreciation approach area array aspect asset assignment",
  "assistance association atmosphere attention attitude attribute audience authority availability aptitude awareness",
  "background base basis behaviour behavior belief benefit bit board body bonus boundary brand breadth break brief",
  "budget bunch business call candidate capability capacity care career case category cause center centre challenge",
  "chance change character choice circumstance citizen client climate colleague combination comfort commitment",
  "community company competence competency competitor complexity component concept concern condition confidence",
  "connection consideration consumer contact content context contribution control conversation core cost country",
  "course coverage craft credential criteria culture curiosity customer date day deadline deal decision degree",
  "delivery demand department depth desire detail development deliverable difference difficulty dimension direction",
  "discipline discretion diversity domain drive duration duty ease effect effectiveness efficiency effort element",
  "employee employer employment end energy engagement enthusiasm environment equipment error essence essential event",
  "evidence example excellence exception exchange excitement execution expansion expectation experience expert",
  "expertise exposure extent eye facility fact factor failure family feature feedback feel field figure finding fit",
  "flair floor fluency focus follow-up form foundation framework freedom frequency friend function fundamental future",
  "gap generation goal grasp ground group growth guidance guide guideline habit hand happiness head heart help high",
  "history home hour household human idea ideal identity image impact implementation importance improvement incident",
  "inclusion independence individual industry influence information initiative innovation input inquiry insight",
  "inspiration instance instinct instruction integrity intelligence intention interaction interest internet",
  "investment issue item job journey joy judgement judgment key kind knowledge lack language leader level life line",
  "link list local location look loop lot management manner market material matter maturity meaning means measure",
  "member mentality merit message method methodology milestone mind mindset minimum mission mode moment momentum",
  "month morning motivation move movement name nature need network note notice number object objective obligation",
  "obstacle occasion offer office opening operation opinion opportunity option order organisation organization origin",
  "outcome outlook output overview owner ownership pace package page part participant partner partnership party",
  "passion path pattern peer people percentage performance period permission person personality perspective phase",
  "philosophy picture piece place plan platform player pleasure plus point policy population portfolio position",
  "possibility potential power practice preference premise presence present pressure pride principle priority problem",
  "procedure process product professional proficiency profile program programme progress progression project",
  "promotion proof property proposal proposition prospect provider provision public purpose pursuit qualification",
  "quality quantity quarter question range rate ratio reality reason recognition record reference reflection regard",
  "region regulation relation relationship reputation request requirement resident resource respect response",
  "responsibility rest result return reward right risk role room rule safety satisfaction schedule scale scope season",
  "section sector segment sense sensitivity series service session set setting setup share shift side sight sign site",
  "situation size skill society solution sort source space spec specification spectrum speed spirit staff stage stake",
  "stakeholder standard start state status step stock store story strength structure student study stuff style",
  "subject success suite summary supplier support surrounding system talent target task team teammate technique",
  "technology tenure term thing thinking thought time title today tone tool top topic total touch town trajectory",
  "transparency trait travel treatment trend trust truth turn type understanding unit update usage use user value",
  "variety vendor version vertical view vision visit voice volume warehouse way week weekend willingness win word",
  "work worker workforce workload workplace workstream world year patient child adult pupil learner guest visitor",
  "passenger resume cv cover letter interview salary pay compensation insurance pension holiday vacation leave",
  "discount equity stipend perk allowance sabbatical paperwork evening night afternoon midnight hybrid onsite laptop",
  "phone computer desk manual manuals hire hires leadership communication interpersonal teamwork collaboration",
  "creativity humility empathy autonomy ambiguity urgency resilience punctuality flexibility adaptability trade",
  "alternative equivalent related similar other metric report document artifact approval constraint tradeoff",
  "trade-off dependency blocker bottleneck implication certificate certification licence license diploma",
  "accreditation inefficiency recommendation activation answer suggestion best-practice self minute second fun",
  "footprint agenda closure clarity consistency rigor rigour acumen alignment readiness openness dedication",
  "determination grit courage humor humour courtesy professionalism trustworthiness reliability contributor",
  "collaborator evangelist donation million thousand billion mail visa citizenship sponsorship nationality race",
  "gender religion headquarter footage lunch breakfast snack drink meal coffee gym parking scheme expense assumption",
  "iteration cadence rhythm motion theme lever silo vacuum scratch variation variance comparison subset limitation",
  "formula odor fume noise illness emphasis distinction determinant completion transition coordination engine cycle",
  "pocket ladder stair pc mileage equivalency",
);

// Words for people. "Site managers" are colleagues, not a skill.
export const personNouns = words(
  "accountant administrator adviser advisor agency agent analyst applicant architect artist assistant associate",
  "attorney author boss buyer candidate captain carer cashier champion chef citizen cleaner clerk clinician coach",
  "colleague communicator consultant contractor coordinator co-ordinator counterpart creator customer dealer dentist",
  "designer developer director distributor doctor driver editor educator electrician employee engineer executive",
  "expert facilitator family fellow foreman founder freelancer fundraiser generalist graduate guardian guru head",
  "individual inspector installer instructor intern interpreter inventor investigator investor journalist judge",
  "lawyer lead leader learner lecturer librarian manager marketer marketeer mechanic member mentor merchant minister",
  "nurse officer operative operator owner paralegal parent partner patient peer pharmacist photographer physician",
  "pilot planner player plumber politician practitioner principal producer professional professor programmer provider",
  "pupil receptionist recruiter regulator rep representative reporter researcher resident reviewer salesperson",
  "scientist secretary self-starter seller specialist staff stakeholder steward storyteller strategist",
  "student subcontractor sub-contractor superintendent supervisor supplier surgeon surveyor talent teacher teammate",
  "technician technologist tenant tester therapist thinker trainee trainer translator tutor undergraduate vendor",
  "veterinarian volunteer waiter welder worker writer person user ic ics pm pms vp svp evp ceo cto cfo coo csm csms",
  "finalist gp gps fte ftes ect ects nqt nqts team department squad crew committee council auditor controller lender",
  "borrower landlord homeowner spouse dependent dependant veteran builder solver problem-solver people man woman",
  "child baby toddler teenager adult pensioner parent sibling relative tourist traveller traveler shopper diner",
  "commuter neighbour neighbor spectator villager farmer inmate prisoner refugee evaluator",
);

// Words that end in the letters of an adjective but are nouns.
export const nounsLikeAdjectives = words(
  "appraisal approval arrival capital chemical clinic criminal deal denial diagnostic disposal dial electronic fabric",
  "festival graphic heuristic hospital journal logic manual material meal medal metal metric mineral music narrative",
  "objective pedal portal proposal protocol referral removal rental renewal retail retrieval signal statistic",
  "terminal textile traffic trial tutorial vegetable visual withdrawal archive drive vehicle table cable variable",
  "deliverable consumable collective automotive alcohol coral crystal decimal external goal label panel analytic",
  "economic ethic optic plastic robotic ceramic tactic topic cosmetic antibiotic mechanic acoustic aerobic basic",
  "fundraising locomotive preventive additive adhesive perishable valuable receivable payable credential topical",
  "aerospace medical pharmaceutical clinical",
);

// The last word of a phrase that names a kind of work or thing you can know: "tolerance analysis".
export const skillNouns = words(
  "accounting accounts administration analysis analyses analytics animation applications architecture architectures",
  "assembly assessment assessments assurance audits auditing automation benchmarking billing bookkeeping budgeting",
  "calibration campaigns certification certifications checks chemistry circuits claims cleaning code codes coding",
  "collection compliance components computing configuration construction contracts controls copywriting counselling",
  "counseling cutting databases dashboards data debugging defects design designs development diagnostics diagrams",
  "documentation documents drafting drawings editing engineering equipment estimation evaluation evaluations",
  "experimentation experiments fabrication finance forecasting forecasts forms frameworks governance hardware",
  "handling hygiene illustration infrastructure inspection inspections installation installations instrumentation",
  "instruments integration integrations inventory invoices investigations journalism languages law laws layouts",
  "learning legislation libraries licensing literature logistics machinery machines maintenance management",
  "manufacturing marketing materials mathematics mechanics mechanisms medicine merchandising messaging methodologies",
  "methods metrics migration migrations mitigation modeling modelling models monitoring negotiation negotiations",
  "networks onboarding operations optimisation optimization payments payroll photography physics pipelines planning",
  "plumbing policies policing preparation pricing principles procedures processes processing procurement production",
  "profiling programming programmes programs protocols prototypes prototyping psychology purchasing reconciliation",
  "reconciliations recordkeeping records recruitment regulation regulations rehabilitation remediation repair repairs",
  "replenishment reporting reports research resolution retention reviews roadmaps robotics safety sales sampling",
  "scheduling science sciences scripting security segmentation selling sensors services simulation simulations",
  "software sourcing specifications spreadsheets standards statistics strategy strategies structures supervision",
  "surveys symbols systems tactics taxation techniques technologies technology testing tests theory therapies therapy",
  "tooling tools tracking training transactions translation treatment troubleshooting tuning typography underwriting",
  "valuation valuations vehicles verification visualisation visualization warehousing welding wiring workflows",
  "writing tolerances fixtures valves pumps motors plans schedules lists levels appliances ledgers statements filings",
  "returns reactions",
);

// Names of days, months and places, which are written like the name of a tool.
export const calendarAndPlaces = words(
  "monday tuesday wednesday thursday friday saturday sunday january february march april june july august september",
  "october november december spring summer autumn winter christmas easter us usa uk eu uae england scotland wales",
  "ireland britain london europe america africa asia australia canada india china japan germany france spain italy",
  "poland portugal netherlands belgium switzerland austria sweden norway denmark finland brazil mexico singapore",
  "israel turkey greece romania ukraine philippines vietnam indonesia malaysia zealand california texas florida york",
  "washington oregon colorado arizona nevada utah illinois ohio michigan georgia virginia carolina massachusetts",
  "pennsylvania jersey maryland minnesota wisconsin tennessee boston chicago seattle austin denver atlanta dallas",
  "houston francisco angeles diego toronto vancouver sydney melbourne berlin paris amsterdam dublin edinburgh",
  "manchester birmingham leeds bristol glasgow american british european canadian australian asian african north",
  "south east west northern southern eastern western ca ny nj tx fl wa ma il pa va nc dc am pm est pst usd gbp eur",
);

// The states of the US by their two letters. Some mean something else too, so the place in the text decides.
export const stateCodes = words(
  "al ak az ar ca co ct de fl ga hi id il in ia ks ky la me md ma mi mn ms mo mt ne nv nh nj nm ny nc nd oh ok or pa",
  "ri sc sd tn tx ut vt va wa wv wi wy dc",
);

// What a job protects people from. "Suicide prevention" is a skill, and "suicide" is nothing to put on a resume.
export const harms = words(
  "abuse assault attack bullying cruelty death discrimination exploitation extremism harassment harm hate homicide murder",
  "neglect racism self-harm slavery suicide terrorism threat trafficking violence rape overdose addiction grooming",
);

// What the vacancy speaks about when it names one of these last: "Additional requirements", "Referral bonus".
export const vacancyNouns = words("requirement responsibility qualification bonus salary wage benefit perk allowance incentive");
