// All site copy that is not a content collection lives here, so it can be edited without touching components.
// Facts come from the CVs, the brief and Portfolio_Evidence.md (PUBLIC items only); do not add numbers or claims that are not in them.

export const site = {
  name: 'Wael Fahmy',
  publishedName: 'Wael A. Fahmy',
  url: 'https://waelfahmy.com',
  title: 'Wael Fahmy: Software Development Engineer and ML Researcher',
  description:
    'Software development engineer, AI engineer and ML researcher in Ontario, Canada. Clinical AI, fitness software, LLM systems, robot learning research and trustworthy machine learning.',
  location: 'Ontario, Canada. Open to relocation and remote.',
  roles: ['Software Development Engineer', 'AI Engineer', 'Forward Deployed Engineer', 'Full Stack Engineer', 'ML Researcher'],
  summary:
    'Senior AI and full stack engineer and ML researcher. I work across fitness, health, LLMs, robotics and AI research, and RedWEYL is my independent software studio.',
  affiliation: 'Department of Computer Science, Lakehead University',
  emails: [
    { address: 'wael.anwar.fahmy@gmail.com', label: '' },
    { address: 'wfahmy@lakeheadu.ca', label: 'academic' },
    { address: 'wael@redweyl.com', label: 'RedWEYL' },
  ],
  links: {
    linkedin: 'https://linkedin.com/in/wael-fahmy',
    github: 'https://github.com/wael-fahmy',
    scholar: 'https://scholar.google.ca/citations?user=cc1WRMUAAAAJ',
    orcid: 'https://orcid.org/0009-0006-4749-7140',
  },
  cvs: {
    industry: { href: '/cv/Wael_Fahmy_AI_Engineer.pdf', label: 'Resume (industry)' },
    academic: { href: '/cv/Wael_Fahmy_Research_CV.pdf', label: 'Academic CV' },
  },
};

export const education = [
  {
    degree: 'MSc in Computer Science',
    school: 'Lakehead University',
    period: 'Sep 2024 to Sep 2025',
    detail: 'GPA 4.0/4.0, 94% average, A+ in every graded course.',
  },
  {
    degree: 'BSc in Electrical Engineering (Computer and Communication)',
    school: 'Cairo University',
    period: 'Sep 2015 to May 2020',
    detail: 'Graduation project: an NLP exam solver and essay grader (grade A).',
  },
];

export const research = {
  interests:
    'The reliability of machine learning under uncertainty and distribution shift, using conformal prediction, calibration, causal inference and rigorous evaluation, with applications in robot learning, computational biology and health.',
  scholarLabels: ['Machine Learning', 'Computer Vision', 'Trustworthy AI', 'Causal Inference', 'Embodied AI'],
  collaborators: 'Prof. Abedalrhman Alkhateeb and Elena Krikun, Lakehead University.',
  software:
    'Built the shared MuJoCo scene package for the Robot Trust program. Training and simulation experiments run with Slurm on the Digital Research Alliance of Canada H100 clusters, and every decision rule is frozen and SHA-256 hashed before results are read.',
  methods: ['Conformal prediction', 'Calibration', 'Causal inference', 'Survival analysis', 'Identifiability', 'Pre-specified evaluation'],
  tools: ['Python', 'PyTorch', 'Hugging Face', 'LoRA', 'MuJoCo', 'NVIDIA Cosmos', 'LeRobot', 'Slurm', 'Docker', 'Git', 'LaTeX'],
  coursework: [
    'Machine Learning and Neural Networks',
    'Artificial Intelligence',
    'Data Science',
    'Hyperspectral Imaging Systems',
    'Cloud Computing for AI and ML',
    'Computer Security',
    'Research Methodology',
  ],
};

// Counters may only use these real numbers.
export type Counter = { to: number; prefix?: string; suffix?: string; label: string };
export const counters: Counter[] = [
  { to: 6, suffix: '+', label: 'years of professional experience' },
  { to: 3, label: 'preprints' },
  { to: 4, label: 'Robot Trust manuscripts in preparation' },
  { to: 94, suffix: '%', label: 'MSc average' },
  { to: 15.2, suffix: ' s', label: 'average per completed AI job at Charti' },
];

