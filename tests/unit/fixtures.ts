// Fictional resumes and postings for the unit tests. No person or employer here is real.

export type ResumeFixture = {
  occupation: string;
  role: string;
  resume: string;
  expectedTerms: string[]; // labels termsFromText must find, written as the page writes them
  postingTerms: string[];
  onPage: string[]; // posting terms the page says
  notOnPage: string[]; // posting terms the page lacks
};

export const fixtures: ResumeFixture[] = [
  {
    occupation: "healthcare",
    role: "Registered Nurse",
    resume: `Sarah Baker
Leeds | sarah.baker@example.com | 07700 900123

Registered Nurse with six years of acute care experience on medical-surgical wards.

EXPERIENCE
Staff Nurse, Harbour Street Infirmary, Leeds — 2019 to present
- Deliver patient care for up to 8 patients per shift, including wound care, IV therapy and medication administration
- Triage and patient assessment in a 30-bed unit; charting in Epic
- Mentored 4 student nurses

Healthcare Assistant | Moorside General Hospital | 2016 - 2019
- Took vital signs, supported manual handling and infection control

EDUCATION
BSc Nursing, University of Northdale, 2016

CERTIFICATIONS
Basic Life Support (BLS), ACLS, NMC Registration

LANGUAGES
English, Polish`,
    expectedTerms: [
      "Staff Nurse", "Harbour Street Infirmary", "wound care", "IV therapy", "medication administration",
      "Epic", "Healthcare Assistant", "Moorside General Hospital", "vital signs", "infection control",
      "BSc", "University of Northdale", "Basic Life Support", "ACLS", "NMC Registration", "Polish",
    ],
    postingTerms: ["IV Therapy", "Wound Care", "Epic", "ACLS", "Oncology", "Palliative Care", "Cerner", "Telemetry"],
    onPage: ["IV Therapy", "Wound Care", "Epic", "ACLS"],
    notOnPage: ["Oncology", "Palliative Care", "Cerner", "Telemetry"],
  },
  {
    occupation: "retail",
    role: "Sales Assistant",
    resume: `TOMAS REYES
tomas.reyes@example.com

Profile
Friendly sales associate with three years on a busy shop floor.

Work history
Sales Associate at Northgate Stores, 2021 - 2024
• Customer service on the sales floor and at the tills
• Cash handling and till operation, cashing up at close
• Stock replenishment, stocktaking and visual merchandising
• Trained new starters on POS systems and Click & Collect

Stock Assistant at Fenmoor Garden Centre, 2020 - 2021
• Shelf stocking and deliveries

Qualifications
Food Hygiene Level 2
8 GCSEs including English and Maths`,
    expectedTerms: [
      "Sales Associate", "Northgate Stores", "Customer service", "Cash handling", "till operation",
      "Stock replenishment", "visual merchandising", "POS systems", "Click & Collect", "Stock Assistant",
      "Fenmoor Garden Centre", "Food Hygiene Level 2", "GCSEs",
    ],
    postingTerms: ["Cash Handling", "Visual Merchandising", "Click and Collect", "Upselling", "Loss Prevention", "Shopify"],
    onPage: ["Cash Handling", "Visual Merchandising", "Click and Collect"],
    notOnPage: ["Upselling", "Loss Prevention", "Shopify"],
  },
  {
    occupation: "teaching",
    role: "Primary School Teacher",
    resume: `Amara Okafor
amara.okafor@example.com

Primary School Teacher | Oakfield Primary School | 2018 – 2024
Year 4 class teacher. Lesson planning across the National Curriculum, with a focus on phonics and numeracy.
Strong classroom management and behaviour management. Safeguarding lead for Key Stage 2.
Ran parents' evenings and wrote termly reports.

Teaching Assistant | St Aldhelm's Academy | 2015 – 2017
Supported pupils with special educational needs in small groups.

Qualifications
PGCE, University of Westbury
Qualified Teacher Status
Bachelor of Education
First Aid`,
    expectedTerms: [
      "Primary School Teacher", "Oakfield Primary School", "Lesson planning", "National Curriculum",
      "phonics", "numeracy", "classroom management", "behaviour management", "Safeguarding", "Key Stage 2",
      "Teaching Assistant", "special educational needs", "PGCE", "University of Westbury",
      "Qualified Teacher Status", "Bachelor of Education", "First Aid",
    ],
    postingTerms: ["QTS", "Phonics", "Behavior Management", "SEND", "Forest School", "Google Classroom", "Montessori"],
    onPage: ["QTS", "Phonics", "Behavior Management", "SEND"],
    notOnPage: ["Forest School", "Google Classroom", "Montessori"],
  },
  {
    occupation: "trades",
    role: "Electrician",
    resume: `Dev Patel
dev.patel@example.com

Electrician, Brightwire Electrical Ltd, 2017 to 2024
Domestic and commercial electrical installation: rewiring, consumer units and fault-finding.
Inspection and testing to the 18th Edition. EV charger installation since 2022.
Read technical drawings and priced small jobs.

Apprentice Electrician, Calder Valley Building Services, 2013 to 2017

Tickets
NVQ Level 3, ECS Card, AM2, IPAF
Full UK driving licence`,
    expectedTerms: [
      "Brightwire Electrical Ltd", "electrical installation", "rewiring", "consumer units", "fault-finding",
      "Inspection and testing", "18th Edition", "EV charger installation", "technical drawings",
      "NVQ Level 3", "ECS Card", "AM2", "IPAF", "driving licence",
    ],
    postingTerms: ["18th Edition", "Fault Finding", "ECS Card", "Solar Panel Installation", "Fire Alarm Systems", "SSSTS"],
    onPage: ["18th Edition", "Fault Finding", "ECS Card"],
    notOnPage: ["Solar Panel Installation", "Fire Alarm Systems", "SSSTS"],
  },
  {
    occupation: "finance",
    role: "Accounts Assistant",
    resume: `Mei Tanaka
mei.tanaka@example.com

Accounts Assistant — Fenwick & Lowe LLP — 2020 to 2024
Accounts payable and accounts receivable for 40 clients.
Monthly bank reconciliations, VAT returns and journal entries.
Month-end close support for the finance manager.
Systems: Xero, Sage, Excel (pivot tables, VLOOKUP).

Education
AAT Level 3
BA Economics, Carrow University`,
    expectedTerms: [
      "Accounts Assistant", "Accounts payable", "accounts receivable", "bank reconciliations", "VAT returns",
      "journal entries", "Month-end close", "Xero", "Sage", "Excel", "pivot tables", "VLOOKUP", "AAT Level 3", "BA",
      "Economics", "Carrow University",
    ],
    postingTerms: ["Xero", "Bank Reconciliation", "VAT Returns", "QuickBooks", "Payroll", "Credit Control", "ACCA"],
    onPage: ["Xero", "Bank Reconciliation", "VAT Returns"],
    notOnPage: ["QuickBooks", "Payroll", "Credit Control", "ACCA"],
  },
  {
    occupation: "design",
    role: "Graphic Designer",
    resume: `Lena Fischer
lena@example.com · portfolio on request

Graphic Designer at Studio Marlow (2019 - 2024)
Brand identity, logo design and packaging design for food and drink clients.
Typography-led editorial design; print production from artwork to press.
Tools: Photoshop, Illustrator, InDesign, Figma, After Effects.

Junior Designer at Pressmark Print (2017 - 2019)

BA Graphic Design, Ashdown College of Art`,
    expectedTerms: [
      "Studio Marlow", "Brand identity", "logo design", "packaging design", "editorial design",
      "print production", "Photoshop", "Illustrator", "InDesign", "Figma", "After Effects", "BA",
    ],
    postingTerms: ["Adobe Photoshop", "InDesign", "Brand Identity", "Motion Graphics", "Webflow", "Wireframing"],
    onPage: ["Adobe Photoshop", "InDesign", "Brand Identity"],
    notOnPage: ["Motion Graphics", "Webflow", "Wireframing"],
  },
  {
    occupation: "software",
    role: "Senior Software Engineer",
    resume: `Jonas Lindqvist
jonas@example.com | github.com/example

Software Engineer, Lumen Labs Inc. (2020 - present)
- Built REST APIs in Python and TypeScript on AWS
- Front-end work in React; Node.js services backed by PostgreSQL and Redis
- Set up CI/CD with GitHub Actions and Docker; on-call for production
- Led code reviews and mentored two junior developers

Backend Developer, Tidewater Systems (2017 - 2020)
- Java microservices and unit testing

Education
BSc Computer Science, Halden University`,
    expectedTerms: [
      "Software Engineer", "REST APIs", "Python", "TypeScript", "AWS", "React", "Node.js", "PostgreSQL",
      "Redis", "CI/CD", "GitHub Actions", "Docker", "code reviews", "Backend Developer", "Java",
      "microservices", "unit testing", "BSc", "Computer Science", "Halden University",
    ],
    postingTerms: ["Python", "Postgres", "Amazon Web Services", "RESTful APIs", "Kubernetes", "Terraform", "Golang", "Kafka"],
    onPage: ["Python", "Postgres", "Amazon Web Services", "RESTful APIs"],
    notOnPage: ["Kubernetes", "Terraform", "Golang", "Kafka"],
  },
  {
    occupation: "logistics",
    role: "Warehouse Operative",
    resume: `Kofi Mensah
kofi.mensah@example.com

Warehouse Operative, Castleford Distribution Centre, 2019 - 2024
Order picking with RF scanners, picking and packing to target, loading and unloading trailers.
Counterbalance and reach truck work. Cycle counting and stock control on the warehouse management system.
Manual handling and health & safety champion for the night shift.

Delivery Driver, Swiftline Couriers, 2017 - 2019
Multi-drop delivery, vehicle checks and proof of delivery.

Licences
Forklift licence (counterbalance), clean driving licence`,
    expectedTerms: [
      "Warehouse Operative", "Castleford Distribution Centre", "Order picking", "RF scanners",
      "picking and packing", "loading and unloading", "reach truck", "Cycle counting", "stock control",
      "Manual handling", "health & safety", "Delivery Driver", "Multi-drop delivery", "vehicle checks",
      "proof of delivery", "Forklift licence",
    ],
    postingTerms: ["Forklift License", "Order Picking", "WMS", "Health and Safety", "Tachograph", "Customs Clearance", "Cold Chain"],
    onPage: ["Forklift License", "Order Picking", "WMS", "Health and Safety"],
    notOnPage: ["Tachograph", "Customs Clearance", "Cold Chain"],
  },
  {
    occupation: "hospitality",
    role: "Sous Chef",
    resume: `Giulia Romano
giulia.romano@example.com

Sous Chef | The Copper Kettle Restaurant | 2021 - 2024
Ran the pass for a 90-cover fine dining kitchen. Menu planning with the head chef, food costing and stock rotation.
HACCP records, allergen awareness training for the brigade.

Chef de Partie | Hotel Bellmere | 2018 - 2021
Food preparation on sauce and grill. Banqueting for up to 300.

Certificates
Food Hygiene Level 2, First Aid
Languages: Italian, English`,
    expectedTerms: [
      "The Copper Kettle Restaurant", "fine dining", "Menu planning", "food costing", "stock rotation",
      "HACCP", "allergen awareness", "Chef de Partie", "Hotel Bellmere", "Food preparation", "Banqueting",
      "Food Hygiene Level 2", "First Aid", "Italian",
    ],
    postingTerms: ["HACCP", "Menu Planning", "Food Costing", "Pastry", "Butchery", "ServSafe"],
    onPage: ["HACCP", "Menu Planning", "Food Costing"],
    notOnPage: ["Pastry", "Butchery", "ServSafe"],
  },
];
