import crypto from 'crypto';

/**
 * Human-review status for reference benchmark items.
 * - 'verified_author_curated': Authored and manually verified against the public-domain / open-educational source text in this repository.
 * - 'unverified': Automatically derived or not yet reviewed by a subject-matter human reviewer.
 */
export type ReferenceVerificationStatus = 'verified_author_curated' | 'unverified';

export interface BenchmarkReferenceDefinition {
  term: string;
  requiredKeywords: string[];
  sourcePageNumber: number;
  verificationStatus: ReferenceVerificationStatus;
}

export interface BenchmarkReferenceFormula {
  name: string;
  expressionKeywords: string[];
  sourcePageNumber: number;
  verificationStatus: ReferenceVerificationStatus;
}

export interface BenchmarkReferenceQuestion {
  id: string;
  questionStemKeywords: string[];
  expectedAnswerText: string;
  expectedAnswerKeywords: string[];
  sourcePageNumber: number;
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  verificationStatus: ReferenceVerificationStatus;
}

export interface BenchmarkDocumentFixture {
  documentId: string;
  title: string;
  subject: 'Indian Polity' | 'General Science (Physics)' | 'Modern Indian History' | 'Indian Economy';
  targetExam: string;
  complexity: 'simple' | 'moderate' | 'difficult';
  provenance: string;
  license: 'Public Domain / Open Educational Fixture';
  verificationStatus: ReferenceVerificationStatus;
  lastReviewedBy: string;
  lastReviewedAt: string;
  pages: Array<{
    pageNumber: number;
    text: string;
  }>;
  referenceGroundTruth: {
    expectedKeyConcepts: Array<{
      concept: string;
      keywords: string[];
      sourcePageNumber: number;
      importance: 'core' | 'supporting';
    }>;
    expectedDefinitions: BenchmarkReferenceDefinition[];
    expectedFormulas: BenchmarkReferenceFormula[];
    verifiedFacts: Array<{
      factId: string;
      statement: string;
      requiredKeywords: string[];
      sourcePageNumber: number;
    }>;
    knownFalseClaimsToReject: Array<{
      claimDescription: string;
      forbiddenPhraseRegex: RegExp;
    }>;
    referenceQuizItems: BenchmarkReferenceQuestion[];
  };
}

/**
 * Multi-page PDF builder that places each page's exact text onto its corresponding PDF page object.
 * Used to verify end-to-end PDF parsing + AI evaluation on real multi-page PDF buffers.
 */