// Technical skills from the five CVs and the evidence pack's keyword list, in three rows for the skills strip.
export const skills = [
  {
    label: 'AI, ML and research',
    items: [
      'Python', 'PyTorch', 'Hugging Face', 'LoRA fine-tuning', 'vLLM', 'Qwen', 'Whisper', 'Deepgram', 'AssemblyAI', 'Ollama', 'RAG', 'pgvector',
      'LangGraph', 'OpenAI Agents SDK', 'CrewAI', 'MCP', 'Guardrails', 'LLM evaluation', 'Human-in-the-loop', 'OCR', 'Conformal prediction',
      'Causal inference', 'NVIDIA Cosmos', 'MuJoCo', 'LeRobot', 'Slurm', 'LaTeX',
    ],
  },
  {
    label: 'Engineering',
    items: [
      'TypeScript', 'JavaScript', 'Java', 'C#', 'React', 'React Native', 'Next.js', 'Angular', 'Node.js', 'NestJS', 'Express',
      'LoopBack', 'FastAPI', 'Pydantic', 'gRPC', 'WebSockets', 'SSE', 'Socket.io', 'Django', 'Celery', 'Spring Boot', '.NET Core', 'REST', 'Kafka',
      'SQL', 'PostgreSQL', 'MySQL', 'Redis', 'pytest', 'Vitest', 'Jest', 'Playwright', 'UiPath', 'iRobo', 'RPA', 'Git',
    ],
  },
  {
    label: 'Cloud, DevOps and security',
    items: [
      'Docker', 'OpenShift (Kubernetes)', 'Terraform', 'GitHub Actions', 'Bitbucket Pipelines', 'AWS', 'DigitalOcean', 'OVHcloud', 'Traefik', 'Nginx', 'Linux',
      'OpenTelemetry', 'Grafana', 'RBAC', 'MFA', 'OAuth2/OIDC', 'Audit logging', 'Vulnerability assessments', 'OWASP ZAP', 'Active Directory',
      'PHIPA and PIPEDA',
    ],
  },
];

/* Domain colours. Fitness uses Fitlog's own orange; health and the sea are blue; LLMs green; robotics silver;
   research interests mint; RedWEYL red. Text colours all pass WCAG AA on black. */
export const colours = {
  fitness: '#FF7A1A',
  health: '#4EA8F5',
  llm: '#3FD49A',
  robotics: '#C3CAD3',
  interests: '#8ED9B8',
  studio: '#E5484D',
  gold: '#E3B866',
  red: '#B8262B',
};

export type Item = { title: string; text: string; href?: string };
export type Stop = {
  id: string;
  nav: string;
  colour: string;
  eyebrow?: string;
  title: string;
  meta?: string;
  body?: string;
  items?: Item[];
  stat?: { value: string; label: string };
  links?: { label: string; href: string }[];
  note?: string;
};

