// The three demo pages and the job postings they are tested against.
// Every person, employer, school, address and posting here is invented.

import { column } from "./layout.ts";
import type { Face, Layout, Style } from "./layout.ts";

export type DemoResume = {
  slug: string; // says nothing about the job, which is the first question
  title: string;
  posting: string; // read the way a visitor's pasted posting is
  roleFoundBy: number; // how many of the eight sample reviewers pick the right job
  layout: Layout;
};

const A4 = { width: 595, height: 842 };
const LETTER = { width: 612, height: 792 };

function blank(face: Face, paper: { width: number; height: number }, bodySize: number, leading: number): Layout {
  return { face, ...paper, bodySize, leading, lines: [], blocks: [], dots: [] };
}

// One column, clear headings, what the posting asks for near the top: the page that reads fast.
function clearPage(): Layout {
  const layout = blank("sans", A4, 10.5, 1.45);
  const page = column(layout, 56, 483, 44);
  const body: Style = { size: 10.5 };
  const dates: Style = { size: 9.5, grey: true };
  const heading = (words: string): void => {
    page.space(15);
    page.text(words, { size: 9.5, bold: true, grey: true });
    page.space(-1);
    page.rule(0.3);
    page.space(7);
  };
  const job = (role: string, when: string, employer: string, points: readonly string[]): void => {
    page.row(role, { size: 11.5, bold: true }, when, dates);
    page.text(employer, body);
    page.space(2);
    page.bullets(points, body);
    page.space(9);
  };

  page.text("Imogen Farrowdale", { size: 27, bold: true });
  page.text("Staff Nurse, acute medicine", { size: 13 });
  page.space(1);
  page.text("Tarnley \u00b7 020 7946 0112 \u00b7 imogen.farrowdale@example.com", { size: 9.5, grey: true });

  heading("PROFILE");
  page.text(
    "Adult nurse with seven years on acute medical wards. I take charge of a 28-bed unit on nights, and I assess student nurses in practice.",
    body,
  );

  heading("REGISTRATION AND TRAINING");
  page.row("NMC Registration, adult field", body, "since 2018", dates);
  page.row("Immediate Life Support", body, "renewed 2025", dates);
  page.row("Practice Assessor", body, "2023", dates);

  heading("EXPERIENCE");
  job("Staff Nurse, Acute Medical Unit", "2021 \u2013 present", "Tarnley Royal Infirmary", [
    "Take charge of a 28-bed unit on night shifts, leading a team of five.",
    "Triage and patient assessment for up to 14 new admissions a shift.",
    "IV therapy, cannulation and venepuncture; medication rounds for eight patients.",
    "Trained 22 colleagues when the ward moved to electronic charting.",
  ]);
  job("Staff Nurse, Respiratory Ward", "2018 \u2013 2021", "Wexcombe General Hospital", [
    "Cared for patients on non-invasive ventilation and after tracheostomy.",
    "Planned discharges with physiotherapy and social care teams.",
    "Infection control link nurse: hand hygiene audit scores rose from 81% to 96%.",
  ]);
  job("Healthcare Assistant", "2016 \u2013 2018", "Wexcombe General Hospital", [
    "Vital signs, manual handling and personal care on an elderly care ward.",
    "Kept working bank shifts while studying for the degree.",
  ]);
  page.space(-9);

  heading("EDUCATION");
  page.row("BSc (Hons) Adult Nursing, University of Tarnley", body, "2018", dates);

  heading("LANGUAGES");
  page.text("English, Welsh", body);
  return layout;
}

