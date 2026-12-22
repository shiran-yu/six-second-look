// What people in each line of work could well have on a resume. Data only.
// The terms of a test that are not on the page come from here, so that they fit the job as well as
// those that are. Each family holds jobs so alike that one list serves them all, every job of
// lexicon.ts is in one family, and nothing here is so usual in the job that every page suggests it.
// "|uk" and "|us" mark what belongs to one country. Terms are parted by "; ".

export type JobFamily = {
  jobs: string; // as the first name of the job in lexicon.ts
  abilities: string;
  tools: string; // products, standards and methods with a name of their own
  certificates: string;
  earlierJobs: string; // what people did before
  employers: string; // the kind of employer, written after a name: "Hartwell" + "Medical Practice"
};

// Ordinary names for invented employers. No real one is meant.
export const familyNames: readonly string[] = [
  "Aldous", "Barlow", "Beckett", "Brannock", "Corrigan", "Dunmore", "Eastham", "Fenwick", "Garrick", "Hadley",
  "Hollis", "Ingram", "Jessop", "Langford", "Lomax", "Marsden", "Mercer", "Nesbitt", "Ormond", "Prescott", "Sefton",
  "Thornton", "Tolland", "Verity", "Wardle", "Yardley",
];
export const placeNames: readonly string[] = [
  "Abbotsley", "Ashdown", "Birchwood", "Bramley", "Calder", "Coldbrook", "Denham", "Eastgate", "Foxdale", "Glenmore",
  "Harrowby", "Kingsway", "Larchmont", "Millbrook", "Northgate", "Oakfield", "Orwell", "Parkside", "Queensway",
  "Ridgeway", "Saltford", "Southfield", "Thornbury", "Westbrook", "Woodside",
];

// What an American page calls a job that `earlierJobs` gives its British name.
export const americanTitles: ReadonlyMap<string, string> = new Map([
  ["Accounts Assistant", "Accounting Clerk"], ["Assembly Operative", "Assembly Worker"],
  ["Audit Junior", "Audit Intern"], ["Bank Cashier", "Bank Teller"], ["Bar Staff", "Bartender"],
  ["Call Centre Agent", "Call Center Agent"], ["Camp Counsellor", "Camp Counselor"],
  ["Car Sales Executive", "Car Salesperson"], ["Car Valeter", "Car Detailer"],
  ["Care Assistant", "Home Health Aide"], ["Catering Assistant", "Cafeteria Worker"],
  ["Childminder", "Babysitter"], ["Cinema Assistant", "Movie Theater Usher"],
  ["Cinema Usher", "Movie Theater Usher"], ["Construction Labourer", "Construction Laborer"],
  ["Counter Assistant", "Counter Clerk"], ["Customer Service Advisor", "Customer Service Representative"],
  ["Customer Service Assistant", "Customer Service Representative"], ["Domestic Assistant", "Housekeeper"],
  ["Electrician's Mate", "Electrician Helper"], ["Estate Agent", "Real Estate Agent"],
  ["Event Steward", "Usher"], ["Exam Invigilator", "Test Proctor"], ["Fruit Picker", "Farmhand"],
  ["Garden Centre Assistant", "Garden Center Associate"], ["HGV Driver", "Truck Driver"],
  ["Healthcare Assistant", "Nursing Assistant"], ["Hospital Porter", "Patient Transporter"],
  ["Insurance Sales Advisor", "Insurance Agent"], ["Kitchen Porter", "Dishwasher"],
  ["Labourer", "Construction Laborer"], ["Landscape Labourer", "Landscape Laborer"],
  ["Leisure Assistant", "Recreation Aide"], ["Lettings Assistant", "Leasing Agent"],
  ["Lettings Negotiator", "Leasing Agent"], ["Lunchtime Supervisor", "Cafeteria Worker"],
  ["Maths Tutor", "Math Tutor"], ["Nursery Assistant", "Daycare Assistant"],
  ["Office Junior", "Office Assistant"], ["Painter and Decorator", "House Painter"],
  ["Petrol Station Attendant", "Gas Station Attendant"], ["Playworker", "Camp Counselor"],
  ["Plumber's Mate", "Plumber Helper"], ["Production Operative", "Production Worker"],
  ["Purchase Ledger Clerk", "Accounts Payable Clerk"], ["Radiographer", "X-Ray Technician"],
  ["Recruitment Consultant", "Staffing Coordinator"], ["Refuse Collector", "Garbage Collector"],
  ["Removals Assistant", "Furniture Mover"], ["Retail Assistant", "Sales Associate"],
  ["Sales Advisor", "Sales Associate"], ["Sales Assistant", "Sales Associate"],
  ["Shelf Stacker", "Grocery Stocker"], ["Site Labourer", "Construction Laborer"],
  ["Site Operative", "Construction Laborer"], ["Staff Nurse", "Registered Nurse"],
  ["Stock Assistant", "Stock Clerk"], ["Stock Controller", "Inventory Clerk"],
  ["Support Worker", "Direct Support Professional"], ["Takeaway Assistant", "Fast Food Worker"],
  ["Telesales Agent", "Telemarketer"], ["Telesales Executive", "Telemarketer"],
  ["Theatre Technician", "Stagehand"], ["Theatre Usher", "Theater Usher"],
  ["Trade Counter Assistant", "Parts Counter Clerk"], ["Tyre Fitter", "Tire Technician"],
  ["Van Driver", "Truck Driver"], ["Waiting Staff", "Server"], ["Warehouse Operative", "Warehouse Associate"],
]);

// Kinds of school, for a page that names one: a school is matched by a school.
export const schools: readonly { named: RegExp; forms: string }[] = [
  {
    named: /\b(?:university|college|institute|polytechnic)\b/i,
    forms: "University; College; Institute of Technology; Technical College|uk; State University|us; Community College|us",
  },
  {
    named: /\b(?:school|academy|elementary|infants)\b/i,
    forms:
      "High School; Academy; School; Primary School|uk; Grammar School|uk; Community School|uk; Elementary School|us; " +
      "Middle School|us",
  },
];

// For a job in no family, and for a page that says all the family has.
export const anyEarlierJobs =
  "Sales Assistant; Waiter; Barista; Customer Service Advisor; Receptionist; Office Administrator; Library Assistant; " +
  "Warehouse Operative; Delivery Driver; Teaching Assistant";
export const anyEmployers = "Services; Group; Solutions; Associates; & Sons; & Partners";

// Languages, degrees and subjects that are about as likely as each other on one page.
export const alike: readonly string[] = [
  "French; Spanish; German; Italian; Portuguese; Dutch",
  "Hindi; Urdu; Punjabi; Bengali; Gujarati; Tamil",
  "Polish; Romanian; Russian; Ukrainian; Turkish",
  "Mandarin; Cantonese; Japanese; Korean; Vietnamese; Tagalog; Thai",
  "Arabic; Farsi; Hebrew; Somali; Swahili; French; Turkish",
  "BSc; MSc; Master's Degree; Postgraduate Diploma; Postgraduate Certificate; Foundation Degree",
  "BA; MA; Master's Degree; Postgraduate Diploma; Postgraduate Certificate; Foundation Degree",
  "High School Diploma; GED; Associate Degree",
  "GCSE; A-Level; NVQ; BTEC; HND; HNC; Foundation Degree",
  "Computer Science; Software Engineering; Information Technology; Data Science; Mathematics; Physics; Economics",
  "Mechanical Engineering; Electrical Engineering; Civil Engineering; Chemical Engineering; Mathematics; Physics",
  "Business Administration; Business Management; Marketing; Finance; Economics; Hospitality Management; Psychology",
  "Biology; Chemistry; Biomedical Science; Public Health; Pharmacy; Psychology; Sports Science; Health and Social Care",
  "English Literature; Journalism; Sociology; Law; Criminology; Psychology; Social Work; Early Childhood Education",
  "Fine Art; Fashion Design; Interior Design; Architecture; Journalism",
];