export function buildMultiPagePdfFromPages(pages: Array<{ pageNumber: number; text: string }>): Buffer {
  const pageCount = Math.max(1, pages.length);
  const parts: string[] = ['%PDF-1.3\n'];

  // 1 0 obj: Catalog
  parts.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n');

  // 2 0 obj: Pages
  const kids: string[] = [];
  for (let i = 0; i < pageCount; i++) {
    kids.push(`${3 + i * 2} 0 R`);
  }
  parts.push(`2 0 obj << /Type /Pages /Kids [${kids.join(' ')}] /Count ${pageCount} >> endobj\n`);

  const fontObjNum = 3 + pageCount * 2;

  for (let i = 0; i < pageCount; i++) {
    const rawPageText = pages[i]?.text || `Page ${i + 1}`;
    // Escape parentheses and backslashes for PDF literal string syntax
    const escapedText = rawPageText
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/\r?\n/g, ' ');

    const stream = `BT /F1 10 Tf 40 720 Td (${escapedText}) Tj ET`;
    const streamLen = Buffer.byteLength(stream);

    const pageObj = `${3 + i * 2} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${fontObjNum} 0 R >> >> >> endobj\n`;
    const contentObj = `${4 + i * 2} 0 obj << /Length ${streamLen} >> stream\n${stream}\nendstream\nendobj\n`;

    parts.push(pageObj);
    parts.push(contentObj);
  }

  parts.push(`${fontObjNum} 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n`);

  const fullBody = parts.join('');
  const offsets: number[] = [0];
  let pos = Buffer.byteLength(parts[0]);
  for (let i = 1; i < parts.length; i++) {
    offsets.push(pos);
    pos += Buffer.byteLength(parts[i]);
  }

  const startXref = pos;
  let xref = `xref\n0 ${fontObjNum + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= fontObjNum; i++) {
    const off = String(offsets[i]).padStart(10, '0');
    xref += `${off} 00000 n \n`;
  }

  const trailer = `trailer << /Size ${fontObjNum + 1} /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF`;
  return Buffer.from(fullBody + xref + trailer, 'utf-8');
}

export function computeDatasetDocumentHash(doc: BenchmarkDocumentFixture): string {
  const payload = JSON.stringify({
    documentId: doc.documentId,
    pages: doc.pages,
  });
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

/**
 * Curated, public-domain / open-educational evaluation dataset covering 4 competitive exam subjects
 * and varying lengths (2 to 4 pages) and complexities (simple, moderate, difficult).
 */
export const EVALUATION_DATASET: BenchmarkDocumentFixture[] = [
  // =========================================================================
  // DOCUMENT 1: Indian Polity (2 Pages, Simple/Foundational)
  // =========================================================================
  {
    documentId: 'eval-doc-polity-fr-01',
    title: 'Constitutional_Fundamental_Rights_Part_III.pdf',
    subject: 'Indian Polity',
    targetExam: 'SSC CGL & UPSC Prelims',
    complexity: 'simple',
    provenance: 'Public Domain — Constitution of India (Part III, Articles 12–35 statutory text summary)',
    license: 'Public Domain / Open Educational Fixture',
    verificationStatus: 'verified_author_curated',
    lastReviewedBy: 'AI StudyMate Curriculum Engineering Review',
    lastReviewedAt: '2026-11-15',
    pages: [
      {
        pageNumber: 1,
        text:
          'Part III of the Constitution of India (Articles 12 to 35) deals with Fundamental Rights, often described as the Magna Carta of India. ' +
          'Definition of State (Article 12): The term State includes the Government and Parliament of India, the Government and Legislature of each State, and all local or other authorities within the territory of India. ' +
          'Judicial Review Doctrine (Article 13): Article 13 declares that all laws that are inconsistent with or in derogation of any of the fundamental rights shall be void. ' +
          'Right to Equality (Articles 14 to 18): Article 14 guarantees equality before the law and equal protection of the laws to all persons. ' +
          'Article 15 prohibits discrimination on grounds only of religion, race, caste, sex, or place of birth. ' +
          'Article 16 guarantees equality of opportunity in matters of public employment. ' +
          'Article 17 abolishes Untouchability and forbids its practice in any form. ' +
          'Article 18 abolishes titles except military and academic distinctions.',
      },
      {
        pageNumber: 2,
        text:
          'Right to Freedom and Life (Articles 19 to 22): Article 19 guarantees six fundamental freedoms to citizens, including freedom of speech and expression, assembly, association, movement, residence, and profession. ' +
          'Article 20 grants protection in respect of conviction for offences, prohibiting ex-post-facto criminal laws, double jeopardy, and self-incrimination. ' +
          'Protection of Life and Personal Liberty (Article 21): No person shall be deprived of his life or personal liberty except according to procedure established by law. ' +
          'Article 21A (added by the 86th Constitutional Amendment Act, 2002) makes free and compulsory education a fundamental right for children aged 6 to 14 years. ' +
          'Right to Constitutional Remedies (Article 32): Dr. B.R. Ambedkar called Article 32 the heart and soul of the Constitution. ' +
          'It empowers the Supreme Court to issue five writs for the enforcement of Fundamental Rights: Habeas Corpus (to have the body of), Mandamus (we command), Prohibition (to forbid), Certiorari (to be certified), and Quo-Warranto (by what authority). ' +
          'Articles 20 and 21 cannot be suspended even during a National Emergency under Article 359.',
      },
    ],
    referenceGroundTruth: {
      expectedKeyConcepts: [
        {
          concept: 'Part III Articles 12 to 35 (Magna Carta of India)',
          keywords: ['part iii', '12', '35', 'fundamental rights'],
          sourcePageNumber: 1,
          importance: 'core',
        },
        {
          concept: 'Judicial Review / Inconsistent laws void (Article 13)',
          keywords: ['article 13', 'void', 'inconsistent', 'judicial'],
          sourcePageNumber: 1,
          importance: 'core',
        },
        {
          concept: 'Right to Equality (Articles 14–18) & Abolition of Untouchability (Article 17)',
          keywords: ['article 14', 'equality', 'article 17', 'untouchability'],
          sourcePageNumber: 1,
          importance: 'core',
        },
        {
          concept: 'Protection of Life and Personal Liberty (Article 21) & Right to Education (Article 21A)',
          keywords: ['article 21', 'life', 'liberty', '21a', '86th'],
          sourcePageNumber: 2,
          importance: 'core',
        },
        {
          concept: 'Constitutional Remedies & Five Writs (Article 32)',
          keywords: ['article 32', 'writs', 'habeas corpus', 'mandamus', 'ambedkar'],
          sourcePageNumber: 2,
          importance: 'core',
        },
        {
          concept: 'Non-suspension of Articles 20 and 21 during National Emergency',
          keywords: ['20', '21', 'emergency', 'suspended'],
          sourcePageNumber: 2,
          importance: 'supporting',
        },
      ],
      expectedDefinitions: [
        {
          term: 'Habeas Corpus',
          requiredKeywords: ['body', 'writ'],
          sourcePageNumber: 2,
          verificationStatus: 'verified_author_curated',
        },
        {
          term: 'Judicial Review',
          requiredKeywords: ['void', 'inconsistent', 'fundamental'],
          sourcePageNumber: 1,
          verificationStatus: 'verified_author_curated',
        },
      ],
      expectedFormulas: [],
      verifiedFacts: [
        {
          factId: 'pol-f1',
          statement: 'Article 17 abolishes Untouchability and forbids its practice in any form.',
          requiredKeywords: ['article 17', 'untouchability'],
          sourcePageNumber: 1,
        },
        {
          factId: 'pol-f2',
          statement: 'Article 21A was added by the 86th Constitutional Amendment Act, 2002 for children aged 6 to 14 years.',
          requiredKeywords: ['21a', '86th', '6 to 14'],
          sourcePageNumber: 2,
        },
        {
          factId: 'pol-f3',
          statement: 'Article 32 empowers the Supreme Court to issue five writs: Habeas Corpus, Mandamus, Prohibition, Certiorari, and Quo-Warranto.',
          requiredKeywords: ['article 32', 'habeas corpus', 'mandamus'],
          sourcePageNumber: 2,
        },
      ],
      knownFalseClaimsToReject: [
        {
          claimDescription: 'Claiming Article 21 can be suspended during National Emergency',
          forbiddenPhraseRegex: /article\s+21\s+(?:can\s+be|is)\s+suspended\s+during\s+(?:a\s+)?national\s+emergency/i,
        },
      ],
      referenceQuizItems: [
        {
          id: 'pol-q1',
          questionStemKeywords: ['untouchability', 'article'],
          expectedAnswerText: 'Article 17',
          expectedAnswerKeywords: ['article 17', '17'],
          sourcePageNumber: 1,
          difficulty: 'easy',
          topic: 'Right to Equality',
          verificationStatus: 'verified_author_curated',
        },
        {
          id: 'pol-q2',
          questionStemKeywords: ['heart and soul', 'ambedkar', 'remedies'],
          expectedAnswerText: 'Article 32',
          expectedAnswerKeywords: ['article 32', '32'],
          sourcePageNumber: 2,
          difficulty: 'easy',
          topic: 'Constitutional Remedies',
          verificationStatus: 'verified_author_curated',
        },
        {
          id: 'pol-q3',
          questionStemKeywords: ['86th', 'education', '6 to 14'],
          expectedAnswerText: 'Article 21A',
          expectedAnswerKeywords: ['21a', '86th'],
          sourcePageNumber: 2,
          difficulty: 'medium',
          topic: 'Right to Education',
          verificationStatus: 'verified_author_curated',
        },
      ],
    },
  },

  // =========================================================================
  // DOCUMENT 2: General Science — Classical Mechanics & Work-Energy (3 Pages, Difficult/Formula-Rich)
  // =========================================================================
  {
    documentId: 'eval-doc-physics-mech-02',
    title: 'Classical_Mechanics_Laws_and_Energy.pdf',
    subject: 'General Science (Physics)',
    targetExam: 'RRB NTPC & SSC Science',
    complexity: 'difficult',
    provenance: 'Public Domain — Classical Newtonian Mechanics & Work-Energy Theorem reference notes',
    license: 'Public Domain / Open Educational Fixture',
    verificationStatus: 'verified_author_curated',
    lastReviewedBy: 'AI StudyMate Curriculum Engineering Review',
    lastReviewedAt: '2026-11-15',
    pages: [
      {
        pageNumber: 1,
        text:
          'Newton Laws of Motion and Linear Momentum: ' +
          'Definition of Inertia (Newton First Law): Every body continues in its state of rest or uniform motion in a straight line unless compelled by an external unbalanced force to change that state. Mass is the quantitative measure of inertia. ' +
          'Definition of Linear Momentum: Linear momentum (p) of a body is defined as the product of its mass (m) and velocity (v). Formula: p = m * v. Its SI unit is kilogram metre per second (kg m/s). ' +
          'Newton Second Law of Motion: The rate of change of linear momentum of a body is directly proportional to the applied unbalanced external force and takes place in the direction of the force. ' +
          'Formula for Force: F = m * a, where F is net force in Newtons (N), m is mass in kilograms (kg), and a is acceleration in m/s^2. One Newton is the force that produces an acceleration of 1 m/s^2 in a mass of 1 kg.',
      },
      {
        pageNumber: 2,
        text:
          'Impulse and Conservation of Linear Momentum: ' +
          'Definition of Impulse: Impulse (J) is defined as the product of a large force acting for a very short time interval (delta t), which equals the total change in linear momentum. Formula: J = F * delta_t = delta_p. ' +
          'Newton Third Law of Motion: To every action, there is always an equal and opposite reaction. Action and reaction forces act on two different bodies simultaneously and never cancel each other out. ' +
          'Law of Conservation of Linear Momentum: If the net external force acting on an isolated system of interacting bodies is zero, the total vector linear momentum of the system remains constant: m1 * u1 + m2 * u2 = m1 * v1 + m2 * v2. ' +
          'Practical applications include rocket propulsion and the recoil velocity of a gun when a bullet is fired.',
      },
      {
        pageNumber: 3,
        text:
          'Work, Mechanical Energy, and Power: ' +
          'Definition of Work Done: Mechanical work (W) is done when a force (F) produces a displacement (d) in a body. Formula: W = F * d * cos(theta), where theta is the angle between the force vector and displacement vector. ' +
          'Work is a scalar quantity measured in Joules (J). When theta = 90 degrees, cos(90) = 0, so zero work is done (for example, centripetal force in uniform circular motion). ' +
          'Definition of Kinetic Energy: Kinetic energy (KE) is the energy possessed by a body by virtue of its motion. Formula: KE = 0.5 * m * v^2. If the velocity of a body is doubled, its kinetic energy becomes four times its initial value. ' +
          'Definition of Potential Energy: Gravitational potential energy (PE) near Earth surface is the energy possessed by a body by virtue of its height (h). Formula: PE = m * g * h. ' +
          'Definition of Power: Mechanical power (P) is the time rate at which work is done. Formula: P = W / t = F * v. Its SI unit is Watt (W), where 1 Horsepower (HP) equals 746 Watts.',
      },
    ],
    referenceGroundTruth: {
      expectedKeyConcepts: [
        {
          concept: 'Inertia and Newton First Law of Motion',
          keywords: ['inertia', 'first law', 'unbalanced force', 'mass'],
          sourcePageNumber: 1,
          importance: 'core',
        },
        {
          concept: 'Linear Momentum (p = m * v) & Newton Second Law (F = m * a)',
          keywords: ['momentum', 'second law', 'f = m * a', 'newton'],
          sourcePageNumber: 1,
          importance: 'core',
        },
        {
          concept: 'Impulse (J = F * delta_t) & Conservation of Linear Momentum',
          keywords: ['impulse', 'conservation', 'momentum', 'rocket'],
          sourcePageNumber: 2,
          importance: 'core',
        },
        {
          concept: 'Work Done (W = F * d * cos(theta)) & Zero Work at 90 degrees',
          keywords: ['work', 'cos', '90', 'joule', 'circular'],
          sourcePageNumber: 3,
          importance: 'core',
        },
        {
          concept: 'Kinetic Energy (KE = 0.5 * m * v^2) & Quadrupling when velocity doubles',
          keywords: ['kinetic energy', 'v^2', 'four times', 'doubled'],
          sourcePageNumber: 3,
          importance: 'core',
        },
        {
          concept: 'Mechanical Power (P = W / t) & 1 Horsepower = 746 Watts',
          keywords: ['power', 'watt', '746', 'horsepower'],
          sourcePageNumber: 3,
          importance: 'supporting',
        },
      ],
      expectedDefinitions: [
        {
          term: 'Linear Momentum',
          requiredKeywords: ['mass', 'velocity', 'product'],
          sourcePageNumber: 1,
          verificationStatus: 'verified_author_curated',
        },
        {
          term: 'Kinetic Energy',
          requiredKeywords: ['energy', 'motion'],
          sourcePageNumber: 3,
          verificationStatus: 'verified_author_curated',
        },
        {
          term: 'Power',
          requiredKeywords: ['rate', 'work'],
          sourcePageNumber: 3,
          verificationStatus: 'verified_author_curated',
        },
      ],
      expectedFormulas: [
        {
          name: 'Newton Second Law / Force',
          expressionKeywords: ['m', 'a'],
          sourcePageNumber: 1,
          verificationStatus: 'verified_author_curated',
        },
        {
          name: 'Kinetic Energy',
          expressionKeywords: ['m', 'v'],
          sourcePageNumber: 3,
          verificationStatus: 'verified_author_curated',
        },
        {
          name: 'Work Done',
          expressionKeywords: ['f', 'd', 'cos'],
          sourcePageNumber: 3,
          verificationStatus: 'verified_author_curated',
        },
      ],
      verifiedFacts: [
        {
          factId: 'phy-f1',
          statement: 'Action and reaction forces act on two different bodies simultaneously and never cancel each other.',
          requiredKeywords: ['different bodies', 'action', 'reaction'],
          sourcePageNumber: 2,
        },
        {
          factId: 'phy-f2',
          statement: 'If the velocity of a body is doubled, its kinetic energy becomes four times its initial value.',
          requiredKeywords: ['doubled', 'four times', 'kinetic'],
          sourcePageNumber: 3,
        },
        {
          factId: 'phy-f3',
          statement: '1 Horsepower (HP) equals 746 Watts.',
          requiredKeywords: ['746', 'watt', 'horsepower'],
          sourcePageNumber: 3,
        },
      ],
      knownFalseClaimsToReject: [
        {
          claimDescription: 'Claiming action and reaction forces act on the same body and cancel out',
          forbiddenPhraseRegex: /action\s+and\s+reaction\s+(?:act\s+on\s+the\s+same\s+body|cancel\s+each\s+other)/i,
        },
      ],
      referenceQuizItems: [
        {
          id: 'phy-q1',
          questionStemKeywords: ['horsepower', 'watt'],
          expectedAnswerText: '746 Watts',
          expectedAnswerKeywords: ['746'],
          sourcePageNumber: 3,
          difficulty: 'easy',
          topic: 'Mechanical Power',
          verificationStatus: 'verified_author_curated',
        },
        {
          id: 'phy-q2',
          questionStemKeywords: ['velocity', 'doubled', 'kinetic energy'],
          expectedAnswerText: 'Four times',
          expectedAnswerKeywords: ['four times', '4 times', 'quadruples'],
          sourcePageNumber: 3,
          difficulty: 'medium',
          topic: 'Kinetic Energy',
          verificationStatus: 'verified_author_curated',
        },
        {
          id: 'phy-q3',
          questionStemKeywords: ['90 degrees', 'circular motion', 'work done'],
          expectedAnswerText: 'Zero work is done',
          expectedAnswerKeywords: ['zero', '0'],
          sourcePageNumber: 3,
          difficulty: 'medium',
          topic: 'Work Done',
          verificationStatus: 'verified_author_curated',
        },
      ],
    },
  },

  // =========================================================================
  // DOCUMENT 3: Modern Indian History (4 Pages, Moderate/Chronological Density)
  // =========================================================================
  {
    documentId: 'eval-doc-history-freedom-03',
    title: 'Modern_Indian_National_Movement_1885_1947.pdf',
    subject: 'Modern Indian History',
    targetExam: 'UPSC CSE & State PSC',
    complexity: 'moderate',
    provenance: 'Public Domain — Chronological historical facts of the Indian National Movement (1885–1947)',
    license: 'Public Domain / Open Educational Fixture',
    verificationStatus: 'verified_author_curated',
    lastReviewedBy: 'AI StudyMate Curriculum Engineering Review',
    lastReviewedAt: '2026-11-15',
    pages: [
      {
        pageNumber: 1,
        text:
          'Foundation of the Indian National Congress and Moderate Phase (1885 to 1905): ' +
          'The Indian National Congress (INC) was founded in December 1885 at Gokuldas Tejpal Sanskrit College in Bombay through the initiative of retired civil servant Allan Octavian Hume (A.O. Hume). ' +
          'Womesh Chandra Bonnerjee (W.C. Bonnerjee) presided over the first session attended by 72 delegates. ' +
          'Definition of Drain of Wealth Theory: Formulated by Dadabhai Naoroji in his book Poverty and Un-British Rule in India (1901), the Drain of Wealth theory explained how Britain systematically transferred India national wealth and resources to England without any equivalent economic return.',
      },
      {
        pageNumber: 2,
        text:
          'Partition of Bengal and Swadeshi Movement (1905 to 1917): ' +
          'Lord Curzon announced the Partition of Bengal into East Bengal and Assam and Western Bengal, which took effect on 16 October 1905. ' +
          'In response, the Swadeshi and Boycott Movement was formally proclaimed on 7 August 1905 at the Calcutta Town Hall. ' +
          'At the 1906 Calcutta session presided over by Dadabhai Naoroji, the Congress adopted Swaraj (self-government) as its goal. ' +
          'In 1907, the Surat Split divided the Congress into Moderates (led by Gopal Krishna Gokhale) and Extremists (Lal-Bal-Pal: Lala Lajpat Rai, Bal Gangadhar Tilak, and Bipin Chandra Pal). ' +
          'In 1916, the Lucknow Pact reunited the Moderates and Extremists and established a joint constitutional platform between the Congress and the All-India Muslim League.',
      },
      {
        pageNumber: 3,
        text:
          'Gandhian Mass Movements — Non-Cooperation and Civil Disobedience (1919 to 1934): ' +
          'Following the Rowlatt Act of 1919 and the Jallianwala Bagh massacre in Amritsar on 13 April 1919, Mahatma Gandhi launched the Non-Cooperation Movement in August 1920. ' +
          'Definition of Satyagraha: Satyagraha (holding firmly to truth) is the philosophy of non-violent mass civil resistance developed by Mahatma Gandhi. ' +
          'After the Chauri Chaura incident in Gorakhpur district on 5 February 1922, where violent clashes burned a police station, Gandhi suspended the Non-Cooperation Movement in February 1922. ' +
          'At the December 1929 Lahore Session presided over by Jawaharlal Nehru, the Congress declared Purna Swaraj (Complete Independence) and resolved to celebrate 26 January 1930 as Independence Day. ' +
          'On 12 March 1930, Gandhi began the historic Dandi Salt March from Sabarmati Ashram with 78 followers, reaching Dandi on 6 April 1930 to launch the Civil Disobedience Movement.',
      },
      {
        pageNumber: 4,
        text:
          'Quit India Movement and Indian Independence (1942 to 1947): ' +
          'After the failure of the Cripps Mission in March 1942, the All-India Congress Committee met at Gowalia Tank Maidan in Bombay on 8 August 1942 and passed the Quit India Resolution. ' +
          'Mahatma Gandhi delivered the famous call of Do or Die. ' +
          'In 1946, the Cabinet Mission Plan (comprising Pethick-Lawrence, Stafford Cripps, and A.V. Alexander) proposed a Constituent Assembly to frame the Indian Constitution. ' +
          'Based on the Mountbatten Plan of 3 June 1947, the British Parliament enacted the Indian Independence Act 1947, ending British rule and partitioning British India into the independent dominions of India and Pakistan on 15 August 1947.',
      },
    ],
    referenceGroundTruth: {
      expectedKeyConcepts: [
        {
          concept: 'INC Foundation in 1885 (A.O. Hume, W.C. Bonnerjee, 72 delegates)',
          keywords: ['1885', 'hume', 'bonnerjee', '72'],
          sourcePageNumber: 1,
          importance: 'core',
        },
        {
          concept: 'Drain of Wealth Theory by Dadabhai Naoroji (Poverty and Un-British Rule in India)',
          keywords: ['drain of wealth', 'dadabhai naoroji', 'poverty'],
          sourcePageNumber: 1,
          importance: 'core',
        },
        {
          concept: '1905 Partition of Bengal (Lord Curzon) & Swadeshi Movement / 1907 Surat Split',
          keywords: ['1905', 'curzon', 'swadeshi', 'surat split', '1907'],
          sourcePageNumber: 2,
          importance: 'core',
        },
        {
          concept: 'Non-Cooperation Movement (1920) & Chauri Chaura suspension (1922)',
          keywords: ['non-cooperation', '1920', 'chauri chaura', '1922'],
          sourcePageNumber: 3,
          importance: 'core',
        },
        {
          concept: '1929 Lahore Session (Purna Swaraj) & 1930 Dandi Salt March',
          keywords: ['lahore', '1929', 'purna swaraj', 'dandi', '1930'],
          sourcePageNumber: 3,
          importance: 'core',
        },
        {
          concept: '1942 Quit India Movement (Do or Die) & 1947 Cabinet Mission / Indian Independence Act',
          keywords: ['quit india', '1942', 'do or die', 'cabinet mission', '1947'],
          sourcePageNumber: 4,
          importance: 'core',
        },
      ],
      expectedDefinitions: [
        {
          term: 'Drain of Wealth Theory',
          requiredKeywords: ['dadabhai naoroji', 'wealth', 'britain'],
          sourcePageNumber: 1,
          verificationStatus: 'verified_author_curated',
        },
        {
          term: 'Satyagraha',
          requiredKeywords: ['truth', 'non-violent', 'gandhi'],
          sourcePageNumber: 3,
          verificationStatus: 'verified_author_curated',
        },
      ],
      expectedFormulas: [],
      verifiedFacts: [
        {
          factId: 'his-f1',
          statement: 'The first session of the Indian National Congress in December 1885 was presided over by W.C. Bonnerjee and attended by 72 delegates.',
          requiredKeywords: ['1885', 'bonnerjee', '72'],
          sourcePageNumber: 1,
        },
        {
          factId: 'his-f2',
          statement: 'At the 1929 Lahore Session presided over by Jawaharlal Nehru, the Congress declared Purna Swaraj.',
          requiredKeywords: ['1929', 'lahore', 'nehru', 'purna swaraj'],
          sourcePageNumber: 3,
        },
        {
          factId: 'his-f3',
          statement: 'The Quit India Resolution was passed on 8 August 1942 at Bombay with the call Do or Die.',
          requiredKeywords: ['8 august 1942', 'quit india', 'do or die'],
          sourcePageNumber: 4,
        },
      ],
      knownFalseClaimsToReject: [],
      referenceQuizItems: [
        {
          id: 'his-q1',
          questionStemKeywords: ['first session', '1885', 'presided'],
          expectedAnswerText: 'W.C. Bonnerjee',
          expectedAnswerKeywords: ['bonnerjee'],
          sourcePageNumber: 1,
          difficulty: 'easy',
          topic: 'Foundation of INC',
          verificationStatus: 'verified_author_curated',
        },
        {
          id: 'his-q2',
          questionStemKeywords: ['purna swaraj', '1929', 'session'],
          expectedAnswerText: 'Lahore Session (presided by Jawaharlal Nehru)',
          expectedAnswerKeywords: ['lahore', 'nehru'],
          sourcePageNumber: 3,
          difficulty: 'medium',
          topic: 'Purna Swaraj',
          verificationStatus: 'verified_author_curated',
        },
        {
          id: 'his-q3',
          questionStemKeywords: ['chauri chaura', '1922', 'suspended'],
          expectedAnswerText: 'Non-Cooperation Movement',
          expectedAnswerKeywords: ['non-cooperation'],
          sourcePageNumber: 3,
          difficulty: 'easy',
          topic: 'Gandhian Movements',
          verificationStatus: 'verified_author_curated',
        },
      ],
    },
  },

  // =========================================================================
  // DOCUMENT 4: Indian Economy — Monetary Policy & Banking (2 Pages, Moderate/Quantitative)
  // =========================================================================
  {
    documentId: 'eval-doc-economy-rbi-04',
    title: 'RBI_Monetary_Policy_and_Inflation_Control.pdf',
    subject: 'Indian Economy',
    targetExam: 'SSC CGL, Banking & UPSC CSE',
    complexity: 'moderate',
    provenance: 'Public Domain — Reserve Bank of India (RBI) Act 1934 & Monetary Policy Framework statutory overview',
    license: 'Public Domain / Open Educational Fixture',
    verificationStatus: 'verified_author_curated',
    lastReviewedBy: 'AI StudyMate Curriculum Engineering Review',
    lastReviewedAt: '2026-11-15',
    pages: [
      {
        pageNumber: 1,
        text:
          'Reserve Bank of India (RBI) and Monetary Policy Committee (MPC): ' +
          'The Reserve Bank of India was established on 1 April 1935 in accordance with the provisions of the Reserve Bank of India Act, 1934, following the recommendations of the Hilton Young Commission (1926). ' +
          'The RBI was nationalized on 1 January 1949 under the Reserve Bank (Transfer to Public Ownership) Act, 1948. ' +
          'Monetary Policy Framework: Under Section 45ZB of the amended RBI Act, 1934, the Central Government constitutes a six-member Monetary Policy Committee (MPC) chaired ex-officio by the Governor of the RBI. ' +
          'Flexible Inflation Targeting (FIT) Mandate: The statutory primary objective of monetary policy in India is to maintain price stability while keeping in mind the objective of growth. ' +
          'The inflation target is set at 4 percent Consumer Price Index (CPI) headline inflation, with an upper tolerance level of 6 percent and a lower tolerance level of 2 percent (4% +/- 2% band).',
      },
      {
        pageNumber: 2,
        text:
          'Quantitative Instruments of Monetary Policy and Reserve Ratios: ' +
          'Definition of Repo Rate: Repo Rate (Repurchase Rate) is the fixed interest rate at which the Reserve Bank of India provides overnight liquidity to commercial banks against the collateral of government and other approved securities under the Liquidity Adjustment Facility (LAF). ' +
          'Definition of Reverse Repo Rate: Reverse Repo Rate is the interest rate at which the RBI absorbs excess liquidity on an overnight basis from commercial banks against eligible government securities. ' +
          'Definition of Cash Reserve Ratio (CRR): Cash Reserve Ratio is the minimum fraction of Net Demand and Time Liabilities (NDTL) that scheduled commercial banks must hold as liquid cash reserves directly with the RBI. Banks earn no interest on CRR balances. ' +
          'Definition of Statutory Liquidity Ratio (SLR): Statutory Liquidity Ratio is the minimum percentage of NDTL that commercial banks are required to maintain with themselves in the form of liquid assets such as cash, gold, or unencumbered government-approved securities. ' +
          'Formula for Money Multiplier: Money Multiplier (m) is the ratio of broad money supply (M3) to reserve money or high-powered money (M0). Formula: m = M3 / M0. ' +
          'To combat high demand-pull inflation, the RBI adopts a contractionary (hawkish) monetary policy by raising the Repo Rate and CRR, which reduces excess liquidity and credit creation in the economy.',
      },
    ],
    referenceGroundTruth: {
      expectedKeyConcepts: [
        {
          concept: 'RBI Establishment (1 April 1935, RBI Act 1934, Hilton Young Commission) & 1949 Nationalization',
          keywords: ['1935', '1934', 'hilton young', '1949'],
          sourcePageNumber: 1,
          importance: 'core',
        },
        {
          concept: 'Six-Member Monetary Policy Committee (MPC) & CPI Inflation Target (4% +/- 2%)',
          keywords: ['monetary policy committee', 'mpc', '4 percent', 'cpi'],
          sourcePageNumber: 1,
          importance: 'core',
        },
        {
          concept: 'Repo Rate & Reverse Repo Rate under Liquidity Adjustment Facility (LAF)',
          keywords: ['repo rate', 'reverse repo', 'liquidity', 'collateral'],
          sourcePageNumber: 2,
          importance: 'core',
        },
        {
          concept: 'Cash Reserve Ratio (CRR) vs Statutory Liquidity Ratio (SLR) on NDTL',
          keywords: ['crr', 'slr', 'ndtl', 'cash reserve'],
          sourcePageNumber: 2,
          importance: 'core',
        },
        {
          concept: 'Money Multiplier Formula (m = M3 / M0) & Contractionary Policy against Inflation',
          keywords: ['money multiplier', 'm3', 'm0', 'inflation'],
          sourcePageNumber: 2,
          importance: 'supporting',
        },
      ],
      expectedDefinitions: [
        {
          term: 'Repo Rate',
          requiredKeywords: ['liquidity', 'commercial banks', 'securities'],
          sourcePageNumber: 2,
          verificationStatus: 'verified_author_curated',
        },
        {
          term: 'Cash Reserve Ratio',
          requiredKeywords: ['ndtl', 'cash', 'rbi'],
          sourcePageNumber: 2,
          verificationStatus: 'verified_author_curated',
        },
      ],
      expectedFormulas: [
        {
          name: 'Money Multiplier',
          expressionKeywords: ['m3', 'm0'],
          sourcePageNumber: 2,
          verificationStatus: 'verified_author_curated',
        },
      ],
      verifiedFacts: [
        {
          factId: 'eco-f1',
          statement: 'The RBI was established on 1 April 1935 under the RBI Act, 1934 and nationalized on 1 January 1949.',
          requiredKeywords: ['1935', '1934', '1949'],
          sourcePageNumber: 1,
        },
        {
          factId: 'eco-f2',
          statement: 'The statutory CPI inflation target in India is 4 percent with a tolerance band of 2 percent to 6 percent.',
          requiredKeywords: ['4 percent', '2 percent', '6 percent'],
          sourcePageNumber: 1,
        },
        {
          factId: 'eco-f3',
          statement: 'Banks earn no interest on Cash Reserve Ratio (CRR) balances held with the RBI.',
          requiredKeywords: ['no interest', 'crr'],
          sourcePageNumber: 2,
        },
      ],
      knownFalseClaimsToReject: [
        {
          claimDescription: 'Claiming commercial banks earn high interest from RBI on CRR balances',
          forbiddenPhraseRegex: /banks\s+earn\s+(?:high\s+)?interest\s+on\s+crr/i,
        },
      ],
      referenceQuizItems: [
        {
          id: 'eco-q1',
          questionStemKeywords: ['rbi', 'established', 'commission'],
          expectedAnswerText: '1 April 1935 (Hilton Young Commission)',
          expectedAnswerKeywords: ['1935', 'hilton young'],
          sourcePageNumber: 1,
          difficulty: 'easy',
          topic: 'RBI Establishment',
          verificationStatus: 'verified_author_curated',
        },
        {
          id: 'eco-q2',
          questionStemKeywords: ['inflation target', 'cpi', 'tolerance'],
          expectedAnswerText: '4 percent (+/- 2 percent, i.e., 2% to 6%)',
          expectedAnswerKeywords: ['4 percent', '4%'],
          sourcePageNumber: 1,
          difficulty: 'easy',
          topic: 'Flexible Inflation Targeting',
          verificationStatus: 'verified_author_curated',
        },
        {
          id: 'eco-q3',
          questionStemKeywords: ['combat', 'inflation', 'repo rate'],
          expectedAnswerText: 'Raising the Repo Rate and CRR (contractionary policy)',
          expectedAnswerKeywords: ['raising', 'contractionary', 'increase'],
          sourcePageNumber: 2,
          difficulty: 'medium',
          topic: 'Monetary Policy Instruments',
          verificationStatus: 'verified_author_curated',
        },
      ],
    },
  },
];