// Two columns of small type with every tool and every number: the page that says too much.
function crowdedPage(): Layout {
  const layout = blank("sans", LETTER, 8, 1.24);
  const body: Style = { size: 8 };
  const small: Style = { size: 7.5 };

  const header = column(layout, 22, 568, 14);
  header.row(
    "Kofi Brandvold",
    { size: 15, bold: true },
    "Portland, Oregon \u00b7 503-555-0147 \u00b7 kofi.brandvold@example.com \u00b7 github.example/kbrandvold",
    small,
  );
  header.space(-2);
  header.text("Senior Backend Engineer \u2013 payments, ledgers, reconciliation", { size: 8.5 });
  header.space(3);
  header.rule(0.75);

  layout.blocks.push({ x: 0, y: 53, width: 180, height: LETTER.height - 53, tint: 0.07 });
  const side = column(layout, 22, 146, 60);
  const sideHeading = (words: string): void => {
    side.space(7);
    side.text(words, { size: 7, bold: true });
    side.space(1.5);
  };
  const list = (label: string, items: string): void => {
    side.text(label, { size: 7, italic: true, grey: true });
    side.text(items, small);
    side.space(2.5);
  };
  side.space(-7);
  sideHeading("SKILLS");
  list("Code", "Kotlin, Java, Go, Python, SQL, TypeScript, Bash");
  list("Data", "PostgreSQL, Kafka, Redis, DynamoDB, Elasticsearch");
  list("Infrastructure", "AWS, Kubernetes, Docker, Terraform, GitHub Actions, Jenkins, Linux, Grafana, Prometheus");
  list(
    "Practices",
    "Microservices, REST APIs, gRPC, CI/CD, Unit Testing, Code Review, System Design, Observability, Agile, on-call",
  );
  list(
    "Payments",
    "Card authorisation, ISO 8583, ACH, 3-D Secure, PCI DSS, tokenisation, chargebacks, disputes, reconciliation, double-entry ledgers",
  );
  sideHeading("CERTIFICATIONS");
  side.text("AWS Certified Developer, 2023", small);
  side.text("Certified Kubernetes Administrator, 2022", small);
  sideHeading("EDUCATION");
  side.text("BS Computer Science", { size: 7, bold: true });
  side.text("Marlow Falls University, 2015", small);
  side.text("Senior project: a card terminal emulator in C", small);
  side.text("Dean's list, six of eight semesters", small);
  sideHeading("OPEN SOURCE");
  side.text(
    "ledgerlint: a Go tool that checks double-entry postings balance before they are written. 1,900 stars, run in CI at four companies.",
    small,
  );
  sideHeading("TALKS");
  side.text("\"Exactly once is a lie we tell auditors\", Cascadia Payments Meetup, 2024", small);
  side.text("\"Ledgers for people who hate accounting\", company tech day, 2023", small);
  sideHeading("SPOKEN LANGUAGES");
  side.text("English, Twi, some Spanish", small);
  sideHeading("INTERESTS");
  side.text("Trail running, sourdough, restoring a 1984 synthesiser", small);
  sideHeading("REFERENCES");
  side.text("On request", small);

  const main = column(layout, 194, 396, 60);
  const mainHeading = (words: string): void => {
    main.text(words, { size: 7.4, bold: true });
    main.space(1);
  };
  const job = (role: string, when: string, points: readonly string[]): void => {
    main.row(role, { size: 7.8, bold: true }, when, small);
    main.bullets(points, body);
    main.space(4);
  };
  mainHeading("SUMMARY");
  main.text(
    "Backend engineer with ten years in payments. I build and run the services that authorise, capture and settle card and bank payments, and the ledgers behind them. Tech lead for a team of six at Tallybrook, where our services carry 1,400 payments a second at peak with 99.99% availability. I care about idempotency, clear runbooks and boring deploys. At home in Kotlin, Java, Go and SQL, and across design, code review, on-call and hiring.",
    body,
  );
  main.space(5);
  mainHeading("EXPERIENCE");
  job("Senior Backend Engineer, Tallybrook", "Mar 2022 \u2013 present", [
    "Tech lead for the six-person authorisation team: roadmap, design reviews and the on-call rota.",
    "Rebuilt the card authorisation path in Kotlin on Kafka, cutting p99 latency from 480 ms to 190 ms at 1,400 payments a second.",
    "Designed idempotency keys and a retry policy that took duplicate charges from 31 a month to none in 14 months.",
    "Moved 23 services from EC2 to Kubernetes with Terraform; deploys went from weekly to 40 a day through GitHub Actions.",
    "Led the PCI DSS Level 1 assessment for our services two years running, with no findings.",
    "Cut the PostgreSQL bill 38% by partitioning the ledger tables and archiving old entries to S3.",
    "Interviewed 60 candidates and mentored four engineers, two since promoted.",
  ]);
  job("Backend Engineer, Tallybrook", "Jun 2020 \u2013 Mar 2022", [
    "Wrote the double-entry ledger service in Kotlin and PostgreSQL that records every movement of money, 90 million entries a month.",
    "Built nightly reconciliation against three acquirers; unmatched items fell from 0.4% to 0.02%.",
    "Added ISO 8583 message parsing and a simulator that 30 engineers use for local tests.",
    "Introduced contract tests between 11 services; failed deploys fell by half.",
    "Set up dashboards and alerts in Grafana and Prometheus; mean time to recover fell from 47 to 12 minutes.",
  ]);
  job("Software Engineer, Fernhollow Credit Union", "Aug 2017 \u2013 May 2020", [
    "Built the ACH batch service in Java that sends 220,000 transfers a day to the clearing house.",
    "Replaced a nightly database job with a Kafka stream, so balances update in seconds, not the next morning.",
    "Wrote the fraud rules engine that screens 3 million card transactions a month; false declines fell 22%.",
    "Moved 14 SOAP endpoints to REST APIs with versioning and published schemas.",
    "Ran the move from Subversion to Git and set up Jenkins pipelines for nine teams.",
  ]);
  job("Junior Developer, Pine & Mortar Studio", "Jul 2015 \u2013 Jul 2017", [
    "Built checkout and subscription billing for 12 online shops in Python.",
    "Integrated card payments, refunds and webhooks for three gateways and wrote the shared client library.",
    "Kept eight client sites running on Linux servers, with backups and monitoring.",
  ]);
  mainHeading("SELECTED WRITING");
  main.bullets(
    [
      "Idempotency by example: a short guide with runnable tests in Kotlin and Go, read 40,000 times.",
      "What a ledger is for: the internal handbook every new Tallybrook engineer reads in week one.",
    ],
    body,
  );
  return layout;
}