export const jobFamilies: readonly JobFamily[] = [
  {
    jobs:
      "Registered Nurse; Nurse Practitioner; Charge Nurse; Licensed Practical Nurse; Mental Health Nurse; Midwife; " +
      "Paramedic",
    abilities:
      "IV cannulation; venepuncture; palliative care; telephone triage; clinical audit; sepsis screening; " +
      "safeguarding referrals|uk; substance misuse; bereavement support; minor injuries; vaccination clinics",
    tools:
      "Epic; Cerner PowerChart; Meditech; SystmOne|uk; EMIS Web|uk; Rio|uk; Datix|uk; HealthRoster|uk; " +
      "Pyxis MedStation; Vocera",
    certificates:
      "Advanced Life Support; Pediatric Advanced Life Support|us; NIHSS Certification|us; " +
      "Non-Medical Prescribing|uk; Prehospital Trauma Life Support; Neonatal Resuscitation Program|us; " +
      "Professional Nurse Advocate|uk; Trauma Nursing Core Course",
    earlierJobs:
      "Healthcare Assistant; Care Assistant; Support Worker; Ward Clerk; Emergency Call Handler; Phlebotomist; " +
      "Medical Receptionist; Nursery Assistant",
    employers:
      "University Hospital; NHS Foundation Trust|uk; Medical Center|us; Community Health Services; General Hospital; " +
      "Hospital; Memorial Hospital|us; Hospice; Medical Practice; Nursing Home; Clinic; Surgery|uk; Care Home|uk",
  },
  {
    jobs: "Healthcare Assistant; Medical Assistant; Phlebotomist; Medical Receptionist",
    abilities:
      "ECG recording; chaperoning|uk; clinic room setup; specimen transport; referral processing; flu clinics; " +
      "clinical coding; interpreter booking; medical records scanning",
    tools:
      "EMIS Web|uk; SystmOne|uk; Epic; athenaOne|us; eClinicalWorks|us; Practice Fusion|us; Docman|uk; Accurx|uk; " +
      "Sunquest ICE|uk; Zocdoc|us",
    certificates:
      "Care Certificate|uk; NVQ Social Care|uk; AMSPAR Medical Terminology|uk; Certified Medical Assistant|us; " +
      "Registered Medical Assistant|us; Certified Phlebotomy Technician|us; Certified EKG Technician|us; " +
      "Medical Administrative Assistant Certification|us",
    earlierJobs:
      "Care Assistant; Receptionist; Retail Assistant; Call Centre Agent; Hospital Porter; Domestic Assistant; " +
      "Administrative Assistant; Waiter",
    employers:
      "Medical Practice; Health Centre; Surgery|uk; General Hospital; Family Medicine|us; Urgent Care; Clinic; " +
      "Health Center|us; Pediatrics|us",
  },
  {
    jobs: "Pharmacist; Pharmacy Technician",
    abilities:
      "aseptic preparation; care home supply|uk; medicines reconciliation; travel vaccinations; " +
      "supervised methadone|uk; extemporaneous compounding; inhaler technique; compliance aids|uk; " +
      "formulary management; smoking cessation; clinical trials dispensing; prescription deliveries; " +
      "anticoagulation clinics; insurance claims",
    tools:
      "ProScript Connect|uk; PharmOutcomes|uk; Titan PMR|uk; EnterpriseRx|us; PioneerRx|us; QS/1|us; ScriptPro|us; " +
      "Lexicomp|us; BD Rowa; Omnicell",
    certificates:
      "Independent Prescribing|uk; Board Certified Pharmacotherapy Specialist|us; " +
      "Compounded Sterile Preparation Technician|us; APhA Immunization Delivery|us; CDCES|us",
    earlierJobs:
      "Pharmacy Dispenser; Counter Assistant; Retail Assistant; Cashier; Delivery Driver; Warehouse Operative; " +
      "Customer Service Advisor; Healthcare Assistant",
    employers:
      "Pharmacy; Chemist|uk; Community Pharmacy; Drugstore|us; University Hospital; Family Pharmacy|us; Hospital",
  },
  {
    jobs: "Physiotherapist; Occupational Therapist; Speech and Language Therapist",
    abilities:
      "stroke rehabilitation; group therapy; school-based therapy; intensive care; dementia care; " +
      "learning disabilities; telehealth sessions; brain injury; palliative care; Parkinson's rehabilitation",
    tools:
      "SystmOne|uk; Rio|uk; EMIS Web|uk; Epic; Cerner PowerChart; WebPT|us; Cliniko; Physitrack; Barthel Index; " +
      "Functional Independence Measure; Goal Attainment Scaling; Boardmaker",
    certificates:
      "LSVT BIG; LSVT LOUD; Bobath Basic Course; Makaton Level 1|uk; Certified Stroke Rehabilitation Specialist|us; " +
      "Neurologic Clinical Specialist|us; Assistive Technology Professional|us",
    earlierJobs:
      "Therapy Assistant; Rehabilitation Assistant; Healthcare Assistant; Support Worker; Teaching Assistant; " +
      "Fitness Instructor; Camp Counsellor; Retail Assistant",
    employers:
      "Rehabilitation Hospital; University Hospital; Community Health Trust|uk; Therapy Services; Children's Centre; " +
      "Health Board|uk",
  },
  {
    jobs: "Radiographer; Medical Laboratory Technician",
    abilities:
      "out-of-hours cover; trauma cover; cancer screening programmes; accreditation preparation; " +
      "incident investigation; clinical trial support; equipment commissioning; competency assessment; " +
      "paediatric services",
    tools:
      "Epic; Meditech; Cerner Millennium; Sunquest ICE|uk; Q-Pulse; Datix|uk; HealthRoster|uk; HL7; " +
      "Siemens Healthineers; Sectra; Philips IntelliSpace; ISO 9001",
    certificates:
      "ARRT Computed Tomography|us; ARRT Mammography|us; ASCP Certification|us; AMT Certification|us; " +
      "IBMS Specialist Diploma|uk; Radiation Protection Supervisor|uk; IOSH Managing Safely|uk; Six Sigma Yellow Belt",
    earlierJobs:
      "Healthcare Assistant; Phlebotomist; Imaging Assistant; Laboratory Assistant; Hospital Porter; " +
      "Retail Assistant; Receptionist; Barista",
    employers:
      "University Hospital; Regional Hospital; NHS Trust|uk; Medical Center|us; Diagnostic Centre; Diagnostics; " +
      "Imaging Center|us; Hospital",
  },
  {
    jobs: "Dental Nurse; Dental Hygienist",
    abilities:
      "implant surgery; conscious sedation; fluoride varnish; impression taking; tooth whitening; " +
      "orthodontic clinics; school oral health; treatment coordination; nervous patients; decontamination lead; " +
      "intraoral scanning; domiciliary visits|uk",
    tools: "SOE EXACT|uk; Carestream R4|uk; Eaglesoft|us; Invisalign; iTero; DEXIS; EMS Airflow; Cavitron",
    certificates: "NEBDN Oral Health Education|uk; Local Anesthesia Permit|us; Nitrous Oxide Permit|us",
    earlierJobs:
      "Dental Receptionist; Receptionist; Retail Assistant; Care Assistant; Nursery Assistant; Beauty Consultant; " +
      "Barista; Customer Service Advisor",
    employers: "Dental Practice; Dental Care; Family Dentistry|us; Dental Clinic; Orthodontics; Smile Studio",
  },
  {
    jobs: "Care Assistant; Support Worker; Home Health Aide",
    abilities:
      "PEG feeding; hoist transfers|uk; autism support; end-of-life care; waking nights|uk; live-in care; " +
      "positive behaviour support; supported living|uk; epilepsy care; stoma care; community outings; reablement|uk",
    tools:
      "Person Centred Software|uk; Birdie|uk; CareLineLive|uk; Nourish|uk; Log my Care|uk; Access Care Planning|uk; " +
      "everyLIFE PASS|uk; CarePlanner|uk; Makaton|uk; HHAeXchange|us; WellSky|us; AlayaCare",
    certificates:
      "NVQ Social Care|uk; Level 3 Adult Care|uk; PROACT-SCIPr-UK|uk; Home Health Aide Certificate|us; " +
      "Medication Aide Certification|us; NADSP Certification|us",
    earlierJobs:
      "Retail Assistant; Cleaner; Kitchen Assistant; Waiter; Healthcare Assistant; Warehouse Operative; " +
      "Domestic Assistant; Nursery Assistant",
    employers: "Care Home; Home Care; Care Services; Supported Living; Care Group; Nursing Home; Home Health|us",
  },
  {
    jobs: "Care Coordinator; Care Home Manager",
    abilities:
      "inspection preparation; occupancy growth; medication audits; local authority contracts|uk; dementia services; " +
      "hospital discharges; payroll preparation; tender writing|uk",
    tools: "Person Centred Software|uk; Nourish|uk; Birdie|uk; Quality Compliance Systems|uk; WellSky|us",
    certificates:
      "Level 5 Adult Care|uk; Registered Manager's Award|uk; IOSH Managing Safely|uk; ILM Level 3 Management|uk; " +
      "Moving and Handling Trainer|uk; Certified Case Manager|us; Nursing Home Administrator License|us; " +
      "Certified Dementia Practitioner|us",
    earlierJobs: "Care Assistant; Support Worker; Staff Nurse; Retail Supervisor",
    employers:
      "Care Home; Care Group; Nursing Home; Homecare|uk; Residential Care; Senior Living|us; Care Center|us; " +
      "Assisted Living|us",
  },
  {
    jobs: "Nursery Practitioner; Nanny",
    abilities:
      "newborn care; toilet training; weaning; forest school|uk; special needs support; school runs|uk; messy play; " +
      "baby signing; sleep routines; holiday clubs|uk; allergy management; bilingual childcare; cooking with children",
    tools:
      "Tapestry|uk; Famly|uk; Blossom|uk; EYLog|uk; Brightwheel|us; Procare|us; Montessori; HighScope; Makaton|uk; " +
      "Numicon|uk; Jolly Phonics",
    certificates:
      "CACHE Level 3|uk; Forest School Level 3|uk; Early Years SENCO Award|uk; Elklan|uk; Montessori Diploma; " +
      "Child Development Associate|us; Newborn Care Specialist|us",
    earlierJobs:
      "Babysitter; Teaching Assistant; Lunchtime Supervisor; Playworker; Camp Counsellor; Retail Assistant; Waiter; " +
      "Care Assistant",
    employers: "Day Nursery|uk; Preschool; Montessori; Children's Centre; Childcare; Nanny Agency|uk",
  },
  {
    jobs: "Social Worker; Youth Worker; Family Support Worker; Residential Childcare Worker",
    abilities:
      "domestic abuse support; substance misuse; court reports; foster placements; parenting programmes; " +
      "child exploitation; care leavers|uk; youth offending|uk; school attendance; unaccompanied minors; " +
      "supervised contact|uk; street outreach; benefits advice",
    tools:
      "Liquidlogic|uk; Mosaic|uk; Eclipse|uk; ClearCare|uk; CPOMS|uk; DASH Risk Checklist|uk; Outcomes Star; " +
      "Signs of Safety; Apricot|us; CaseWorthy|us",
    certificates:
      "Team Teach|uk; JNC Youth Work|uk; Practice Educator Award|uk; Level 4 Residential Childcare|uk; " +
      "Licensed Clinical Social Worker|us; Therapeutic Crisis Intervention; Triple P Practitioner; " +
      "Incredible Years Facilitator",
    earlierJobs:
      "Support Worker; Teaching Assistant; Playworker; Care Assistant; Learning Mentor|uk; Sports Coach; " +
      "Call Centre Agent; Retail Assistant",
    employers:
      "Children's Services|uk; Family Centre; Youth Trust; Children's Home; Community Association; " +
      "Family Services|us; Community Services",
  },
  {
    jobs: "Housing Officer",
    abilities:
      "possession proceedings|uk; void management|uk; antisocial behaviour cases; homelessness assessments; " +
      "tenancy audits; estate inspections; leasehold management|uk; mutual exchanges|uk; resident engagement; " +
      "disrepair claims|uk; temporary accommodation; welfare benefits advice",
    tools:
      "Civica Cx|uk; Aareon QL|uk; Jigsaw|uk; Locata|uk; Home Connections|uk; RentSense|uk; In-Form|uk; " +
      "Yardi Voyager; HMIS|us",
    certificates:
      "IOSH Managing Safely|uk; HHSRS Practitioner|uk; Propertymark Level 3|uk; PRINCE2 Foundation; " +
      "Certified Occupancy Specialist|us",
    earlierJobs:
      "Customer Service Advisor; Lettings Negotiator; Support Worker; Administrative Assistant; Call Centre Agent; " +
      "Receptionist; Concierge; Retail Assistant",
    employers:
      "Housing Association|uk; Homes; Borough Council|uk; Housing Trust|uk; Housing Group; Housing Authority|us; " +
      "Community Housing; Housing Partners",
  },
  {
    jobs: "Activities Coordinator",
    abilities:
      "reminiscence sessions; chair exercise; arts and crafts; minibus trips|uk; volunteer coordination; " +
      "music sessions; gardening club; intergenerational visits; pet therapy visits; fundraising events; " +
      "sensory activities; religious services; newsletter production",
    tools:
      "NAPA|uk; Oomph! Wellness|uk; Person Centred Software|uk; RemPods|uk; Pool Activity Level|uk; Tovertafel; " +
      "Namaste Care; Canva; PointClickCare|us; Linked Senior|us; Activity Connection|us",
    certificates:
      "NAPA Activity Provision|uk; Care Certificate|uk; MiDAS Minibus|uk; Chair-Based Exercise Leader|uk; " +
      "Activity Director Certified|us; Therapeutic Recreation Specialist|us; Certified Dementia Practitioner|us",
    earlierJobs:
      "Care Assistant; Playworker; Teaching Assistant; Holiday Entertainer|uk; Volunteer Befriender|uk; " +
      "Receptionist; Waiter; Retail Assistant",
    employers: "Care Home; Nursing Home; Day Centre; Retirement Village; Senior Living|us; Community Centre",
  },
  {
    jobs: "Optometrist; Dispensing Optician; Optical Assistant; Audiologist",
    abilities:
      "contact lens fitting; myopia management; low vision aids; glaucoma monitoring; frame repairs; " +
      "domiciliary visits|uk; paediatric clinics; earwax removal; occupational screening; insurance billing; " +
      "school screening; stock buying",
    tools:
      "Optix|uk; Ocuco Acuitas; Topcon Maestro; Humphrey Field Analyzer; Optomap; Volk Lenses; Essilor Varilux; " +
      "Noah; Phonak Target; AuditBase|uk; RevolutionEHR|us; Eyefinity|us",
    certificates:
      "MECS Accreditation|uk; Independent Prescribing|uk; WOPEC Glaucoma Level 1|uk; " +
      "ABDO Contact Lens Certificate|uk; ABO Certification|us; NCLE Certification|us; Certified Paraoptometric|us; " +
      "CCC-A|us",
    earlierJobs:
      "Retail Assistant; Receptionist; Sales Advisor; Cashier; Healthcare Assistant; Customer Service Advisor; " +
      "Pharmacy Assistant; Waiter",
    employers: "Opticians|uk; Eyecare; Vision Centre; Optical; Hearing Centre; Eye Clinic; Vision",
  },
  {
    jobs: "Podiatrist; Osteopath; Chiropractor",
    abilities:
      "dry needling; sports injuries; custom orthotics; gait analysis; shockwave therapy; home visits; " +
      "paediatric patients; laser therapy; workplace assessments; medicolegal reports; kinesiology taping; " +
      "practice marketing; joint injections; exercise prescription",
    tools:
      "Cliniko; Jane App; TM3|uk; Private Practice Software|uk; Nookal; WriteUpp|uk; Healthcode|uk; " +
      "Rehab My Patient|uk; Physitrack; ChiroTouch|us; Storz Shockwave; RSscan Footscan",
    certificates:
      "Western Medical Acupuncture|uk; Local Anaesthesia Certificate|uk; APPI Matwork Pilates; Graston Technique; " +
      "Active Release Techniques; Kinesio Taping Practitioner; Certified Chiropractic Sports Physician|us; " +
      "NSCA CSCS|us",
    earlierJobs:
      "Receptionist; Healthcare Assistant; Sports Massage Therapist; Personal Trainer; Fitness Instructor; " +
      "Clinic Assistant; Lifeguard; Retail Assistant",
    employers: "Clinic; Foot Clinic; Osteopathic Practice; Chiropractic; Wellness Centre; Spine & Sports",
  },
  {
    jobs: "Counsellor; Psychologist; Dietitian",
    abilities:
      "motivational interviewing; group programmes; eating disorders; telehealth sessions; weight management; " +
      "addiction services; paediatric clinics; oncology support; workplace wellbeing; autism services; perinatal care",
    tools:
      "Cliniko; WriteUpp|uk; SystmOne|uk; Rio|uk; iaptus|uk; PCMIS|uk; CORE-10|uk; PHQ-9; SPSS; Nutritics; " +
      "SimplePractice|us; Healthie|us",
    certificates:
      "Postgraduate Diploma CBT|uk; EMDR Training; DBT Intensive Training; Mindfulness Teacher Training; " +
      "Low FODMAP Training; Certified Eating Disorders Specialist|us; Licensed Professional Counselor|us; CSSD|us",
    earlierJobs:
      "Support Worker; Healthcare Assistant; Assistant Psychologist; Research Assistant; Teaching Assistant; " +
      "Helpline Volunteer; Catering Assistant; Retail Assistant",
    employers:
      "Counselling Service; Psychology Practice; Wellbeing Centre; University Hospital; Health Centre; " +
      "Community Trust|uk",
  },
  {
    jobs: "Dentist; Dental Therapist; Orthodontic Therapist; Dental Technician",
    abilities:
      "implant restorations; clear aligners; digital smile design; paediatric dentistry; conscious sedation; " +
      "partial dentures; porcelain veneers; intraoral scanning; sleep apnoea devices; sports mouthguards; " +
      "composite bonding; fixed retainers; clinical audit",
    tools:
      "SOE EXACT|uk; Dentally|uk; Carestream R4|uk; Dentrix|us; iTero; Invisalign; 3Shape TRIOS; exocad; CEREC; " +
      "Damon System; IPS e.max; Formlabs",
    certificates:
      "MFDS|uk; Diploma Implant Dentistry|uk; Facial Aesthetics Certificate|uk; Invisalign Certification; " +
      "Six Month Smiles; Fastbraces Certification; AGD Fellowship|us; Certified Dental Technician|us",
    earlierJobs:
      "Dental Nurse; Dental Hygienist; Dental Receptionist; Laboratory Assistant; Receptionist; Waiter; " +
      "Retail Assistant",
    employers: "Dental Practice; Orthodontics; Dental Laboratory; Dental Care; Dental Studio; Smile Clinic",
  },
  {
    jobs: "Operating Department Practitioner; Sonographer",
    abilities:
      "paediatric lists; vascular procedures; breast clinics; trauma cases; bariatric patients; clinical audit; " +
      "interventional procedures; fertility procedures; cardiac cases",
    tools:
      "Epic; Datix|uk; HealthRoster|uk; Bluespier|uk; ORMIS|uk; GE Voluson; GE ViewPoint; Philips EPIQ; SonoSite; " +
      "Dräger Perseus; Cerner Millennium",
    certificates:
      "Surgical First Assistant|uk; PgCert Medical Ultrasound|uk; Paediatric Immediate Life Support|uk; " +
      "Advanced Life Support; Fetal Medicine Foundation Certificate; RDMS Certification|us; " +
      "Registered Vascular Technologist|us; Certified Surgical Technologist|us",
    earlierJobs:
      "Healthcare Assistant; Theatre Support Worker; Radiographer; Hospital Porter; Sterile Services Technician; " +
      "Care Assistant; Receptionist; Retail Assistant",
    employers:
      "University Hospital; Private Hospital; NHS Trust|uk; Surgical Centre; Women's Hospital; Diagnostic Imaging",
  },
  {
    jobs: "Pharmacy Dispenser",
    abilities:
      "compliance aids; care home supply; delivery scheduling; smoking cessation; flu clinic bookings; " +
      "prescription endorsement; wholesaler returns; ward top-ups; palliative medicines; travel clinic",
    tools:
      "ProScript Connect|uk; Titan PMR|uk; Analyst PMR|uk; RxWeb|uk; PharmOutcomes|uk; Healthera|uk; " +
      "Alliance Healthcare|uk; AAH Point|uk; Biodose|uk; BD Rowa; Omnicell",
    certificates: "Medicines Counter Assistant|uk; Healthy Living Champion|uk; NCSCT Stop Smoking|uk",
    earlierJobs:
      "Counter Assistant; Retail Assistant; Cashier; Delivery Driver; Warehouse Operative; Receptionist; " +
      "Customer Service Advisor; Care Assistant",
    employers: "Pharmacy; Chemist|uk; Community Pharmacy; Dispensing Surgery|uk; Pharmacies",
  },
  {
    jobs:
      "Laboratory Technician; Laboratory Analyst; Laboratory Manager; Quality Control Analyst; Chemist; " +
      "Science Technician; Forensic Scientist",
    abilities:
      "HPLC analysis; method validation; wet chemistry; stability testing; chemical inventory; " +
      "hazardous waste disposal; trace metal analysis; optical microscopy; root cause analysis",
    tools:
      "Agilent ChemStation; Agilent MassHunter; Waters Empower; Chromeleon; LabWare LIMS; STARLIMS; " +
      "SampleManager LIMS; Mettler Toledo LabX; Minitab; Q-Pulse; ISO 17025",
    certificates:
      "IOSH Managing Safely|uk; NEBOSH General Certificate|uk; Chartered Chemist|uk; " +
      "Registered Science Technician|uk; HAZWOPER|us; ASQ Certified Quality Auditor; ISO 17025 Internal Auditor; " +
      "Six Sigma Green Belt",
    earlierJobs:
      "Research Assistant; Production Operative; Warehouse Operative; Lab Intern; Pharmacy Assistant; " +
      "Teaching Assistant; Barista; Retail Assistant",
    employers: "Laboratories; Analytical Services; Chemicals; Pharmaceuticals; Testing Services; University",
  },
  {
    jobs: "Microbiologist; Biomedical Scientist",
    abilities:
      "susceptibility testing; PCR testing; sterility testing; parasitology; mycology; virology; serology; " +
      "flow cytometry; method verification; outbreak investigation; accreditation audits; media preparation; " +
      "tuberculosis culture",
    tools:
      "Bruker MALDI Biotyper; VITEK 2; BD BACTEC; BacT/ALERT; Cepheid GeneXpert; Roche cobas; Sysmex; WinPath|uk; " +
      "TelePath|uk; Q-Pulse; EUCAST; ISO 15189",
    certificates:
      "IBMS Registration Portfolio|uk; IBMS Specialist Diploma|uk; Chartered Scientist|uk; " +
      "ASCP Technologist in Microbiology|us; NRCM Specialist Microbiologist|us; ISO 15189 Internal Auditor; " +
      "Biosafety Level 3 Training; Six Sigma Yellow Belt",
    earlierJobs:
      "Medical Laboratory Assistant; Laboratory Assistant; Phlebotomist; Healthcare Assistant; Research Assistant; " +
      "Teaching Assistant; Waiter; Retail Assistant",
    employers: "Pathology; University Hospital; Diagnostics; Laboratories; Public Health; Biosciences",
  },
  {
    jobs: "Molecular Biologist; Research Technician; Research Associate",
    abilities:
      "CRISPR editing; flow cytometry; RNA sequencing; confocal microscopy; mouse colony management; " +
      "protein purification; grant writing; Western blotting; lentiviral transduction; molecular cloning; " +
      "mass spectrometry; public engagement; peer review",
    tools:
      "GraphPad Prism; ImageJ; SnapGene; Benchling; FlowJo; Python; MATLAB; EndNote; LabArchives; BLAST; QuantStudio",
    certificates:
      "Home Office Personal Licence|uk; Human Tissue Act Training|uk; AFHEA|uk; CITI Program|us; " +
      "FELASA Accreditation; Good Clinical Practice; Carpentries Instructor; Biosafety Level 3 Training",
    earlierJobs:
      "Research Assistant; Laboratory Assistant; Laboratory Demonstrator; Summer Research Intern; " +
      "Teaching Assistant; Barista; Retail Assistant",
    employers: "University; Research Institute; Institute of Technology; Medical School; Biosciences; Therapeutics",
  },
  {
    jobs: "Food Technologist; Formulation Scientist",
    abilities:
      "sensory panels; shelf life studies; factory trials; emulsion formulation; label compliance; supplier audits; " +
      "rheology testing; design of experiments; packaging trials; allergen management; natural preservatives; " +
      "patent applications; customer presentations",
    tools:
      "HACCP; BRCGS; Minitab; JMP; Nutritics; Genesis R&D|us; TraceGains; Compusense; Brookfield Viscometer; " +
      "Malvern Mastersizer; TA.XTplus Texture Analyser; Silverson Mixer",
    certificates:
      "HACCP Level 3|uk; Food Safety Level 4|uk; Cosmetic Science Diploma|uk; BRCGS Lead Auditor; PCQI|us; " +
      "SQF Practitioner; Six Sigma Green Belt",
    earlierJobs:
      "Production Operative; Quality Assistant; Laboratory Technician; Research Assistant; Kitchen Assistant; Baker; " +
      "Barista; Retail Assistant",
    employers: "Foods; Ingredients; Bakeries; Cosmetics; Consumer Products; Pharmaceuticals",
  },
  {
    jobs: "Clinical Research Associate",
    abilities:
      "ethics submissions; oncology trials; risk-based monitoring; investigator meetings; vaccine trials; " +
      "medical device studies; rare diseases; contract negotiation; phase I studies; inspection readiness; " +
      "co-monitoring; feasibility assessments; drug accountability; paediatric studies",
    tools:
      "Medidata Rave; Veeva Vault; Oracle InForm; Siebel CTMS; OpenClinica; REDCap; Castor EDC; Almac IXRS; " +
      "Florence eBinders; DocuSign; IRAS|uk; 21 CFR Part 11|us",
    certificates: "ACRP-CP; ACRP CCRA; SOCRA CCRP; RAC; CITI Program|us; IATA Dangerous Goods; PRINCE2 Foundation; PMP",
    earlierJobs:
      "Clinical Trials Assistant; Study Coordinator; Research Assistant; Laboratory Technician; Staff Nurse; " +
      "Data Entry Clerk; Pharmacy Assistant; Retail Assistant",
    employers: "Clinical Research; Therapeutics; Pharmaceuticals; Biotech; Medical Devices",
  },
  {
    jobs: "Environmental Scientist",
    abilities:
      "groundwater sampling; contaminated land; habitat surveys; noise monitoring; impact assessments; " +
      "wetland delineation; carbon footprinting; borehole logging; remediation design; permit applications; " +
      "flood risk; stakeholder consultation; sediment sampling",
    tools: "ArcGIS; QGIS; MODFLOW; AERMOD; ADMS|uk; AutoCAD; gINT; EQuIS; SimaPro; ISO 14001; BREEAM|uk",
    certificates:
      "CSCS Card|uk; Chartered Environmentalist|uk; IEMA Foundation Certificate|uk; SiLC|uk; " +
      "Great Crested Newt Licence|uk; HAZWOPER|us; LEED Green Associate",
    earlierJobs:
      "Field Technician; Research Assistant; GIS Technician; Laboratory Assistant; Conservation Volunteer; " +
      "Landscape Labourer; Barista; Retail Assistant",
    employers: "Environmental; Consulting; Environmental Services; Engineering; Wildlife Trust",
  },
  {
    jobs: "Hairdresser; Barber; Hair Colourist; Salon Assistant; Hairdressing Tutor",
    abilities:
      "balayage; hair extensions; bridal hair; colour correction; perming; afro-textured hair; skin fades; " +
      "beard shaping; keratin treatments; scalp treatments; photoshoot styling; wig styling; social media content",
    tools:
      "Fresha; Phorest; Booksy; Treatwell; Wella Koleston; L'Oréal Majirel; Schwarzkopf Igora; Redken; Olaplex; GHD; " +
      "Wahl; Great Lengths",
    certificates:
      "NVQ Level 3 Hairdressing|uk; NVQ Barbering|uk; Assessor Award|uk; Education and Training Award|uk; " +
      "Barber License|us; Wella Master Colour Expert; Great Lengths Certification",
    earlierJobs:
      "Saturday Assistant|uk; Receptionist; Retail Assistant; Beauty Consultant; Cashier; Waiter; Barista; " +
      "Call Centre Agent",
    employers: "Hair Studio; Barbers; Hair & Beauty; Salon; Hairdressing; Academy",
  },
  {
    jobs: "Beauty Therapist; Nail Technician; Lash Technician",
    abilities:
      "gel extensions; lash lifts; brow lamination; henna brows; threading; spray tanning; intimate waxing; " +
      "nail art; bridal parties; dermaplaning; electrolysis; ear piercing",
    tools:
      "Fresha; Booksy; Treatwell; Phorest; Dermalogica; Elemis; CND Shellac; OPI; The GelBottle; HD Brows; CACI; " +
      "St. Tropez",
    certificates:
      "Level 3 Beauty Therapy|uk; VTCT Nail Technology|uk; HD Brows Certification|uk; CIBTAC Diploma; " +
      "CIDESCO Diploma; Lash Extension Certificate; Nail Technician License|us",
    earlierJobs:
      "Salon Assistant; Receptionist; Beauty Consultant; Retail Assistant; Nursery Assistant; Care Assistant; " +
      "Waiter; Barista",
    employers: "Beauty Salon; Nail Bar; Beauty Studio; Day Spa; Lash Lounge; Hair & Beauty",
  },
  {
    jobs: "Massage Therapist; Spa Therapist",
    abilities:
      "hot stone massage; aromatherapy; pregnancy massage; reflexology; Indian head massage; lymphatic drainage; " +
      "body wraps; hammam rituals; deep tissue massage; cupping; couples treatments; Thai massage; chair massage; " +
      "sports massage",
    tools:
      "Book4Time; Mindbody; SpaSoft; Fresha; Treatwell; Elemis; ESPA; Aromatherapy Associates; Temple Spa; " +
      "Comfort Zone; Decléor; Thalgo",
    certificates:
      "ITEC Massage Diploma; VTCT Sports Massage|uk; Reiki Level 2; Vodder Manual Lymph Drainage; " +
      "NCBTMB Board Certification|us",
    earlierJobs:
      "Spa Attendant; Beauty Consultant; Receptionist; Fitness Instructor; Housekeeper; Care Assistant; Waiter; " +
      "Retail Assistant",
    employers: "Hotel & Spa; Day Spa; Wellness Centre; Health Club; Massage Therapy",
  },
  {
    jobs: "Spa Manager; Salon Manager; Salon Receptionist",
    abilities:
      "social media campaigns; membership sales; gift vouchers; treatment menu design; supplier negotiation; " +
      "payroll processing; loyalty schemes; promotional events; group bookings; commission reporting",
    tools: "Phorest; Fresha; Booker; Book4Time; Mindbody; SpaSoft; Vagaro|us; Zenoti; Treatwell; Mailchimp; Xero",
    certificates:
      "ILM Level 3 Management|uk; Level 3 Beauty Therapy|uk; NVQ Customer Service|uk; IOSH Managing Safely|uk; " +
      "CIDESCO Diploma; CIBTAC Diploma; Certified Spa Supervisor|us; Cosmetology License|us",
    earlierJobs:
      "Hairdresser; Beauty Therapist; Hotel Receptionist; Retail Supervisor; Sales Advisor; Beauty Consultant; " +
      "Call Centre Agent; Waiter",
    employers: "Hotel & Spa; Day Spa; Hair & Beauty; Hair Group; Salon; Health Club",
  },
  {
    jobs: "Makeup Artist",
    abilities:
      "special effects; airbrush application; editorial shoots; hair upstyling; runway shows; counter sales; " +
      "masterclasses; body painting; continuity records; wig application; tattoo camouflage",
    tools:
      "Kryolan; Charlotte Tilbury; Bobbi Brown; NARS; Estée Lauder; Temptu; Mehron; Ben Nye; Skin Illustrator; " +
      "Instagram",
    certificates: "Level 3 Beauty Therapy|uk; Bloodborne Pathogens Certificate|us",
    earlierJobs:
      "Beauty Consultant; Retail Assistant; Salon Assistant; Receptionist; Sales Advisor; Face Painter; Waiter; " +
      "Barista",
    employers: "Beauty Studio; Department Store; Theatre; Film Studios; Bridal; Cosmetics",
  },
  {
    jobs: "Aesthetic Practitioner",
    abilities:
      "lip fillers; microneedling; chemical peels; laser hair removal; skin boosters; PRP therapy; " +
      "vitamin injections; thread lifts; fat dissolving; acne treatment; pigmentation treatment; tattoo removal; " +
      "body contouring",
    tools:
      "Botox; Juvéderm; Restylane; Profhilo; Dermalux; HydraFacial; Dermapen; Obagi; Pabau; Morpheus8; Lumenis; " +
      "CoolSculpting",
    certificates:
      "Level 7 Injectables|uk; Level 4 Laser IPL|uk; Independent Prescribing|uk; JCCP Registration|uk; " +
      "Save Face Accreditation|uk; Certified Laser Technician|us",
    earlierJobs:
      "Beauty Therapist; Staff Nurse; Dental Nurse; Clinic Receptionist; Spa Therapist; Beauty Consultant; " +
      "Healthcare Assistant; Retail Assistant",
    employers: "Aesthetics; Skin Clinic; Medical Spa; Cosmetic Clinic; Laser Clinic; Skin & Laser",
  },
  {
    jobs: "Fitness Instructor; Personal Trainer; Group Exercise Instructor; Strength and Conditioning Coach",
    abilities:
      "indoor cycling; kettlebell training; Olympic lifting; nutrition coaching; online coaching; prenatal fitness; " +
      "older adult fitness; body composition testing; boxing training; corporate wellness; speed and agility; " +
      "outdoor boot camps; exercise referral|uk",
    tools:
      "Les Mills; Technogym; TRX; Trainerize; TrueCoach; TeamBuildr; MyFitnessPal; Mindbody; InBody; Concept2; " +
      "Keiser; Myzone",
    certificates:
      "Level 3 Personal Training|uk; Level 3 GP Referral|uk; BWL Level 1 Coaching|uk; UKSCA Accreditation|uk; " +
      "NASM CPT|us; ACE Certification|us; NSCA CSCS|us; CrossFit Level 1",
    earlierJobs:
      "Lifeguard; Leisure Assistant; Sports Coach; Camp Counsellor; Receptionist; Waiter; Barista; Retail Assistant",
    employers: "Gym; Fitness Centre; Health Club; Leisure Centre; Fitness Studio",
  },
  {
    jobs: "Lifeguard; Swimming Teacher; Leisure Assistant",
    abilities:
      "pool plant operation; pool water testing; aqua aerobics; baby swimming; disability swimming; " +
      "sports hall setup|uk; pool parties; open water rescue; school swimming; spinal injury management; " +
      "swimming galas|uk; membership sales; gym inductions",
    tools:
      "Gladstone|uk; CoursePro|uk; PWTAG|uk; Poolpod|uk; Palintest; ActiveNet; Red Cross Learn-to-Swim|us; " +
      "CivicRec|us; RecTrac|us; WhenToWork|us",
    certificates:
      "Swim England Level 2|uk; STA Level 2 Swimming|uk; Pool Plant Operators Certificate|uk; " +
      "Level 2 Gym Instructor|uk; Red Cross Lifeguarding|us; Water Safety Instructor|us; Certified Pool Operator|us",
    earlierJobs:
      "Fitness Instructor; Camp Counsellor; Cleaner; Kitchen Assistant; Babysitter; Waiter; Barista; Retail Assistant",
    employers: "Leisure Centre; Swim School; Aquatic Center|us; Swimming Pool; Holiday Park|uk; Sports Centre",
  },
  {
    jobs: "Yoga Teacher; Pilates Instructor; Dance Teacher",
    abilities:
      "prenatal classes; children's classes; corporate sessions; livestream classes; retreat hosting; barre; " +
      "seniors classes; choreography; breathwork; private tuition; school workshops; teacher training; " +
      "studio scheduling",
    tools:
      "Mindbody; Momence; TeamUp; Gymcatch|uk; Class4Kids|uk; ClassPass; Acuity Scheduling; Eventbrite; Zoom; Vimeo; " +
      "Spotify; Balanced Body",
    certificates:
      "RYT 200; Prenatal Yoga Certification; STOTT Pilates Certification; Polestar Pilates Certification; " +
      "Level 3 Mat Pilates|uk; RAD Teaching Certificate|uk; ISTD Teaching Diploma|uk; Zumba Instructor",
    earlierJobs:
      "Fitness Instructor; Receptionist; Teaching Assistant; Nursery Assistant; Waiter; Barista; Retail Assistant",
    employers: "Yoga Studio; Dance Academy; Pilates Studio; School of Dance; Wellness Centre; Movement Studio",
  },
  {
    jobs: "Gym Manager; Leisure Centre Manager",
    abilities:
      "member retention; gym refurbishment; class timetabling; safety audits; equipment procurement; " +
      "corporate memberships; local authority contracts|uk; venue hire|uk; swim programmes; payroll processing; " +
      "new site opening; energy saving",
    tools:
      "Gladstone|uk; ClubRight|uk; Mindbody; Glofox; ABC Ignite|us; ActiveNet; Technogym; Myzone; Deputy; Power BI",
    certificates:
      "IOSH Managing Safely|uk; NEBOSH General Certificate|uk; Pool Plant Operators Certificate|uk; " +
      "ILM Level 5 Management|uk; Level 3 Personal Training|uk; NPLQ Trainer Assessor|uk; " +
      "Certified Pool Operator|us; CPRP|us",
    earlierJobs:
      "Lifeguard; Fitness Instructor; Leisure Assistant; Sales Advisor; Retail Supervisor; Bar Supervisor; " +
      "Receptionist",
    employers: "Leisure Centre; Health Club; Gym; Sports Centre; Fitness Group; Leisure Trust|uk",
  },
  {
    jobs: "Sports Coach; Sports Development Officer",
    abilities:
      "after-school clubs; holiday camps; funding bids|uk; volunteer recruitment; girls' participation; " +
      "talent identification; walking football|uk; school partnerships; tournament organisation; " +
      "performance analysis; PE lesson cover|uk; coach education; goalkeeper coaching",
    tools:
      "Hudl; Veo; Catapult; Spond; TeamSnap; Pitchero|uk; FA Full-Time|uk; Playwaze|uk; ClubSpark|uk; PlayMetrics|us",
    certificates:
      "UEFA B Licence; FA Level 2 Coaching|uk; FA Referee Course|uk; Level 2 Multi-Skills Coaching|uk; " +
      "LTA Instructor|uk; US Soccer D License|us; NFHS Coaching Certification|us",
    earlierJobs:
      "Lifeguard; Leisure Assistant; Fitness Instructor; Teaching Assistant; Playworker; Camp Counsellor; Waiter; " +
      "Retail Assistant",
    employers: "Community Foundation; Football Club; Sports Trust; Borough Council|uk; Soccer Academy|us",
  },
  {
    jobs: "Outdoor Instructor",
    abilities:
      "kayaking; coasteering|uk; gorge walking|uk; rock climbing; mountain biking; archery; bushcraft; high ropes; " +
      "expedition leadership; raft building; orienteering; sailing; paddleboarding; corporate team building",
    tools:
      "Duke of Edinburgh's Award|uk; eDofE|uk; John Muir Award|uk; LOtC Quality Badge|uk; Evolve|uk; OS Maps|uk; " +
      "Palm Equipment|uk; Petzl; DMM",
    certificates: "Mountain Leader|uk; RYA Powerboat Level 2|uk; MTB Leader|uk",
    earlierJobs:
      "Camp Counsellor; Lifeguard; Climbing Wall Assistant; Ski Technician; Youth Worker; Teaching Assistant; " +
      "Bar Staff; Retail Assistant",
    employers: "Outdoor Centre; Adventure; Activity Centre; Field Studies; Sailing Club; Summer Camp",
  },
  {
    jobs:
      "Software Engineer; Frontend Developer; Backend Developer; Full Stack Developer; Mobile Developer; " +
      "Web Developer",
    abilities:
      "payment integration; push notifications; websockets; single sign-on; server-side rendering; " +
      "internationalisation; feature flags; web accessibility; full-text search; multi-tenancy; caching strategies; " +
      "monolith migration; offline sync; component libraries",
    tools:
      "Storybook; Sentry; Stripe; Redis; Supabase; GraphQL; Cypress; Auth0; LaunchDarkly; Contentful; Algolia; " +
      "Firebase",
    certificates:
      "AWS Certified Developer; AWS Certified Cloud Practitioner; Azure Developer Associate; " +
      "Professional Scrum Developer; Oracle Certified Java Programmer; Zend Certified PHP Engineer; " +
      "MongoDB Associate Developer; Associate Android Developer",
    earlierJobs:
      "QA Tester; Support Engineer; Web Designer; Systems Administrator; IT Support Assistant; Data Analyst; " +
      "Database Developer; Coding Tutor; Research Assistant",
    employers: "Software; Digital; Labs; Technologies; Web Solutions; Systems",
  },
  {
    jobs: "Embedded Engineer; Game Developer",
    abilities:
      "memory profiling; multithreading; SIMD optimisation; cross-platform builds; finite state machines; " +
      "low-latency networking; digital signal processing; motion sensors; graphics programming; assembly language; " +
      "battery optimisation; crash dump analysis; binary serialisation; haptic feedback",
    tools: "CMake; Perforce; Visual Studio; Lua; OpenGL; Vulkan; Valgrind; GDB; Qt; Android NDK; LLVM; TeamCity",
    certificates:
      "Unity Certified Programmer; C++ Certified Associate Programmer; Arm Accredited Engineer; " +
      "Certified LabVIEW Associate Developer; Professional Scrum Developer; ISTQB Foundation Level; " +
      "Certified Scrum Master; PCAP Python Certification",
    earlierJobs:
      "Electronics Technician; QA Tester; Test Engineer; Web Developer; Support Engineer; Teaching Assistant; " +
      "Research Assistant; IT Support Assistant",
    employers: "Interactive; Electronics; Systems; Technologies; Devices; Studios",
  },
  {
    jobs: "DevOps Engineer; Solutions Architect; Database Administrator",
    abilities:
      "blue-green deployments; capacity planning; cloud cost optimisation; disaster recovery; query tuning; " +
      "database sharding; secrets management; service mesh; chaos engineering; data centre migration; hybrid cloud; " +
      "event streaming; SOC 2 compliance; log aggregation",
    tools:
      "Terraform; HashiCorp Vault; Datadog; PagerDuty; Ansible; Apache Kafka; Argo CD; Splunk; Amazon Aurora; " +
      "New Relic; Cassandra; Cloudflare",
    certificates:
      "AWS Certified Solutions Architect; AWS Certified SysOps Administrator; " +
      "Azure Database Administrator Associate; Certified Kubernetes Administrator; HashiCorp Terraform Associate; " +
      "TOGAF Certified; Oracle Certified Professional; Professional Cloud Architect",
    earlierJobs:
      "Help Desk Technician; Support Engineer; Network Technician; Data Centre Technician; Web Developer; QA Tester; " +
      "IT Support Assistant; Systems Analyst",
    employers: "Cloud Services; Technologies; Data Systems; Hosting; Bank; Consulting",
  },
  {
    jobs: "Systems Administrator; IT Support Technician; Network Engineer; Security Engineer",
    abilities:
      "VoIP telephony; VPN configuration; IT asset inventory; phishing simulations; mobile device management; " +
      "structured cabling; wireless site surveys; print servers; server virtualisation; vulnerability scanning; " +
      "VLAN segmentation; email migration",
    tools:
      "Cisco Meraki; Microsoft Intune; Jamf; Wireshark; Nessus; SolarWinds; Fortinet; Veeam; Citrix; Freshservice; " +
      "Okta; TeamViewer",
    certificates:
      "CompTIA A+; CompTIA Network+; CompTIA Security+; CCNA; ITIL Foundation; CISSP; Azure Administrator Associate; " +
      "Certified Ethical Hacker",
    earlierJobs:
      "Field Service Technician; Computer Repair Technician; Cable Installer; Electronics Technician; " +
      "Office Administrator; Call Centre Agent; Web Developer; Data Entry Clerk",
    employers: "IT Services; Networks; Managed Services; College; Communications; Technology Solutions",
  },
  {
    jobs: "QA Engineer; Technical Writer",
    abilities:
      "release notes; API documentation; accessibility audits; localisation checks; knowledge base articles; " +
      "traceability matrices; beta programmes; load testing; ISO 9001 audits; training videos; " +
      "medical device software",
    tools:
      "Postman; Swagger; TestRail; Confluence; Zendesk; BrowserStack; MadCap Flare; Markdown; Azure DevOps; Snagit; " +
      "Selenium; GitHub Actions",
    certificates:
      "ISTQB Foundation Level; ISTQB Agile Tester; Certified Scrum Master; " +
      "Certified Professional Technical Communicator; ITIL Foundation; Certified Software Quality Engineer; " +
      "Six Sigma Yellow Belt; PRINCE2 Foundation",
    earlierJobs:
      "Customer Support Agent; Proofreader; Teaching Assistant; Data Entry Clerk; Help Desk Technician; " +
      "Administrative Assistant; Library Assistant; Retail Assistant",
    employers: "Software; Systems; Medical Devices; Technologies; Payments; Instruments",
  },
  {
    jobs: "Engineering Manager; Product Manager; Scrum Master",
    abilities:
      "OKR planning; vendor selection; hiring panels; A/B testing; PI planning; story mapping; offshore teams; " +
      "customer interviews; post-incident reviews; dependency mapping; beta launches; design sprints",
    tools:
      "Productboard; Aha!; Miro; Linear; Amplitude; Asana; Trello; Confluence; monday.com; Azure DevOps; Mixpanel; " +
      "Smartsheet",
    certificates:
      "Certified Scrum Product Owner; Professional Scrum Master; SAFe Agilist; Project Management Professional; " +
      "PRINCE2 Practitioner; ICAgile Certified Professional; Pragmatic Institute Certification; " +
      "Kanban Management Professional",
    earlierJobs:
      "Business Analyst; Project Coordinator; QA Tester; Customer Success Associate; Technical Support Agent; " +
      "Marketing Assistant; UX Designer; Data Analyst",
    employers: "Technologies; Software Group; Payments; Health Tech; Digital; Online",
  },
  {
    jobs: "Data Analyst; Business Analyst; Product Analyst; Operations Analyst; BI Developer",
    abilities:
      "cohort analysis; churn analysis; funnel analysis; inventory reporting; customer segmentation; " +
      "row-level security; survey analysis; board reporting; geospatial mapping; pricing analysis",
    tools:
      "Tableau; Power BI; Looker; Alteryx; Google Analytics; Snowflake; BigQuery; SSRS; Qlik Sense; " +
      "SAP BusinessObjects; Mixpanel; dbt",
    certificates:
      "Google Data Analytics Certificate; Tableau Desktop Specialist; Certified Business Analysis Professional; " +
      "Six Sigma Green Belt; Alteryx Designer Core; SnowPro Core Certification; BCS Business Analysis Foundation|uk",
    earlierJobs:
      "Data Entry Clerk; Finance Assistant; Research Assistant; Administrative Assistant; Accounts Assistant; " +
      "Stock Controller; Marketing Assistant; Reporting Assistant",
    employers: "Retail Group; Insurance; Energy; Logistics; Foods; Bank",
  },
  {
    jobs: "Data Engineer; Data Architect",
    abilities:
      "change data capture; slowly changing dimensions; data lineage; stream processing; data mesh; data masking; " +
      "table partitioning; reverse ETL; semantic layer; warehouse migration; data vault modelling",
    tools:
      "Apache Airflow; Snowflake; Apache Kafka; dbt; Fivetran; AWS Glue; Amazon Redshift; Informatica; Collibra; " +
      "Delta Lake; Apache Iceberg",
    certificates:
      "SnowPro Core Certification; Professional Data Engineer; AWS Certified Data Engineer; " +
      "Azure Data Engineer Associate; Certified Data Management Professional; " +
      "dbt Analytics Engineering Certification; TOGAF Certified",
    earlierJobs:
      "Database Administrator; Data Analyst; ETL Developer; Systems Analyst; IT Support Technician; QA Tester; " +
      "Web Developer; Data Entry Clerk",
    employers: "Analytics; Bank; Insurance Group; Telecom; Retail Group",
  },
  {
    jobs: "Data Scientist; Machine Learning Engineer; Research Scientist",
    abilities:
      "recommender systems; anomaly detection; time series forecasting; image segmentation; speech recognition; " +
      "reinforcement learning; Bayesian optimisation; causal inference; graph neural networks; model quantisation; " +
      "retrieval-augmented generation; synthetic data; topic modelling; active learning",
    tools:
      "PyTorch; TensorFlow; MLflow; XGBoost; Hugging Face; Amazon SageMaker; Weights & Biases; Kubeflow; " +
      "Apache Spark; spaCy; Ray; OpenCV",
    certificates:
      "TensorFlow Developer Certificate; AWS Certified Machine Learning; Azure Data Scientist Associate; " +
      "Azure AI Engineer Associate; Professional Machine Learning Engineer; Databricks Machine Learning Associate; " +
      "Deep Learning Specialization; Certified Analytics Professional",
    earlierJobs:
      "Data Analyst; Research Intern; Teaching Assistant; Laboratory Assistant; Web Developer; Statistician; " +
      "Maths Tutor; Research Assistant",
    employers: "Labs; Research Institute; University; Therapeutics; Analytics",
  },
  {
    jobs: "Statistician; Quantitative Analyst",
    abilities:
      "Monte Carlo simulation; Bayesian inference; survival analysis; credit scoring; mixed-effects models; " +
      "volatility modelling; sample size calculation; extreme value theory; stochastic processes; " +
      "missing data imputation; model validation; principal component analysis; state space models; back-testing",
    tools: "SAS; Stata; MATLAB; SPSS; RStudio; Julia; Bloomberg Terminal; QuantLib; Stan; R Shiny; LaTeX",
    certificates:
      "Chartered Statistician|uk; Accredited Professional Statistician|us; Financial Risk Manager; CFA Level I; " +
      "SAS Certified Specialist; Certificate in Quantitative Finance; Professional Risk Manager; " +
      "Certified Analytics Professional",
    earlierJobs:
      "Research Assistant; Teaching Assistant; Maths Tutor; Actuarial Intern; Data Entry Clerk; Data Analyst; " +
      "Exam Invigilator; Pensions Analyst",
    employers: "Capital; Asset Management; Clinical Research; University; Bank; Insurance",
  },
  {
    jobs: "Research Assistant; Market Research Analyst",
    abilities:
      "focus groups; systematic reviews; thematic coding; participant recruitment; questionnaire design; " +
      "ethics applications; conjoint analysis; interview transcription; grant applications; longitudinal studies; " +
      "ethnographic fieldwork; competitor benchmarking; conference posters",
    tools:
      "SPSS; NVivo; Qualtrics; SurveyMonkey; EndNote; ATLAS.ti; Stata; Zotero; REDCap; Tableau; Google Forms; " +
      "Statista",
    certificates:
      "Good Clinical Practice; MRS Advanced Certificate|uk; Google Data Analytics Certificate; " +
      "CITI Program Certification|us; Google Analytics Certification; PRINCE2 Foundation; Microsoft Office Specialist",
    earlierJobs:
      "Telephone Interviewer; Library Assistant; Teaching Assistant; Data Entry Clerk; Student Ambassador; " +
      "Retail Assistant; Administrative Assistant; Support Worker",
    employers: "University; Research Institute; Insight; Research; Consulting; Foundation",
  },
  {
    jobs: "Graphic Designer; Art Director; Creative Director; Brand Designer; Packaging Designer; Artworker",
    abilities:
      "packaging dielines; foil blocking; exhibition graphics; hand lettering; photo shoot direction; " +
      "large format printing; pitch decks; book covers; wayfinding signage; infographics; annual reports; " +
      "vehicle livery; colour separation",
    tools:
      "Procreate; Affinity Designer; CorelDRAW; Figma; After Effects; QuarkXPress; Adobe Dimension; ArtiosCAD; " +
      "Pantone Connect; Adobe Firefly; Glyphs; Frontify",
    certificates:
      "Adobe Certified Professional; Adobe Certified Expert; ISTD Membership|uk; CSD Membership|uk; " +
      "AIGA Membership|us; Google UX Design Certificate; Certified Packaging Professional|us; G7 Expert Certification",
    earlierJobs:
      "Print Shop Assistant; Marketing Assistant; Freelance Illustrator; Web Designer; Photography Assistant; " +
      "Sign Maker; Photo Lab Assistant; Gallery Assistant",
    employers: "Design Studio; Creative; Print & Packaging; Branding; Press; Agency",
  },
  {
    jobs: "UX Designer; UI Designer; Web Designer; UX Researcher; Content Designer",
    abilities:
      "card sorting; tree testing; diary studies; heuristic evaluation; service blueprints; chatbot dialogue; " +
      "content audits; design tokens; onboarding flows; checkout redesign; micro-interactions; accessibility audits; " +
      "competitor reviews; kiosk interfaces",
    tools: "Optimal Workshop; UserTesting; Hotjar; Dovetail; Axure RP; Webflow; Framer; Storybook; Miro; Zeplin",
    certificates:
      "Google UX Design Certificate; NN/g UX Certification; Certified Usability Analyst; " +
      "CPACC Accessibility Certification; BCS User Experience Foundation|uk; " +
      "Interaction Design Foundation Certificate; Certified Scrum Product Owner; Adobe Certified Professional",
    earlierJobs:
      "Marketing Assistant; Print Designer; Research Assistant; Frontend Developer; Customer Service Advisor; " +
      "Copywriter; Graphic Designer; Studio Assistant",
    employers: "Digital; Studio; Interactive; Software; Online; Labs",
  },
  {
    jobs: "Motion Designer; Photographer; Video Editor",
    abilities:
      "drone footage; colour grading; green screen; time-lapse; event coverage; product photography; " +
      "kinetic typography; multicam shoots; studio lighting; beauty retouching; rotoscoping; wedding films; " +
      "stop motion; title sequences",
    tools:
      "DaVinci Resolve; Final Cut Pro; Avid Media Composer; Cinema 4D; Capture One; Lightroom; Frame.io; " +
      "Adobe Audition; Blender; Nuke; Mocha Pro; Lottie",
    certificates:
      "Adobe Certified Professional; DaVinci Resolve Certified User; Avid Certified User; Apple Certified Pro; " +
      "A2 Certificate of Competency|uk; FAA Part 107|us; LRPS Distinction|uk; Certified Professional Photographer|us",
    earlierJobs:
      "Camera Shop Assistant; Photography Assistant; Production Runner; Cinema Usher; Barista; Retail Assistant; " +
      "Theatre Technician; Social Media Assistant",
    employers: "Films; Studios; Media; Post Production; Photography; Productions",
  },
  {
    jobs: "Game Designer; 3D Artist",
    abilities:
      "level blockouts; character rigging; procedural generation; virtual reality; cutscene staging; photogrammetry; " +
      "shader authoring; quest writing; monetisation design; playtest sessions; environmental storytelling; " +
      "visual effects; concept sketching; motion capture",
    tools:
      "Unity; Unreal Engine; Maya; ZBrush; Substance Painter; Houdini; Blender; Perforce; 3ds Max; " +
      "Marvelous Designer; Marmoset Toolbag; Twine",
    certificates:
      "Unity Certified Associate; Unity Certified User; Unity Certified 3D Artist; Unity Certified Programmer; " +
      "Autodesk Certified User; Autodesk Certified Professional; Adobe Certified Professional; Certified Scrum Master",
    earlierJobs:
      "Game Tester; Game Store Assistant; Freelance Illustrator; Barista; Escape Room Host; Cinema Team Member; " +
      "Graphic Designer; Customer Support Agent",
    employers: "Games; Interactive; Studios; Entertainment; Animation; Digital",
  },
  {
    jobs: "Interior Designer",
    abilities:
      "lighting plans; bespoke joinery; kitchen design; soft furnishings; home staging; hotel refurbishment; " +
      "FF&E schedules; colour consultations; period property restoration; office fit-outs; material sample boards; " +
      "showroom displays; bathroom layouts; furniture procurement",
    tools:
      "SketchUp; Revit; V-Ray; Enscape; Vectorworks; Chief Architect; Houzz Pro; Rhino; 3ds Max; Lumion; Planner 5D",
    certificates:
      "NCIDQ Certification|us; LEED Green Associate; WELL AP; BIID Membership|uk; SBID Accreditation|uk; " +
      "Certified Kitchen Designer|us; ASID Membership|us; KLC Diploma|uk",
    earlierJobs:
      "Furniture Sales Assistant; Visual Merchandiser; Showroom Assistant; Curtain Maker; Receptionist; " +
      "Retail Assistant; Lettings Assistant; Painter and Decorator",
    employers: "Interiors; Design Studio; Kitchens & Bathrooms; Homes; Architects; Furnishings",
  },
  {
    jobs: "Fashion Designer",
    abilities:
      "tech packs; trend forecasting; knitwear; draping; textile prints; bridalwear; fabric sourcing; size grading; " +
      "denim washes; menswear; lookbook styling; factory visits; hand embroidery; activewear",
    tools:
      "CLO 3D; Gerber AccuMark; Lectra Modaris; Browzwear; WGSN; Centric PLM; Optitex; Procreate; NedGraphics; " +
      "Kaledo; Shopify; TUKAcad",
    certificates:
      "Adobe Certified Professional; Textile Institute Membership; CSD Membership|uk; RSN Embroidery Certificate|uk; " +
      "UAL Foundation Diploma|uk",
    earlierJobs:
      "Sewing Machinist|uk; Retail Assistant; Visual Merchandiser; Wardrobe Assistant; Alterations Tailor; " +
      "Stockroom Assistant; Fabric Shop Assistant; Barista",
    employers: "Clothing; Fashion House; Textiles; Knitwear; Apparel; Couture",
  },
  {
    jobs: "Journalist; Broadcast Journalist; News Editor; Press Officer",
    abilities:
      "court reporting; data journalism; freedom of information requests; crisis communications; live blogging; " +
      "election coverage; press conferences; sports reports; investigative reporting; opinion columns; " +
      "radio bulletins; mobile journalism; council meetings; audience analytics",
    tools:
      "ENPS; Chartbeat; Burli; Avid iNEWS; Arc XP; CrowdTangle; Meltwater; Cision; Otter.ai; Adobe Audition; " +
      "Parse.ly; Datawrapper",
    certificates:
      "NCTJ Diploma|uk; National Qualification in Journalism|uk; CIPR Professional PR Diploma|uk; " +
      "Teeline Shorthand 100wpm|uk; Accreditation in Public Relations|us; Google Analytics Certification; " +
      "Hostile Environment Training; SPJ Membership|us",
    earlierJobs:
      "Newsroom Runner; Barista; Student Newspaper Editor; Call Centre Agent; Retail Assistant; " +
      "Community Radio Volunteer; Teaching Assistant; Library Assistant",
    employers: "Gazette|uk; Herald; News; Radio; Broadcasting; Evening Post; Tribune|us; Echo|uk; Times",
  },
  {
    jobs: "Editor; Commissioning Editor; Production Editor; Editorial Assistant; Proofreader",
    abilities:
      "manuscript assessment; book indexing; picture research; flatplanning; author contracts; peer review; " +
      "ebook conversion; children's books; rights and permissions; supplement planning; freelancer budgets; " +
      "blurb writing; academic journals; reference checking",
    tools:
      "InCopy; QuarkXPress; ScholarOne; Editorial Manager; PerfectIt; InDesign; WoodWing; Chicago Manual of Style; " +
      "Hart's Rules|uk; Drupal; Airtable; BooksoniX|uk",
    certificates:
      "CIEP Membership|uk; PTC Essential Proofreading|uk; NCTJ Diploma|uk; ACES Editing Certificate|us; " +
      "BELS Certification; Society of Indexers Accreditation|uk; EFA Membership|us; Chapterhouse Proofreading|uk",
    earlierJobs:
      "Bookseller; Library Assistant; Administrative Assistant; Receptionist; English Teacher; Marketing Assistant; " +
      "Retail Assistant; Publishing Intern",
    employers: "Press; Publishing; Books; Magazines; Media Group; Journals",
  },
  {
    jobs: "Producer; Presenter; Videographer; Sound Engineer",
    abilities:
      "outside broadcasts; podcast production; live streaming; voice-overs; drone footage; location scouting; " +
      "live sound mixing; autocue; music licensing; corporate videos; call sheets; phone-in shows; " +
      "festival coverage; colour grading",
    tools:
      "Pro Tools; Adobe Audition; Logic Pro; vMix; OBS Studio; RCS Zetta; DaVinci Resolve; Avid Media Composer; " +
      "Blackmagic ATEM; Dante; Reaper",
    certificates:
      "Avid Certified User; Dante Certification; A2 Certificate of Competency|uk; FAA Part 107|us; " +
      "IOSH Managing Safely|uk; PASMA Certificate|uk; OSHA 10|us; DaVinci Resolve Certified User",
    earlierJobs:
      "Production Runner; Hospital Radio Volunteer; Bartender; Retail Assistant; Theatre Usher; Stagehand; " +
      "Music Shop Assistant; Call Centre Agent",
    employers: "Productions; Radio; Studios; Television",
  },
  {
    jobs: "Translator; Interpreter",
    abilities:
      "court hearings; medical appointments; certified translations; website localisation; conference interpreting; " +
      "asylum interviews; patent translation; back translation; sight translation; machine translation post-editing; " +
      "video remote interpreting; whispered interpreting; technical manuals; marketing transcreation",
    tools:
      "Trados Studio; memoQ; Wordfast; Phrase; Smartcat; MateCat; OmegaT; MultiTerm; DeepL; KUDO; Interprefy; Linguee",
    certificates:
      "DPSI|uk; Diploma in Translation|uk; NRPSI Registration|uk; ITI Membership|uk; ATA Certification|us; " +
      "Certified Medical Interpreter|us; Level 3 Community Interpreting|uk; " +
      "Federal Court Interpreter Certification|us",
    earlierJobs:
      "Language Teacher; Teaching Assistant; Tour Guide; Hotel Receptionist; Au Pair; Customer Service Advisor; " +
      "Waiter; Bilingual Secretary",
    employers: "Translations; Language Services; Interpreting; Linguists; Languages; Translation Bureau",
  },
  {
    jobs: "Subtitler; Localisation Manager",
    abilities:
      "SDH captions; dubbing scripts; live captioning; vendor onboarding; audio description; " +
      "linguistic quality scoring; software strings; game localisation; right-to-left languages; " +
      "cultural consultation; e-learning courses; terminology databases; machine translation post-editing; " +
      "voice-over casting",
    tools:
      "Subtitle Edit; Aegisub; EZTitles; OOONA; memoQ; Phrase; Lokalise; Crowdin; Smartling; XTM Cloud; Amara; " +
      "WinCAPS",
    certificates:
      "Diploma in Translation|uk; ITI Membership|uk; ATA Certification|us; Trados Studio Certification; " +
      "Certified Localization Professional; PRINCE2 Foundation; Certified Scrum Master; " +
      "Project Management Professional",
    earlierJobs:
      "Translator; Language Teacher; Transcriptionist; Proofreader; Administrative Assistant; " +
      "Customer Service Advisor; Tour Guide; Retail Assistant",
    employers: "Localisation; Subtitling; Media Services; Language Solutions; Captions; Post Production",
  },
  {
    jobs: "Marketing Manager; Marketing Coordinator; Brand Manager; Product Marketing Manager; Campaign Manager",
    abilities:
      "trade shows; sponsorship deals; product sampling; loyalty programmes; direct mail; franchise marketing; " +
      "sales enablement; retail promotions; packaging launches; market segmentation; webinar hosting; co-branding; " +
      "pricing research; out-of-home advertising",
    tools:
      "HubSpot; Marketo; Salesforce; Mailchimp; Eventbrite; Canva; Asana; NielsenIQ; Brandwatch; Qualtrics; " +
      "Highspot; Mintel",
    certificates:
      "CIM Professional Diploma|uk; Chartered Marketer|uk; Professional Certified Marketer|us; " +
      "Google Analytics Certification; HubSpot Inbound Certification; Pragmatic Institute Certification; " +
      "Mini MBA in Marketing; PRINCE2 Foundation",
    earlierJobs:
      "Promotions Assistant; Event Assistant; Sales Executive; Receptionist; Marketing Assistant; Press Assistant; " +
      "Telesales Agent; Customer Service Advisor",
    employers: "Foods; Brands; Marketing Agency; Retail Group; Drinks; Homes",
  },
  {
    jobs:
      "Digital Marketing Specialist; SEO Specialist; PPC Specialist; Email Marketing Specialist; Marketing Analyst; " +
      "Growth Marketer; Media Buyer",
    abilities:
      "technical SEO audits; attribution modelling; programmatic buying; lead scoring; app store optimisation; " +
      "affiliate programmes; shopping feeds; remarketing; referral schemes; server-side tracking; connected TV ads; " +
      "customer lifetime value; landing page testing; abandoned cart emails",
    tools:
      "Semrush; Ahrefs; Screaming Frog; Google Tag Manager; Klaviyo; Braze; Optimizely; The Trade Desk; " +
      "Microsoft Advertising; Looker Studio; Hotjar; Supermetrics",
    certificates:
      "Google Ads Certification; Google Analytics Certification; Meta Blueprint Certification; " +
      "HubSpot Inbound Certification; Microsoft Advertising Certified Professional; Semrush Academy Certification; " +
      "Certified Digital Marketing Professional; Trade Desk Edge Certification",
    earlierJobs:
      "Marketing Assistant; E-commerce Assistant; Telesales Agent; Web Designer; Data Entry Clerk; Copywriter; " +
      "Sales Executive; Customer Service Advisor",
    employers: "Digital; Media; Online; E-commerce; Interactive",
  },
  {
    jobs: "Social Media Manager; Copywriter",
    abilities:
      "influencer partnerships; video scripts; user-generated content; brand voice guidelines; paid social ads; " +
      "live event coverage; social listening; online competitions; white papers; email newsletters; community forums",
    tools:
      "Hootsuite; Sprout Social; Buffer; CapCut; Canva; Grammarly; WordPress; Notion; Meta Business Suite; Linktree; " +
      "Jasper",
    certificates:
      "Meta Certified Community Manager; Hootsuite Platform Certification; HubSpot Content Marketing Certification; " +
      "HubSpot Social Media Certification; Google Analytics Certification; Google Ads Certification; " +
      "CIM Certificate|uk; IDM Certificate|uk",
    earlierJobs:
      "Event Assistant; Marketing Assistant; Photography Assistant; Student Newspaper Writer; Sales Assistant; " +
      "Barista; Customer Service Advisor; Receptionist",
    employers: "Creative; Social; Agency; Content Studio; Media; Cosmetics",
  },
  {
    jobs: "Public Relations Officer",
    abilities:
      "crisis communications; press conferences; speechwriting; media training; investigative reporting; " +
      "freedom of information requests; celebrity interviews; annual reports; political coverage; opinion pieces; " +
      "podcast hosting; award entries; picture research",
    tools:
      "Cision; Meltwater; Muck Rack; Vuelio|uk; Roxhill|uk; PR Newswire; WordPress; InCopy; Chartbeat; Otter.ai; " +
      "AP Stylebook; Mailchimp",
    certificates:
      "CIPR Professional PR Diploma|uk; PRCA Membership|uk; Accreditation in Public Relations|us; NCTJ Diploma|uk; " +
      "Teeline Shorthand 100wpm|uk; CIEP Membership|uk; ACES Editing Certificate|us; Google Analytics Certification",
    earlierJobs:
      "Newsroom Runner; Bookseller; Event Assistant; Receptionist; Retail Assistant; Fundraising Assistant; " +
      "Call Centre Agent; Library Assistant",
    employers: "Communications; Public Relations; News; Gazette|uk; Publishing; Foundation",
  },
  {
    jobs:
      "Architect; Architectural Technologist; Architectural Assistant; Interior Architect; Architectural Visualiser",
    abilities:
      "listed building consent|uk; timber frame construction; school buildings; competition entries; " +
      "measured surveys; physical models; loft conversions|uk; healthcare projects; façade detailing; " +
      "door schedules; virtual reality walkthroughs; point cloud modelling; retail fit-outs|uk; daylight studies",
    tools:
      "ArchiCAD; Vectorworks; Rhino; Grasshopper; Enscape; Lumion; V-Ray; Twinmotion; NBS Chorus|uk; D5 Render; " +
      "Bluebeam Revu; Navisworks",
    certificates:
      "RIBA Chartered Membership|uk; CIAT Membership|uk; Certified Passive House Designer; LEED Green Associate; " +
      "Autodesk Certified Professional; CSCS Card|uk; AIA Membership|us",
    earlierJobs:
      "CAD Technician; Model Maker; Estate Agent; Site Labourer; Gallery Assistant; Interior Designer; " +
      "Teaching Assistant; Drafting Technician",
    employers: "Architects; Architecture; Design Partnership; Studio; & Partners",
  },
  {
    jobs: "BIM Coordinator; Design Manager",
    abilities:
      "clash detection; laser scanning; COBie data; 4D sequencing; value engineering; MEP coordination; " +
      "offsite manufacture; RFI tracking; temporary works|uk; asset information models; tender submissions|uk; " +
      "rail projects; façade packages; BIM execution plans",
    tools:
      "Navisworks; Revizto; Solibri; Dynamo; Autodesk Construction Cloud; Viewpoint for Projects; Asite; Aconex; " +
      "Tekla Structures; Bluebeam Revu; ProjectWise; Procore",
    certificates:
      "ISO 19650 Certification; Autodesk Certified Professional; CSCS Card|uk; SMSTS|uk; CIOB Membership|uk; " +
      "buildingSMART Professional Certification; PRINCE2 Foundation; OSHA 30|us",
    earlierJobs:
      "CAD Technician; Document Controller; Site Engineer; Trainee Quantity Surveyor|uk; Architectural Assistant; " +
      "Estimator; Site Labourer; Survey Assistant",
    employers: "Construction; Contractors; Engineering; Consulting Engineers; Building Group; Infrastructure",
  },
  {
    jobs: "Town Planner; Planning Consultant; Conservation Officer",
    abilities:
      "planning appeals; enforcement notices|uk; environmental impact assessments; conservation area appraisals|uk; " +
      "developer contributions|uk; public consultations; housing needs assessments; heritage statements|uk; " +
      "tree preservation orders|uk; neighbourhood plans; wind farm applications; committee presentations; " +
      "viability appraisals|uk; site allocations",
    tools:
      "ArcGIS; QGIS; MapInfo; Idox Uniform|uk; Planning Portal|uk; OS MasterMap|uk; LandInsight|uk; Accela|us; " +
      "AutoCAD; SketchUp; InDesign; Google Earth Pro",
    certificates:
      "RTPI Membership|uk; IHBC Membership|uk; AICP Certification|us; RICS Membership; PRINCE2 Foundation; " +
      "APM Project Fundamentals|uk; IEMA Membership|uk; LEED Green Associate",
    earlierJobs:
      "Planning Administrator; Council Customer Advisor; GIS Technician; Library Assistant; Lettings Assistant; " +
      "Archaeological Assistant; Retail Assistant; Museum Assistant|uk",
    employers: "Borough Council|uk; Planning; District Council|uk; Planning Partnership; Planning Associates",
  },
  {
    jobs: "Landscape Architect; Urban Designer",
    abilities:
      "planting schedules; sustainable drainage; street furniture; town centre regeneration; play areas; " +
      "design codes; visual impact assessments; tree surveys; green roofs; waterfront schemes; cycle routes; " +
      "community workshops; park restoration; campus masterplans",
    tools:
      "Vectorworks Landmark; Rhino; SketchUp; Lumion; QGIS; ArcGIS Pro; Civil 3D; Twinmotion; KeySCAPE|uk; Revit; " +
      "InDesign; Grasshopper",
    certificates:
      "Landscape Institute Chartership|uk; ASLA Membership|us; Landscape Architect Registration Examination|us; " +
      "RTPI Membership|uk; Urban Design Group Membership|uk; LEED Green Associate; SITES AP; CSCS Card|uk",
    earlierJobs:
      "Gardener; Garden Centre Assistant; Grounds Maintenance Operative|uk; CAD Technician; Retail Assistant; " +
      "Architectural Assistant; Barista; Conservation Volunteer",
    employers: "Landscapes; Landscape Architects; Urban Design",
  },
  {
    jobs: "Building Control Surveyor; Sustainability Consultant",
    abilities:
      "energy modelling; thermal bridging; airtightness testing; fire safety inspections; overheating assessments; " +
      "dangerous structures|uk; retrofit surveys; embodied carbon; drainage inspections; accessibility audits; " +
      "indoor air quality; water efficiency calculations; heat pump schemes; daylight assessments",
    tools:
      "IES VE; DesignBuilder; Elmhurst Design SAP|uk; One Click LCA; BREEAM; LEED; EnergyPlus; PHPP; " +
      "Idox Uniform|uk; Bluebeam Revu; AutoCAD",
    certificates:
      "CABE Membership|uk; RICS Membership; BREEAM Assessor; LEED Accredited Professional; IEMA Membership|uk; " +
      "Domestic Energy Assessor|uk; NEBOSH General Certificate|uk; Certified Energy Manager|us",
    earlierJobs:
      "Site Labourer; Carpenter; Bricklayer; Clerk of Works|uk; CAD Technician; Insulation Installer; " +
      "Council Customer Advisor; Retail Assistant",
    employers: "Building Control; Borough Council|uk; Environmental; Consulting; Surveyors; Energy",
  },
  {
    jobs: "Electrician; HVAC Technician; Maintenance Technician",
    abilities:
      "three-phase installations; emergency lighting; motor replacement; control panel wiring; " +
      "access control systems; ventilation ductwork; heat pump installation; solar PV installation; pump overhauls; " +
      "thermal imaging surveys; building management systems; data centre maintenance; shutdown maintenance",
    tools:
      "Fluke; Megger; Testo; Trend Controls; Siemens Desigo; Daikin; Mitsubishi Electric; Schneider Electric; " +
      "IBM Maximo; Honeywell",
    certificates:
      "18th Edition Wiring Regulations|uk; City & Guilds 2391|uk; F-Gas Category 1|uk; EPA 608 Certification|us; " +
      "NATE Certification|us; OSHA 30|us; ECS Gold Card|uk; IPAF Licence",
    earlierJobs:
      "Electrician's Mate; Labourer; Warehouse Operative; Trade Counter Assistant; Delivery Driver; " +
      "Retail Assistant; Production Operative; Kitchen Porter",
    employers:
      "Electrical Services; Facilities Management; Mechanical & Electrical; Building Services; Air Conditioning; " +
      "Maintenance Group",
  },
  {
    jobs: "Plumber; Gas Engineer",
    abilities:
      "unvented cylinders|uk; underfloor heating; power flushing|uk; landlord safety inspections|uk; " +
      "commercial boilers; LPG installations; air source heat pumps; drain unblocking; press-fit pipework; " +
      "solar thermal; oil-fired boilers; smart thermostats",
    tools:
      "Worcester Bosch|uk; Vaillant; Baxi; Viessmann; Geberit; Hep2O; Kane; Testo; ServiceTitan; Rothenberger; Ridgid",
    certificates:
      "ACS CCN1|uk; Water Regulations Certificate|uk; Unvented Hot Water G3|uk; OFTEC Registration|uk; " +
      "NVQ Level 3 Plumbing|uk; Journeyman Plumber License|us; Backflow Prevention Certification|us; " +
      "Medical Gas Certification|us",
    earlierJobs:
      "Plumber's Mate; Labourer; Warehouse Operative; Trade Counter Assistant; Delivery Driver; Kitchen Fitter|uk; " +
      "Retail Assistant; Bar Staff",
    employers:
      "Plumbing & Heating; Heating Services; Gas Services; Property Services; Housing Association|uk; Mechanical",
  },
  {
    jobs: "Carpenter; Bricklayer; Painter and Decorator; Plasterer; Roofer; Tiler; Glazier; Locksmith",
    abilities:
      "listed building work|uk; insurance repairs; social housing refurbishment|uk; new-build plots|uk; " +
      "retail fit-outs|uk; price work|uk; emergency call-outs; deck building|us; storm damage repairs|us; " +
      "void property repairs|uk; disability adaptations|uk; school refurbishments",
    tools:
      "Hilti; Makita; DeWalt; Festool; Milwaukee; Bosch Professional; Tradify; Jobber; Checkatrade|uk; MyBuilder|uk; " +
      "Buildertrend; NHBC Standards|uk",
    certificates:
      "CSCS Blue Card|uk; NVQ Level 3 Diploma|uk; PASMA Towers|uk; IPAF Licence; UKATA Asbestos Awareness|uk; " +
      "OSHA 10|us; EPA Lead-Safe Certification|us; Abrasive Wheels Certificate|uk",
    earlierJobs:
      "Labourer; Warehouse Operative; Delivery Driver; Trade Counter Assistant; Factory Worker; Retail Assistant; " +
      "Kitchen Porter; Handyman",
    employers: "Building Contractors; Construction; & Sons; Property Maintenance; Homes; Interiors",
  },
  {
    jobs: "Labourer; Site Manager; Scaffolder; Landscaper; Plant Operator",
    abilities:
      "kerb laying|uk; drainage installation; block paving|uk; concrete pouring; demolition; retaining walls; " +
      "traffic management; mini digger operation|uk; fencing; setting out|uk; steel fixing|uk; utility trenching",
    tools:
      "JCB; Caterpillar; Kubota; Bobcat; Takeuchi; Stihl; Husqvarna; Hilti; Topcon; Leica Geosystems; Procore; Layher",
    certificates:
      "SMSTS|uk; SSSTS|uk; CPCS Card|uk; NPORS Card|uk; CISRS Card|uk; Streetworks Card|uk; OSHA 30|us; " +
      "NCCCO Certification|us",
    earlierJobs:
      "Warehouse Operative; Farm Worker; Delivery Driver; Factory Worker; Retail Assistant; Kitchen Porter; " +
      "Removals Assistant; Refuse Collector",
    employers: "Groundworks|uk; Civil Engineering; Construction Group; Plant Hire|uk; Landscapes; Contractors",
  },
  {
    jobs: "Welder; CNC Machinist",
    abilities:
      "5-axis machining; sheet metal work; surface grinding; press brake operation; laser cutting; " +
      "prototype manufacture; stainless steel fabrication; aerospace components; aluminium work; CAD drawing; " +
      "fixture building; plasma cutting; overhead crane operation",
    tools:
      "Mazak; Haas; Fanuc; Heidenhain; Mastercam; SolidWorks; Mitutoyo; Lincoln Electric; Miller Electric; ESAB; " +
      "Trumpf; Amada",
    certificates:
      "BS EN ISO 9606|uk; AWS Certified Welder|us; ASME Section IX|us; NIMS Certification|us; " +
      "NVQ Level 3 Engineering|uk; Slinger Signaller|uk; Abrasive Wheels Certificate|uk; " +
      "Counterbalance Forklift Certificate",
    earlierJobs:
      "Production Operative; Labourer; Warehouse Operative; Assembly Operative; Workshop Assistant; Delivery Driver; " +
      "Retail Assistant; Mechanic",
    employers: "Engineering; Fabrications; Precision Engineering; Steelworks; Machine Tools; Manufacturing",
  },
  {
    jobs: "Mechanic",
    abilities:
      "clutch replacement; timing belt changes; wheel alignment; air conditioning recharging; gearbox rebuilds; " +
      "hybrid vehicles; ECU remapping; MOT preparation|uk; engine rebuilds; bodywork repairs; roadside recovery; " +
      "fleet servicing; turbocharger replacement",
    tools:
      "Snap-on; Autodata; Bosch ESI[tronic]; Autel; Hunter Engineering; Launch X431; VCDS; HaynesPro; Mitchell 1|us; " +
      "ALLDATA; Kerridge|uk; TecDoc",
    certificates:
      "MOT Tester|uk; ASE Master Technician|us; IMI Level 3|uk; IMI Hybrid Vehicles|uk; ATA Accreditation|uk; " +
      "EPA 609 Certification|us; irtec Licence|uk; IMI Refrigerant Handling|uk",
    earlierJobs:
      "Tyre Fitter; Car Valeter; Parts Advisor|uk; Garage Assistant; Warehouse Operative; Delivery Driver; " +
      "Petrol Station Attendant; Retail Assistant",
    employers: "Motors; Autocentre|uk; Garage Services|uk; Auto Repair|us; Motor Group; Commercials",
  },
  {
    jobs: "Mechanical Engineer; Design Engineer; Aerospace Engineer",
    abilities:
      "finite element analysis; sheet metal design; tolerance analysis; fatigue testing; thermal analysis; " +
      "composite materials; additive manufacturing; pipework design; wind tunnel testing; " +
      "plastic injection moulding; vibration analysis; design for manufacture; patent applications; hydraulic systems",
    tools:
      "SolidWorks; CATIA; Autodesk Inventor; Siemens NX; Creo; AutoCAD; ANSYS; Abaqus; MATLAB; Teamcenter; " +
      "SolidWorks PDM; BS 8888|uk",
    certificates: "FE Exam|us; CSWP; Six Sigma Green Belt; ASME GD&T Certification; Autodesk Certified Professional",
    earlierJobs:
      "Graduate Engineer; Workshop Technician; Apprentice Engineer; CNC Machinist; Research Assistant; " +
      "Production Operative; Retail Assistant; Bar Staff",
    employers: "Engineering; Aerospace; Design Consultants; Technologies; Dynamics; Precision Components",
  },
  {
    jobs: "Civil Engineer; Structural Engineer; Environmental Engineer; Quantity Surveyor; Building Surveyor",
    abilities:
      "tender evaluation; contract administration; feasibility studies; highway schemes; rail projects; " +
      "water infrastructure; defect reports; value engineering; planning applications; topographic surveys; " +
      "BIM coordination; land remediation; education sector projects; expert witness reports",
    tools:
      "AutoCAD; Civil 3D; Revit; Tekla Structures; Bluebeam Revu; Primavera P6; ArcGIS; CostX; NEC4|uk; " +
      "JCT Contracts|uk; Eurocodes; Procore",
    certificates:
      "Chartered Engineer|uk; MRICS|uk; Professional Engineer License|us; LEED Accredited Professional; " +
      "PRINCE2 Practitioner; NEBOSH Construction Certificate|uk; NEC4 Project Manager|uk; SMSTS|uk",
    earlierJobs:
      "Graduate Engineer; Site Assistant|uk; CAD Technician; Labourer; Estimator; Research Assistant; " +
      "Survey Assistant; Laboratory Technician",
    employers: "Consulting Engineers; Surveyors; Construction Group; County Council|uk; Infrastructure",
  },
  {
    jobs: "Electrical Engineer; Electronics Engineer; Controls Engineer; Field Service Engineer",
    abilities:
      "PCB design; PLC programming; motor control; variable speed drives; robot integration; EMC testing; " +
      "panel building; site acceptance testing; embedded firmware; high voltage switching; machine vision; " +
      "customer training; power distribution; servo tuning",
    tools:
      "Siemens TIA Portal; Allen-Bradley; Altium Designer; EPLAN; LabVIEW; MATLAB Simulink; AutoCAD Electrical; " +
      "Ignition SCADA; Fanuc; ABB; KUKA; Tektronix",
    certificates:
      "18th Edition Wiring Regulations|uk; IPC-A-610; CompEx|uk; Certified Automation Professional; " +
      "HV Authorised Person|uk",
    earlierJobs:
      "Electrician; Workshop Technician; Test Technician; Apprentice Engineer; Maintenance Technician; " +
      "Warehouse Operative; Retail Assistant; IT Support Technician",
    employers: "Automation; Controls; Electronics; Power Systems; Instruments; Technologies",
  },
  {
    jobs: "Manufacturing Engineer; Quality Engineer; Chemical Engineer; Project Engineer",
    abilities:
      "statistical process control; design of experiments; process validation; pilot plant trials; " +
      "capital expenditure projects; supplier audits; kaizen workshops; plant commissioning; change control; " +
      "technology transfer; HAZOP studies; line layout design; energy reduction; new product introduction",
    tools:
      "Minitab; Aspen HYSYS; AutoCAD; SolidWorks; SAP QM; Microsoft Project; ISO 9001; IATF 16949; FMEA; 8D; " +
      "MasterControl; Mitutoyo",
    certificates:
      "Six Sigma Black Belt; ISO 9001 Lead Auditor; Project Management Professional; PRINCE2 Practitioner; " +
      "NEBOSH General Certificate|uk",
    earlierJobs:
      "Graduate Engineer; Production Operative; Laboratory Technician; Apprentice Engineer; Research Assistant; " +
      "Maintenance Technician; Retail Assistant; Warehouse Operative",
    employers: "Manufacturing; Chemicals; Process Systems; Pharmaceuticals; Automotive; Industries",
  },
  {
    jobs: "Production Operative; Production Supervisor",
    abilities:
      "injection moulding; soldering; line changeovers; metal detection checks; cleanroom work; batch records; " +
      "5S audits; allergen control; hand packing; CNC loading; blister packaging; yield reporting",
    tools: "SAP; Videojet; HACCP; BRCGS; ISO 9001; Ishida; Marel; Infor; Oracle NetSuite; Epicor; Sage 200; Multivac",
    certificates:
      "HACCP Level 3|uk; Counterbalance Forklift Certificate; IOSH Managing Safely|uk; " +
      "NVQ Performing Manufacturing Operations|uk; Six Sigma Yellow Belt; ILM Level 3|uk; IPC-A-610",
    earlierJobs:
      "Warehouse Operative; Retail Assistant; Cleaner; Kitchen Porter; Labourer; Delivery Driver; " +
      "Catering Assistant; Farm Worker",
    employers: "Foods; Packaging; Manufacturing; Plastics; Bakery; Components",
  },
  {
    jobs:
      "Warehouse Operative; Forklift Operator; Warehouse Supervisor; Inventory Controller; " +
      "Shipping and Receiving Clerk",
    abilities:
      "cycle counting; cross-docking; cold storage; voice picking; kitting; hazardous goods storage; " +
      "export documentation; very narrow aisle; bonded warehousing",
    tools:
      "SAP EWM; Manhattan Associates; Blue Yonder; Oracle NetSuite; Zebra; Honeywell Vocollect; Körber; Mintsoft; " +
      "RedPrairie; Jungheinrich",
    certificates:
      "RTITB Counterbalance|uk; RTITB Reach Truck|uk; ITSSAR Certificate|uk; OSHA Forklift Certification|us; " +
      "IOSH Managing Safely|uk; Certified Logistics Associate|us; Dangerous Goods Awareness|uk; PPT Certificate|uk",
    earlierJobs:
      "Retail Assistant; Shelf Stacker; Production Operative; Labourer; Kitchen Porter; Delivery Driver; Cleaner; " +
      "Office Administrator",
    employers: "Distribution; Logistics; Fulfilment; Storage & Distribution; Wholesale; Supply Co",
  },
  {
    jobs: "Delivery Driver; Postal Worker",
    abilities:
      "parcel sorting; furniture delivery; refrigerated goods; cash collection; medical deliveries; " +
      "furniture assembly; same-day collections; tail lift operation|uk; trailer towing; night trunking|uk; " +
      "age verification; bulk mail processing",
    tools:
      "Circuit Route Planner; Zebra; Onfleet; Paragon; Microlise|uk; Routific; Amazon Flex; Verizon Connect; " +
      "Samsara; Descartes",
    certificates:
      "ADR Certificate|uk; Good Distribution Practice; NVQ Level 2 Logistics|uk; Smith System Driver Training|us; " +
      "NVQ Mail Services|uk; Counterbalance Forklift Certificate; HIPAA Certification|us",
    earlierJobs:
      "Warehouse Operative; Retail Assistant; Shelf Stacker; Takeaway Assistant; Labourer; Taxi Driver; " +
      "Customer Service Assistant; Bar Staff",
    employers: "Couriers; Express; Parcels; Delivery Services; Logistics; Delivery Office",
  },
  {
    jobs: "HGV Driver",
    abilities:
      "multi-drop deliveries; tanker work; tail lift operation|uk; curtainsiders|uk; container haulage; " +
      "low loader work|uk; European routes|uk; night trunking|uk; car transporter work|uk; refrigerated loads; " +
      "Hiab operation|uk; flatbed loads|us; drop-and-hook freight|us; Moffett operation|uk; tipper work|uk",
    tools:
      "Microlise|uk; Paragon; TomTom Telematics; Samsara; Omnitracs; VDO; Stoneridge; FORS|uk; Trucker Path|us; DAF; " +
      "Scania",
    certificates:
      "ADR Tanks|uk; NPORS Card|uk; Hiab ALLMI Card|uk; Hazmat Endorsement|us; TWIC Card|us; Tanker Endorsement|us; " +
      "SAFED Certificate|uk; Moffett Certificate|uk",
    earlierJobs:
      "Van Driver; Warehouse Operative; Forklift Driver; Bus Driver; Labourer; Farm Worker; Refuse Collector; " +
      "Mechanic",
    employers: "Haulage|uk; Transport; Freight Lines|us; Trucking|us; Logistics; Tankers",
  },
  {
    jobs: "Bus Driver; Taxi Driver",
    abilities:
      "airport transfers; wheelchair passengers; private tours|uk; corporate accounts; ticket sales; night services; " +
      "wedding hire; rail replacement services|uk; lost property handling; VIP passengers; dementia awareness",
    tools:
      "Ticketer|uk; Uber; Bolt; Autocab|uk; iCabbi; Trapeze; Optibus; GreenRoad; Oyster|uk; Clever Devices|us; " +
      "Masternaut",
    certificates:
      "MiDAS Certificate|uk; Topographical Skills Assessment|uk; Knowledge of London|uk; " +
      "Passenger Assistant Training Scheme|uk; BTEC Transporting Passengers|uk; PASS Certification|us; " +
      "School Bus Endorsement|us",
    earlierJobs:
      "Delivery Driver; Warehouse Operative; Retail Assistant; Postal Worker; Security Officer; Factory Worker; " +
      "HGV Driver; Customer Service Assistant",
    employers:
      "Buses|uk; Coaches|uk; Cars; Taxis; Executive Travel; Transit Authority|us; Transport; Travel; Bus Company|us; " +
      "Cabs|us",
  },
  {
    jobs: "Logistics Coordinator; Transport Planner; Freight Forwarder; Fleet Manager; Customs Broker",
    abilities:
      "subcontractor rates; carrier negotiation; tachograph analysis|uk; dangerous goods shipments; air freight; " +
      "customer portals; freight invoicing; European groupage|uk; accident investigation; " +
      "pallet network deliveries|uk; warehouse liaison; out-of-hours cover; charter bookings",
    tools:
      "CargoWise; Paragon; Descartes; Microlise|uk; Mandata|uk; SAP TM; Customs Declaration Service|uk; Sequoia|uk; " +
      "FleetCheck|uk; Freightos",
    certificates:
      "Transport Manager CPC|uk; BIFA Certificate|uk; IATA Dangerous Goods; Licensed Customs Broker|us; " +
      "CILT Level 3|uk; Certified Transportation Professional|us; FIATA Diploma; ADR Safety Adviser",
    earlierJobs:
      "Warehouse Operative; Delivery Driver; Office Administrator; Customer Service Advisor; Data Entry Clerk; " +
      "Retail Assistant; HGV Driver; Shipping Clerk",
    employers: "Freight; Shipping; Forwarding; Transport Services; Global Logistics; Haulage|uk",
  },
  {
    jobs: "Supply Chain Analyst; Procurement Officer; Procurement Manager; Category Manager; Operations Manager",
    abilities:
      "demand forecasting; framework agreements; spend analysis; supplier scorecards; e-auctions; " +
      "public sector tenders; low-cost country sourcing; make-or-buy analysis; inventory optimisation; " +
      "sustainable sourcing; ERP implementation; indirect spend; dual sourcing; sales and operations planning",
    tools:
      "SAP Ariba; Coupa; Oracle Fusion; Jaggaer; Power BI; Tableau; Kinaxis; Blue Yonder; Microsoft Dynamics 365; " +
      "Ivalua; SQL; NetSuite",
    certificates:
      "MCIPS|uk; CIPS Level 4 Diploma|uk; CPSM; APICS CSCP; APICS CPIM; Six Sigma Green Belt; PRINCE2 Foundation; " +
      "SCOR-P",
    earlierJobs:
      "Office Administrator; Accounts Assistant; Warehouse Operative; Customer Service Advisor; " +
      "Merchandising Assistant; Sales Assistant; Stock Controller; Data Entry Clerk",
    employers: "Group; Manufacturing; Supply Chain Solutions; Foods; Retail Group",
  },
  {
    jobs: "Security Officer; Security Supervisor; Security Manager; Mobile Patrol Officer; Dog Handler",
    abilities:
      "key holding|uk; vehicle searches; fraud investigation; court statements; corporate receptions; " +
      "bomb threat procedures; construction site security; hospital security; undercover surveillance; " +
      "lone worker checks",
    tools:
      "Genetec; Lenel; Paxton; Milestone XProtect; Hikvision; TrackTik; Deggy; Motorola; C-CURE 9000; Auror; " +
      "BS 7499|uk; SmartTask|uk",
    certificates:
      "NASDU Dog Handler|uk; Certified Protection Professional; IOSH Managing Safely|uk; " +
      "Wicklander-Zulawski Certification|us",
    earlierJobs:
      "Retail Assistant; Warehouse Operative; Event Steward; Soldier; Cleaner; Delivery Driver; Bar Staff; " +
      "Customer Service Assistant",
    employers: "Security Services; Guarding; Security Group; Protective Services; Retail Group",
  },
  {
    jobs: "Door Supervisor; Event Steward; Close Protection Officer",
    abilities:
      "VIP escorts; stadium events; festival work; ID scanning; accreditation checks; pit barrier work|uk; " +
      "evacuation drills; route reconnaissance; drug seizure logging; car park marshalling|uk; ejections; " +
      "residential security",
    tools: "IDScan; PatronScan; Hytera; Evolv; Garrett; Motorola; Axon Body",
    certificates:
      "Level 2 Spectator Safety|uk; Level 3 Spectator Safety|uk; SIA Close Protection Licence|uk; " +
      "Personal Licence|uk; TIPS Certification|us",
    earlierJobs:
      "Bar Staff; Glass Collector|uk; Retail Assistant; Fitness Instructor; Soldier; Warehouse Operative; Labourer; " +
      "Security Officer",
    employers: "Event Security; Nightclub; Events; Protection; Leisure Group",
  },
  {
    jobs: "CCTV Operator; Emergency Call Handler",
    abilities:
      "missing person searches; evidential footage; radio dispatch; retail radio link; lift entrapment calls; " +
      "court evidence; major incident response; telephone triage; lone worker monitoring; subject access requests; " +
      "non-English callers",
    tools:
      "Genetec Security Center; Milestone XProtect; Avigilon; Hikvision; Synectics; Airwave|uk; ProQA; STORM|uk; " +
      "ControlWorks|uk; NHS Pathways|uk; what3words; Everbridge",
    certificates:
      "SIA CCTV Licence|uk; BTEC Public Space Surveillance|uk; Emergency Medical Dispatcher; " +
      "Emergency Telecommunicator Certification|us; Emergency Number Professional|us; BCS Data Protection|uk; " +
      "NVQ Contact Centre Operations|uk; ASIST Suicide Intervention",
    earlierJobs:
      "Call Centre Agent; Customer Service Advisor; Security Officer; Receptionist; Retail Assistant; " +
      "Office Administrator; Healthcare Assistant; Bar Staff",
    employers: "Control Centre; Ambulance Service; Constabulary|uk; Monitoring Services",
  },
  {
    jobs: "Police Officer; Prison Officer; Police Community Support Officer",
    abilities:
      "house-to-house enquiries|uk; gang intervention; suicide prevention; drug searches; hate crime; " +
      "youth engagement; neighbourhood policing; intelligence reports; restorative justice; " +
      "crime scene preservation; mental health crisis; safeguarding referrals|uk; court escorts; hostage negotiation",
    tools: "Niche RMS; Athena|uk; HOLMES 2|uk; NOMIS|uk; Airwave|uk; Axon Body; TASER 7; Pronto|uk; NCIC|us; ViSOR|uk",
    certificates:
      "PIP Level 2|uk; ABE Interviewing|uk; Public Order Level 2|uk; TASER Certification; " +
      "Crisis Intervention Team|us; ACCT Assessor|uk; Drug Recognition Expert|us",
    earlierJobs:
      "Security Officer; Special Constable|uk; Retail Assistant; Support Worker; Soldier; Teaching Assistant; " +
      "Call Centre Agent; Bar Staff",
    employers:
      "Constabulary|uk; Police Service|uk; Police Department|us; Sheriff's Office|us; HM Prison|uk; " +
      "Correctional Facility|us; Police",
  },
  {
    jobs: "Firefighter",
    abilities:
      "water rescue; rope rescue; arson investigation; wildfire response; aerial ladder operation; " +
      "confined space rescue; recruit training; hazardous materials response",
    tools:
      "Dräger; Holmatro; Lukas; MSA; Scott Air-Pak|us; Bullard; Rosenbauer; FLIR; JESIP|uk; NFPA 1001|us; " +
      "ImageTrend|us; CFRMIS|uk",
    certificates:
      "EMT-Basic|us; Hazmat Technician|us; IFE Level 3 Certificate|uk; Swiftwater Rescue Technician; " +
      "Rope Rescue Technician",
    earlierJobs:
      "Lifeguard; Fitness Instructor; Labourer; Soldier; Retail Assistant; Security Officer; Warehouse Operative; " +
      "Electrician",
    employers:
      "Fire & Rescue Service|uk; Fire Department|us; Fire Authority|uk; Volunteer Fire Company|us; " +
      "Airport Fire Service; Fire District|us; Fire Service",
  },
  {
    jobs: "Civil Enforcement Officer",
    abilities:
      "school patrols; vehicle removals; appeal evidence; Blue Badge misuse|uk; abandoned vehicles; " +
      "ticket machine faults; electric vehicle bays; event parking; signage inspections; cash collection; " +
      "bay suspensions|uk; moving traffic contraventions|uk",
    tools:
      "RingGo|uk; PayByPhone; JustPark|uk; MiPermit|uk; ParkMobile|us; Conduent; Taranto|uk; T2 Systems; " +
      "Genetec AutoVu; Flowbird",
    certificates:
      "Level 3 Notice Processing|uk; SIA CCTV Licence|uk; SIA Door Supervisor Licence|uk; CSAS Accreditation|uk; " +
      "Certified Parking Professional|us; Conflict Management Level 2|uk; IOSH Working Safely|uk",
    earlierJobs:
      "Security Officer; Retail Assistant; Postal Worker; Bus Driver; Warehouse Operative; Event Steward; " +
      "Customer Service Advisor; Cleaner",
    employers: "Borough Council|uk; Parking Services; Enforcement; County Council|uk; Parking Authority|us; Parking",
  },
  {
    jobs: "Cleaner; Cleaning Supervisor; Cleaning Manager; Window Cleaner",
    abilities:
      "pressure washing; graffiti removal; floor stripping and sealing; key holding|uk; client site audits; " +
      "gutter clearing",
    tools: "Karcher; Numatic Henry; Tennant; Nilfisk; Unger; Diversey; Ecolab; Templa|uk; Timegate|uk; Swept; Gardiner",
    certificates: "IPAF Licence; PASMA Towers|uk; IOSH Managing Safely|uk; IICRC Certification; OSHA 10|us",
    earlierJobs:
      "Kitchen Porter; Retail Assistant; Warehouse Operative; Care Assistant; Catering Assistant; Factory Worker; " +
      "Labourer; Bar Staff",
    employers:
      "Cleaning Services; Contract Cleaning; Facilities Services; Window Cleaning; Janitorial Services|us; " +
      "Support Services",
  },
  {
    jobs: "Housekeeping Assistant; Housekeeping Supervisor; Laundry Assistant",
    abilities:
      "ironing; isolation room cleaning; garment repairs; lost property; VIP rooms; dry cleaning; " +
      "minibar restocking; stain removal",
    tools:
      "Opera PMS; Optii; HotSOS; Flexkeeping; Electrolux Professional; Miele Professional; Girbau; Diversey; Ecolab; " +
      "Numatic Henry; Mews; Dyson",
    certificates:
      "NVQ Level 2 Housekeeping|uk; Infection Control Level 2|uk; BICSc Cleaning Professional Skills|uk; " +
      "Certified Hospitality Housekeeping Executive|us; Registered Executive Housekeeper|us",
    earlierJobs:
      "Cleaner; Kitchen Porter; Retail Assistant; Waiting Staff; Care Assistant; Factory Worker; Catering Assistant; " +
      "Barista",
    employers: "Hotel & Spa; Nursing Home; Hospital; Laundry Services; Inn & Suites|us; Country House",
  },
  {
    jobs: "Caretaker; Facilities Assistant",
    abilities:
      "boiler checks; grounds maintenance; minor plumbing repairs; furniture moves; legionella flushing|uk; " +
      "fire alarm testing; swimming pool maintenance; event room setup; painting and decorating; snow clearance; " +
      "post room duties|uk; site lettings|uk; energy monitoring",
    tools:
      "Smartlog|uk; Concept Evolution|uk; Planon; Parago|uk; UpKeep; ServiceChannel; Paxton; Karcher; Numatic Henry; " +
      "Makita; Hippo CMMS; ServiceNow",
    certificates:
      "Legionella Awareness|uk; Pool Plant Operators|uk; Certified Pool Operator|us; PAT Testing Certificate|uk; " +
      "Asbestos Awareness|uk; IOSH Working Safely|uk; PASMA Towers|uk",
    earlierJobs:
      "Cleaner; Labourer; Warehouse Operative; Security Officer; Delivery Driver; Handyman; Retail Assistant; " +
      "Painter and Decorator",
    employers:
      "Primary School|uk; Academy Trust|uk; Facilities Management; Housing Association|uk; College; " +
      "Community Centre; School",
  },
  {
    jobs: "Refuse Collector; Street Cleansing Operative; Recycling Operative",
    abilities:
      "fly-tipping removal|uk; bulky waste collections; clinical waste; baler operation; weighbridge duties; " +
      "leaf clearance; gully clearing|uk; hand sorting; winter gritting|uk; mechanical sweeping; " +
      "garden waste rounds; graffiti removal; public bin emptying",
    tools:
      "Bartec|uk; Whitespace|uk; Geotab; Johnston Sweepers; Dennis Eagle; Faun Zoeller; Bucher Municipal; JCB; " +
      "Rubicon; Routeware",
    certificates:
      "WAMITAB Certificate|uk; NPORS Card|uk; Streetworks Card|uk; Banksman Certificate|uk; " +
      "Counterbalance Forklift Certificate; IOSH Working Safely|uk; SWANA Certification|us",
    earlierJobs:
      "Warehouse Operative; Labourer; Cleaner; Factory Worker; Delivery Driver; Gardener; Kitchen Porter; Farm Worker",
    employers: "Waste Management; Recycling; Borough Council|uk; Environmental Services; Skip Hire|uk",
  },
  {
    jobs: "Pest Control Technician",
    abilities:
      "rodent proofing; bed bug treatments; bird netting; wasp nest removal; fumigation; food factory contracts; " +
      "heat treatments; mole trapping; termite inspections; loft clearance; hawk flying; site survey reports; " +
      "contract sales; woodworm treatment",
    tools:
      "ServicePro|us; Bayer; Jobber; FieldRoutes; Bell Laboratories; BASF; Killgerm|uk; Syngenta; Briostack|us; BRCGS",
    certificates:
      "BPCA Certificated Field Biologist|uk; BASIS PROMPT|uk; Fumigation Certificate|uk; " +
      "Associate Certified Entomologist|us; Wildlife Control Operator|us; IPAF Licence",
    earlierJobs:
      "Delivery Driver; Warehouse Operative; Labourer; Cleaner; Farm Worker; Gamekeeper|uk; Retail Assistant; " +
      "Sales Representative",
    employers:
      "Pest Control; Environmental Services; Pest Solutions; Exterminators|us; Hygiene Services; Borough Council|uk",
  },
  {
    jobs: "Vehicle Valeter",
    abilities:
      "machine polishing; paint correction; ceramic coating; engine bay cleaning; showroom preparation; " +
      "leather repair; clay bar treatment; odour removal; convertible roof cleaning; alloy wheel refurbishment; " +
      "caravan cleaning",
    tools:
      "Autoglym; Meguiar's; Autosmart; Gtechniq; Karcher; Rupes; Nilfisk; Chemical Guys; Gyeon; Koch-Chemie; " +
      "Numatic George; Sonax",
    certificates:
      "IOSH Working Safely|uk; PVD Accreditation|uk; IDA Certified Detailer; IDA Skills Validated; " +
      "Gtechniq Accredited Detailer",
    earlierJobs:
      "Car Wash Attendant; Retail Assistant; Warehouse Operative; Cleaner; Kitchen Porter; Delivery Driver; " +
      "Tyre Fitter; Petrol Station Attendant",
    employers: "Motor Group; Car Sales; Valeting Services; Hand Car Wash|uk; Car Rental|us; Auto Detailing|us",
  },
  {
    jobs: "Farm Worker; Farm Manager; Tractor Driver",
    abilities:
      "silage making; hedge cutting; crop spraying; grain drying; precision ploughing; slurry spreading; " +
      "combine harvesting; farm diversification; stewardship schemes; fence repairs; bale stacking; " +
      "potato harvesting; machinery servicing; contract farming",
    tools:
      "John Deere; New Holland; Massey Ferguson; Claas; Fendt; JCB Loadall; Gatekeeper|uk; Trimble; Kverneland; " +
      "Red Tractor|uk; Farmplan|uk; Climate FieldView",
    certificates:
      "PA1 Pesticides|uk; PA2 Boom Sprayer|uk; Telehandler Certificate|uk; NPTC Chainsaw|uk; BASIS Certificate|uk; " +
      "FACTS Certificate|uk; Certified Pesticide Applicator|us; ATV Certificate|uk",
    earlierJobs:
      "Fruit Picker; Labourer; Warehouse Operative; Delivery Driver; Factory Worker; Mechanic; Livestock Worker; " +
      "Bar Staff",
    employers: "Farms; Farm Partnership; Estate; Agricultural Contractors; & Sons; Ranch|us",
  },
  {
    jobs: "Dairy Farm Worker; Stockperson; Shepherd",
    abilities:
      "calf rearing; hoof trimming; artificial insemination; lambing; shearing; TB testing; pedigree showing; " +
      "rotational grazing; robotic milking; feed ration mixing; sheepdog handling; slurry management; market sales; " +
      "electric fencing",
    tools:
      "DeLaval; Lely; GEA; Fullwood; AfiMilk; UNIFORM-Agri; Breedr; AgriWebb; Gallagher; Tru-Test; Red Tractor|uk; " +
      "Cattle Tracing System|uk",
    certificates:
      "DIY AI Certificate|uk; Veterinary Medicines Certificate|uk; Animal Transport Certificate|uk; " +
      "Mobility Scoring Accreditation|uk; Beef Quality Assurance|us; Telehandler Certificate|uk; ATV Certificate|uk; " +
      "PA1 Pesticides|uk",
    earlierJobs:
      "Farm Worker; Tractor Driver; Kennel Assistant; Abattoir Operative|uk; Labourer; Warehouse Operative; " +
      "Stable Hand; Retail Assistant",
    employers: "Dairy; Farms; Livestock; Pedigree Herd; Hill Farm; Farm Partnership",
  },
  {
    jobs: "Veterinary Nurse; Veterinary Surgeon",
    abilities:
      "exotic species; dental procedures; puppy classes; diagnostic imaging; equine practice; feline medicine; " +
      "emergency night cover; orthopaedic surgery; laparoscopy; nutrition clinics; blood transfusions; " +
      "physiotherapy; end-of-life care; clinical coaching",
    tools:
      "IDEXX; Provet Cloud; ezyVet; RoboVet|uk; RxWorks; Cornerstone; AVImark|us; VetCompass|uk; VetScan; " +
      "BSAVA Formulary|uk; Vetstream",
    certificates:
      "RCVS Advanced Practitioner|uk; Fear Free Certification; RECOVER CPR Certification; " +
      "General Practitioner Certificate; Suitably Qualified Person|uk",
    earlierJobs:
      "Animal Care Assistant; Kennel Assistant; Veterinary Receptionist; Pet Shop Assistant; Stable Hand; " +
      "Retail Assistant; Farm Worker; Waiting Staff",
    employers:
      "Veterinary Centre; Animal Hospital|us; Vets; Veterinary Group; Equine Clinic; Referrals; Veterinary Clinic; " +
      "Pet Clinic|us",
  },
  {
    jobs: "Animal Care Assistant; Dog Groomer; Stable Hand",
    abilities:
      "overnight care; rehoming assessments; clipping; puppy socialisation; behaviour assessments; " +
      "competition preparation; nail trimming; small animal care; dog walking; retail sales; volunteer supervision; " +
      "hydrotherapy",
    tools:
      "Andis; Wahl; Oster; Heiniger; Artero; Gingr; Pawfinity; MoeGo; Shelterluv; Kennel Connection; Savvy Pet Spa",
    certificates:
      "Level 3 Dog Grooming|uk; National Certified Master Groomer|us; BHS Stage 2|uk; Level 3 Animal Management|uk; " +
      "Certified Professional Dog Trainer; iPET Network Level 3|uk; Fear Free Certification; " +
      "Animal Transport Certificate|uk",
    earlierJobs:
      "Dog Walker; Pet Shop Assistant; Retail Assistant; Farm Worker; Cleaner; Waiting Staff; Pet Sitter; " +
      "Nursery Assistant",
    employers:
      "Kennels & Cattery; Animal Rescue; Grooming Salon; Equestrian Centre; Racing Stables; Pet Resort; " +
      "Animal Shelter|us; Stables",
  },
  {
    jobs: "Arborist; Forestry Worker; Gamekeeper; Countryside Ranger",
    abilities:
      "tree planting; coppicing|uk; deer management; stump grinding; footpath maintenance; hedge laying|uk; " +
      "habitat surveys; aerial rescue; volunteer groups; woodchipper operation; invasive species control; " +
      "timber extraction; dry stone walling|uk; school group visits",
    tools:
      "Stihl; Husqvarna; Silky; Petzl; Timberwolf; Vermeer; John Deere; QGIS; ArcGIS; Polaris Ranger; BS 3998|uk; " +
      "Forest Stewardship Council",
    certificates:
      "NPTC Chainsaw CS30/31|uk; NPTC Tree Climbing CS38|uk; ISA Certified Arborist; Deer Stalking Certificate 1|uk; " +
      "PA6 Knapsack Sprayer|uk; LANTRA Tree Inspection|uk; Woodchipper Certificate|uk; ATV Certificate|uk",
    earlierJobs: "Labourer; Gardener; Farm Worker; Warehouse Operative; Groundskeeper; Outdoor Instructor; Bar Staff",
    employers: "Tree Services; Estate; Forestry; Wildlife Trust; Country Park",
  },
  {
    jobs: "Horticulturist; Fruit Picker; Agronomist",
    abilities:
      "polytunnel growing; soil sampling; irrigation systems; grafting; integrated pest management; " +
      "organic production; variety trials; seed propagation; hydroponics; glasshouse climate control; " +
      "quality grading; vineyard work; compost production",
    tools:
      "Priva; Ridder; Netafim; Hoogendoorn; Gatekeeper|uk; Trimble Ag; Climate FieldView; Haygrove; Felco; " +
      "RHS Plant Finder|uk; LEAF Marque; GLOBALG.A.P.",
    certificates:
      "RHS Level 2 Horticulture|uk; BASIS Certificate|uk; FACTS Certificate|uk; Certified Crop Adviser|us; " +
      "PA1 Pesticides|uk; PA6 Knapsack Sprayer|uk; Master Gardener|us; Telehandler Certificate|uk",
    earlierJobs:
      "Farm Worker; Garden Centre Assistant; Labourer; Warehouse Operative; Packhouse Operative|uk; " +
      "Retail Assistant; Research Assistant; Kitchen Porter",
    employers: "Nurseries|uk; Fruit Farm; Growers; Botanic Garden; Garden Centre; Seeds",
  },
  {
    jobs: "Bookkeeper; Accounts Assistant; Accounts Payable Clerk; Credit Controller; Payroll Administrator",
    abilities:
      "petty cash; debt recovery; credit checks; direct debit collections|uk; three-way matching; " +
      "foreign currency invoices; fixed asset register; intercompany recharges; pension contributions|uk; " +
      "timesheet processing",
    tools:
      "Sage 50; Xero; QuickBooks; Dext; Sage 200|uk; BrightPay|uk; Dynamics 365; Oracle NetSuite; " +
      "ADP Workforce Now|us; SAP Concur; Bill.com|us; Basware",
    certificates:
      "AAT Level 3 Diploma|uk; AAT Level 2 Certificate|uk; Certified Bookkeeper|us; CICM Level 3 Diploma|uk; " +
      "Certified Payroll Professional|us; Fundamental Payroll Certification|us; QuickBooks ProAdvisor; " +
      "Xero Advisor Certification",
    earlierJobs:
      "Office Junior; Data Entry Clerk; Receptionist; Bank Cashier; Administrative Assistant; " +
      "Customer Service Advisor; Supermarket Cashier; Stock Controller",
    employers: "Accountancy Services; & Sons; Wholesale; Building Supplies; Borough Council|uk; Manufacturing",
  },
  {
    jobs: "Accountant; Auditor; Tax Advisor; Financial Controller; Management Accountant",
    abilities:
      "group consolidation; transfer pricing; standard costing; R&D tax credits; lease accounting; " +
      "stock valuation|uk; grant reporting; corporation tax computations|uk; audit sampling; revenue recognition; " +
      "ERP implementation; charity accounts|uk; acquisition due diligence",
    tools:
      "IFRS; CaseWare; Sage Intacct; SAP S/4HANA; Oracle NetSuite; IRIS Accounts Production|uk; CCH Axcess|us; " +
      "TaxCalc|uk; Lacerte|us; BlackLine; TeamMate",
    certificates: "ACCA; ACA|uk; CIMA; CPA|us; CTA|uk; Certified Internal Auditor; CMA|us; Enrolled Agent|us",
    earlierJobs:
      "Purchase Ledger Clerk; Audit Junior; Payroll Clerk; Bookkeeper; Finance Intern; Bank Cashier; " +
      "Credit Controller; Office Administrator; Stock Controller; Office Junior; Customer Service Advisor",
    employers:
      "Chartered Accountants|uk; & Partners; Group; Housing Association|uk; Manufacturing; Tax Advisers|uk; " +
      "Accountants|uk; Accounting|us; & Associates|us; Advisory",
  },
  {
    jobs: "Financial Analyst; Investment Analyst; Credit Analyst; Treasury Analyst",
    abilities:
      "discounted cash flow; merger modelling; bond pricing; currency hedging; covenant monitoring; " +
      "equity research notes; cash pooling; performance attribution; financial statement spreading; pitch books; " +
      "capital budgeting; rolling forecasts; peer benchmarking; board reporting",
    tools:
      "Bloomberg Terminal; FactSet; Capital IQ; Refinitiv Eikon; Morningstar Direct; Anaplan; Oracle Hyperion; " +
      "Power BI; Tableau; Kyriba; Moody's CreditLens; SQL",
    certificates:
      "CFA; Investment Management Certificate|uk; FMVA; Series 7|us; Certified Treasury Professional|us; CAIA; " +
      "Bloomberg Market Concepts; Credit Risk Certification|us",
    earlierJobs:
      "Accounts Assistant; Finance Intern; Bank Cashier; Research Assistant; Audit Associate; Data Analyst; " +
      "Fund Administrator; Payroll Clerk",
    employers: "Capital Partners; Asset Management; Building Society|uk; Securities; Holdings; Energy Group",
  },
  {
    jobs: "Underwriter; Claims Handler; Actuary",
    abilities:
      "motor claims|uk; professional indemnity; commercial property; reinsurance treaties; loss ratio analysis; " +
      "catastrophe modelling; subrogation; fraud referrals; claims reserving; delegated authority; premium pricing; " +
      "marine cargo; policy wordings; broker audits",
    tools:
      "Guidewire PolicyCenter; Guidewire ClaimCenter; Duck Creek; Acturis|uk; Xactimate|us; Applied Epic; Audatex; " +
      "RMS RiskLink; Solvency II; SAS; ISO ClaimSearch|us; FIS Prophet",
    certificates:
      "Cert CII|uk; Dip CII|uk; ACII|uk; CPCU|us; Associate in Claims|us; Associate in Commercial Underwriting|us; " +
      "FIA|uk; ASA|us",
    earlierJobs:
      "Call Centre Agent; Customer Service Advisor; Insurance Sales Advisor; Policy Administrator; " +
      "Renewals Executive|uk; Bank Cashier; Graduate Trainee|uk; Office Junior",
    employers:
      "Insurance Group; Mutual; Underwriting; Insurance Brokers|uk; Loss Adjusters|uk; Assurance|uk; " +
      "Insurance Company|us; Insurance",
  },
  {
    jobs: "Bank Teller; Mortgage Advisor; Financial Advisor",
    abilities:
      "affordability assessments; foreign currency exchange; buy-to-let lending|uk; retirement planning; " +
      "estate planning; life cover|uk; remortgage reviews|uk; business account opening; portfolio rebalancing; " +
      "equity release|uk; safe deposit boxes; cash machine replenishment",
    tools:
      "Encompass|us; Calyx Point|us; Salesforce; Intelliflo Office|uk; Twenty7tec|uk; eMoney Advisor|us; " +
      "MoneyGuidePro|us; Voyant; FE Analytics|uk; Temenos; Fiserv; Iress Xplan",
    certificates:
      "DipFA|uk; Certified Financial Planner; Chartered Financial Planner|uk; Series 65|us; CeRER|uk; " +
      "Chartered Financial Consultant|us",
    earlierJobs:
      "Retail Assistant; Supermarket Cashier; Customer Service Advisor; Call Centre Agent; Estate Agent; " +
      "Insurance Agent; Receptionist; Mortgage Administrator",
    employers:
      "Building Society|uk; Credit Union; Savings Bank; Wealth Management; Mortgage Services; Financial Planning; " +
      "Bank",
  },
  {
    jobs: "Compliance Officer; Risk Analyst",
    abilities:
      "sanctions screening; transaction monitoring; suspicious activity reports; stress testing; credit scorecards; " +
      "model validation; operational risk registers; regulatory horizon scanning; whistleblowing cases; " +
      "market abuse surveillance; policy attestations; client onboarding checks",
    tools:
      "World-Check; NICE Actimize; LexisNexis Bridger Insight; RSA Archer; MetricStream; SAS; Basel III; GDPR; " +
      "ISO 31000; MiFID II; SQL; Power BI",
    certificates:
      "CAMS; ICA International Diploma|uk; CRCM|us; Financial Risk Manager; Professional Risk Manager; " +
      "Certified Fraud Examiner; CCEP|us; Risk in Financial Services|uk",
    earlierJobs:
      "Bank Cashier; Customer Service Advisor; Audit Associate; KYC Analyst; Operations Assistant; Paralegal; " +
      "Data Analyst; Accounts Assistant",
    employers: "Asset Management; Payments; Insurance Group; Building Society|uk; Capital Markets",
  },
  {
    jobs: "HR Assistant; HR Advisor; Employee Relations Advisor; Onboarding Specialist",
    abilities:
      "absence monitoring; work permit checks; disciplinary hearings|uk; probation reviews|uk; exit interviews; " +
      "parental leave administration; occupational health referrals|uk; grievance investigations; " +
      "staff handbook updates; induction days; reference requests; flexible working requests|uk; " +
      "redundancy consultation|uk",
    tools:
      "BambooHR; Workday; SAP SuccessFactors; ADP Workforce Now|us; CIPHR|uk; iTrent|uk; Sage HR; PeopleHR|uk; " +
      "Personio; UKG Pro|us; BrightHR|uk; DocuSign",
    certificates:
      "CIPD Level 3|uk; CIPD Level 5|uk; SHRM-CP|us; PHR|us; aPHR|us; Acas Workplace Mediation Certificate|uk; " +
      "IOSH Managing Safely|uk; NVQ Business Administration|uk",
    earlierJobs:
      "Receptionist; Office Administrator; Retail Assistant; Customer Service Advisor; Payroll Assistant; " +
      "Recruitment Resourcer; Care Assistant; Call Centre Agent",
    employers:
      "Borough Council|uk; NHS Foundation Trust|uk; Group; Logistics; Housing Association|uk; University; Services; " +
      "Healthcare; Retail Group",
  },
  {
    jobs: "HR Manager; HR Business Partner; HR Director",
    abilities:
      "workforce planning; succession planning; organisation design; merger integration; union negotiation; " +
      "engagement surveys; pay benchmarking; leadership coaching; diversity strategy; restructuring programmes; " +
      "employer branding; wellbeing programmes; tribunal cases|uk",
    tools:
      "Workday; SAP SuccessFactors; Oracle HCM Cloud; Culture Amp; Peakon; HiBob; Lattice; Visier; Qualtrics; " +
      "Cornerstone OnDemand; Power BI; Hogan Assessments",
    certificates:
      "CIPD Level 7|uk; Chartered MCIPD|uk; SHRM-SCP|us; SPHR|us; GPHR; Prosci Change Management; MBTI Practitioner; " +
      "ILM Level 7 Coaching|uk",
    earlierJobs:
      "Recruitment Consultant; Training Coordinator; Office Manager; Payroll Administrator; Executive Assistant; " +
      "HR Administrator; Account Manager; Careers Advisor",
    employers: "Group; NHS Foundation Trust|uk; Manufacturing; University; Retail Group",
  },
  {
    jobs: "Recruiter; Recruitment Coordinator",
    abilities:
      "executive search; Boolean search; volume hiring; assessment centres; temporary staffing; " +
      "psychometric testing; agency management; referral schemes; job fairs; talent pooling; technical screening; " +
      "visa sponsorship",
    tools: "Greenhouse; Lever; Bullhorn; Taleo; iCIMS; SmartRecruiters; Workable; Indeed; Reed|uk; HireVue; Calendly",
    certificates:
      "CIPD Level 3|uk; SHRM-CP|us; PHR|us; Certified Personnel Consultant|us; SHRM Talent Acquisition Credential|us",
    earlierJobs:
      "Sales Executive; Estate Agent; Call Centre Agent; Receptionist; Office Administrator; " +
      "Customer Service Advisor; HR Assistant; Account Manager",
    employers: "Recruitment; Staffing Solutions; Talent Partners; Executive Search; Personnel; Resourcing",
  },
  {
    jobs: "Training Coordinator; Careers Adviser",
    abilities:
      "e-learning design; apprenticeship programmes; training needs analysis; CV workshops; mock interviews; " +
      "venue booking; webinar delivery; skills assessments; employer liaison; course evaluation; training budgets; " +
      "mentoring schemes; careers fairs; work placements",
    tools:
      "Moodle; Articulate Storyline; Cornerstone OnDemand; Docebo; Adobe Captivate; Kahoot; TalentLMS; Eventbrite; " +
      "SurveyMonkey; Canva; Unifrog|uk; Naviance|us",
    certificates:
      "AET Level 3|uk; CIPD Level 5|uk; CPTD|us; APTD|us; Level 6 Careers Guidance|uk; " +
      "Global Career Development Facilitator; MBTI Practitioner; National Certified Counselor|us",
    earlierJobs:
      "Teaching Assistant; Office Administrator; Retail Assistant; Youth Worker; Receptionist; " +
      "Customer Service Advisor; Recruitment Consultant; HR Assistant",
    employers: "College; University; Training; Borough Council|uk; Academy Trust|uk; Skills Centre",
  },
  {
    jobs: "Benefits Administrator; HR Analyst",
    abilities:
      "salary benchmarking; job evaluation; gender pay reporting|uk; pension administration; bonus modelling; " +
      "open enrollment|us; headcount reporting; turnover analysis; share schemes; HR data audits; " +
      "benefits vendor management; wellness schemes; leave administration|us; pay review cycles",
    tools:
      "Workday; SAP SuccessFactors; ADP Workforce Now|us; UKG Pro|us; Power BI; Tableau; Visier; Benefitfocus|us; " +
      "Mercer Darwin; Hay Method; SQL; Payscale",
    certificates:
      "Certified Compensation Professional|us; Certified Benefits Professional|us; CEBS|us; CIPD Level 5|uk; " +
      "SHRM-CP|us; Power BI Data Analyst; Certified Payroll Professional|us; Global Remuneration Professional",
    earlierJobs:
      "Payroll Clerk; HR Administrator; Accounts Assistant; Data Entry Clerk; Office Administrator; " +
      "Retail Assistant; Customer Service Advisor; Pensions Administrator|uk",
    employers: "Group; Health System|us; Insurance Group; University; Consulting; Manufacturing",
  },
  {
    jobs: "Health and Safety Officer",
    abilities:
      "asbestos management; noise monitoring; permit to work; workstation assessments; lone working procedures; " +
      "hazardous waste disposal; confined space entry; machinery guarding; scaffold inspections",
    tools: "ISO 45001; ISO 14001; OSHA 1910|us; iAuditor; EcoOnline; Intelex; Cority; Enablon; BowTieXP",
    certificates:
      "NEBOSH General Certificate|uk; NEBOSH Diploma|uk; NEBOSH Fire Certificate|uk; " +
      "Certified Safety Professional|us; OSHA 30|us; ISO 45001 Lead Auditor; Associate Safety Professional|us",
    earlierJobs:
      "Site Operative; Warehouse Operative; Security Officer; Construction Labourer; Maintenance Technician; " +
      "Production Operative; Firefighter; Facilities Assistant",
    employers: "Construction; Civil Engineering; Manufacturing; Borough Council|uk; Chemicals; Utilities",
  },
  {
    jobs: "Solicitor; Barrister; Legal Executive; Mediator",
    abilities:
      "family mediation; personal injury claims; employment tribunals|uk; wills and probate|uk; immigration appeals; " +
      "clinical negligence|uk; judicial review|uk; criminal defence; commercial leases; witness examination; " +
      "settlement agreements; care proceedings|uk; arbitration; pro bono work",
    tools:
      "LexisNexis; Westlaw; Practical Law; Clio; LEAP; Proclaim|uk; iManage; PACER|us; CE-File|uk; Relativity; " +
      "Bundledocs",
    certificates:
      "New York Bar|us; Higher Rights of Audience|uk; CILEX Fellowship|uk; CMC Accredited Mediator|uk; FCIArb",
    earlierJobs:
      "Paralegal; Legal Secretary; Legal Intern; Court Clerk; Research Assistant; Volunteer Advisor; " +
      "Office Administrator; Claims Handler; Library Assistant; Bank Cashier; Proofreader",
    employers: "Solicitors|uk; Chambers|uk; LLP; Law Centre|uk; & Co; Legal Services; Law; Legal",
  },
  {
    jobs: "Paralegal; Legal Secretary; Law Clerk; Court Usher",
    abilities:
      "court bundles|uk; deposition summaries; digital dictation; disclosure review; will drafting; time billing; " +
      "witness statements; exhibit preparation; jury management; title searches; archive retrieval",
    tools:
      "Westlaw; LexisNexis; Clio; BigHand; iManage; NetDocuments; Proclaim|uk; LEAP; MyCase|us; PACER|us; " +
      "Relativity; Adobe Acrobat",
    certificates:
      "Certified Paralegal|us; Registered Paralegal|us; CILEX Level 3|uk; NALP Level 3 Diploma|uk; " +
      "Legal Secretaries Diploma|uk; Notary Public|us; Accredited Legal Professional|us; " +
      "Relativity Certified Administrator",
    earlierJobs:
      "Receptionist; Office Administrator; Retail Assistant; Data Entry Clerk; Legal Intern; " +
      "Customer Service Advisor; Filing Clerk; Waiter",
    employers: "Solicitors|uk; Law Firm|us; LLP; Crown Court|uk; & Associates; County Court|uk",
  },
  {
    jobs: "Conveyancer",
    abilities:
      "leasehold transfers|uk; plot sales|uk; remortgages|uk; shared ownership|uk; lease extensions; " +
      "transfers of equity|uk; auction purchases; right to buy|uk; first registrations|uk; stamp duty returns|uk; " +
      "declarations of trust|uk; commercial leases; bridging finance; probate sales",
    tools:
      "HM Land Registry Portal|uk; Lender Exchange|uk; Proclaim|uk; LEAP; Osprey Approach|uk; InfoTrack; " +
      "SearchFlow|uk; Hoowla|uk; Perfect Portal|uk; Thirdfort|uk; DocuSign",
    certificates: "CLC Probate Licence|uk; CILEX Level 3|uk",
    earlierJobs:
      "Legal Secretary; Estate Agent; Sales Progressor|uk; Office Administrator; Receptionist; " +
      "Post Completion Assistant|uk; Bank Cashier; Retail Assistant",
    employers:
      "Solicitors|uk; Conveyancing|uk; Property Lawyers|uk; LLP; Legal Services; & Co; Law; Legal; Title Services|us",
  },
  {
    jobs: "Legal Counsel; Contracts Manager; Legal Operations Manager",
    abilities:
      "outside counsel management; software licensing; procurement contracts; NDA templates; merger due diligence; " +
      "data privacy agreements; contract lifecycle automation; legal spend reporting; dispute resolution; " +
      "joint ventures; bid reviews; construction contracts; supplier performance reviews; negotiation playbooks",
    tools:
      "Ironclad; DocuSign CLM; Icertis; Agiloft; SAP Ariba; LexisNexis; Practical Law; GDPR; SimpleLegal; " +
      "Legal Tracker; NEC4 Contracts|uk; Coupa",
    certificates: "New York Bar|us; WorldCC Practitioner; CPCM|us; CFCM|us; MCIPS|uk; CIPP/E; PRINCE2 Practitioner",
    earlierJobs:
      "Paralegal; Trainee Solicitor|uk; Legal Intern; Procurement Assistant; Buyer; Quantity Surveyor; " +
      "Office Administrator; Retail Assistant",
    employers: "Group; Technologies; Pharmaceuticals; Construction; Energy",
  },
  {
    jobs: "Company Secretary; Compliance Manager",
    abilities:
      "share allotments|uk; dividend payments; subsidiary governance; whistleblowing policy; anti-bribery training; " +
      "conflicts registers; board evaluations; insider lists|uk; data breach reporting; sanctions checks; " +
      "licence applications; risk registers",
    tools:
      "Diligent Boards; Diligent Entities; Companies House WebFiling|uk; Corporate Governance Code|uk; GDPR; " +
      "OneTrust; NAVEX One; MetricStream; World-Check; Convene; SEC EDGAR|us; Sarbanes-Oxley|us",
    certificates:
      "Chartered Governance Professional|uk; ICA International Diploma|uk; CCEP|us; CAMS; CIPP/E; CIPM; " +
      "ISO 37001 Lead Auditor; CRCM|us",
    earlierJobs:
      "Executive Assistant; Paralegal; Office Manager; Audit Associate; Legal Secretary; Office Administrator; " +
      "Trainee Solicitor|uk; Bank Cashier",
    employers: "Group; Investment Trust|uk; Housing Association|uk; Bank",
  },
  {
    jobs: "Patent Attorney",
    abilities:
      "freedom-to-operate opinions; opposition proceedings; design registrations; licensing agreements; " +
      "portfolio audits; trade mark watching; domain name disputes; invention harvesting; renewals management; " +
      "supplementary protection certificates; infringement opinions; trade secret policies; competitor monitoring; " +
      "appeal hearings",
    tools: "Espacenet; Derwent Innovation; PatSnap; Questel Orbit; Madrid System; Inprotech; Anaqua; TMview",
    certificates:
      "USPTO Registration|us; Intellectual Property Law Certificate|uk; " +
      "Intellectual Property Litigation Certificate|uk; New York Bar|us",
    earlierJobs:
      "Research Assistant; Laboratory Technician; Graduate Engineer; Patent Examiner; Paralegal; Research Scientist; " +
      "Private Tutor; Summer Intern",
    employers: "IP; & Partners; Intellectual Property; Pharmaceuticals; Patent Attorneys; Technologies",
  },
  {
    jobs: "Administrative Assistant; Receptionist; Office Manager",
    abilities:
      "switchboard operation; petty cash; stationery ordering; visitor badges; travel booking; minute taking; " +
      "franking; office relocations; invoice processing; holiday records; mail merge",
    tools:
      "SharePoint; Google Workspace; Sage 50; QuickBooks; Salesforce; DocuSign; Slack; Zoom; Envoy; Trello; " +
      "Microsoft Access; Canva",
    certificates:
      "Microsoft Office Specialist; NVQ Business Administration|uk; ICDL; Certified Administrative Professional|us; " +
      "Pitman Training Diploma|uk; AAT Level 2 Certificate|uk; ILM Level 3 Award|uk; IOSH Managing Safely|uk",
    earlierJobs:
      "Retail Assistant; Waitress; Customer Service Advisor; Bartender; Cashier; Call Centre Agent; " +
      "Data Entry Clerk; Office Junior",
    employers:
      "Dental Practice; Primary School|uk; Property Services; Engineering; Borough Council|uk; Medical Centre; " +
      "Clinic; Insurance; Dental",
  },
  {
    jobs: "Executive Assistant; Secretary; Virtual Assistant",
    abilities:
      "board papers; international travel itineraries; minute taking; audio typing; expense reconciliation; " +
      "social media scheduling; investor meetings; newsletter writing; visa applications; shorthand; " +
      "household management; presentation design",
    tools:
      "SAP Concur; Google Workspace; Slack; Asana; Trello; Calendly; Canva; Notion; Zoom; Diligent Boards; DocuSign; " +
      "SharePoint",
    certificates:
      "Microsoft Office Specialist; Certified Administrative Professional|us; Executive PA Diploma|uk; " +
      "NVQ Business Administration|uk; Teeline Shorthand|uk; AMSPAR Medical Secretary Diploma|uk; " +
      "PRINCE2 Foundation; ICDL",
    earlierJobs:
      "Receptionist; Office Junior; Team Administrator; Customer Service Advisor; Retail Assistant; Waitress; " +
      "Sales Administrator; Cabin Crew",
    employers: "Capital Partners; Group; Architects; Medical Centre; & Partners",
  },
  {
    jobs: "Data Entry Clerk; Records Clerk; Office Clerk; Mailroom Clerk; Typist",
    abilities:
      "document scanning; audio transcription; courier bookings; franking; records retention; microfilm; " +
      "data cleansing; barcode labelling; archive retrieval; survey coding; confidential shredding; bulk mailings; " +
      "numeric keypad entry; invoice coding",
    tools:
      "Microsoft Access; SharePoint; DocuWare; Laserfiche; Google Sheets; SAP; Kofax; ABBYY FineReader; " +
      "Express Scribe; Dragon NaturallySpeaking; Pitney Bowes; Salesforce",
    certificates:
      "Microsoft Office Specialist; ICDL; NVQ Business Administration|uk; OCR Text Processing|uk; " +
      "Certified Records Analyst|us; Registered Health Information Technician|us; " +
      "Certified Healthcare Documentation Specialist|us; Certified Administrative Professional|us",
    earlierJobs:
      "Retail Assistant; Warehouse Operative; Cashier; Shelf Stacker; Delivery Driver; Receptionist; Kitchen Porter; " +
      "Call Centre Agent",
    employers: "Borough Council|uk; Records Management; Medical Centre; Distribution; Insurance Group; University",
  },
  {
    jobs: "Customer Service Representative; Call Centre Agent",
    abilities:
      "outbound campaigns; retention calls; live chat; refund processing; technical troubleshooting; " +
      "social media replies; warranty claims",
    tools:
      "Zendesk; Salesforce Service Cloud; Freshdesk; Avaya; Genesys Cloud; Five9; Intercom; HubSpot; Cisco Finesse; " +
      "Shopify; NICE CXone; LiveChat",
    certificates:
      "NVQ Customer Service|uk; HDI Customer Service Representative; Salesforce Certified Administrator; " +
      "ITIL Foundation; NVQ Contact Centre Operations|uk; HDI Support Center Analyst; Zendesk Support Administrator; " +
      "Microsoft Office Specialist",
    earlierJobs: "Retail Assistant; Waiter; Barista; Cashier; Receptionist; Warehouse Operative; Bartender; Cleaner",
    employers: "Energy; Telecom; Insurance Group; Contact Centre; Bank; Travel Group",
  },
  {
    jobs:
      "Project Coordinator; Project Manager; Operations Coordinator; Facilities Coordinator; Scheduling Coordinator",
    abilities:
      "Gantt charts; tender preparation; change requests; space planning; fleet bookings; steering group reports; " +
      "lessons learned reviews; sprint planning",
    tools:
      "Microsoft Project; Jira; Asana; Trello; Smartsheet; Monday.com; Primavera P6; SharePoint; Confluence; " +
      "Power BI; Concept Evolution|uk; Planon",
    certificates:
      "PRINCE2 Practitioner; PMP; CAPM; APM Project Management Qualification|uk; Certified ScrumMaster; " +
      "Six Sigma Green Belt; IWFM Level 4|uk; AgilePM Practitioner",
    earlierJobs:
      "Administrative Assistant; Receptionist; Retail Assistant; Customer Service Advisor; Office Junior; " +
      "Warehouse Operative; Sales Administrator",
    employers: "Construction; NHS Foundation Trust|uk; Logistics; Consulting; Borough Council|uk; Engineering Group",
  },
  {
    jobs:
      "Sales Representative; Business Development Representative; Inside Sales Representative; " +
      "Field Sales Representative; Sales Administrator; Brand Ambassador",
    abilities:
      "trade shows; quotation preparation; door-to-door sales; telephone campaigns; merchandising displays; " +
      "customer database cleansing; social selling; renewal calls; event promotions",
    tools:
      "Salesforce; HubSpot; Pipedrive; Zoho CRM; LinkedIn Sales Navigator; ZoomInfo; Salesloft; Dynamics 365; " +
      "RingCentral; Mailchimp; SPIN Selling",
    certificates:
      "HubSpot Inbound Sales; HubSpot Sales Software; Salesforce Certified Administrator; " +
      "Certified Professional Sales Person|us; Certified Inside Sales Professional|us; NVQ Sales|uk; " +
      "NVQ Customer Service|uk; Microsoft Office Specialist",
    earlierJobs:
      "Retail Assistant; Call Centre Agent; Waiter; Bartender; Barista; Customer Service Advisor; " +
      "Fitness Instructor; Cashier",
    employers: "Wholesale; Telecom; Building Supplies; Distribution; Office Supplies; Foods",
  },
  {
    jobs:
      "Account Executive; Account Manager; Business Development Manager; Sales Manager; Customer Success Manager; " +
      "Sales Engineer",
    abilities:
      "tender responses; channel partnerships; contract renewals; churn analysis; quarterly business reviews; " +
      "proof of concept; pricing strategy; enterprise procurement; sales team coaching; commission plans; " +
      "market entry; key account plans",
    tools:
      "Salesforce; HubSpot; Gong; Gainsight; LinkedIn Sales Navigator; Clari; DocuSign; MEDDIC; Challenger Sale; " +
      "Tableau; Dynamics 365; ZoomInfo",
    certificates:
      "Salesforce Certified Administrator; Certified Strategic Account Manager; Certified Sales Executive|us; " +
      "Certified Customer Success Manager; AWS Cloud Practitioner; HubSpot Inbound Sales; APMP Foundation; " +
      "ILM Level 5 Management|uk",
    earlierJobs:
      "Telesales Executive; Customer Service Advisor; Marketing Assistant; Recruitment Consultant; Support Engineer; " +
      "Sales Administrator; Estate Agent; Event Assistant",
    employers: "Software; Technologies; Solutions; Systems; Packaging; Media Group",
  },
  {
    jobs: "Medical Sales Representative",
    abilities:
      "formulary access; operating theatre support; key opinion leaders; product launches; tender submissions; " +
      "clinical paper reviews; sample management; distributor support; speaker programmes; wound care; " +
      "orthopaedic implants; diabetes products; pharmacy calls",
    tools:
      "Veeva CRM; IQVIA OneKey; ABPI Code|uk; PhRMA Code|us; Veeva Vault; Showpad; Power BI; Tableau; " +
      "IQVIA Xponent|us; SAP Concur",
    certificates: "CNPR|us; Good Clinical Practice; LSI Register|uk",
    earlierJobs:
      "Pharmacy Assistant; Laboratory Technician; Retail Assistant; Staff Nurse; Telesales Executive; " +
      "Personal Trainer; Recruitment Consultant; Healthcare Assistant",
    employers: "Pharmaceuticals; Medical Devices; Healthcare; Biotech; Surgical; Diagnostics",
  },
  {
    jobs: "Car Sales Executive",
    abilities:
      "part exchange valuations|uk; used stock buying|uk; extended warranties; showroom displays; video walkarounds; " +
      "mobility vehicles; electric vehicles; prestige brands; commercial vans; leasing agreements; " +
      "paint protection plans",
    tools:
      "CDK Global; Reynolds and Reynolds; Pinewood DMS|uk; Auto Trader|uk; CAP HPI|uk; Glass's Guide|uk; " +
      "Kelley Blue Book|us; VinSolutions|us; DealerSocket|us; CitNOW; enquiryMAX|uk; Dealertrack|us",
    certificates:
      "Specialist Automotive Finance|uk; IMI Accreditation|uk; AFIP Certification|us; NVQ Customer Service|uk; " +
      "IMI Electric Vehicle Awareness|uk",
    earlierJobs:
      "Retail Assistant; Car Valeter; Service Advisor; Parts Advisor|uk; Call Centre Agent; Waiter; " +
      "Vehicle Technician; Delivery Driver",
    employers: "Motor Group; Motors; Autos; Car Supermarket|uk; Automotive; Cars",
  },
  {
    jobs: "Insurance Agent",
    abilities:
      "commercial policies; life cover|uk; motor fleet policies|uk; renewals negotiation; claims support; " +
      "cross-selling; group health plans; risk surveys; professional indemnity; travel cover|uk; " +
      "referral partnerships",
    tools:
      "Acturis|uk; Applied Epic; EZLynx|us; AMS360|us; HawkSoft|us; Open GI|uk; Salesforce; SSP Broking|uk; HubSpot; " +
      "QQCatalyst|us; CDL Strata|uk; DocuSign",
    certificates: "Cert CII|uk; Dip CII|uk; ACII|uk; Life and Health License|us; CISR|us; CIC|us; CLU|us",
    earlierJobs:
      "Call Centre Agent; Retail Assistant; Bank Cashier; Customer Service Advisor; Car Sales Executive; " +
      "Claims Handler; Receptionist; Waiter",
    employers: "Insurance Brokers|uk; Insurance Agency|us; Insurance Services; & Associates; Mutual; Financial Group",
  },
  {
    jobs: "Estate Agent; New Homes Sales Advisor; Sales Progressor; Branch Manager",
    abilities:
      "open houses; show home viewings|uk; auction listings; property photography; leaflet canvassing|uk; " +
      "probate sales; overseas buyers; luxury homes; floor plans; mortgage referrals; part exchange schemes|uk; " +
      "shared ownership|uk; land sales; chain management|uk",
    tools:
      "Reapit|uk; Rightmove|uk; Zoopla|uk; Alto|uk; Jupix|uk; Street.co.uk|uk; OnTheMarket|uk; MLS|us; Zillow|us; " +
      "Dotloop|us; DocuSign; Matterport",
    certificates:
      "Propertymark Level 3 Award|uk; MNAEA|uk; AssocRICS|uk; Real Estate Broker License|us; " +
      "Accredited Buyer's Representative|us; Graduate REALTOR Institute|us; Certified Residential Specialist|us",
    earlierJobs:
      "Retail Assistant; Waiter; Bartender; Call Centre Agent; Receptionist; Car Sales Executive; " +
      "Recruitment Consultant; Office Administrator",
    employers: "Estate Agents|uk; & Sons; Realty|us; Properties; Homes; Developments; Property Group; Real Estate|us",
  },
  {
    jobs: "Lettings Negotiator; Property Manager; Lettings Manager; Property Administrator",
    abilities:
      "inventory check-ins|uk; deposit disputes; rent rolls|us; unit turnovers|us; " +
      "shared house licensing|uk; student lets|uk; void management|uk; landlord statements; eviction notices; " +
      "short-term lets|uk; rent guarantee cover|uk; portfolio landlords|uk; utility transfers",
    tools:
      "Reapit|uk; Alto|uk; Fixflo|uk; PayProp; Goodlord|uk; Rightmove|uk; AppFolio|us; Yardi; Buildium|us; " +
      "InventoryBase|uk; SpareRoom|uk; Arthur Online|uk",
    certificates:
      "Propertymark Level 3 Award|uk; Propertymark Level 4 Certificate|uk; MARLA|uk; AssocRICS|uk; " +
      "Certified Property Manager|us; Certified Apartment Manager|us; Accredited Residential Manager|us; " +
      "National Apartment Leasing Professional|us",
    earlierJobs:
      "Retail Assistant; Receptionist; Office Administrator; Call Centre Agent; Waiter; Customer Service Advisor; " +
      "Hotel Receptionist; Cleaner",
    employers: "Lettings|uk; Property Management; Estate Agents|uk; Residential; Apartments|us; Properties",
  },
  {
    jobs: "Block Manager; Leasehold Officer",
    abilities:
      "service charge budgets|uk; major works consultation|uk; lease extensions|uk; fire safety inspections; " +
      "residents' meetings|uk; ground rent collection|uk; cladding remediation|uk; concierge supervision; " +
      "insurance claims; lift maintenance; reserve funds; cleaning contracts; right to manage|uk; " +
      "lease breach letters",
    tools:
      "Qube PM|uk; Dwellant|uk; Fixflo|uk; Yardi; MRI Software; Civica Cx|uk; Blocks Online|uk; Propman|uk; " +
      "RICS Service Charge Code|uk; Building Safety Act|uk; DocuSign; SharePoint",
    certificates:
      "ATPI|uk; MTPI|uk; AssocRICS|uk; MRICS|uk; IOSH Managing Safely|uk; CIH Level 4|uk; " +
      "NEBOSH General Certificate|uk; CMCA|us",
    earlierJobs:
      "Property Administrator; Lettings Negotiator; Office Administrator; Receptionist; Concierge; " +
      "Customer Service Advisor; Facilities Assistant; Retail Assistant",
    employers:
      "Block Management|uk; Property Management; Housing Association|uk; Estates|uk; Residential; " +
      "Managing Agents|uk; Residential Management; Property Services",
  },
  {
    jobs: "Property Valuer; Land Agent; Auctioneer",
    abilities:
      "compulsory purchase|uk; farm tenancies|uk; probate valuations|uk; livestock auctions; antiques cataloguing; " +
      "rent reviews; boundary disputes; planning applications; woodland management; environmental grants; " +
      "development appraisals; expert witness reports; business rates appeals|uk; secured lending valuations|uk",
    tools:
      "RICS Red Book; ARGUS Enterprise; ARGUS Developer; CoStar; EGi|uk; Promap|uk; QGIS; ArcGIS; Rightmove Plus|uk; " +
      "HM Land Registry Portal|uk; the-saleroom.com|uk; USPAP|us",
    certificates:
      "MRICS|uk; AssocRICS|uk; RICS Registered Valuer; FAAV|uk; MNAVA|uk; Certified General Appraiser|us; " +
      "MAI Designation|us; Accredited Land Consultant|us",
    earlierJobs:
      "Estate Agent; Farm Worker; Office Administrator; Auction Porter|uk; Graduate Surveyor; Retail Assistant; " +
      "Planning Assistant; Lettings Negotiator",
    employers:
      "Chartered Surveyors|uk; Auctioneers; Estates|uk; Land & Property; Auction Rooms|uk; Appraisal Group|us; " +
      "Property Advisers|uk",
  },
  {
    jobs: "Sales Assistant; Cashier; Stock Assistant; Customer Service Assistant; Bakery Assistant",
    abilities:
      "click and collect|uk; planogram resets; price markdowns; self-checkout supervision; loyalty card sign-ups; " +
      "gift wrapping; shelf-edge labelling; age-restricted sales; lottery sales; cycle counts; in-store bakery",
    tools:
      "Lightspeed Retail; Shopify POS; Square POS; Zebra Scanners; Clover; Epos Now; Oracle Xstore; Verifone; " +
      "Ingenico; Retail Pro; Deputy; PayPal Zettle",
    certificates:
      "NVQ Retail Skills|uk; Retailer Level 2 Apprenticeship|uk; NRF Retail Industry Fundamentals|us; " +
      "Forklift Operator Certification|us; WorldHost Customer Service|uk",
    earlierJobs: "Waiter; Barista; Warehouse Operative; Kitchen Porter; Call Centre Agent; Babysitter; Cleaner",
    employers: "Supermarket; Department Store; Convenience Stores; Garden Centre; Pharmacy; Outlet",
  },
  {
    jobs: "Store Manager; Assistant Store Manager; Shift Supervisor; Department Manager; Key Holder",
    abilities:
      "shrinkage reduction; store openings; mystery shopper scores; concession management; disciplinary hearings|uk; " +
      "store refits|uk; visual merchandising; click and collect|uk",
    tools:
      "Oracle Retail; SAP Retail; Shopify POS; Lightspeed Retail; UKG Pro; Deputy; RotaCloud|uk; Workday; " +
      "Cegid Retail; Power BI; Reflexis; YOOBIC",
    certificates:
      "ILM Level 3 Management|uk; CMI Level 5 Management|uk; NEBOSH General Certificate|uk; IOSH Managing Safely|uk; " +
      "Personal Licence Holder|uk; WAFC Retail Management Certificate|us; OSHA 10-Hour Card|us; " +
      "NRF Business of Retail|us",
    earlierJobs:
      "Sales Assistant; Cashier; Stock Assistant; Waiter; Customer Service Advisor; Warehouse Operative; " +
      "Bank Cashier; Bar Staff; Delivery Driver; Receptionist",
    employers: "Department Store; Fashion Group; Supermarkets; Home & Garden; Sports & Outdoor",
  },
  {
    jobs: "Visual Merchandiser; Retail Buyer",
    abilities:
      "range planning; open-to-buy budgets; window displays; planograms; supplier negotiation; trend forecasting; " +
      "private label development; trade shows; margin analysis; store allocation; markdown optimisation; " +
      "seasonal lookbooks; pop-up shops; critical path management",
    tools:
      "Adobe InDesign; Adobe Photoshop; SketchUp; MockShop; Blue Yonder; WGSN; EDITED; NuORDER; JOOR; Centric PLM; " +
      "SAP Retail; Power BI",
    certificates:
      "CIPS Level 4 Diploma|uk; CPSM Certification|us; Certified Professional Category Analyst|us; " +
      "Certified Supply Chain Professional; Adobe Certified Professional; MOS Excel Associate; " +
      "PRINCE2 Foundation|uk; Buying and Merchandising Apprenticeship|uk",
    earlierJobs:
      "Sales Assistant; Buying Assistant; Stock Assistant; Store Supervisor; Window Dresser; Fashion Intern; " +
      "Administrative Assistant; Barista",
    employers: "Fashion Group; Department Stores; Home & Living; Clothing Company; Interiors; Designs",
  },
  {
    jobs: "Loss Prevention Officer",
    abilities:
      "covert surveillance; internal theft investigations; court testimony; civil recovery; exception reporting; " +
      "organised retail crime; suspect detention; EAS tagging; till audits|uk; refund fraud; exclusion notices|uk; " +
      "staff awareness talks; cash-in-transit escorts|uk; police liaison",
    tools:
      "Milestone XProtect; Genetec Security Center; Avigilon; Hikvision; Sensormatic; Checkpoint Systems; Auror; " +
      "Appriss Secure; Axon Body Cameras; ThinkLP; Agilence; Facewatch|uk",
    certificates:
      "SIA Door Supervisor Licence|uk; SIA CCTV Licence|uk; LPQualified|us; LPCertified|us; " +
      "Certified Forensic Interviewer|us; Wicklander-Zulawski Interviewing|us; Physical Security Professional",
    earlierJobs:
      "Security Guard; Door Supervisor; CCTV Operator; Sales Assistant; Stock Assistant; Warehouse Operative; " +
      "Event Steward; Infantry Soldier",
    employers: "Department Store; Security Services; Supermarkets; Retail Group; Outlet Village",
  },
  {
    jobs: "Personal Shopper; Beauty Consultant",
    abilities:
      "clienteling; shade matching; wardrobe edits; bridal appointments; gift-with-purchase events; " +
      "counter launches; fragrance profiling; makeup demonstrations; trunk shows; virtual consultations; " +
      "tax-free shopping; occasion styling; VIP evenings",
    tools:
      "Shopify POS; Salesforce; Salesfloor; Tulip; Booksy; Fresha; Acuity Scheduling; Instagram; Canva; BSPK; " +
      "Global Blue; WhatsApp Business",
    certificates:
      "NVQ Beauty Therapy|uk; VTCT Level 2 Makeup|uk; Cosmetology License|us; Esthetician License|us; " +
      "Certified Fragrance Sales Specialist|us; London College of Style|uk; AICI Certified Image Consultant; " +
      "CIDESCO Diploma",
    earlierJobs: "Sales Assistant; Cashier; Salon Receptionist; Waitress; Hairdresser; Spa Assistant; Stock Assistant",
    employers: "Department Store; Cosmetics; Boutique; Beauty Hall; Fashion House; Perfumery",
  },
  {
    jobs: "Primary School Teacher; Early Years Teacher",
    abilities:
      "forest school|uk; literacy centers|us; standards-based grading|us; continuous provision|uk; " +
      "learning journals; mixed-age classes; maths mastery|uk; residential trips|uk; school productions; " +
      "transition planning; writing moderation|uk; school council|uk; after-school clubs",
    tools:
      "Tapestry|uk; Seesaw; ClassDojo; Read Write Inc|uk; Jolly Phonics; White Rose Maths|uk; " +
      "Times Tables Rock Stars|uk; Twinkl|uk; Numicon|uk; Lexia Core5|us; i-Ready|us; SMART Board",
    certificates:
      "NPQ Leading Literacy|uk; Forest School Level 3|uk; CACHE Level 3 Diploma|uk; Child Development Associate|us; " +
      "National Board Certification|us; Orton-Gillingham Certification|us; Montessori Diploma",
    earlierJobs:
      "Teaching Assistant; Nursery Assistant; Nanny; Camp Counselor; Playworker; Swimming Teacher; Sales Assistant; " +
      "Waitress",
    employers:
      "Primary School|uk; Elementary School|us; Nursery|uk; Infant School|uk; Montessori School; C of E School|uk; " +
      "School; Preschool; Kindergarten; Childcare; Early Years|uk; Community School|uk",
  },
  {
    jobs:
      "Classroom Teacher; Secondary School Teacher; Mathematics Teacher; Science Teacher; English Teacher; " +
      "Supply Teacher; Head of Department; Head Teacher",
    abilities:
      "sixth form teaching|uk; STEM club; debate club; inspection preparation|uk; timetable planning|uk; " +
      "booster classes|uk; curriculum mapping; cross-curricular projects; school exchange trips",
    tools:
      "SIMS|uk; Arbor|uk; Satchel One|uk; Sparx Maths|uk; PowerSchool|us; Infinite Campus|us; Google Classroom; " +
      "Kahoot; Quizlet; Desmos; Turnitin; CPOMS|uk",
    certificates:
      "NPQ Senior Leadership|uk; NPQ Headship|uk; Chartered Teacher Status|uk; National Board Certification|us; " +
      "Principal Certification|us; Google Certified Educator; Microsoft Innovative Educator",
    earlierJobs:
      "Teaching Assistant; Exam Invigilator; Lab Technician; Youth Worker; Football Coach; Bookseller; " +
      "Sales Assistant",
    employers:
      "High School; Academy; Grammar School|uk; Community College|us; Academy Trust|uk; Catholic School; School; " +
      "Middle School|us",
  },
  {
    jobs: "Teaching Assistant; Special Education Teacher; School Counselor; Exam Invigilator",
    abilities:
      "exam access arrangements|uk; social stories; emotion coaching; restorative practice; nurture groups|uk; " +
      "safeguarding referrals|uk; transition visits; peer mentoring; bereavement support; EAL pupils|uk",
    tools:
      "Makaton|uk; PECS; Boardmaker; Widgit Online; CPOMS|uk; Zones of Regulation; Boxall Profile|uk; " +
      "JCQ Regulations|uk; Naviance|us; PowerSchool|us; SEIS|us; TEACCH",
    certificates:
      "Higher Level Teaching Assistant|uk; ELSA Training|uk; Team Teach|uk; National SENCO Award|uk; " +
      "ParaPro Assessment|us; Registered Behavior Technician|us; National Certified Counselor|us; " +
      "Nonviolent Crisis Intervention",
    earlierJobs:
      "Care Assistant; Support Worker; Nursery Assistant; Youth Worker; Lunchtime Supervisor; Playworker; " +
      "Childminder; Administrative Assistant",
    employers:
      "Primary School|uk; High School; Special School; Academy; School District|us; Pupil Referral Unit|uk; School; " +
      "Elementary School|us",
  },
  {
    jobs: "Tutor; ESL Teacher",
    abilities:
      "IELTS preparation; conversation classes; business English; entrance exam preparation; placement tests; " +
      "young learners; dyslexia support; essay coaching; pronunciation clinics; homework clubs|uk; summer school; " +
      "corporate clients; adult literacy; SAT coaching|us",
    tools:
      "Zoom; Google Classroom; Quizlet; Kahoot; Wordwall; BitPaper; Nearpod; Preply; italki; Tutorful|uk; Wyzant|us; " +
      "Duolingo for Schools",
    certificates:
      "CELTA; DELTA; Trinity CertTESOL; 120-Hour TEFL; Teaching Knowledge Test; CRLA Tutor Certification|us; " +
      "ESL Endorsement|us; PTLLS Award|uk",
    earlierJobs:
      "Teaching Assistant; Language Assistant; Au Pair; Translator; Camp Counselor; Library Assistant; Barista; " +
      "Sales Assistant",
    employers: "Language School; Tuition Centre|uk; International College; Learning Centre; Tutors; English Academy",
  },
  {
    jobs: "Lecturer; Curriculum Developer",
    abilities:
      "module leadership|uk; dissertation supervision; accreditation reviews; blended learning; conference papers; " +
      "grant writing; storyboarding; external examining|uk; needs analysis; accessibility audits; faculty training; " +
      "open days|uk",
    tools:
      "Moodle; Canvas; Blackboard; Turnitin; Articulate Storyline; Adobe Captivate; Panopto; Camtasia; H5P; SCORM; " +
      "Mentimeter; Padlet",
    certificates:
      "Fellow of Advance HE|uk; PGCert Higher Education|uk; Assessor CAVA Award|uk; " +
      "Certified Professional Talent Development|us; Associate Professional Talent Development|us; " +
      "QM Peer Reviewer|us; Google Certified Educator; Kirkpatrick Bronze Certification",
    earlierJobs:
      "Research Assistant; Graduate Teaching Assistant; Postdoctoral Researcher; Training Coordinator; Exam Marker; " +
      "Library Assistant; Technical Writer",
    employers: "University; College; Institute of Technology; State University|us; Learning Solutions; Business School",
  },
  {
    jobs: "School Librarian",
    abilities:
      "Dewey classification; book fairs; author visits; reading challenges; interlibrary loans; collection weeding; " +
      "information literacy; makerspace; story time; archive digitisation; acquisitions budget; book clubs; " +
      "copyright guidance",
    tools:
      "Follett Destiny; SirsiDynix Symphony; Koha; Accelerated Reader; OverDrive; WorldCat; LibGuides; JSTOR; " +
      "EBSCOhost; MARC 21; Reading Cloud|uk",
    certificates:
      "CILIP Chartership|uk; CILIP Certification|uk; National Board Certification|us; Certified Archivist|us; " +
      "Google Certified Educator",
    earlierJobs:
      "Library Assistant; Bookseller; Teaching Assistant; Archive Assistant; Administrative Assistant; " +
      "Museum Assistant|uk; English Teacher; Sales Assistant",
    employers: "High School; Public Library; Academy; College; Grammar School|uk",
  },
  {
    jobs: "Chef; Head Chef; Sous Chef; Pastry Chef",
    abilities:
      "sous vide; butchery; allergen matrices; fermentation; tasting menus; sourdough; banqueting; " +
      "supplier negotiation; chocolate work; vegan menus; food waste tracking; kitchen openings",
    tools:
      "Rational Combi Oven; Thermomix; Pacojet; Josper; Robot Coupe; Vitamix; Toast; Fourth; MarketMan; Nutritics; " +
      "Kitchen CUT; Winnow",
    certificates:
      "Level 3 Food Safety|uk; NVQ Professional Cookery|uk; City & Guilds Patisserie|uk; HACCP Level 3|uk; " +
      "ServSafe Manager|us; Le Cordon Bleu Diploma",
    earlierJobs:
      "Kitchen Porter; Waiter; Catering Assistant; Barista; Crew Member; Butcher; Deli Assistant; Farm Worker",
    employers: "Brasserie; Hotel & Spa; Bistro; Gastropub|uk; Country House; Patisserie",
  },
  {
    jobs: "Kitchen Porter; Catering Assistant; Food Runner; Crew Member",
    abilities:
      "drive-thru service; fryer station; buffet setup; glass polishing; waste segregation; delivery app orders; " +
      "birthday parties; allergen labelling",
    tools:
      "Square POS; Toast; Clover; Aloha POS; Oracle Micros; Uber Eats; Deliveroo|uk; Hobart Dishwasher; " +
      "Winterhalter; Henny Penny; HotSchedules",
    certificates: "NVQ Hospitality|uk; TIPS Certification|us; AllerTrain|us",
    earlierJobs:
      "Cleaner; Stock Assistant; Warehouse Operative; Sales Assistant; Babysitter; Car Wash Attendant; Event Steward",
    employers: "Burger Co; Grill; Catering; Diner|us; Fried Chicken; Conference Centre",
  },
  {
    jobs: "Waiter; Bartender; Barista; Restaurant Host; Restaurant Manager; Bar Manager; Sommelier",
    abilities:
      "wine pairing; cocktail menus; latte art; silver service; cellar management; supplier tastings; floor plans; " +
      "afternoon tea; tableside service; large party bookings",
    tools:
      "OpenTable; Resy; SevenRooms; ResDiary; Toast; Square POS; Aloha POS; Oracle Micros; Lightspeed Restaurant; " +
      "Tevalis|uk; 7shifts; La Marzocco",
    certificates:
      "WSET Level 2 Wines; Certified Sommelier; SCA Barista Skills; Personal Licence Holder|uk; " +
      "Cask Marque Cellar Training|uk; Certified Beer Server|us; TIPS Certification|us; ServSafe Alcohol|us",
    earlierJobs:
      "Food Runner; Kitchen Porter; Catering Assistant; Sales Assistant; Cinema Assistant; Event Steward; " +
      "Call Centre Agent; Lifeguard",
    employers: "Bar & Grill; Brasserie; Coffee House; Wine Bar; Tavern; Bistro",
  },
  {
    jobs: "Hotel Receptionist; Housekeeper; Concierge; Hotel Manager; Night Porter",
    abilities:
      "night audit; VIP arrivals; group check-ins; turndown service; linen inventory; lost property; " +
      "revenue management; theatre tickets; airport transfers; minibar restocking; loyalty enrolment",
    tools:
      "Opera PMS; Mews; Cloudbeds; Protel; Guestline Rezlynx|uk; HotSOS; Quore; Knowcross; SiteMinder; IDeaS; " +
      "Medallia; Booking.com Extranet",
    certificates:
      "NVQ Front of House|uk; WorldHost Customer Service|uk; Fire Marshal Certificate|uk; " +
      "Certified Hotel Administrator|us; Certified Front Desk Representative|us; Certified Guestroom Attendant|us; " +
      "Certified Guest Service Professional|us; Les Clefs d'Or",
    earlierJobs:
      "Waiter; Bar Staff; Cleaner; Call Centre Agent; Office Receptionist; Security Guard; Sales Assistant; " +
      "Kitchen Porter",
    employers: "Hotel & Spa; Inn; Lodge; Resort; Guest House; Suites",
  },
  {
    jobs: "Events Coordinator; Travel Agent; Tour Guide",
    abilities:
      "group bookings; familiarisation trips; delegate registration; wedding packages; incentive travel; " +
      "coach transfers|uk; walking tours; visa guidance; venue sourcing; cruise sales; multilingual commentary; " +
      "corporate accounts; school groups",
    tools:
      "Amadeus; Sabre; Travelport Galileo; Eventbrite; Cvent; Social Tables; FareHarbor; Rezdy; Viator; Mailchimp; " +
      "Canva; HubSpot",
    certificates:
      "Accredited Travel Professional|uk; Blue Badge Guide|uk; Green Badge Guide|uk; Certified Travel Associate|us; " +
      "Certified Meeting Professional|us; Certified Special Events Professional|us; Certified Cruise Counsellor|us; " +
      "IATA Foundation Diploma",
    earlierJobs:
      "Hotel Receptionist; Holiday Rep|uk; Administrative Assistant; Museum Assistant|uk; Call Centre Agent; Waiter; " +
      "Marketing Assistant; Sales Assistant",
    employers: "Travel; Tours; Events; Conference Centre; Holidays; Visitor Centre",
  },
  {
    jobs: "Flight Attendant",
    abilities:
      "long-haul routes; unaccompanied minors; business class service; purser duties; medical incidents; " +
      "special assistance passengers; disruptive passengers; foreign language announcements; standby rosters",
    tools:
      "Boeing 737; Boeing 777; Boeing 787; Airbus A320; Airbus A350; Airbus A380; Embraer E190; ATR 72; AIMS eCrew; " +
      "MedLink",
    certificates:
      "NCFE Airline Cabin Crew|uk; BSL Level 1|uk; WorldHost Customer Service|uk; " +
      "National Pool Lifeguard Qualification|uk; IATA Cabin Crew Training; WSET Level 1 Wines",
    earlierJobs:
      "Waitress; Hotel Receptionist; Sales Assistant; Airport Check-in Agent; Beauty Consultant; Holiday Rep|uk; " +
      "Call Centre Agent; Barista",
    employers: "Airways; Airlines; Air Charter; Executive Aviation",
  },
  {
    jobs: "Pizza Chef; Breakfast Chef; Grill Chef; Banqueting Chef; Development Chef; Private Chef",
    abilities:
      "dough fermentation; charcoal grilling; live cooking stations; plated banquets; buffet displays; brunch menus; " +
      "halal menus; menu tastings; dry ageing; recipe standardisation; farm-to-table sourcing; food photography; " +
      "smoking and curing",
    tools:
      "Rational Combi Oven; Josper; Thermomix; Robot Coupe; Pacojet; Gozney; Big Green Egg; Alto-Shaam; " +
      "Hobart Mixer; Nutritics; Kitchen CUT; Toast",
    certificates:
      "Level 3 Food Safety|uk; NVQ Professional Cookery|uk; HACCP Level 3|uk; ServSafe Manager|us; " +
      "AVPN Pizzaiolo Certification",
    earlierJobs:
      "Kitchen Porter; Commis Chef|uk; Line Cook; Waiter; Crew Member; Catering Assistant; Delivery Driver; " +
      "Sales Assistant",
    employers: "Pizzeria; Steakhouse; Hotel & Spa; Smokehouse; Foods; Banqueting Suite",
  },
  {
    jobs: "Catering Manager; Catering Supervisor; Kitchen Supervisor; School Cook",
    abilities:
      "tender writing|uk; cycle menus; free school meals|uk; boardroom hospitality; food cost percentages; " +
      "environmental health inspections; theme days; salad bars; satellite kitchens; cashless tills|uk; " +
      "agency staff; wedding receptions",
    tools:
      "Saffron|uk; ParentPay|uk; Procure Wizard|uk; Nutrislice|us; NutriKids|us; CaterTrax|us; Nutritics; Fourth; " +
      "Planday; Rational Combi Oven",
    certificates:
      "Level 4 Food Safety|uk; IOSH Managing Safely|uk; ILM Level 3 Management|uk; Personal Licence Holder|uk; " +
      "NVQ Hospitality Supervision|uk; ServSafe Manager|us; Certified Dietary Manager|us; " +
      "School Nutrition Specialist|us",
    earlierJobs:
      "Kitchen Porter; Catering Assistant; Chef de Partie; Waitress; Care Home Cook; Barista; Sales Assistant; " +
      "Cleaner",
    employers:
      "Contract Catering; Primary School|uk; Care Home; Catering Services; Conference Centre; Academy Trust|uk; " +
      "School; Dining Services|us",
  },
  {
    jobs: "Butcher; Fishmonger; Deli Assistant",
    abilities:
      "whole carcass breakdown; fish filleting; sausage making; cheese counter; charcuterie slicing; vacuum packing; " +
      "shellfish preparation; gift hampers; market stalls; game preparation; wholesale orders; yield testing; " +
      "sandwich platters; marinated ranges",
    tools:
      "Bizerba; Avery Berkel; Hobart Slicer; Victorinox; Multivac; Mettler Toledo; Biro Bandsaw; Henkelman; " +
      "Square POS; Epos Now; Red Tractor|uk; MSC Chain of Custody",
    certificates:
      "HACCP Level 3|uk; Butcher Level 2 Apprenticeship|uk; FDQ Meat Poultry Diploma|uk; " +
      "Master Fishmonger Standard|uk; ACS Certified Cheese Professional|us; Academy of Cheese Associate",
    earlierJobs:
      "Sales Assistant; Kitchen Porter; Stock Assistant; Warehouse Operative; Delivery Driver; Farm Worker; Cashier; " +
      "Crew Member",
    employers: "Fisheries; Farm Shop; Delicatessen; Food Hall; Quality Meats",
  },
  {
    jobs: "Cake Decorator",
    abilities:
      "sugar flowers; fondant work; airbrushing; royal icing; chocolate work; client sketches; gluten-free baking; " +
      "edible printing; hand lettering",
    tools: "Wilton; KitchenAid; Cricut; Satin Ice; Renshaw; Agbay; PME; Silikomart; Hobart Mixer; DecoPac; Callebaut",
    certificates:
      "City & Guilds Sugarcraft|uk; PME Sugarcraft Diploma|uk; NVQ Bakery Skills|uk; Certified Journey Baker|us; " +
      "Wilton Method Certificate",
    earlierJobs:
      "Bakery Assistant; Barista; Sales Assistant; Waitress; Florist; Cashier; Kitchen Porter; Catering Assistant",
    employers: "Bakery; Cakes; Patisserie; Bakehouse; Sugarcraft; Supermarket",
  },
  {
    jobs: "Food Production Operative",
    abilities:
      "metal detection checks; line changeovers; batch traceability; check-weighing; high-care areas; " +
      "allergen segregation; depositor operation; modified atmosphere packing; cold store work; blast chilling; " +
      "pallet wrapping",
    tools:
      "BRCGS; SQF; FSSC 22000; SAP; Multivac; Ishida; Loma; Marel; Bizerba; Domino Printers; Urschel; Zebra Scanners",
    certificates:
      "HACCP Level 2|uk; RTITB Counterbalance Forklift|uk; OSHA 10-Hour Card|us; PCQI Certification|us; " +
      "Six Sigma Yellow Belt",
    earlierJobs:
      "Warehouse Operative; Kitchen Porter; Cleaner; Stock Assistant; Farm Worker; Delivery Driver; Packer; " +
      "Crew Member",
    employers: "Foods; Bakeries; Ready Meals; Dairies; Poultry; Fresh Produce",
  },
  {
    jobs: "Lunchtime Supervisor",
    abilities:
      "playground games; allergy lists; wet play|uk; buddy schemes|uk; accident logs; cashless tills|uk; " +
      "breakfast club; reward charts; school crossing patrol|uk; feeding support; quiet garden; sports equipment",
    tools:
      "ParentPay|uk; CPOMS|uk; Arbor|uk; SIMS|uk; Bromcom|uk; ScholarPack|uk; Medical Tracker|uk; OPAL Programme|uk; " +
      "PowerSchool|us; MySchoolBucks|us; ClassDojo; Zones of Regulation",
    certificates:
      "CACHE Level 2 Certificate|uk; NVQ Playwork|uk; Team Teach|uk; Makaton Level 1|uk; " +
      "Nonviolent Crisis Intervention",
    earlierJobs:
      "Cleaner; Catering Assistant; Childminder; Care Assistant; Sales Assistant; Nursery Assistant; Cashier; " +
      "Playworker",
    employers:
      "Primary School|uk; Junior School|uk; Infant School|uk; Academy; Elementary School|us; Community School; School",
  },
];