// The universe stops, in flight order. Stop 0 is the hero, the last is contact; the rest each have a world.
export const stops: Stop[] = [
  { id: 'home', nav: 'Home', colour: colours.gold, title: site.name },
  {
    id: 'fitness',
    nav: 'Fitness',
    colour: colours.fitness,
    eyebrow: 'Fitness',
    title: 'Fitlog',
    meta: 'Senior Full Stack Engineer, AI & Cybersecurity · Dec 2022 to Present · Montreal, remote',
    body: 'Online coaching software for personal trainers, coaching teams and gym owners.',
    items: [
      { title: 'Web and mobile', text: 'React and React Native apps for a coaching platform used by 27,500+ coaches and 350,000+ clients' },
      { title: 'APIs', text: 'Node.js (NestJS, LoopBack), MySQL and Socket.io chat' },
      { title: 'AI service', text: 'Built in Python: one gateway for every model call. Led the design of MCP tools for cardio, diet and training protocols' },
      { title: 'Security', text: 'Security audits and production RBAC' },
    ],
    links: [{ label: 'fitlog.io', href: 'https://fitlog.io' }],
  },
  {
    id: 'health',
    nav: 'Health',
    colour: colours.health,
    eyebrow: 'Health',
    title: 'Clinical AI and health research',
    meta: 'Founding Engineer & Technical Lead · Charti Health AI Inc. · Feb 2026 to Present',
    body: 'Sole engineer on Charti, an AI medical scribe used in Canadian clinics: 51 clinician sign-ups and 29 doctors generating notes.',
    items: [
      { title: 'ProtCOVER', href: 'https://doi.org/10.64898/2026.11.13.766406', text: 'First author. Conformal prediction for protein variant effects. bioRxiv preprint, submitted to RECOMB 2027.' },
      { title: 'Breast cancer survival analysis', href: 'https://doi.org/10.64898/2026.09.29.26364358', text: 'Co-first author. Doubly robust survival estimation on TCGA-BRCA data. medRxiv preprint.' },
      { title: 'Endometrial decidualization', href: 'https://doi.org/10.64898/2026.11.03.764027', text: 'Second author. Identifiability of temporal delay and response attenuation. bioRxiv preprint, submitted to RECOMB 2027.' },
    ],
    links: [{ label: 'charti.ai', href: 'https://charti.ai' }, { label: 'All research', href: '/research' }],
  },
  {
    id: 'llm',
    nav: 'LLMs',
    colour: colours.llm,
    eyebrow: 'LLMs',
    title: 'Speech in, draft note out',
    items: [
      { title: 'Charti pipeline', text: 'Browser audio over WebSockets to a gRPC AI worker I created: speech-to-text, an LLM draft note and clinician review' },
      { title: 'Two modes, with failover', text: 'A GPU mode that self-hosts the LLM with vLLM, or a CPU mode on managed APIs, routing across 7 AI providers and 13 models with health checks' },
      { title: 'Fitlog', text: 'The Python AI service every model call goes through' },
      { title: 'Rennli', text: 'The front desk that never goes home: answers every call, text and chat, and books the appointment' },
    ],
    stat: { value: '99.7%', label: 'of 6,293 AI jobs at Charti completed' },
  },
  {
    id: 'robotics',
    nav: 'Robotics',
    colour: colours.robotics,
    eyebrow: 'Robotics',
    title: 'Robot Trust program',
    body: 'Lead researcher with Prof. Abedalrhman Alkhateeb at Lakehead University. Four studies on when robot learning systems can be trusted.',
    items: [
      { title: 'Calibrated World Models', text: 'Do fine-tuned video world models show physical outcomes at the right odds?' },
      { title: 'Augmentation That Lies About Physics', text: 'When appearance-only data augmentation teaches a robot the wrong physics.' },
      { title: 'Which Parts Are Real?', text: 'Certified uncertainty maps for AI-generated 3D worlds.' },
      { title: 'What the First Look Knew', text: 'Vision-language safety checks for robot arms under blurred and doctored camera views.' },
    ],
    note: 'In progress. Manuscripts in preparation, not peer reviewed.',
  },
  {
    id: 'interests',
    nav: 'Interests',
    colour: colours.interests,
    eyebrow: 'Research interests',
    title: 'What I research',
    body: 'The reliability of machine learning under uncertainty and distribution shift, with applications in robot learning, computational biology and health.',
    items: [
      { title: 'Machine Learning', text: 'Conformal prediction and calibration' },
      { title: 'Computer Vision', text: 'Vision-language safety checks, generated 3D worlds, malware image classification' },
      { title: 'Trustworthy AI', text: 'ProtCOVER, the Robot Trust program' },
      { title: 'Causal Inference', text: 'Doubly robust survival analysis' },
      { title: 'Embodied AI', text: 'Video world models and diffusion policies for robot arms' },
    ],
    links: [{ label: 'Google Scholar', href: site.links.scholar }, { label: 'ORCID', href: site.links.orcid }],
  },
  {
    id: 'studio',
    nav: 'RedWEYL',
    colour: colours.studio,
    eyebrow: 'Studio',
    title: 'RedWEYL',
    body: 'My independent software studio. AI-powered software for real estate, interior design, construction, healthcare, education, careers, food and fitness, plus custom software and idea validation for other companies.',
    items: [
      { title: 'RedBricks', text: 'Commission-free property resale, in development. Design and budget in 3D, and rentals, coming soon.' },
      { title: 'M2awel', text: 'Finishing work with verified contractors, blind tenders and milestone payments. Coming soon.' },
      { title: 'From the lab', text: 'Career intelligence, AI receptionist, experts AI first, food scanner, gym digital twin' },
      { title: 'Idea validation', text: 'Landing pages, funnels and surveys that show whether an idea is worth building' },
    ],
    links: [{ label: 'redweyl.com', href: 'https://redweyl.com' }],
  },
  { id: 'contact', nav: 'Contact', colour: colours.gold, eyebrow: 'Contact', title: 'Get in touch', note: 'Each line on the map is work that spans two domains, coloured from one to the other.' },
];