// A letter-style page in date order: the current job and the licence the posting asks for come last.
function buriedPage(): Layout {
  const layout = blank("serif", A4, 10.5, 1.27);
  const page = column(layout, 64, 467, 52);
  const body: Style = { size: 10.5 };
  const heading = (words: string): void => {
    page.space(11);
    page.text(words, { size: 11.5, bold: true });
    page.space(2);
  };
  const job = (line: string, account: string): void => {
    page.text(line, { size: 10.5, italic: true });
    page.text(account, body);
    page.space(6);
  };

  page.text("CURRICULUM VITAE", { size: 12, bold: true }, "center");
  page.space(4);
  page.text("Rosalind Averhill", { size: 15, bold: true }, "center");
  page.text(
    "14 Example Lane, Marlbeck \u00b7 07700 900461 \u00b7 rosalind.averhill@example.com",
    { size: 9.5 },
    "center",
  );

  heading("Personal statement");
  page.text(
    "I am a hard-working, reliable and friendly person who has worked in hospitality since leaving school. I enjoy meeting people and I take pride in giving good service. I work well on my own and as part of a team, I learn quickly and I am always willing to take on something new. I am now looking for a position where I can use what I have learned and keep developing.",
    body,
  );

  heading("Education");
  page.text("2006 \u2013 2011: Marlbeck Community School. 9 GCSEs at grades A to C, including English and Maths.", body);
  page.text("2011 \u2013 2013: Marlbeck College. BTEC Level 3 Diploma in Hospitality.", body);

  heading("Employment");
  job(
    "2011 \u2013 2014: Waitress (part time), Wrenfield Tea Rooms",
    "I served customers at the tables and at the counter, took payments and cashed up at the end of the day. On Saturdays I opened the tea rooms and looked after two younger members of staff.",
  );
  job(
    "2014 \u2013 2017: Bar Supervisor, The Lantern Yard Hotel",
    "I ran the hotel bar on evening shifts with a team of four, looked after the cellar and placed the weekly drinks order. I also worked at weddings and other functions for up to 150 guests, and I trained new bar staff.",
  );
  job(
    "2017 \u2013 2020: Assistant Manager, Quince & Cinder",
    "I joined when the restaurant opened. I was in charge of the floor on busy services, dealt with bookings and complaints, and covered for the manager on her days off. I wrote the opening and closing checklists that are still in use.",
  );
  job(
    "2020 \u2013 present: General Manager, Quince & Cinder",
    "I am responsible for the whole restaurant, which has 110 covers and a team of 26. I do the rota planning, the ordering and the monthly stocktake, and I recruit and train all front of house staff. Since I took over, sales have grown by 18% and food cost has come down from 34% to 29% of sales. We have kept a food hygiene rating of 5 at each of our three inspections.",
  );
  page.space(-6);

  heading("Other information");
  page.text(
    "I hold a Personal Licence and I am the designated premises supervisor at Quince & Cinder. I have a full clean driving licence and a First Aid at Work certificate. In my spare time I enjoy hill walking, baking and singing in a community choir. References are available on request.",
    body,
  );
  return layout;
}

export const demoResumes: DemoResume[] = [
  {
    slug: "demo-1",
    title: "A clear page",
    roleFoundBy: 7,
    layout: clearPage(),
    posting: `Staff Nurse, Acute Medical Unit
Employer: Sennick Vale Hospital

About the job
Our 32-bed acute medical unit takes patients from the emergency department around the clock. You will work days and nights on a rota.

What you will do
- Assess new admissions and plan their care
- Give medication and IV therapy
- Take charge of the unit when you are ready
- Support student nurses

What we ask for
- NMC Registration
- Immediate Life Support
- IV therapy and cannulation
- Triage of acutely unwell adults
- Telemetry and ECG monitoring
- Experience with Epic
- Palliative care experience`,
  },
  {
    slug: "demo-2",
    title: "A crowded page",
    roleFoundBy: 6,
    layout: crowdedPage(),
    posting: `Senior Backend Engineer, Payments
Company: Larkmoor

About the team
Larkmoor moves card and bank payments for 60,000 small shops. The payments team owns authorisation, settlement and the ledger.

What you will do
- Design and run the services that authorise and settle payments
- Keep the ledger correct through retries and partial failures
- Take part in the on-call rota and write clear runbooks

Requirements
- Five or more years building backend services in Kotlin or Java
- PostgreSQL and Kafka in production
- Kubernetes and Terraform
- Experience under PCI DSS
- gRPC between services

Nice to have
- Rust
- GraphQL
- MongoDB
- Spring Boot
- RabbitMQ`,
  },
  {
    slug: "demo-3",
    title: "A page that hides its best fact",
    roleFoundBy: 4,
    layout: buriedPage(),
    posting: `Restaurant Manager
Employer: Finch and Farrow

About us
Finch and Farrow is a 90-cover neighbourhood restaurant with an open kitchen and a short seasonal menu. We are open six days a week.

The job
You will run the restaurant day to day, lead a team of about 25 and answer to the owners for sales, costs and standards.

What we are looking for
- A Personal Licence: you will be our designated premises supervisor
- Rota planning for the whole team
- Cost control, with food cost held under 30% of sales
- Stocktaking every month
- Experience with OpenTable
- Wine knowledge; WSET Level 2 is welcome
- Allergen training for all staff
- Menu development each season`,
  },
];