/* Data the 3D scene reads. Labels only; every fact matches the stops above. */
export const scene = {
  home: { lat: 46.5, lon: -81, name: 'Ontario, Canada', sub: 'home base' },
  places: [
    { lat: 45.5, lon: -73.6, name: 'Fitlog', sub: 'Montreal, remote', colour: colours.fitness, arc: true, left: false },
    { lat: 48.4, lon: -89.25, name: 'Lakehead University', sub: 'MSc, research', colour: colours.interests, arc: false, left: true },
    { lat: 57, lon: -106, name: 'Clients', sub: 'Canada', colour: colours.gold, arc: true, left: false },
    { lat: 39, lon: -98, name: 'Clients', sub: 'United States', colour: colours.gold, arc: true, left: false },
    { lat: 50, lon: 10, name: 'Clients', sub: 'Europe', colour: colours.gold, arc: true, left: false },
    { lat: 30, lon: 31.2, name: 'Cairo University', sub: 'BSc', colour: colours.gold, arc: true, left: false },
    { lat: 24, lon: 45, name: 'Client projects', sub: 'Saudi Arabia', colour: colours.fitness, arc: true, left: false },
  ],
  worlds: [
    { id: 'fitness', name: 'Fitness', sub: 'Fitlog, full stack', colour: colours.fitness, moons: [{ name: 'React web app' }, { name: 'React Native app' }, { name: 'Wearable trackers' }, { name: 'Node.js APIs' }, { name: 'AI service', sub: 'Python' }] },
    { id: 'health', name: 'Health', sub: 'Charti, preprints', colour: colours.health, moons: [{ name: 'Charti', sub: 'AI medical scribe', big: true }, { name: 'ProtCOVER', sub: 'preprint, first author' }, { name: 'Breast cancer survival', sub: 'preprint, co-first author' }, { name: 'Decidualization', sub: 'preprint, second author' }] },
    { id: 'llm', name: 'LLMs', sub: 'Charti, Rennli', colour: colours.llm, steps: ['Recording', 'Speech-to-text', 'LLM draft', 'Clinician review'], moons: [{ name: 'Rennli', sub: 'early development' }, { name: 'Fitlog LLM features', sub: 'in progress' }] },
    { id: 'robotics', name: 'Robotics', sub: 'Robot Trust', colour: colours.robotics, moons: [{ name: 'World models', sub: 'in progress' }, { name: 'Augmentation', sub: 'in progress' }, { name: 'Generated 3D worlds', sub: 'in progress' }, { name: 'VLM safety checks', sub: 'in progress' }] },
    { id: 'interests', name: 'Research interests', sub: 'ML, vision, trust', colour: colours.interests, moons: research.scholarLabels.map((name) => ({ name })) },
    { id: 'studio', name: 'RedWEYL', sub: 'Studio', colour: colours.studio, moons: [{ name: 'RedBricks', sub: 'in development', big: true }, { name: 'M2awel', sub: 'coming soon' }, { name: 'Idea validation', sub: 'service' }], lab: ['Career intelligence', 'AI receptionist', 'Experts, AI first', 'Food scanner', 'Gym digital twin'] },
  ],
  bridges: [
    { from: 0, to: 2, name: 'Fitlog LLM features', sub: 'Fitness and LLMs' },
    { from: 1, to: 2, name: 'Charti', sub: 'Health and LLMs' },
    { from: 1, to: 4, name: 'ProtCOVER', sub: 'Health and trustworthy AI' },
    { from: 3, to: 4, name: 'Robot Trust', sub: 'Robotics and embodied AI' },
  ],
};

export type SceneData = typeof scene;
